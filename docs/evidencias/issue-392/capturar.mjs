// Reproduz o Diário real com Playwright + Vite, como scripts/world/shot_*.mjs.
// Perfis locais descartáveis, nenhum save de missão injetado. Só lemos as definições para
// localizar botões e respostas do roteiro; o avanço ocorre exclusivamente pela interface.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5392'
const out = 'docs/evidencias/issue-392'
const outPai = 'docs/evidencias/issue-391'
await Promise.all([mkdir(out, { recursive: true }), mkdir(outPai, { recursive: true })])
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] })
const report = { meio: 'Chromium headless, escala de pixels 1, sem GPU física', rotas: [], erros: [], enumeracao: [], isolamento: null }
const regexInicio = texto => new RegExp('^' + texto.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&'))
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
const card = (page, id) => page.locator('[data-missao="' + id + '"]')
const salvo = (page, path) => page.evaluate(path => JSON.parse(localStorage.getItem('id:local/' + path) || 'null'), path)

async function perfil(lang, nivel, width = 390, view = '2d') {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(({ lang, nivel, view }) => {
    if (!localStorage.getItem('id:local/global'))
      localStorage.setItem('id:local/global', JSON.stringify({ current: lang, langs: { [lang]: { status: 'focus', level: nivel } } }))
    localStorage.setItem('l-' + lang + '/game/world-view', view)
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  }, { lang, nivel, view })
  const page = await context.newPage()
  page.setDefaultTimeout(25_000)
  page.on('pageerror', e => report.erros.push(e.message))
  await page.goto(origin + '/#hoje', { waitUntil: 'domcontentloaded' })
  await button(page, 'Jogar').click()
  return { context, page }
}

async function diario(page) {
  await button(page, 'Aventura').click()
  await button(page, 'Diário').waitFor()
}
async function selecionar(page, id) {
  await card(page, id).getByRole('button').click()
  await button(page, '← Missões de Freiburg').waitFor()
}
async function screenshot(page, path) {
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(250) // assentamento da janela/animações; não altera o save
  await page.screenshot({ path, animations: 'disabled' })
}
async function semOverflow(page) {
  const largura = await page.locator('.hud-win-b').evaluate(el => ({ scroll: el.scrollWidth, cliente: el.clientWidth }))
  assert.ok(largura.scroll <= largura.cliente + 1, 'overflow horizontal no Diário: ' + JSON.stringify(largura))
}

async function roteiro(page, id, nivel, passagens, evidencias = false) {
  const dados = await page.evaluate(async id => {
    const { storyOf } = await import('/src/lib/rpg/stories.ts')
    const { MISSOES } = await import('/src/lib/rpg/packs/missoes/index.ts')
    const s = storyOf(id, 'A0')
    return { def: s.def, meta: MISSOES.find(m => m.id === id), lines: Object.fromEntries(s.def.nos.flatMap(n => n.saidas).filter(e => e.desafio).map(e => [e.id, s.lineFor(e.id)])) }
  }, id)
  const edges = dados.def.nos.flatMap(n => n.saidas)
  assert.equal(await card(page, id).getByLabel('Estado: nova').count(), 1)
  await selecionar(page, id)
  let reparou = false, falhou = false, reload = false
  const caminhoSave = 'rpg/quest-' + id
  for (const passo of passagens) {
    const e = edges.find(e => e.id === passo)
    assert.ok(e, passo)
    const btn = edges.find(x => x.id === passo.replace(/-ajuda$/, ''))
    await semOverflow(page)
    if (evidencias && dados.meta.falhas[e.para]) {
      await screenshot(page, out + '/' + id + '-escolha.png')
    }
    await button(page, regexInicio(btn.texto)).click()
    if (e.desafio) {
      const line = dados.lines[passo], v = line.nivel[nivel]
      await page.getByText(v.pergunta, { exact: true }).waitFor()
      if (e.assistida) await button(page, 'Mostrar tradução').click()
      await semOverflow(page)
      if (passo === 'ms-entrega-etiqueta-ajuda') await screenshot(page, out + '/fala-a0-ajuda.png')
      if (passo === 'ms-emprego-cliente') await screenshot(page, out + '/fala-b1.png')
      await button(page, regexInicio(v.opcoes[v.certa])).click()
      await button(page, 'Continuar').click()
    }
    await page.waitForFunction(({ path, no }) => JSON.parse(localStorage.getItem('id:local/' + path) || 'null')?.no === no, { path: caminhoSave, no: e.para })
    if (dados.meta.falhas[e.para]) {
      falhou = true
      await page.getByText('Contratempo — você pode reparar', { exact: true }).waitFor()
      await page.getByText('Como reparar:', { exact: true }).waitFor()
      await semOverflow(page)
      if (evidencias) await screenshot(page, outPai + '/' + id + '-falha.png')
    } else if (falhou && !reparou) {
      reparou = true
      // Referência: o reparo foi uma ação normal, não restaurar/abandonar. Recarrega APÓS
      // reparar, ainda no meio da missão e antes da recompensa.
      assert.equal((await salvo(page, caminhoSave)).terminada, false)
      await page.reload({ waitUntil: 'domcontentloaded' })
      await diario(page)
      await card(page, id).getByLabel('Estado: em andamento').waitFor()
      await selecionar(page, id)
      await page.getByText(dados.def.nos.find(n => n.id === e.para).objetivo, { exact: false }).waitFor()
      assert.equal((await salvo(page, caminhoSave)).no, e.para)
      reload = true
    }
  }
  await page.getByText('Missão concluída', { exact: true }).waitFor()
  const run = await salvo(page, caminhoSave), inv = await salvo(page, 'rpg/inv')
  assert.equal(run.terminada, true)
  assert.equal(run.no, edges.find(e => e.id === passagens.at(-1)).para)
  const label = dados.meta.finais[run.no]
  assert.ok(label)
  assert.ok(run.evidencias.some(e => e.tipo === (evidencias ? 'assistida' : 'independente')), id + ': tipo de evidência')
  const ult = edges.find(e => e.id === passagens.at(-1))
  for (const [item, n] of Object.entries(ult.dar || {})) {
    assert.ok(inv.items[item] >= n, item)
    if (item !== 'euro') assert.equal((await salvo(page, 'rpg/prov'))[item]?.quest, id)
  }
  if (ult.lembra) {
    const bonds = await salvo(page, 'rpg/bonds')
    assert.ok(bonds.bonds[ult.lembra.npc]?.memoria.some(x => x.fato === ult.lembra.fato))
  }
  await button(page, '← Missões de Freiburg').click()
  await card(page, id).getByLabel('Estado: concluída').waitFor()
  assert.ok((await card(page, id).innerText()).includes('Caminho concluído: ' + label))
  // Voltar à conclusão pelo cartão não paga novamente.
  await selecionar(page, id)
  await page.getByText('Missão concluída', { exact: true }).waitFor()
  assert.deepEqual(await salvo(page, 'rpg/inv'), inv)
  await button(page, '← Missões de Freiburg').click()
  const result = { id, nivel, largura: page.viewportSize().width, final: run.no, caminho: label, passagens, falhou, reparou, reload, evidencias: run.evidencias.map(e => e.tipo), recompensas: ult.dar }
  report.rotas.push(result)
  console.log(id, nivel, label, 'OK')
}

const A0 = [
  ['ms-entrega', ['ms-entrega-recolher', 'ms-entrega-destino-errado', 'ms-entrega-reparar', 'ms-entrega-etiqueta-ajuda', 'ms-entrega-depositar']],
  ['ms-investigacao', ['ms-investigacao-pista-antiga', 'ms-investigacao-descartar-pista', 'ms-investigacao-testemunha-ajuda', 'ms-investigacao-contar']],
  ['ms-encomenda', ['ms-encomenda-aceitar', 'ms-encomenda-reservado', 'ms-encomenda-aceitar-recusa', 'ms-encomenda-comprar-ajuda', 'ms-encomenda-entregar-novo']],
  ['ms-troca', ['ms-troca-sem-material', 'ms-troca-oferta-ajuda', 'ms-troca-ordenar']],
  ['ms-emprego', ['ms-emprego-trocar-fichas', 'ms-emprego-reparar', 'ms-emprego-lista-ajuda', 'ms-emprego-organizar']],
]
const B1 = [
  ['ms-entrega', ['ms-entrega-recolher', 'ms-entrega-confirmar', 'ms-entrega-em-maos']],
  ['ms-investigacao', ['ms-investigacao-suporte', 'ms-investigacao-registro', 'ms-investigacao-conferir']],
  ['ms-encomenda', ['ms-encomenda-aceitar', 'ms-encomenda-visitar-suse', 'ms-encomenda-encomendar', 'ms-encomenda-entregar-feito']],
  ['ms-troca', ['ms-troca-bobina-pegar', 'ms-troca-retalho', 'ms-troca-segunda']],
  ['ms-emprego', ['ms-emprego-cliente', 'ms-emprego-atender']],
]
try {
  const a = await perfil('de', 'A0')
  await diario(a.page)
  await card(a.page, 'ms-emprego').getByLabel('Estado: nova').waitFor()
  await semOverflow(a.page)
  await button(a.page, 'Recolher lista').click()
  await button(a.page, 'O relógio cuco').click()
  await a.page.getByRole('dialog', { name: 'O relógio cuco do Herr Brandt' }).waitFor()
  await button(a.page, 'O mapa da feirante').click()
  await button(a.page, 'Mostrar missões').click()
  await a.page.setViewportSize({ width: 1024, height: 1040 })
  await screenshot(a.page, out + '/diario-novas.png')
  await a.page.setViewportSize({ width: 390, height: 844 })
  for (const [id, passos] of A0) await roteiro(a.page, id, 'A0', passos, true)
  assert.equal((await salvo(a.page, 'rpg/inv')).items.euro, 8) // só o salário, os €4 foram usados
  await a.page.setViewportSize({ width: 1024, height: 1040 })
  await screenshot(a.page, out + '/diario-concluidas.png')
  report.enumeracao = await a.page.evaluate(async () => {
    const { MISSOES } = await import('/src/lib/rpg/packs/missoes/index.ts')
    const { storyOf, WORLD_CATALOG } = await import('/src/lib/rpg/stories.ts')
    const { enumerarCaminhos, contextos } = await import('/src/lib/rpg/packs/missoes/caminhos.ts')
    const { validate } = await import('/src/lib/rpg/validate.ts')
    return MISSOES.map(m => {
      const def = storyOf(m.id, 'A0').def
      const paths = enumerarCaminhos(def, WORLD_CATALOG)
      const v = validate(def, WORLD_CATALOG)
      return { id: m.id, estados: v.estados, erros: v.erros, contextos: contextos(def).length, caminhos: paths.length, base: paths.filter(c => !Object.keys(c.contexto).length).length, sequenciasUnicas: new Set(paths.map(c => c.passagens.join('/'))).size }
    })
  })
  await a.context.close()

  const b = await perfil('de', 'B1', 360)
  await diario(b.page)
  for (const [id, passos] of B1) await roteiro(b.page, id, 'B1', passos)
  assert.equal((await salvo(b.page, 'rpg/inv')).items.euro, 12)
  await b.context.close()

  const c = await perfil('de', 'B1', 320)
  await diario(c.page)
  await roteiro(c.page, 'ms-encomenda', 'B1', ['ms-encomenda-aceitar', 'ms-encomenda-visitar-doacoes', 'ms-encomenda-aviso', 'ms-encomenda-recolher-usado', 'ms-encomenda-entregar-usado'])
  assert.equal((await salvo(c.page, 'rpg/inv')).items.euro, 4)
  await c.context.close()

  const fr = await perfil('fr', 'A0')
  await diario(fr.page)
  assert.equal(await fr.page.getByRole('heading', { name: 'Missões de Freiburg' }).count(), 0)
  assert.equal(await fr.page.locator('[data-missao]').count(), 0)
  report.isolamento = { fr: 'sem seção/cartões de Freiburg' }
  await fr.context.close()
  assert.deepEqual(report.erros, [])
} finally {
  await browser.close()
  await writeFile(out + '/roteiros.json', JSON.stringify(report, null, 2) + '\n')
}
