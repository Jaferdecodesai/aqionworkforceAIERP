import lockup from './logo-lockup-traced.svg?raw'
import mark from './logo-mark.svg?raw'

type LogoProps = {
  variant?: 'lockup' | 'mark'
  theme?: 'light' | 'obsidian'
  className?: string
  title?: string
}

function themed(svg: string, theme: 'light' | 'obsidian', uid: string): string {
  let out = svg
    .replace(/\swidth="[^"]*"/, '')
    .replace(/\sheight="[^"]*"/, '')
    .replace(/id="emblemGrad"/g, `id="emblemGrad-${uid}"`)
    .replace(/url\(#emblemGrad\)/g, `url(#emblemGrad-${uid})`)
  if (theme === 'obsidian') {
    out = out
      .replace(/fill="#0D1523"/g, 'fill="#F4F6FC"')
      .replace(/fill="#077356"/g, 'fill="#34D399"')
      .replace(/fill="#445166"/g, 'fill="#A9B4CC"')
  }
  return out
}

export function Logo({ variant = 'lockup', theme = 'light', className, title = 'AqionWorkforce Enterprise ERP' }: LogoProps) {
  const uid = `${variant}-${theme}`
  const svg = themed(variant === 'mark' ? mark : lockup, theme, uid)
  return (
    <span
      className={className}
      role="img"
      aria-label={title}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  )
}
