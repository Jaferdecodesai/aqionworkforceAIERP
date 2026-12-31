import { useEffect, useState } from 'react'

export const MOBILE_LAYOUT_QUERY = '(max-width: 767px), ((hover: none) and (pointer: coarse) and (max-width: 1024px))'

export function useMobileLayout(): boolean {
  const [mobile, setMobile] = useState(() => typeof window !== 'undefined' && window.matchMedia(MOBILE_LAYOUT_QUERY).matches)
  useEffect(() => {
    const media = window.matchMedia(MOBILE_LAYOUT_QUERY)
    const sync = () => setMobile(media.matches)
    sync()
    media.addEventListener('change', sync)
    return () => media.removeEventListener('change', sync)
  }, [])
  return mobile
}
