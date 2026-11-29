import { describe, expect, it, vi } from 'vitest'
import { emitShellEvent, onShellEvent } from '@renderer/shell/events'

describe('shell events', () => {
  it('delivers payloads to every subscriber of the same event', () => {
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = onShellEvent('selection-changed', first)
    const offSecond = onShellEvent('selection-changed', second)

    emitShellEvent('selection-changed', { text: 'attention', page: 3 })

    expect(first).toHaveBeenCalledWith({ text: 'attention', page: 3 })
    expect(second).toHaveBeenCalledWith({ text: 'attention', page: 3 })
    offFirst()
    offSecond()
  })

  it('removes only the listener that unsubscribed', () => {
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = onShellEvent('paper-changed', first)
    const offSecond = onShellEvent('paper-changed', second)

    offFirst()
    emitShellEvent('paper-changed', 'paper-1')

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledWith('paper-1')
    offSecond()
  })

  it('keeps different event types isolated', () => {
    const onSelection = vi.fn()
    const offSelection = onShellEvent('selection-changed', onSelection)

    emitShellEvent('paper-changed', null)

    expect(onSelection).not.toHaveBeenCalled()
    offSelection()
  })

  it('emitting without subscribers is a no-op', () => {
    expect(() => emitShellEvent('paper-changed', null)).not.toThrow()
  })
})
