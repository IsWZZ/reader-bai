# src/capabilities/CLAUDE.md

能力目录指引。仓库级规则见 [根 CLAUDE.md](../../CLAUDE.md)，整体划分见 [docs/architecture-core-capabilities.md](../../docs/architecture-core-capabilities.md)；这里只约束一个能力内部怎么组织。

## 定位

- 一个能力是一个完整的领域切片：主进程、桥接、渲染视图和测试都在自己的目录里。
- `library` 是**必选能力**（A 层的实现），提供书库、阅读器、标注和论文信息；结构独立但不可关闭。
- `translation` 是内置能力（B 层），可关闭/懒加载，逻辑运行在独立 `utilityProcess`。

## 目录形态

```text
src/capabilities/<id>/
├─ manifest.ts        # id、kind、required、contributes.views
├─ shared/            # 纯类型，可被 main/preload/renderer 共用
├─ main/
│  ├─ index.ts        # create<Name>Capability(deps)：唯一主进程入口
│  ├─ ...             # store、IPC、领域逻辑
│  └─ ...
├─ preload/
│  ├─ api.ts          # create<Name>Api(ipcRenderer)：窄桥接方法
│  └─ types.d.ts      # 能力的全局数据类型（可选）
├─ renderer/
│  ├─ index.ts        # CapabilityRenderer：views / activities / install
│  ├─ views/          # 注册到外壳槽位的视图
│  ├─ components/     # 能力内部组件
│  ├─ lib/            # 能力 i18n（t）与 locales/{zh,en}.ts
│  └─ store/
└─ tests/             # unit / component / e2e，目录层级与顶层 tests 一致
```

## 依赖方向

- 能力可以依赖 `@core` 的平台服务和类型；core 的通用代码（`core/main/services`、`core/renderer/shell`）不能 import 能力。
- 只有装配根可以 import 能力：`src/core/main/index.ts`、`src/core/preload/index.ts`、`src/core/renderer/shell/contributions.ts`。
- 能力之间不互相 import store。跨能力通信用 `@renderer/shell/events`（渲染侧）或平台提供的事件/服务（主进程侧）。
- 能力的 IPC 通道由能力自己注册；平台只负责把 handler 装配起来，并保证通道名不冲突。

## 主进程入口

- 导出 `create<Name>Capability(context)`，返回 `{ registerIpc, deactivate?, getManagedFiles? }` 之类的窄接口。
- 依赖通过参数注入（设置、AI 请求器、路径等），不要 import 平台内部实现，也不直接读 API Key。领域内可复用的解析逻辑（如书库的 `pdf-text.ts`）放在能力自己的 `main/`。
- 数据文件放在平台分配的路径下（当前是 `Userdata/`），不要在能力里重新推导根目录。
- 卸载需要清理的文件由 `getManagedFiles()` / `getUninstallData()` 交给平台，不要让平台反向 import 能力的 store。

## 渲染入口

- 导出 `CapabilityRenderer`：`views` 声明槽位、文案函数、图标、组件；`activities` 声明活动栏入口和点击行为；`install(shell)` 订阅外壳事件并返回清理函数。
- 能力需要调用模型时，通过注入的 `AiRequester` 发起：`chat({ messages })` 使用平台设置里当前启用的模型，`profileId` 只在界面让用户切换多条配置时才传；`resolveProfile()` 用来预检是否已有可用配置。能力不自己读设置、不解密 Key，也不提供自己的模型配置入口。
- 没有可用 AI 配置时，能力应调用 `shell.openSettings('ai')` 把用户带回平台的「AI 服务」分区。
- 视图组件只通过 `useShellService()` 开关视图/设置，不直接操作外壳 store。
- 领域状态放在能力自己的 Pinia store；不要读写别的能力的 store。
- 能力自带文案：语言包放在 `renderer/lib/locales/{zh,en}.ts`，在 `renderer/lib/i18n.ts` 里用平台的 `createTranslator` 组装自己的 `t`；平台公共键（`common.*` 等）会自动合并，但不要把能力键写进 core 的语言包。
- 外壳贡献用 `label: () => t('activity.xxx')`、`title: () => t(...)`、`closeLabel: () => t(...)` 提供函数，由能力自己解析当前语言。

## 测试

- 能力的测试与代码同目录：`tests/unit`、`tests/component`、`tests/e2e`。
- 不启动 Electron 的测试优先直接测 store、协议和纯逻辑；组件测试 mock `window.api`。
- E2E 复用 `tests/e2e/helpers.ts`，通过临时 `--user-data-dir` 启动；见 [docs/testing.md](../../docs/testing.md)。
