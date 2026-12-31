import Dexie, { type Table } from 'dexie'
import { WorkforceStore, type PersistPort } from './store'
import type { SeedSnapshot } from './schema'
import { SCHEMA_VERSION } from './schema'

interface MetaRow {
  key: string
  value: string
}

interface BlobRow {
  key: string
  snapshot: SeedSnapshot
}

class AqionDb extends Dexie {
  meta!: Table<MetaRow, string>
  blobs!: Table<BlobRow, string>

  constructor() {
    super('aqionworkforce-erp')
    this.version(SCHEMA_VERSION).stores({
      meta: 'key',
      blobs: 'key',
    })
  }
}

class DexiePort implements PersistPort {
  private db = new AqionDb()

  async load(): Promise<{ version: number; snapshot: SeedSnapshot } | null> {
    const versionRow = await this.db.meta.get('seed_version')
    const blob = await this.db.blobs.get('snapshot')
    if (!versionRow || !blob) return null
    return { version: Number(versionRow.value), snapshot: blob.snapshot }
  }

  async save(snapshot: SeedSnapshot, version: number): Promise<void> {
    await this.db.transaction('rw', this.db.meta, this.db.blobs, async () => {
      await this.db.blobs.put({ key: 'snapshot', snapshot })
      await this.db.meta.put({ key: 'seed_version', value: String(version) })
    })
  }

  async clear(): Promise<void> {
    await this.db.transaction('rw', this.db.meta, this.db.blobs, async () => {
      await this.db.blobs.clear()
      await this.db.meta.clear()
    })
  }
}

export function createIndexedDbRepo(): WorkforceStore {
  return new WorkforceStore(new DexiePort())
}

export function createMemoryRepo(): WorkforceStore {
  return new WorkforceStore(null)
}
