# Core 与能力（Capability）架构

本文记录把平台外壳与领域能力拆开的约定。它补充 [architecture.md](architecture.md)，在分层落地上替换"渲染外壳写死"的现状。

## 两层模型

| 层             | 职责                                                                                                        | 目录（目标）                                          |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| **core**       | Electron 生命周期、窗口、IPC 注册表、能力宿主、设置/文件/AI 等平台服务、三栏外壳、槽位、设计 token、通用 UI | `src/core/{main,preload,renderer}`                    |
| **capability** | 一个完整的领域切片，自带主进程、桥接、渲染和测试                                                            | `src/capabilities/<id>/{main,preload,renderer,tests}` |

关键约束：

- **装配根可以 import 能力，core 的通用代码不行。** `core/main/index.ts`、`core/preload/index.ts`、`renderer` 的 contributions 入口是装配根；`core/main/services`、`core/renderer/shell` 里不能出现 `Paper`、`PdfViewer`、`@capabilities`。
- 能力依赖 core，core 不反向依赖能力。
- 能力是**必选**（`required: true`）还是可选，由 manifest 声明；`library` 属于必选能力，结构独立但不可关闭。

## 槽位

core 渲染外壳声明固定的槽位，能力只提供内容：

```ts
type ViewSlot = 'sidebar.left' | 'main' | 'sidebar.right'
```

- 活动栏由能力的 `activities` 生成，core 只负责渲染和状态。
- 每个槽位同一时间最多一个视图；打开新视图替换旧视图。
- 设置页由 core 外壳承载，能力贡献设置分区（后续阶段）。
- 右侧栏的标题、图标、关闭按钮和操作按钮来自视图描述，不在内容组件里重复实现。

## 能力接口（渲染侧，已落地）

```ts
interface CapabilityRenderer {
  id: string
  views: ShellView[]
  activities?: ShellActivity[]
  /** 订阅外壳事件，返回清理函数 */
  install?: (shell: ShellService) => (() => void) | void
}
```

能力之间不互相 import store；跨能力通信用外壳事件：

- `selection-changed`：阅读器选区变化，翻译能力订阅。
- `paper-changed`：当前论文变化，翻译能力据此清空译文。

## 能力接口（主进程）

已落地（书库）：

```ts
interface LibraryCapabilityOptions {
  paths: Pick<UserDataPaths, 'libraryFile' | 'annotationsFile'>
  settings: SettingsStore
  requester: Pick<AiRequester, 'chat' | 'resolveProfile'>
}

interface LibraryCapability {
  registerIpc: () => void
  getUninstallData: () => Promise<{ libraryDirectory: string; paperPaths: string[] }>
}
```

目标通用形态（后续能力按需采用）：

```ts
interface Capability {
  manifest: CapabilityManifest
  initialize?(): Promise<void>
  registerIpc(): void
  getManagedFiles?(): Promise<string[]>
  deactivate?(): Promise<void>
}
```

平台最终注入 `data / documents / events / settings / ai / pdf / dialogs`。当前已注入的是路径、设置和 AI 请求器；PDF 文本提取是书库能力的主进程实现（`src/capabilities/library/main/pdf-text.ts`），不经过平台注入。`documents` 路径登记表和主进程事件总线留给知识库、写作等后续能力需要时再加。能力不直接持有 Key、不写别家数据、不 import 平台内部实现。

## 迁移状态

已完成：

1. 渲染外壳与槽位：`src/core/renderer/shell` 提供 AppShell、ActivityBar、SlotHost、SidebarFrame 和 `useShellService`；能力通过 `CapabilityRenderer` 注册视图与活动项。
2. 主进程能力边界：`src/capabilities/library/main/index.ts` 的 `createLibraryCapability` 接收平台注入的路径、设置和 AI 请求器；PDF 文本提取在能力内部实现；卸载清理通过 `getUninstallData()` 交回平台。
3. 能力目录：书库和翻译已迁入 `src/capabilities/`，测试与代码同目录。
4. 平台迁入 core：`src/core/{main,preload,renderer}` 已完成，构建入口、alias、tsconfig、Vitest/Playwright 均已更新。

迁移期间保持的约定仍然有效：IPC 通道名不变，数据文件位置不变，UI 行为不变。

后续可选整理：

- 把 `library` 设置段的清洗从 `core/main/settings` 移到能力（目前平台仍保存该字段，但渲染和校验归属能力）。
- 把 `src/core/renderer/types.ts` 中的论文/标注类型迁到能力的 `shared/`（目前渲染侧仍共用一份副本）。
- 把能力数据文件迁到 `Userdata/capabilities/<id>/`，需要一次用户数据迁移，单独评估。
