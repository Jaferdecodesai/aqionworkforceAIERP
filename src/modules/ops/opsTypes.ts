import type { Actor } from '../../db/repository'
import type { SeedSnapshot } from '../../db/schema'
import type { WorkforceStore } from '../../db/store'

export interface QueueItem {
  id: string
  title: string
  meta: string
  detail: string
  status: string
  badge?: string
  grossFils?: number
  otFils?: number
  netFils?: number
}

export type ActFn = (fn: () => Promise<void>) => Promise<void>

export interface SharedOpsProps {
  rail: string
  snap: SeedSnapshot
  selected: string
  setSelected: (v: string) => void
  filter: string
  setFilter: (v: string) => void
  actor: Actor
  repo: WorkforceStore
  act: ActFn
  locale: 'en' | 'ar'
  expanded?: boolean
  compact?: boolean
}
