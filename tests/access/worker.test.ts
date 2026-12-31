import { describe, expect, it, vi } from 'vitest'
import { runWorker } from '../../src/workers/runWorker'

describe('worker path', () => {
  it('surfaces a fallback instead of hiding a missing Worker API', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const original = globalThis.Worker
    // @ts-expect-error test removes the Worker constructor
    delete globalThis.Worker
    const outcome = await runWorker(() => { throw new Error('should not construct') }, {})
    globalThis.Worker = original
    expect(outcome.usedWorker).toBe(false)
    expect(outcome.fallbackReason).toMatch(/Worker/)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('returns the worker result when a Worker responds', async () => {
    const original = globalThis.Worker
    class FakeWorker {
      onmessage: ((event: MessageEvent) => void) | null = null
      onerror: (() => void) | null = null
      postMessage() {
        queueMicrotask(() => this.onmessage?.({ data: { ok: true } } as MessageEvent))
      }
      terminate() {}
    }
    globalThis.Worker = FakeWorker as unknown as typeof Worker
    const outcome = await runWorker<{ ok: boolean }>(() => new FakeWorker() as unknown as Worker, { ping: true })
    globalThis.Worker = original
    expect(outcome.usedWorker).toBe(true)
    expect(outcome.result).toEqual({ ok: true })
    expect(outcome.fallbackReason).toBeNull()
  })
})
