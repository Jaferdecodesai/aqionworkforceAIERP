import { generateSeed } from '../db/seed2500'

self.onmessage = (event: MessageEvent<{ seed?: number }>) => {
  const started = performance.now()
  const snapshot = generateSeed(event.data?.seed ?? 20261231)
  self.postMessage({ snapshot, generatedMs: performance.now() - started })
}
