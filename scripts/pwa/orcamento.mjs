// #370 / M1 — orçamento determinístico de bytes do build (sem navegador).
// Uso: node scripts/pwa/orcamento.mjs [--base caminho.json]
// A base é versionada, nunca escrita por este comando.
import { readFileSync, statSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

export const TETO_ARTIFACT = 16_000_000
export const METRICAS = ['dist/index.html', 'dist/artifact.html', 'siteInicial']

const raiz = fileURLToPath(new URL('../../', import.meta.url))
const origem = 'http://127.0.0.1'

// Espelha install() de src/sw/handlers.ts: raiz, manifest, ícones fixos e
// ícones/atalhos declarados no manifest. Não inclui sw.js, splash, packs,
// fontes externas nem mundo carregado sob demanda. Conferido no Chromium
// por medir.mjs contra as chaves efetivamente instaladas no Cache Storage.
export function arquivosShell(manifest) {
  const icons = [
    '/apple-touch-icon.png', '/icone-32.png',
    ...(manifest.icons ?? []).map(i => i.src),
    ...(manifest.shortcuts ?? []).flatMap(s => (s.icons ?? []).map(i => i.src)),
  ]
  const paths = icons.map(path => {
    if (typeof path !== 'string' || !path.trim()) throw new Error('Ícone sem src no manifest')
    const url = new URL(path, origem)
    if (url.origin !== origem || url.search || url.hash) throw new Error(`Ícone inválido para o shell: ${path}`)
    const name = decodeURIComponent(url.pathname.slice(1))
    if (name.includes('\\') || name.split('/').some(part => !part || part === '.' || part === '..')) {
      throw new Error(`Caminho inválido para o shell: ${path}`)
    }
    return name
  })
  return [...new Set(['index.html', 'manifest.webmanifest', ...paths])].sort()
}

export function medirBytes(dist = join(raiz, 'dist')) {
  const bytes = name => {
    const info = statSync(join(dist, name))
    if (!info.isFile() || info.size === 0) throw new Error(`Arquivo de build inválido: dist/${name}`)
    return info.size
  }
  const manifest = JSON.parse(readFileSync(join(dist, 'manifest.webmanifest'), 'utf8'))
  const shell = Object.fromEntries(arquivosShell(manifest).map(name => [name, bytes(name)]))
  return {
    bytes: {
      'dist/index.html': shell['index.html'],
      'dist/artifact.html': bytes('artifact.html'),
      siteInicial: Object.values(shell).reduce((sum, value) => sum + value, 0),
    },
    shell,
  }
}

const inteiroPositivo = n => Number.isSafeInteger(n) && n > 0
const preenchido = s => typeof s === 'string' && s.trim().length > 0

export function avaliarOrcamento(atual, base) {
  if (!Array.isArray(base.justificativas)) throw new Error('Base inválida: justificativas deve ser uma lista')
  for (const metrica of METRICAS) {
    if (!inteiroPositivo(base.bytes?.[metrica]) || !inteiroPositivo(atual[metrica])) {
      throw new Error(`Bytes inválidos para ${metrica}`)
    }
  }
  for (const j of base.justificativas) {
    if (!METRICAS.includes(j.metrica) || !inteiroPositivo(j.baseBytes) || !inteiroPositivo(j.bytesAprovados) ||
        !preenchido(j.motivo) || !preenchido(j.pr) || !preenchido(j.revisadoPor)) {
      throw new Error('Justificativa inválida: informe métrica, baseBytes, bytesAprovados, motivo, PR (texto) e revisadoPor')
    }
  }
  return METRICAS.map(metrica => {
    const bytes = atual[metrica], anterior = base.bytes[metrica]
    const percentual = (bytes / anterior - 1) * 100
    // A decisão é inteira, antes de arredondar o percentual exibido.
    const excesso = BigInt(bytes) * 100n > BigInt(anterior) * 105n
    const teto = metrica === 'dist/artifact.html' && bytes > TETO_ARTIFACT
    // Uma autorização é limitada à métrica e aos bytes examinados, não
    // um passe livre para esta métrica em todos os próximos PRs.
    const justificativa = excesso && base.justificativas.find(j =>
      j.metrica === metrica && j.baseBytes === anterior && j.bytesAprovados === bytes)
    return { metrica, bytes, anterior, percentual, teto, excesso, justificativa: justificativa || null,
      ok: !teto && (!excesso || !!justificativa) }
  })
}

function main() {
  const args = process.argv.slice(2)
  if (args.length && (args.length !== 2 || args[0] !== '--base')) {
    throw new Error('Uso: node scripts/pwa/orcamento.mjs [--base caminho.json]')
  }
  const base = JSON.parse(readFileSync(args[1] || new URL('./orcamento-base.json', import.meta.url), 'utf8'))
  const resultados = avaliarOrcamento(medirBytes().bytes, base)
  for (const r of resultados) {
    const delta = `${r.percentual >= 0 ? '+' : ''}${r.percentual.toFixed(3)}%`
    const mensagem = r.teto ? `excede o teto de ${TETO_ARTIFACT} bytes (sem exceção)`
      : !r.ok ? 'aumento > 5% sem justificativa revisada para estes bytes'
        : r.justificativa ? `justificado em ${r.justificativa.pr}, revisão: ${r.justificativa.revisadoPor} — ${r.justificativa.motivo}`
          : 'dentro do orçamento'
    console.log(`${r.ok ? 'OK' : 'FALHA'}: ${r.metrica}: ${r.bytes} bytes (base ${r.anterior}, ${delta}) — ${mensagem}`)
  }
  if (resultados.some(r => !r.ok)) process.exitCode = 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { main() }
  catch (error) { console.error('FALHA orçamento:', error.message); process.exitCode = 1 }
}
