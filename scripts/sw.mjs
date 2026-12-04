import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFile, stat, writeFile } from 'node:fs/promises'
import { build } from 'vite'

const file = 'dist/index.html'
const html = await readFile(file, 'utf8')
let commit = 'dev'
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
} catch { /* mesmo fallback do rodapé ao compilar sem checkout */ }
const hash = createHash('sha256').update(html).digest('hex').slice(0, 10)
const version = `${commit}-${hash}`
const builtAt = (await stat(file)).mtime.toISOString()
const shell = html.replace('IDIOMAS_BUILD_TIMESTAMP', builtAt)
await writeFile(file, shell.replace('</head>', `  <meta name="idiomas-build" content="${version}">\n</head>`))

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
