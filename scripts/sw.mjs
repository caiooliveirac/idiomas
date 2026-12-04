import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const file = 'dist/index.html'
const html = await readFile(file, 'utf8')
const commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim()
const hash = createHash('sha256').update(html).digest('hex').slice(0, 10)
const version = `${commit}-${hash}`
await writeFile(file, html.replace('</head>', `  <meta name="idiomas-build" content="${version}">\n</head>`))

await build({
  configFile: false,
  publicDir: false,
  define: { __SW_VERSION__: JSON.stringify(version) },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: { entry: 'src/sw/sw.ts', name: 'IdiomasWorker', formats: ['iife'], fileName: () => 'sw.js' },
  },
})
