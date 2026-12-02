// Converte dist/index.html (documento completo gerado pelo Vite) no formato de página do Artifact:
// só o conteúdo (title, meta, links, style, script e o corpo); o claude.ai adiciona doctype/html/head/body.
import { readFileSync, writeFileSync } from 'node:fs'
const html = readFileSync('dist/index.html', 'utf8')
const head = html.match(/<head>([\s\S]*?)<\/head>/i)[1]
  .replace(/<meta charset[^>]*>/i, '')
  .replace(/<meta name="viewport"[^>]*>/i, '')
const body = html.match(/<body>([\s\S]*?)<\/body>/i)[1]
writeFileSync('dist/artifact.html', head.trim() + '\n' + body.trim() + '\n')
console.log('dist/artifact.html', (Buffer.byteLength(head + body) / 1024).toFixed(0) + ' KB')
