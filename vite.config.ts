import { execSync } from 'node:child_process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// Versão no ar (D-86): commit curto (+ se a árvore está suja) e instante do build em ISO UTC.
// Sem git (tarball, CI sem checkout) o commit vira 'dev' e o build segue.
function git(cmd: string): string | null {
  try { return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim() } catch { return null }
}
const sha = git('rev-parse --short HEAD')
const commit = sha ? sha + (git('status --porcelain --untracked-files=no') ? '+' : '') : 'dev'

export default defineConfig({
  plugins: [react(), tailwindcss(), viteSingleFile()],
  define: {
    __BUILD_COMMIT__: JSON.stringify(commit),
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, cssCodeSplit: false },
})
