/** 能力之间的跨边界通信；不要用 import store 互相拿状态 */
export interface ShellEvents {
  'selection-changed': { text: string; page: number }
  'paper-changed': string | null
}

type Handler = (payload: unknown) => void

const listeners = new Map<keyof ShellEvents, Set<Handler>>()

export const emitShellEvent = <K extends keyof ShellEvents>(
  type: K,
  payload: ShellEvents[K]
): void => {
  listeners.get(type)?.forEach((handler) => handler(payload))
}

/** 订阅外壳事件，返回只移除自己监听的取消函数 */
export const onShellEvent = <K extends keyof ShellEvents>(
  type: K,
  handler: (payload: ShellEvents[K]) => void
): (() => void) => {
  let set = listeners.get(type)
  if (!set) {
    set = new Set()
    listeners.set(type, set)
  }
  const wrapped = handler as Handler
  set.add(wrapped)
  return () => {
    set.delete(wrapped)
  }
}
