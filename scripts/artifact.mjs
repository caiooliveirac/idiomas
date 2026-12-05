// Converte dist/index.html (documento completo gerado pelo Vite) no formato de página do Artifact:
// só o conteúdo (title, meta, links, style, script e o corpo); o claude.ai adiciona doctype/html/head/body.
import { readFileSync, writeFileSync } from 'node:fs'
const html = readFileSync('dist/index.html', 'utf8')
const head = html.match(/<head>([\s\S]*?)<\/head>/i)[1]
  .replace(/<link\s+[^>]*rel=["'](?:manifest|apple-touch-startup-image)["'][^>]*>/gi, '')
  .replace(/<meta name="idiomas-build"[^>]*>/i, '')
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '')
const body = html.match(/<body>([\s\S]*?)<\/body>/i)[1]
// W21 (D-85): o Artifact recusa .glb como arquivo extra; o kit 3D vai embutido em base64 só nesta página.
// O site (dist/index.html) continua buscando /world/kit/*.glb.
const kit = JSON.parse(readFileSync('src/lib/world/kit.json', 'utf8'))
const emb = Object.fromEntries(kit.map(k => [k.id, readFileSync('public/' + k.file).toString('base64')]))
const kitTag = `<script>window.__IDIOMAS_KIT=${JSON.stringify(emb)}</script>`
writeFileSync('dist/artifact.html', head.trim() + '\n' + kitTag + '\n' + body.trim() + '\n')
console.log('dist/artifact.html', (Buffer.byteLength(head + kitTag + body) / 1024).toFixed(0) + ' KB')

// O arquivo de revisão abre direto no navegador, inclusive sem o site que hospeda os assets.
if (process.argv[2] === '--standalone') {
  const localHead = head.replace(/<link\s+[^>]*\brel=["'](?:icon|apple-touch-icon|preconnect)["'][^>]*>/gi, '')
    .replace(/<link\s+[^>]*href=["']https:\/\/fonts\.googleapis\.com[^>]*>/gi, '')
  const viewport = '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">'
  writeFileSync(process.argv[3], `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${viewport}
${localHead}</head><body>${kitTag}
${body}</body></html>\n`)
}
