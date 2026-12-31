export function seedWorker(): Worker {
  return new Worker(new URL('./seed.worker.ts', import.meta.url), { type: 'module' })
}

export function payrollWorker(): Worker {
  return new Worker(new URL('./payroll.worker.ts', import.meta.url), { type: 'module' })
}

export async function runWorker<T>(create: () => Worker, payload: unknown): Promise<T | null> {
  if (typeof Worker === 'undefined') return null
  try {
    return await new Promise<T>((resolve, reject) => {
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
  } catch {
    return null
  }
}
