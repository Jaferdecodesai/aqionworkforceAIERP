import type { SeedSnapshot } from './schema'

export interface SearchHit {
  id: string
  label: string
  route: string
  keys: string[]
}

function expandKeys(raw: string[]): string[] {
  const out: string[] = []
  for (const item of raw) {
    const lower = item.toLowerCase()
    if (!lower) continue
    out.push(lower)
    if (lower.includes(' ')) {
      for (const part of lower.split(/\s+/)) {
        if (part && part !== lower) out.push(part)
      }
    }
  }
  return out
}

export function buildSearchIndex(snapshot: SeedSnapshot): SearchHit[] {
  const hits: SearchHit[] = []
  for (const e of snapshot.employees) {
    hits.push({
      id: e.id,
      label: `${e.name_en} · ${e.id}`,
      route: `/workforce/directory/${e.id}`,
      keys: expandKeys([e.id, e.name_en, e.name_ar, e.mohre_person_id, e.trade]),
    })
  }
  for (const c of snapshot.camps) {
    hits.push({
      id: c.id,
      label: c.name,
      route: `/camps/allocation/${c.id}`,
      keys: expandKeys([c.id, c.name, c.emirate, ...(c.id === 'CAMP-A' ? ['sonapur'] : [])]),
    })
  }
  for (const s of snapshot.sites) {
    hits.push({ id: s.id, label: s.name, route: `/camps/sites/${s.id}`, keys: expandKeys([s.id, s.name]) })
  }
  for (const p of snapshot.pdcs) {
    hits.push({ id: p.id, label: `${p.id} · ${p.party}`, route: `/finance/pdc/${p.id}`, keys: expandKeys([p.id, p.party, 'pdc']) })
  }
  return hits
}

export function searchIndex(index: SearchHit[], query: string, limit = 12): SearchHit[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  const out: SearchHit[] = []
  for (const hit of index) {
    const keys = hit.keys
    for (let i = 0; i < keys.length; i++) {
      if (keys[i]!.startsWith(q)) {
        out.push(hit)
        if (out.length >= limit) return out
        break
      }
    }
  }
  return out
}
