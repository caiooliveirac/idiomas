// E2E da Feira de Freiburg (B 17, arquivo fotográfico, relógio cuco, praça 3D/2.5D, A0 e falhas simuladas).
// Uso (após `npm run build` e `npx vite preview --host 127.0.0.1 --port 4173`):
//   npx -p playwright-core -c 'node scripts/world/feira-e2e.mjs http://127.0.0.1:4173'
//   npx -p playwright-core -c 'node scripts/world/feira-e2e.mjs http://127.0.0.1:4173 --cenario=rotas-saves-separados'
//   npx -p playwright-core -c 'node scripts/world/feira-e2e.mjs http://127.0.0.1:4173 --capturas=docs/evidencias/feira-b17'
//   npx -p playwright-core -c 'node scripts/world/feira-e2e.mjs --listar'
import { CORE_SCENARIOS } from './feira-e2e/scenarios-core.mjs'
import { RESILIENCE_SCENARIOS } from './feira-e2e/scenarios-resilience.mjs'
import {
  KnownRuntimeFailureError,
  launchBrowser,
  loadChromium,
  SkipScenarioError,
} from './feira-e2e/helpers.mjs'

const ALL_SCENARIOS = [...CORE_SCENARIOS, ...RESILIENCE_SCENARIOS]
const BY_ID = new Map(ALL_SCENARIOS.map(s => [s.id, s]))

function parseArgs(argv) {
  let url = 'http://127.0.0.1:4173'
  let captureDir = null
  let listOnly = false
  let jsonOut = false
  const selectedIds = []

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--listar' || arg === '--list') {
      listOnly = true
    } else if (arg === '--json') {
      jsonOut = true
    } else if (arg === '--praca') {
      selectedIds.push('percurso-mundo')
    } else if (arg.startsWith('--cenario=')) {
      selectedIds.push(...arg.slice('--cenario='.length).split(',').filter(Boolean))
    } else if (arg === '--cenario' && argv[i + 1]) {
      selectedIds.push(...argv[++i].split(',').filter(Boolean))
    } else if (arg.startsWith('--capturas=')) {
      captureDir = arg.slice('--capturas='.length) || null
    } else if (arg === '--capturas' && argv[i + 1]) {
      captureDir = argv[++i]
    } else if (/^https?:\/\//.test(arg)) {
      url = arg
    } else if (BY_ID.has(arg)) {
      selectedIds.push(arg)
    } else if (/^\d+$/.test(arg) && ALL_SCENARIOS.some(s => s.numero === Number(arg))) {
      selectedIds.push(ALL_SCENARIOS.find(s => s.numero === Number(arg)).id)
    } else if (arg.endsWith('.png')) {
      // Compatibilidade com chamada legada `[captura.png]`: grava no diretório indicado.
      captureDir = arg.includes('/') ? arg.slice(0, arg.lastIndexOf('/')) || '.' : '.'
    } else {
      throw new Error(`Argumento ou cenário desconhecido: ${arg}. Use --listar para ver os nomes válidos.`)
    }
  }

  for (const id of selectedIds) {
    if (!BY_ID.has(id)) {
      throw new Error(`Cenário desconhecido: ${id}. Use --listar para ver os nomes válidos.`)
    }
  }
  const uniqueIds = [...new Set(selectedIds)]
  const scenarios = uniqueIds.length ? uniqueIds.map(id => BY_ID.get(id)) : ALL_SCENARIOS
  return { url, captureDir, listOnly, jsonOut, scenarios }
}

function formatRow(r) {
  const num = String(r.numero).padStart(2, '0')
  const tag = r.status === 'passou'
    ? 'PASSOU          '
    : r.status === 'nao_verificado'
      ? 'NAO VERIFICADO  '
      : r.falhaConhecida
        ? 'FALHOU (runtime)'
        : 'FALHOU          '
  return `[${num}] ${tag} ${r.id} (${r.ms} ms) — ${r.motivo}`
}

async function main() {
  const { url, captureDir, listOnly, jsonOut, scenarios } = parseArgs(process.argv.slice(2))
  if (listOnly) {
    for (const s of ALL_SCENARIOS) {
      console.log(`${String(s.numero).padStart(2, '0')}. ${s.id} — ${s.titulo}`)
    }
    return
  }

  const chromium = loadChromium()
  const needsWebgl = scenarios.some(s => s.webgl === true || s.webgl === 'both')
  const needsNoWebgl = scenarios.some(s => s.webgl === false || s.webgl === 'both')
  let browserWebgl = null
  let browserNoWebgl = null
  const results = []

  try {
    if (needsNoWebgl) browserNoWebgl = await launchBrowser(chromium, { webgl: false })
    if (needsWebgl) browserWebgl = await launchBrowser(chromium, { webgl: true })

    for (const scenario of scenarios) {
      const t0 = Date.now()
      try {
        const browser = scenario.webgl === true ? browserWebgl : browserNoWebgl
        const detail = await scenario.run({
          browser,
          browserWebgl,
          browserNoWebgl,
          url,
          captureDir,
        })
        const row = {
          numero: scenario.numero,
          id: scenario.id,
          titulo: scenario.titulo,
          status: 'passou',
          falhaConhecida: false,
          ms: Date.now() - t0,
          motivo: detail || 'ok',
        }
        results.push(row)
        if (!jsonOut) console.log(formatRow(row))
      } catch (err) {
        const ms = Date.now() - t0
        if (err instanceof SkipScenarioError) {
          const row = {
            numero: scenario.numero,
            id: scenario.id,
            titulo: scenario.titulo,
            status: 'nao_verificado',
            falhaConhecida: false,
            ms,
            motivo: err.motivo,
          }
          results.push(row)
          if (!jsonOut) console.log(formatRow(row))
        } else if (err instanceof KnownRuntimeFailureError) {
          const row = {
            numero: scenario.numero,
            id: scenario.id,
            titulo: scenario.titulo,
            status: 'falhou',
            falhaConhecida: true,
            ms,
            motivo: err.bug.resumo,
            bug: err.bug,
          }
          results.push(row)
          if (!jsonOut) {
            console.log(formatRow(row))
            console.log(`     ID: ${err.bug.id}`)
            console.log(`     Passos: ${err.bug.passos}`)
            console.log(`     Esperado: ${err.bug.esperado}`)
            console.log(`     Observado: ${err.bug.observado}`)
          }
        } else {
          const row = {
            numero: scenario.numero,
            id: scenario.id,
            titulo: scenario.titulo,
            status: 'falhou',
            falhaConhecida: false,
            ms,
            motivo: err?.message || String(err),
          }
          results.push(row)
          if (!jsonOut) console.log(formatRow(row))
        }
      }
    }
  } finally {
    await browserWebgl?.close()
    await browserNoWebgl?.close()
  }

  const passed = results.filter(r => r.status === 'passou').length
  const failed = results.filter(r => r.status === 'falhou').length
  const known = results.filter(r => r.falhaConhecida).length
  const skipped = results.filter(r => r.status === 'nao_verificado').length

  if (jsonOut) {
    console.log(JSON.stringify({ url, passed, failed, knownRuntimeFailures: known, skipped, results }, null, 2))
  } else {
    console.log(`\nResumo: ${passed} passou, ${failed} falhou (${known} falha(s) conhecida(s) do runtime), ${skipped} não verificado.`)
    console.log('Nota: viewport automatizado em Chromium headless (WebGL por software/SwiftShader); não substitui aparelho físico, voz real, latência nem playtest humano.')
  }

  if (failed > 0) process.exitCode = 1
}

await main()
