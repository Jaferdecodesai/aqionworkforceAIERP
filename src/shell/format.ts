export function formatCount(value: number): string {
  return value.toLocaleString('en-AE')
}

export function routeArrow(locale: 'en' | 'ar'): string {
  return locale === 'ar' ? '←' : '→'
}

export function campName(camps: { id: string; name: string }[], campId: string | null | undefined): string {
  if (!campId) return 'Unassigned'
  return camps.find((c) => c.id === campId)?.name ?? campId
}

export function siteName(sites: { id: string; name: string }[], siteId: string | null | undefined): string {
  if (!siteId) return 'Unassigned'
  return sites.find((s) => s.id === siteId)?.name ?? siteId
}
