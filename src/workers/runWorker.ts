export interface WorkerOutcome<T> {
  result: T | null
  usedWorker: boolean
  fallbackReason: string | null
}

export function seedWorker(): Worker {
  return new Worker(new URL('./seed.worker.ts', import.meta.url), { type: 'module' })
}

export function payrollWorker(): Worker {
  return new Worker(new URL('./payroll.worker.ts', import.meta.url), { type: 'module' })
}

export async function runWorker<T>(create: () => Worker, payload: unknown): Promise<WorkerOutcome<T>> {
  if (typeof Worker === 'undefined') {
    const fallbackReason = 'Worker API unavailable; calculation stayed off the worker path'
    console.warn(fallbackReason)
    return { result: null, usedWorker: false, fallbackReason }
  }
  try {
    const result = await new Promise<T>((resolve, reject) => {
      const worker = create()
      const timer = setTimeout(() => {
        worker.terminate()
        reject(new Error('Worker timed out'))
      }, 8000)
      worker.onmessage = (event: MessageEvent<T>) => {
        clearTimeout(timer)
        worker.terminate()
        resolve(event.data)
      }
      worker.onerror = () => {
        clearTimeout(timer)
        worker.terminate()
        reject(new Error('Worker failed'))
      }
      worker.postMessage(payload)
    })
    return { result, usedWorker: true, fallbackReason: null }
  } catch (err) {
    const fallbackReason = err instanceof Error ? err.message : 'Worker failed'
    console.warn(`Worker fallback: ${fallbackReason}`)
    return { result: null, usedWorker: false, fallbackReason }
  }
}
