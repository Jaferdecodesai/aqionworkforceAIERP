import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('../dist', import.meta.url).pathname
const hits = []

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path)
    else if (/\.(html|css|js)$/.test(name)) {
      const text = readFileSync(path, 'utf8')
      const patterns = [
        /<script[^>]+src=["']https:\/\//gi,
        /<link[^>]+href=["']https:\/\//gi,
        /@import\s+(?:url\()?["']?https:\/\//gi,
        /url\(\s*["']?https:\/\//gi,
        /(?:src|href)\s*[:=]\s*["']https:\/\/[^"']+\.(?:js|css|woff2?|ttf)/gi,
      ]
      for (const pattern of patterns) {
        const matches = text.match(pattern) ?? []
        for (const match of matches) hits.push(`${path}: ${match}`)
      }
    }
  }
}

walk(root)
if (hits.length) {
  console.error(hits.join('\n'))
  process.exit(1)
}
console.log('No external https script, font, or style URLs in dist/')
