import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { execSync } from 'node:child_process'

const dist = process.argv[2] ?? process.env.DIST_DIR
const outDir = process.argv[3] ?? process.env.DEPLOY_DIR
if (!dist || !outDir) {
  console.error('Usage: node scripts/package-deploy.mjs <dist-dir> <deploy-dir>')
  process.exit(1)
}
mkdirSync(outDir, { recursive: true })

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}

function walk(dir, files = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) walk(path, files)
    else if (!name.endsWith('.map')) files.push(path)
  }
  return files
}

const files = walk(dist).sort().map((path) => {
  const buf = readFileSync(path)
  const ext = path.slice(path.lastIndexOf('.'))
  return {
    path: relative(dist, path),
    size: buf.length,
    sha256: createHash('sha256').update(buf).digest('hex'),
    contentType: types[ext] ?? 'application/octet-stream',
  }
})

writeFileSync(join(outDir, 'manifest.json'), JSON.stringify({
  name: 'aqionworkforce-erp',
  generatedAt: new Date().toISOString(),
  fileCount: files.length,
  totalBytes: files.reduce((s, f) => s + f.size, 0),
  files,
}, null, 2))

execSync(`tar -C ${dist} --exclude='*.map' -czf ${outDir}/aqionworkforce-dist.tar.gz .`)
console.log(`packed ${files.length} files, ${files.reduce((s, f) => s + f.size, 0)} bytes`)
