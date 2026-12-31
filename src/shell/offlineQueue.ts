export interface OfflineItem {
  id: string
  kind: 'dsr' | 'muster'
  payload: Record<string, string>
  at: string
}

const KEY = 'aqion-offline-queue'

export function readOfflineQueue(): OfflineItem[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? JSON.parse(raw) as OfflineItem[] : []
  } catch {
    return []
  }
}

export function writeOfflineQueue(items: OfflineItem[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    /* private mode */
  }
}

export function enqueueOffline(item: Omit<OfflineItem, 'id' | 'at'>): OfflineItem[] {
  const next = [...readOfflineQueue(), { ...item, id: `OFF-${Date.now()}`, at: new Date().toISOString() }]
  writeOfflineQueue(next)
  return next
}

export function clearOfflineQueue() {
  writeOfflineQueue([])
}
