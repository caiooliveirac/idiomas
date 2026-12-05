// W26 · Uso: npm run build; PORT=3160 node server/static.mjs
// CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
// PORTAO_EVIDENCIAS=docs/evidencias/issue-366 \
// npx --yes -p playwright-core -c 'npm run e2e:portao'
// PORTAO_CASOS=01,02 ou ids completos separados por vírgula. Sem filtro, todos.
// Ver contrato dos módulos em portao/lib.mjs. Sem dependência ou runner adicional.
import assert from 'node:assert/strict'
import { mkdir, readdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { launchBrowser, loadBuilds, runCase, VIEWPORTS, LANGS } from './portao/lib.mjs'

async function discover() {
  const dir = new URL('./portao/casos/', import.meta.url)
  const files = (await readdir(dir)).filter(f => f.endsWith('.mjs')).sort()
  const cases = []
  for (const file of files) {
    const { default: c } = await import(new URL(file, dir))
    assert.ok(c && c.id + '.mjs' === file && c.titulo && typeof c.run === 'function' &&
      Array.isArray(c.perfis) && c.perfis.length, 'Contrato inválido em ' + file)
    const profiles = new Set()
    for (const p of c.perfis) {
      assert.ok(LANGS.includes(p.lang) && Object.hasOwn(VIEWPORTS, p.tamanho) &&
        /^[a-z0-9-]+$/.test(p.modo), 'Perfil inválido em ' + file)
      const key = [p.lang, p.tamanho, p.modo].join('/')
      assert.ok(!profiles.has(key), 'Perfil duplicado em ' + file + ': ' + key)
      profiles.add(key)
    }
    cases.push(c)
  }
  const filters = (process.env.PORTAO_CASOS || '').split(',').map(s => s.trim()).filter(Boolean)
  const matches = (c, f) => c.id === f || c.id.startsWith(f + '-')
  for (const f of filters) assert.ok(cases.some(c => matches(c, f)), 'PORTAO_CASOS não encontrou: ' + f)
  const selected = filters.length ? cases.filter(c => filters.some(f => matches(c, f))) : cases
  assert.ok(selected.length, 'Nenhum caso do portão selecionado')
  if (process.env.PORTAO_SABOTAR) {
    assert.equal(process.env.PORTAO_SABOTAR, 'sem-card', 'Sabotagem desconhecida')
    assert.ok(selected.some(c => c.id === '01-importar-alvo-card'), 'Sabotagem sem o caso 01')
  }
  return selected
}

async function writeEvidence(report, dir) {
  if (!dir) return
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, 'resultado.json'), JSON.stringify(report, null, 2) + '\n')
  const table = [
    '# Matriz do portão E2E (W26)',
    '',
    `Build do site: \`${report.buildA}\`. Build B: \`${report.buildB}\` (${report.buildBSimulated ? 'simulado: mesmo bundle, outra versão' : 'build distinto'}).`,
    '',
    'Artifact simulado não é o Artifact real. Cada linha usa um perfil descartável em Chromium.',
    '',
    '| Caso | Idioma(s) | Viewport | Modo | Versão observada | Resultado | Tempo (s) |',
    '|---|---|---|---|---|---|---:|',
    ...report.results.map(r => `| ${r.id} | ${r.languages.join(' → ')} | ${r.viewport.width}×${r.viewport.height} | ${r.perfil.modo} | ${r.versions.join(' → ') || 'não abriu'} | ${r.status} | ${(r.durationMs / 1000).toFixed(1)} |`),
    '',
    `${report.green}/${report.results.length} execuções verdes; ${report.unexpectedPageErrors} exceções de página e ${report.unexpectedErrors} erros não esperados (total); ${report.expectedErrors} erros esperados registrados.`,
  ]
  await writeFile(join(dir, 'matriz.md'), table.join('\n') + '\n')
  const log = report.results.flatMap(r => {
    const label = `${r.id}/${r.perfil.lang}/${r.perfil.tamanho}/${r.perfil.modo}`
    return [
      ...r.errors.map(e => `[${label}] ${e.expected ? 'ESPERADO: ' + e.reason : 'INESPERADO'} ${e.type} ${e.url || ''} ${e.text}`),
      ...(r.failure ? [`[${label}] FALHA: ${r.failure}`] : []),
    ]
  })
  await writeFile(join(dir, 'erros.log'), [
    ...log, '', `Exceções de página não esperadas: ${report.unexpectedPageErrors}`,
    `Erros não esperados (total): ${report.unexpectedErrors}`, `Erros esperados: ${report.expectedErrors}`, '',
  ].join('\n'))
}

async function main() {
  const startedAt = new Date()
  const cases = await discover()
  const builds = await loadBuilds()
  const evidenceDir = process.env.PORTAO_EVIDENCIAS
  console.log(`Portão E2E — Build A ${builds.a.version} · B ${builds.b.version} (${builds.simulated ? 'simulado' : 'real'})`)
  const browser = await launchBrowser()
  const browserVersion = browser.version()
  const results = []
  try {
    for (const c of cases) {
      for (const p of c.perfis) {
        const label = `${c.id} [${p.lang}/${p.tamanho}/${p.modo}]`
        console.log('→ ' + label)
        const r = await runCase(browser, builds, c, p, evidenceDir)
        results.push(r)
        console.log(`${r.status === 'verde' ? 'VERDE' : 'VERMELHO'} ${label} (${(r.durationMs / 1000).toFixed(1)}s)`)
        if (r.failure) console.error(r.failure)
      }
    }
  } finally { await browser.close() }
  const errors = results.flatMap(r => r.errors)
  const report = {
    startedAt: startedAt.toISOString(), durationMs: Date.now() - +startedAt,
    buildA: builds.a.version, buildB: builds.b.version, buildBSimulated: builds.simulated, browserVersion,
    sabotage: process.env.PORTAO_SABOTAR || null, distinctCases: cases.length,
    green: results.filter(r => r.status === 'verde').length,
    unexpectedPageErrors: errors.filter(e => e.type === 'pageerror' && !e.expected).length,
    unexpectedErrors: errors.filter(e => !e.expected).length,
    expectedErrors: errors.filter(e => e.expected).length,
    results,
  }
  await writeEvidence(report, evidenceDir)
  const passed = report.green === results.length && !report.unexpectedErrors
  console.log(`${passed ? 'OK' : 'FALHA'}: ${report.green}/${results.length} execuções verdes · ${cases.length} casos · ${report.unexpectedPageErrors} exceções de página não esperadas · ${report.unexpectedErrors} erros não esperados · ${(report.durationMs / 1000).toFixed(1)}s`)
  if (!passed) process.exitCode = 1
}

main().catch(e => { console.error(e); process.exitCode = 1 })
