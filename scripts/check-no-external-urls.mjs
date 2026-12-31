import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../dist', import.meta.url).pathname
const hits = []

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(html|css|js|svg|json)$/.test(name)) {
      const text = readFileSync(path, 'utf8')
      const matches = text.match(/https:\/\/[^"' )\s]+/g) ?? []
      for (const url of matches) {
        if (/fonts\.googleapis|fonts\.gstatic|cdn\.|google-analytics|googletagmanager/.test(url)) hits.push(`${path}: ${url}`)
      }
    }
  }
}

walk(root)
if (hits.length) {
  console.error(hits.join('\n'))
  process.exit(1)
}
console.log('No external font, CDN, or analytics URLs in dist/')
