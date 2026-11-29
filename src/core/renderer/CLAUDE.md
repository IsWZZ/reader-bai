# src/core/renderer/CLAUDE.md

渲染进程指引。仓库级规则见 [根 CLAUDE.md](../../CLAUDE.md)，阅读器细节见 [docs/pdf-viewer.md](../../docs/pdf-viewer.md)；这里只补充 core 渲染外壳的约定。能力视图的约定见 [src/capabilities/CLAUDE.md](../../capabilities/CLAUDE.md)。

## 基本边界

- 渲染进程不碰 Node、文件系统或 `ipcRenderer`；所有平台能力只通过 `window.api`。
- `window.api` 可能为 `undefined`（测试环境或 preload 未加载），新代码先判空并优雅降级。
- 不直接 `fetch` 外部服务，不持有 API Key；AI 和下载统一走主进程。
- 类型：平台桥接类型在 [src/core/preload/index.d.ts](../preload/index.d.ts)，渲染侧类型在 [types.ts](types.ts)；能力的领域类型跟着能力走。
- 传给主进程的数据先转成普通对象（剥离 Vue 代理），不要直接发送 reactive/ref 对象。

## 目录结构

```text
src/core/renderer/
  App.vue / main.ts / router/
  views/Home.vue               # AppShell 的薄包装，路由入口
  shell/                       # 外壳：AppShell、ActivityBar、SlotHost、SidebarFrame、槽位/事件
  components/                  # 平台组件；ui/ 为 shadcn-vue 生成代码，settings/ 为设置弹窗与 AI 配置
  store/                       # 平台 store：settings
  lib/                         # ai、i18n
  lib/locales/                 # 平台文案的 zh.ts 消息源与 en.ts 译文
  types.ts
  assets/css/                  # reset.css 设计 token、index.css、common.css
```

能力的渲染侧不在这个目录：

- `src/capabilities/library/renderer/`：书库侧栏、阅读器、标注、论文信息、reading store、pdf.js。
- `src/capabilities/translation/renderer/`：翻译面板和 translation store。

## 外壳与槽位

- `shell/AppShell.vue` 只负责三栏骨架、拖拽宽度、全屏留白和设置弹窗；具体内容由槽位注册决定。
- 槽位固定为 `sidebar.left`、`main`、`sidebar.right`，同一时间每个槽位最多一个视图。
- `shell/contributions.ts` 是渲染进程的装配根，只有这里可以 import 具体能力；`ActivityBar.vue`、`SlotHost.vue`、`SidebarFrame.vue` 等外壳组件只消费传入的数据，不 import 能力。
- 能力通过 `CapabilityRenderer` 声明 `views`、`activities` 和可选的 `install(shell)`；活动栏按钮的点击行为由能力自己决定（启动进程、检查配置、切换视图）。
- 能力之间不互相 import store。跨能力通信用 `shell/events.ts`：目前是 `selection-changed` 和 `paper-changed`。
- 能力只能通过 `useShellService()` 打开/关闭视图和设置，不要直接操作外壳 store。

## 平台 API

- 使用 `window.api` 上的窄方法，不要拼通用 IPC；新增能力先补能力和主进程，再改这里。
- 设置：AI 配置只拿到 `hasApiKey`；编辑时 Key 留空表示保留原 Key，不要尝试读取或回填 Key。
- 窗口：`isFullScreen()` 查询当前全屏状态，`onFullScreenChange` 订阅变化并返回取消函数；`AppShell.vue` 据此在全屏时移除顶部标题区留白。订阅必须在组件卸载时取消。

## 设置界面

- [components/settings/SettingsDialog.vue](components/settings/SettingsDialog.vue) + [store/settings.ts](store/settings.ts)：基础设置（外观、语言、导入解析开关）、存储、AI 配置和卸载分区；默认打开「基础设置」，调用方可用 `initialSection` 指定分区。
- AI 配置表单位于 [components/settings/AiProfilesSection.vue](components/settings/AiProfilesSection.vue)，管理平台唯一的配置列表和当前模型；书库与翻译都使用这里启用的配置，不提供各自的分区。
- 设置弹窗的打开状态和分区由 `useShellStore` 持有；活动栏只调用 `shell.openSettings(...)`。
- 启动时如果没有任何可用的启用配置，[AiSetupDialog.vue](components/settings/AiSetupDialog.vue) 会在应用打开前挡住界面：隐藏关闭按钮并拒绝 Esc/点击遮罩，保存成功后自动关闭。检查只在启动时做一次；运行中删除配置不会重新弹出，翻译和「AI 解析」仍会通过 `shell.openSettings('ai')` 把用户带回 AI 分区。
- 没有可用 AI 配置时，翻译能力的活动按钮和书库的「AI 解析」会直接打开 AI 分区，不打开无法工作的面板，也不发起解析。
- 「存储」分区上方管理论文库目录，下方通过 `window.api.clearCache()` 清理 Electron 的 HTTP、代码和 DNS 缓存；只展示成功/失败状态，不要在渲染进程推断文件系统缓存。
- 「卸载」是独立分区：确认框用 shadcn-vue 的 `AlertDialog`（取消在前、默认焦点在取消），明确说明本地论文副本、标注、设置和 API Key 会被删除，导入前的原始 PDF 保留。只有确认后才调用 `window.api.uninstallApp()`。
- AI 配置表单先选接口类型（`openai` / `anthropic`），再填 Base URL、模型和 Key；保存时必须把 `provider` 一起回传。
- 每份 AI 配置都有 `enabled` 状态；禁用配置不能设为当前模型，主进程仍会在 `ai/request` 边界拒绝。
- Base URL 校验与主进程一致：默认 HTTPS，仅 `localhost` / `127.0.0.1` / `[::1]` 可用 HTTP；新增配置必须有 Key。
- `settings.keyStorage === 'plaintext'` 时明确提示 Key 会以明文落盘。

## UI 与样式

- 所有组件使用 Vue 3 + TypeScript + `<script setup lang="ts">`；新逻辑优先 Composition API。
- 样式用 Tailwind v4 工具类和 [reset.css](assets/css/reset.css) 的设计 token：
  - 不新增自定义 CSS 或大段内联样式。
  - 动态类名写完整字符串，保证 Tailwind 能扫描到；能力目录已通过 `@source` 纳入扫描。
  - 条件类名用 `cn` 合并。
- 先复用 `components/ui/**`；缺组件时用 shadcn-vue CLI 按 `components.json` 添加（`npx shadcn-vue@latest add <component>`），生成代码少改。
- 业务图标用 `lucide-vue-next`；`components/ui/**` 里的 `@lucide/vue` 保持不动。
- 纯图标按钮必须有 `aria-label`；表单控件保留可访问名称，组件和 E2E 测试依赖 role/label 定位。
- 状态和工具优先用 Pinia、Vue Router、`@vueuse/core` 的现成能力；能不加依赖就不加。

## 国际化

- core 只维护平台文案（`common.*`、`settings.*`、`activity.settings`）；书库、翻译等领域文案放在各能力自己的 `renderer/lib/locales/`，不要再加到这里。
- 平台文案走 [lib/i18n.ts](lib/i18n.ts) 的 `t(key, params)`；能力在自己的 `renderer/lib/i18n.ts` 里用 `createTranslator(messages)` 组装领域文案和平台公共键，共享同一切换状态。
- 消息键来源：core 是 [locales/zh.ts](lib/locales/zh.ts)，`MessageKey` 由它推导；能力在 `renderer/lib/locales/zh.ts` 定义自己的键类型。每份 `en.ts` 用 `satisfies` 保证键集合完整。
- 当前支持 `zh`、`en`，平台注册表在 `i18n.ts` 的 `LOCALES`。默认语言是 `zh`；`normalizeLocale` 先精确匹配，再退到基础语言（`en-US` → `en`），最后回退默认语言。
- 切换语言通过 `settingsStore.setLanguage(code)`：`setLocale` 立即生效并同步 `<html lang>`，持久化失败时回滚。
- 当前语言状态的 ref 挂在 `globalThis` 的 symbol 键下，而不是模块作用域：Vite HMR 重新实例化模块时，设置 store 的旧闭包和热更新后的组件必须读写同一个 ref。
- 增加新语言：core 新增 `locales/<code>.ts` 并注册到 `LOCALES`，每个能力再补自己的 `renderer/lib/locales/<code>.ts`。主进程不需要改。
- 外壳贡献里的视图/活动文案用 `label: () => t(...)`、`title: () => t(...)` 交给能力解析，core 不持有能力文案键。
- 插值使用 `{name}` 占位符，参数放第二个对象；缺失参数会保留占位符，便于发现漏传。

## 测试

- 组件测试用 Vitest + Vue Test Utils，在 `beforeEach` 里 mock `window.api`，不要启动 Electron。
- 测试优先按用户可见行为断言：role、`aria-label`、文本、输入值和禁用状态。
- 平台外壳和设置测试放在 `tests/component/`；书库/翻译能力的测试与能力代码同目录，放在 `src/capabilities/<id>/tests/`。
- 用户流程用 Playwright E2E，复用 `tests/e2e/helpers.ts` 的临时 `--user-data-dir` 和对话框打桩；见 [docs/testing.md](../../docs/testing.md)。
