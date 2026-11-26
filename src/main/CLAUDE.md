# src/main/CLAUDE.md

主进程指引。仓库级规则见 [根 CLAUDE.md](../../CLAUDE.md)，安全模型见 [docs/security.md](../../docs/security.md)；这里只补充主进程内部约定。

## 职责与装配

- `index.ts` 只做启动装配：创建 store、AI 请求器、翻译模块，注册 IPC，创建窗口，退出时停止翻译宿主。业务逻辑不要写进这里。
- 平台领域逻辑按域拆到 `src/main/<domain>.ts`：`library.ts`、`annotations.ts`、`settings.ts`、`settings-store.ts`、`ai.ts`、`pdf-text.ts`。B 层功能放在 `src/modules/<module>/`，不要再堆回 `src/main`。
- IPC handler 统一放 `src/main/ipc/<domain>.ts`，导出 `register<Domain>Ipc(...)`，由 `index.ts` 装配。
- 窗口与 Electron 加固在 `window.ts`：保持 `sandbox`、`contextIsolation`，关闭 `nodeIntegration` / `webviewTag`；导航、新窗口、权限请求默认拒绝。
- 长任务（PDF 解析、AI 请求）不要阻塞主线程；需要隔离时用 Worker 或 `utilityProcess`。

## IPC 与持久化

- 主进程把渲染进程传来的所有参数当作不可信输入：校验类型、非空、长度、枚举和数值范围；错误信息不要回显 Key、绝对路径或论文正文。
- 新增 IPC 时同步：main handler → preload 方法（约定见 [src/preload/CLAUDE.md](../preload/CLAUDE.md)）→ `src/preload/index.d.ts` → 应用数据相关的 `src/renderer/src/types.ts`；补成功、非法输入和失败路径测试。
- 通道命名 `<domain>:<action>`。现有通道：
  - `library:*`：list / createSpace / renameSpace / deleteSpace / renamePaper / movePaper / setFavorite / removePaper / analyzePaper / updatePaperMetadata
  - `dialog:importPaper`、`dialog:chooseDirectory`
  - `paper:read`
  - `annotations:list/add/remove`
  - `settings:get/update`
  - `cache:clear`：清理 Electron 的 HTTP、代码和 DNS 缓存，不碰 Cookie、书库或设置
  - `app:uninstall`：删除本地论文副本、`userData/Userdata` 和会话数据并退出；导入前的原始 PDF 保留。确认弹窗在渲染进程的卸载分区，主进程收到调用后直接执行
  - `translation:activate/translate/abort`，以及主进程推送的 `translation:chunk`
  - `window:isFullScreen`，以及窗口全屏变化时推送的 `window:fullscreen-changed`
- 文件访问只允许书库中已登记的路径；导入只接受系统对话框的结果；`library.directory` 只接受绝对路径或空字符串（默认 `userData/Userdata/papers`）。
- 应用数据统一放在 `userData/Userdata`，与 Electron/Chromium 在 `userData` 根目录生成的缓存和配置分开；路径由 [user-data.ts](user-data.ts) 统一生成，启动时只负责创建目录。
- `app:uninstall` 的清理逻辑在 [app-data.ts](app-data.ts)：只删除当前论文库目录内已登记的普通论文文件，再递归删除 `userData/Userdata`；自定义论文库目录本身、目录里的其他文件和符号链接都不动。删除前的确认由渲染进程的卸载分区负责，主进程不再弹原生确认框。
- 数据文件（`userData/Userdata` 下）：
  - `library.json`：`{ spaces, papers }`；读取时走 `normalizeLibrary` 校验结构并补齐字段；论文可带 `favorite`（只接受 `true`，收藏后在所属空间内置顶）和 `metadata`（作者、期刊/会议、年份、DOI、摘要、关键词等），读取时同样逐字段清洗。移除论文/空间不删除 PDF，但移除论文时要同步清空该论文在 `annotations.json` 中的标注。
  - 书库的写入统一走 `library.mutate` 串行读改写；导入、重命名和 AI 解析可能并发，直接 `read` + `write` 会互相覆盖。
  - `annotations.json`：以论文路径为键；`add` / `remove` / `list` 都先校验论文库归属；读盘时逐字段清洗，坏条目跳过。
  - `settings.json`：`{ theme, language, ai: { profiles, activeId }, library: { directory, autoAnalyze } }`；只接受 `ai.profiles` 数组格式。profile 必须显式带 `enabled`；`autoAnalyze` 默认开启，只有显式 `false` 才关闭（缺失或非布尔值按开启处理）。
- `language` 使用 BCP 47 风格标签（`zh`、`en`、`zh-Hans`、`pt-BR`），主进程只校验格式、默认回退 `zh`，不维护语言白名单；实际支持哪些语言由渲染进程的 locale 注册表决定。
- 导入 PDF 时复制到论文库目录，同名自动加 ` (2)` 等后缀；`path` 指向副本，`sourcePath` 记录原文件用于去重；已在目录内的文件不重复复制。
- `titleSource`（`file` | `metadata` | `user`）防止元数据回填覆盖用户重命名。
- `paper.metadata.manualFields` 记录用户手动编辑过的字段；`library:updatePaperMetadata` 由主进程校验（DOI、年份、出版类型、非空）后写入 `source: 'manual'`，重新解析时这些字段保留用户值，其余字段仍由 AI/Crossref 补全。
- 发送数据到渲染进程前剥离 Vue 代理；需要跨进程的结构只保留普通对象、数组和原始值。

## 安全边界

- API Key 只在主进程解密和使用。`settings:get` 只返回 `hasApiKey` 和 `keyStorage`，绝不返回明文或密文。
- `settings:update` 接受部分补丁；未带 `apiKey` 的配置保留原有 Key，新增配置必须带 Key。
- Base URL 只允许 HTTPS；仅 `localhost` / `127.0.0.1` / `[::1]` 可用 HTTP。保存和发起请求时都校验。
- 已有 Key 的配置更改 origin 时，`settings:update` 先弹主进程原生确认；路径变化不触发确认。
- 系统安全存储不可用时，`settings:get` 返回 `keyStorage: 'plaintext'`，由设置页提示用户。
- 不通过日志输出密钥、令牌、选区正文和论文内容。

## AI 网关

- `ai.ts` 刻意不依赖 Electron，方便单元测试；负责 OpenAI 兼容的 SSE 流式文本解析。
- `ai-anthropic.ts` 负责 Anthropic Messages API：把内部的 OpenAI 风格消息/工具定义转成 `system` + `tool_use` / `tool_result` 内容块，解析 `/v1/messages` 的 SSE 事件，并归一化成与 `ai.ts` 相同的 `StreamChatResult`。
- `ai-request.ts` 是单次模型请求的执行边界：解析 `profileId`、解密 Key、校验 Base URL、计步和取消都集中在这里，并按 `profile.provider`（`openai` / `anthropic`）选择网关。翻译宿主和论文元数据解析共用它；AI 侧不再接收工具 schema。
- 配置里的 `provider` 缺省为 `openai`，保证旧设置文件继续可用；渲染进程保存时必须回传每份配置的 `provider`。
- 配置里的 `enabled` 是必填布尔值；只有 `true` 才启用，缺失或非 `true` 一律按禁用处理。禁用后 `ai-request.ts` 在执行边界直接拒绝，不能只靠渲染进程隐藏选项。`activeId` 只能指向启用的配置，全部禁用时为空字符串。
- 论文元数据解析会跳过禁用配置；如果还有启用的配置就继续使用，全部禁用时返回可读错误。
  - `messages` 先经 `normalizeChatMessages` 校验角色、结构、条数和总长度。
  - `run` 存在时先检查是否已中止，再调用 `recordStep` 计步；`run.signal` 和调用方 `signal` 都要能中止网络请求。
  - Key 只在这里解密并传给 `streamChat`，不进入聊天参数。
- 翻译请求由 `translation:translate` 接收，主进程在翻译宿主发来 `chat-request` 后才调用 `ai-request`；流式增量通过 `translation:chunk` 推送，发送前检查 `event.sender.isDestroyed()`。
- 论文元数据解析在 [paper-analysis.ts](paper-analysis.ts)：读取论文前几页（`readPdfIntroText`，默认 3 页 / 12000 字符），用当前 AI 配置输出 JSON，再由 [crossref.ts](crossref.ts) 用 DOI 或标题补全书目信息。没有 AI 配置时不读取 PDF、不发任何外部请求；Crossref 失败只降级，不影响 AI 结果。
- Crossref 只访问固定的 `https://api.crossref.org`，DOI 必须通过格式校验，标题检索要求相似度达到阈值；请求有超时和响应体积上限。

## B 层翻译模块

- 模块在 `src/modules/translation/`，按类模块形态组织：`manifest.ts` 声明 `contributes.views`，`main/index.ts` 提供 `registerIpc()` / `deactivate()`，`renderer/index.ts` 提供视图描述，`preload/api.ts` 提供窄桥接方法。
- `src/main/index.ts` 在启动时创建 `createTranslationModule({ requester, hostScript })` 并 `registerIpc()`；翻译进程在渲染进程调用 `translation:activate`（活动栏点击）时才 fork，之后常驻，`before-quit` 调 `deactivate()`。
- `main/runtime.ts`：宿主生命周期和翻译会话。按 `requestId` 保存 sender、`profileId`、`AbortController` 和已收到的文本；`chat-request` 到达时才调用 `ai-request.ts`，并直接向渲染进程推送 `translation:chunk`。
- `main/host-process.ts`：独立 `translation-host` utilityProcess 入口。用 `prompt.ts` 构造系统提示词和用户消息，只通过 `parentPort` 请求主进程调用模型；拿不到 Key、设置、文件系统或窗口。
- `main/protocol.ts`：主进程与翻译宿主之间的消息协议；两端逐字段校验 id、source、消息体积和错误长度。新增消息类型时同步两端。

## 测试

- 纯逻辑模块（`ai.ts`、`ai-request.ts`、`pdf-text.ts`、`settings.ts`、`library.ts`、`annotations.ts`、`paper-metadata.ts`、`paper-analysis.ts`、`crossref.ts`）优先用 Vitest 直接测，尽量不启动 Electron。
- 翻译模块的 `protocol.ts`、`prompt.ts` 和 `runtime.ts` 也直接做单元测试；`runtime` 用 fake `utilityProcess` 和 `AiRequester`，不启动 Electron，覆盖懒启动、chunk、abort、宿主退出和 stop。
- 需要 Electron API 时在测试里 mock 或通过 E2E 的 `app.evaluate` 打桩（例如 `safeStorage`、`dialog.showMessageBox`、`dialog.showOpenDialog`）。
- E2E 使用临时 `--user-data-dir`；写操作确认、非法输入、路径归属和 Key 不出现在返回值中都要覆盖。
- 测试分层和命令见 [docs/testing.md](../../docs/testing.md)。
