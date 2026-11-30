---
paths:
  - 'src/core/renderer/lib/locales/*.ts'
  - 'src/capabilities/*/renderer/lib/locales/*.ts'
---

# 中英文语言包必须成对同步修改

平台语言包在 `src/core/renderer/lib/locales/`，能力语言包在 `src/capabilities/<id>/renderer/lib/locales/`。每一组语言包都是同一份消息键的不同语言版本。

- core 只放平台文案（`common.*`、`settings.*`、`activity.settings`）；能力文案只放在能力自己的语言包，不要再加到 core。
- 只要修改了同一组的任意一个语言包，必须在**同一次修改**里同步更新该组其他所有语言包，不允许只改中文或只改英文。
- 新增消息键时，先在 `zh.ts` 添加（该组的唯一消息源），再补 `en.ts` 的对应译文。
- 删除、重命名消息键，或修改文案含义时，同一组语言包一起改，保持键集合完全一致。
- 插值占位符必须逐字一致：`{name}`、`{query}`、`{max}` 等参数名和数量在两种语言里相同，不能漏写或改名。
- 一个语言包里不能残留另一种语言的原文；`en.ts` 必须使用英文译文，`zh.ts` 必须使用中文文案。
- core 的 `en.ts` 用 `satisfies LocaleMessages`；能力的 `en.ts` 用 `satisfies Record<该能力 zh 的键, string>`，类型检查会兜住漏键。
- 修改完成后运行 `npm run typecheck`，并运行 `npm test` 确认界面文案相关测试通过。
