import { readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const allowed = new Set(['MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', 'Apache-2.0', 'OFL-1.1', '0BSD', 'CC0-1.0', 'Unlicense'])
const failures = []

for (const name of Object.keys(pkg.dependencies ?? {})) {
  const manifestPath = join(root, 'node_modules', name, 'package.json')
  if (!existsSync(manifestPath)) {
    failures.push(`${name}: package not installed`)
    continue
  }
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  const license = String(manifest.license ?? manifest.licenses?.[0]?.type ?? '')
  const licenseFile = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'OFL.txt'].some((file) => existsSync(join(root, 'node_modules', name, file)))
  if (!allowed.has(license)) failures.push(`${name}: license ${license || 'missing'}`)
  else if (!licenseFile && !license) failures.push(`${name}: no license file`)
}

if (failures.length) {
  console.error(failures.join('\n'))
  process.exit(1)
}
console.log(`Checked ${Object.keys(pkg.dependencies ?? {}).length} runtime licenses`)
