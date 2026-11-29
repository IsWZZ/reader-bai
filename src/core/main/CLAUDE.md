# src/core/main/CLAUDE.md

主进程指引。仓库级规则见 [根 CLAUDE.md](../../CLAUDE.md)，安全模型见 [docs/security.md](../../docs/security.md)；这里只补充主进程内部约定。

## 职责与装配

- `index.ts` 只做启动装配：创建平台服务、装配能力、注册 IPC、创建窗口，退出时停止翻译宿主。业务逻辑不要写进这里。
- 平台服务按域拆到 `src/core/main/`：`settings/settings.ts`、`settings/settings-store.ts`、`ai/openai.ts`、`ai/request.ts`、`ai/anthropic.ts`、`settings/base-dir.ts`、`settings/app-uninstall.ts`、`window.ts`；只依赖主进程、无领域语义的小工具放 `utils/`（`utils/paths.ts`、`utils/cache.ts`）。
- 领域能力放在 `src/capabilities/<id>/main/`：书库、阅读数据和标注在 `src/capabilities/library/`，翻译在 `src/capabilities/translation/`。不要把能力逻辑堆回 core。
- 平台 IPC handler 放 `src/core/main/ipc/<domain>.ts`，导出 `register<Domain>Ipc(...)`；能力的 IPC handler 放在能力自己的 `main/`，由能力入口注册。
- 窗口与 Electron 加固在 `window.ts`：保持 `sandbox`、`contextIsolation`，关闭 `nodeIntegration` / `webviewTag`；导航、新窗口、权限请求默认拒绝。
- 长任务（PDF 解析、AI 请求）不要阻塞主线程；需要隔离时用 Worker 或 `utilityProcess`。

## IPC 与持久化

- 主进程把渲染进程传来的所有参数当作不可信输入：校验类型、非空、长度、枚举和数值范围；错误信息不要回显 Key、绝对路径或论文正文。
- 新增 IPC 时同步：handler → 能力 `preload/api.ts` 的窄方法 → `src/core/preload/index.d.ts`（`Api` 继承各能力 API）→ 应用数据相关的渲染类型；补成功、非法输入和失败路径测试。
- 通道命名 `<domain>:<action>`。按 owning 能力划分：
  - 平台：`settings:get/update`、`cache:clear`、`app:uninstall`、`window:isFullScreen`、`window:fullscreen-changed`
  - 书库能力：`library:*`、`dialog:importPaper`、`dialog:chooseDirectory`、`paper:read`、`annotations:list/add/remove`
  - 翻译能力：`translation:activate/translate/abort`、`translation:chunk`
- 文件访问只允许书库中已登记的路径；导入只接受系统对话框的结果；`library.directory` 只接受绝对路径或空字符串（默认 `userData/Userdata/papers`）。
- 应用数据统一放在 `userData/Userdata`，与 Electron/Chromium 在 `userData` 根目录生成的缓存和配置分开；路径由 [settings/base-dir.ts](settings/base-dir.ts) 统一生成，启动时只负责创建目录。
- `app:uninstall` 的清理逻辑在 [settings/app-uninstall.ts](settings/app-uninstall.ts)：平台通过能力的 `getUninstallData()` 拿到论文副本和目录，只删除论文库目录内已登记的普通文件，再递归删除 `userData/Userdata`；自定义目录本身、目录里的其他文件和符号链接都不动。
- 数据文件（`userData/Userdata` 下）：
  - `settings.json`：`{ theme, language, ai: { profiles, activeId }, library: { directory, autoAnalyze } }`；只接受 `ai.profiles` 数组格式。profile 必须显式带 `enabled`；`autoAnalyze` 默认开启，只有显式 `false` 才关闭（缺失或非布尔值按开启处理）。
  - `library.json`、`annotations.json` 由 `src/capabilities/library/main/` 维护；平台不直接读写这两个文件，只负责路径和卸载清理。
- `language` 使用 BCP 47 风格标签（`zh`、`en`、`zh-Hans`、`pt-BR`），主进程只校验格式、默认回退 `zh`，不维护语言白名单；实际支持哪些语言由渲染进程的 locale 注册表决定。
- 发送数据到渲染进程前剥离 Vue 代理；需要跨进程的结构只保留普通对象、数组和原始值。

## 安全边界

- API Key 只在主进程解密和使用。`settings:get` 只返回 `hasApiKey` 和 `keyStorage`，绝不返回明文或密文。
- `settings:update` 接受部分补丁；`ai.profiles` 传数组时整体替换配置列表，`ai.activeId` 只切换当前模型。未带 `apiKey` 的配置保留原有 Key，新增配置必须带 Key。
- Base URL 只允许 HTTPS；仅 `localhost` / `127.0.0.1` / `[::1]` 可用 HTTP。保存和发起请求时都校验。
- 已有 Key 的配置更改 origin 时，`settings:update` 先弹主进程原生确认；路径变化不触发确认。
- 系统安全存储不可用时，`settings:get` 返回 `keyStorage: 'plaintext'`，由设置页提示用户。
- 不通过日志输出密钥、令牌、选区正文和论文内容。

## AI 网关

- `ai/openai.ts` 刻意不依赖 Electron，方便单元测试；负责 OpenAI 兼容的 SSE 流式文本解析。
- `ai/anthropic.ts` 负责 Anthropic Messages API：把内部的 OpenAI 风格消息/工具定义转成 `system` + `tool_use` / `tool_result` 内容块，解析 `/v1/messages` 的 SSE 事件，并归一化成与 `ai/openai.ts` 相同的 `StreamChatResult`。
- `ai/request.ts` 是单次模型请求的执行边界：解析 `profileId`、解密 Key、校验 Base URL、计步和取消都集中在这里，并按 `profile.provider`（`openai` / `anthropic`）选择网关。`profileId` 可省略，由平台使用 `activeId` 指向的启用配置；只有需要让用户在多条配置里切换时才传。翻译宿主和论文元数据解析共用它；AI 侧不再接收工具 schema。
- `ai/request.ts` 的 `resolveProfile()` 供能力做「有没有可用配置」的预检，只返回 id / provider / model，不含 Key。能力应使用它，而不是自己读设置或调用 `decodeApiKey`。
- 平台只有一份 AI 配置列表和一个 `activeId`；书库和翻译都默认使用这里启用的模型，不提供各自的模型设置。
- 配置里的 `provider` 缺省为 `openai`，保证旧设置文件继续可用；渲染进程保存时必须回传每份配置的 `provider`。
- 配置里的 `enabled` 是必填布尔值；只有 `true` 才启用，缺失或非 `true` 一律按禁用处理。禁用后 `ai/request.ts` 在执行边界直接拒绝，不能只靠渲染进程隐藏选项。`activeId` 只能指向启用的配置，全部禁用时为空字符串。
- 论文元数据解析使用平台当前启用的模型；全部禁用时返回可读错误。
  - `messages` 先经 `normalizeChatMessages` 校验角色、结构、条数和总长度。
  - `run` 存在时先检查是否已中止，再调用 `recordStep` 计步；`run.signal` 和调用方 `signal` 都要能中止网络请求。
  - Key 只在这里解密并传给 `streamChat`，不进入聊天参数。
- 翻译请求由 `translation:translate` 接收，主进程在翻译宿主发来 `chat-request` 后才调用 `ai/request`；流式增量通过 `translation:chunk` 推送，发送前检查 `event.sender.isDestroyed()`。
- 论文元数据解析在能力的 [analysis.ts](../../capabilities/library/main/analysis.ts)：平台只提供 AI 请求器，能力自己编排 PDF 文本提取（[pdf-text.ts](../../capabilities/library/main/pdf-text.ts)，默认前 3 页 / 12000 字符）、AI 与 [crossref.ts](../../capabilities/library/main/crossref.ts)。能力先调用 `requester.resolveProfile()`，没有可用配置时不读取 PDF、不发任何外部请求；能力不接触设置或 Key。Crossref 失败只降级，不影响 AI 结果。
- Crossref 只访问固定的 `https://api.crossref.org`，DOI 必须通过格式校验，标题检索要求相似度达到阈值；请求有超时和响应体积上限。

## 翻译能力

- 模块在 `src/capabilities/translation/`，按类模块形态组织：`manifest.ts` 声明 `contributes.views`，`main/index.ts` 提供 `registerIpc()` / `deactivate()`，`renderer/index.ts` 提供视图描述，`preload/api.ts` 提供窄桥接方法。
- `src/core/main/index.ts` 在启动时创建 `createTranslationModule({ requester, hostScript })` 并 `registerIpc()`；翻译进程在渲染进程调用 `translation:activate`（活动栏点击）时才 fork，之后常驻，`before-quit` 调 `deactivate()`。
- `main/runtime.ts`：宿主生命周期和翻译会话。按 `requestId` 保存 sender、`profileId`、`AbortController` 和已收到的文本；`chat-request` 到达时才调用 `ai/request.ts`，并直接向渲染进程推送 `translation:chunk`。
- `main/host-process.ts`：独立 `translation-host` utilityProcess 入口。用 `prompt.ts` 构造系统提示词和用户消息，只通过 `parentPort` 请求主进程调用模型；拿不到 Key、设置、文件系统或窗口。
- `main/protocol.ts`：主进程与翻译宿主之间的消息协议；两端逐字段校验 id、source、消息体积和错误长度。新增消息类型时同步两端。

## 测试

- 平台纯逻辑模块（`ai/openai.ts`、`ai/request.ts`、`settings/settings.ts`、`settings/settings-store.ts`、`settings/app-uninstall.ts`）优先用 Vitest 直接测，尽量不启动 Electron。
- 书库能力的主进程测试（`store.ts`、`annotations.ts`、`metadata.ts`、`analysis.ts`、`crossref.ts`、`pdf-text.ts`、IPC）与能力代码同目录，放在 `src/capabilities/library/tests/`，仍然只测逻辑、不启动 Electron。
- 翻译能力的 `protocol.ts`、`prompt.ts` 和 `runtime.ts` 也直接做单元测试；`runtime` 用 fake `utilityProcess` 和 `AiRequester`，不启动 Electron，覆盖懒启动、chunk、abort、宿主退出和 stop。
- 需要 Electron API 时在测试里 mock 或通过 E2E 的 `app.evaluate` 打桩（例如 `safeStorage`、`dialog.showMessageBox`、`dialog.showOpenDialog`）。
- E2E 使用临时 `--user-data-dir`；写操作确认、非法输入、路径归属和 Key 不出现在返回值中都要覆盖。
- 测试分层和命令见 [docs/testing.md](../../docs/testing.md)。
