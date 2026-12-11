// Packs the hello-world plugin into dist/hello-world.byom-plugin (a zip with manifest.json at the root).
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const here = dirname(fileURLToPath(import.meta.url))
const outDir = join(here, 'dist')
const outFile = join(outDir, 'hello-world.byom-plugin')

function collectFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    if (name === 'dist' || name === 'build.mjs') return []
    return statSync(full).isDirectory() ? collectFiles(full) : [full]
  })
}

const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'))
const rendererRel = manifest.entry.renderer
if (!rendererRel || rendererRel.startsWith('/') || rendererRel.split('/').includes('..')) {
  throw new Error(`entry.renderer must be a relative path inside the bundle: ${rendererRel}`)
}

const archive = {}
for (const file of collectFiles(here)) {
  const rel = relative(here, file).split(sep).join('/')
  archive[rel] = new Uint8Array(readFileSync(file))
}

if (!archive[rendererRel]) throw new Error(`Renderer missing from bundle: ${rendererRel}`)

mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, zipSync(archive, { level: 9 }))
console.log(`Built ${relative(process.cwd(), outFile)} (${Object.keys(archive).length} files)`)
