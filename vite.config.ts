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

// As duas dependências do KTX2Loader vêm do manifesto regional, via LoadingManager.
// Impede que o singlefile embuta os transcoders padrão também na página offline.
const externalBasis = {
  name: 'world-basis-external',
  enforce: 'pre' as const,
  apply: 'build' as const,
  transform(source: string, id: string) {
    if (!id.endsWith('/three/examples/jsm/loaders/KTX2Loader.js')) return
    return source.replace(/new URL\( '\.\.\/libs\/basis\/basis_transcoder\.(wasm|js)', import\.meta\.url \)\.toString\(\)/g,
      (_, extension) => `'/basis/basis_transcoder.${extension}'`)
  },
}

export default defineConfig(({ command }) => ({
  plugins: [externalBasis, react(), tailwindcss(), viteSingleFile()],
  define: {
    __BUILD_COMMIT__: JSON.stringify(commit),
    // O pós-build insere o horário depois do hash do shell (D-88).
    __BUILD_TIME__: JSON.stringify(command === 'build' ? 'IDIOMAS_BUILD_TIMESTAMP' : new Date().toISOString()),
  },
  build: { target: 'es2022', assetsInlineLimit: 100_000_000, cssCodeSplit: false },
}))
