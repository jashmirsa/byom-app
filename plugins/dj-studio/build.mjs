// Packs the DJ Studio plugin into dist/dj-studio.byom-plugin (a zip with manifest.json at the root).
// Only manifest.json and renderer/ are bundled. The Inter and Unbounded fonts are copied in from the
// workspace node_modules so the sandboxed renderer can load them without network access.
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'fflate'

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(here, '..', '..')
const outDir = join(here, 'dist')
const outFile = join(outDir, 'dj-studio.byom-plugin')

const FONT_SOURCES = {
  'renderer/fonts/inter.woff2': join(repoRoot, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
  'renderer/fonts/unbounded-700.woff2': join(repoRoot, 'node_modules/@fontsource/unbounded/files/unbounded-latin-700-normal.woff2'),
}

function collectFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name)
    return statSync(full).isDirectory() ? collectFiles(full) : [full]
  })
}

const manifest = JSON.parse(readFileSync(join(here, 'manifest.json'), 'utf8'))
const rendererRel = manifest.entry.renderer
if (!rendererRel || rendererRel.startsWith('/') || rendererRel.split('/').includes('..')) {
  throw new Error(`entry.renderer must be a relative path inside the bundle: ${rendererRel}`)
}

const archive = {
  'manifest.json': new Uint8Array(readFileSync(join(here, 'manifest.json'))),
}
for (const file of collectFiles(join(here, 'renderer'))) {
  const rel = relative(here, file).split(sep).join('/')
  archive[rel] = new Uint8Array(readFileSync(file))
}
for (const [rel, source] of Object.entries(FONT_SOURCES)) {
  archive[rel] = new Uint8Array(readFileSync(source))
}

if (!archive[rendererRel]) throw new Error(`Renderer missing from bundle: ${rendererRel}`)

mkdirSync(outDir, { recursive: true })
writeFileSync(outFile, zipSync(archive, { level: 9 }))
console.log(`Built ${relative(process.cwd(), outFile)} (${Object.keys(archive).length} files)`)
