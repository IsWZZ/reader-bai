import { libraryCapability } from '@capabilities/library/renderer'
import { translationCapability } from '@capabilities/translation/renderer'
import type { CapabilityRenderer, ShellActivity, ShellView, ViewSlot } from './types'

/**
 * 渲染进程的装配根：只有这里可以 import 具体能力。
 * 外壳组件（ActivityBar / SlotHost / SidebarFrame）只消费结果，不反向依赖能力。
 */
export const capabilities: CapabilityRenderer[] = [libraryCapability, translationCapability]

export const allViews: ShellView[] = capabilities.flatMap((capability) => capability.views)

export const allActivities: ShellActivity[] = capabilities
  .flatMap((capability) => capability.activities ?? [])
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

export const findView = (slot: ViewSlot, id: string | null): ShellView | null => {
  if (!id) return null
  return allViews.find((view) => view.slot === slot && view.id === id) ?? null
}
