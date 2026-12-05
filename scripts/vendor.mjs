// D-93: o SDK de conversa da ElevenLabs só serve no site; fica fora do index.html e do Artifact
// (≈660 KB a mais em cada um). Vira um ESM único em dist/vendor/, que a página importa na hora de conversar.
import { build } from 'rolldown'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
await build({
  cwd: root,
  input: { elevenlabs: '@elevenlabs/client' },
  platform: 'browser',
  output: { dir: 'dist/vendor', format: 'esm', entryFileNames: '[name].js', minify: true, codeSplitting: false },
  logLevel: 'warn',
})
console.log('dist/vendor/elevenlabs.js')
