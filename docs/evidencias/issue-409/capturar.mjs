// #409: roteiros pela UI real (mesmo método da #392), sem injetar inventário ou Run.
// Cada diário é um perfil local descartável; as definições só localizam controles e respostas.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'

const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5409'
const out = 'docs/evidencias/issue-409'
const outPai = 'docs/evidencias/issue-391'
await Promise.all([mkdir(out, { recursive: true }), mkdir(outPai, { recursive: true })])
let browser
const report = { meio: 'Chromium headless, fallback 2.5D, escala 1, sem GPU física', rotas: [], erros: [], enumeracao: [], filtros: [], isolamento: null }
const regexInicio = texto => new RegExp('^' + texto.replace(/[.*+?^$\{\}()|[\]\\]/g, '\\$&'))
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' })
const card = (page, id) => page.locator('[data-missao="' + id + '"]')
const salvo = (page, path) => page.evaluate(path => JSON.parse(localStorage.getItem('id:local/' + path) || 'null'), path)
const scrollTopo = page => page.locator('.hud-win-b').evaluate(el => el.scrollTo({ top: 0 }))

async function perfil(lang, nivel, width = 390) {
  // Um processo por perfil: libera também os caches do Chromium entre as baterias.
  browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--no-sandbox'] })
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(({ lang, nivel }) => {
    if (!localStorage.getItem('id:local/global'))
      localStorage.setItem('id:local/global', JSON.stringify({ current: lang, langs: { [lang]: { status: 'focus', level: nivel } } }))
    localStorage.setItem('l-' + lang + '/game/world-view', '2d')
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  }, { lang, nivel })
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
async function screenshot(page, path, topo = true) {
  if (topo) await scrollTopo(page)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(200)
  await page.screenshot({ path, animations: 'disabled' })
}
async function semOverflow(page) {
  const largura = await page.locator('.hud-win-b').evaluate(el => ({ scroll: el.scrollWidth, cliente: el.clientWidth }))
  assert.ok(largura.scroll <= largura.cliente + 1, 'overflow horizontal: ' + JSON.stringify(largura))
}
async function filtros(page) {
  const grupo = page.getByRole('group', { name: 'Filtrar missões por grupo' })
  for (const [nome, n] of [['Gente e conversa', 5], ['Afazeres e ofícios', 5], ['Todas', 10]]) {
    const b = grupo.getByRole('button', { name: nome, exact: true })
    await b.click()
    assert.equal(await b.getAttribute('aria-pressed'), 'true')
    assert.equal(await page.locator('[data-missao]:visible').count(), n)
    await semOverflow(page)
    if (nome === 'Gente e conversa') {
      assert.equal(await card(page, 'ms-segredo').count(), 1)
      assert.equal(await card(page, 'ms-entrega').count(), 0)
      if (page.viewportSize().width === 320) await screenshot(page, out + '/diario-filtro-320.png')
    }
    report.filtros.push({ largura: page.viewportSize().width, grupo: nome, cartoes: n })
  }
}

async function roteiro(page, id, nivel, passagens, { capturarFalha = false, capturarResultado = false } = {}) {
  const dados = await page.evaluate(async id => {
    const { storyOf, WORLD_CATALOG, MEMORIA_MUNDO } = await import('/src/lib/rpg/stories.ts')
    const { MISSOES } = await import('/src/lib/rpg/packs/missoes/index.ts')
    const s = storyOf(id, 'A0')
    const es = s.def.nos.flatMap(n => n.saidas)
    return {
      def: s.def, meta: MISSOES.find(m => m.id === id),
      lines: Object.fromEntries(es.filter(e => e.desafio).map(e => [e.id, s.lineFor(e.id)])),
      glosas: Object.fromEntries(es.flatMap(e => Object.keys(e.dar || {})).map(i => [i, WORLD_CATALOG.get(i)?.glosa])),
      memoria: Object.fromEntries(es.filter(e => e.lembra).map(e => [e.id, MEMORIA_MUNDO[e.lembra.npc][e.lembra.fato]])),
    }
  }, id)
  const edges = dados.def.nos.flatMap(n => n.saidas)
  await card(page, id).getByLabel('Estado: nova').waitFor()
  await selecionar(page, id)
  let reparou = false, falhou = false, reload = false, corrigiuResposta = false
  let desafios = 0
  const caminhoSave = 'rpg/quest-' + id
  for (const passo of passagens) {
    const e = edges.find(e => e.id === passo)
    assert.ok(e, passo)
    const btn = edges.find(x => x.id === passo.replace(/-ajuda$/, ''))
    await semOverflow(page)
    await button(page, regexInicio(btn.texto)).click()
    if (e.desafio) {
      desafios++
      const line = dados.lines[passo], v = line.nivel[nivel]
      await page.getByText(v.pergunta, { exact: true }).waitFor()
      if (e.assistida) await button(page, 'Mostrar tradução').click()
      await semOverflow(page)
      if (passo === 'ms-malentendido-rotulos-ajuda') {
        // A própria história já é um engano. Teste também o feedback de uma resposta
        // errada dentro do desafio, mantendo o Run no contratempo até acertar.
        const wrong = (v.certa + 1) % v.opcoes.length
        await button(page, regexInicio(v.opcoes[wrong])).click()
        await page.getByText(v.porque[wrong], { exact: false }).waitFor()
        assert.equal((await salvo(page, caminhoSave)).no, 'ms-malentendido-falha')
        corrigiuResposta = true
      }
      await button(page, regexInicio(v.opcoes[v.certa])).click()
      if (['ms-malentendido-rotulos-ajuda', 'ms-festa-combinar', 'ms-perdido-perguntar', 'ms-vizinho-emprestar'].includes(passo)) {
        const tamanho = page.viewportSize()
        await page.setViewportSize({ width: Math.max(tamanho.width, 390), height: 1080 })
        const nome = passo === 'ms-malentendido-rotulos-ajuda' ? 'ms-malentendido-a0-par' : passo + '-b1'
        await screenshot(page, out + '/' + nome + '.png')
        await page.setViewportSize(tamanho)
      }
      await button(page, 'Continuar').click()
    }
    await page.waitForFunction(({ path, no }) => JSON.parse(localStorage.getItem('id:local/' + path) || 'null')?.no === no, { path: caminhoSave, no: e.para })
    if (dados.meta.falhas[e.para]) {
      falhou = true
      await page.getByText('Contratempo — você pode reparar', { exact: true }).waitFor()
      await page.getByText('Como reparar:', { exact: true }).waitFor()
      await semOverflow(page)
      if (capturarFalha) await screenshot(page, outPai + '/' + id + '-falha.png')
    } else if (falhou && !reparou) {
      reparou = true
      // O reparo ocorreu pela ação narrativa, nunca por restaurar ou abandonar.
      assert.equal((await salvo(page, caminhoSave)).terminada, false)
      if (capturarFalha) {
        await page.reload({ waitUntil: 'domcontentloaded' })
        await diario(page)
        await card(page, id).getByLabel('Estado: em andamento').waitFor()
        await selecionar(page, id)
        await page.getByText(dados.def.nos.find(n => n.id === e.para).objetivo, { exact: false }).waitFor()
        assert.equal((await salvo(page, caminhoSave)).no, e.para)
        reload = true
      }
    }
  }
  await page.getByText('Missão concluída', { exact: true }).waitFor()
  const run = await salvo(page, caminhoSave), inv = await salvo(page, 'rpg/inv')
  assert.equal(run.terminada, true)
  assert.equal(run.no, edges.find(e => e.id === passagens.at(-1)).para)
  const label = dados.meta.finais[run.no]
  assert.ok(label)
  assert.equal(run.evidencias.length, desafios)
  const esperado = passagens.filter(p => edges.find(e => e.id === p).desafio).map(p => p.endsWith('-ajuda') ? 'assistida' : 'independente')
  assert.deepEqual(run.evidencias.map(e => e.tipo), esperado)
  const ult = edges.find(e => e.id === passagens.at(-1))
  // Verifica a projeção persistida E a recompensa na UI, não só o resultado do motor.
  const itens = Object.entries(ult.dar || {})
  if (itens.some(([item]) => item !== 'euro')) {
    await button(page, 'Bolsa').click()
    await button(page, 'Inventário').click()
    for (const [item, n] of itens) {
      assert.ok(inv.items[item] >= n, item)
      if (item === 'euro') continue
      assert.equal((await salvo(page, 'rpg/prov'))[item]?.quest, id)
      await page.getByText(dados.glosas[item], { exact: true }).waitFor()
    }
    if (capturarResultado && id === 'ms-segredo') {
      const tamanho = page.viewportSize()
      await page.setViewportSize({ width: 720, height: 980 })
      await page.getByText(dados.glosas['ms-segredo-raposa'], { exact: true }).scrollIntoViewIfNeeded()
      await screenshot(page, out + '/ms-segredo-bolsa.png', false)
      await page.setViewportSize(tamanho)
    }
    await button(page, 'Diário').click()
  }
  if (ult.lembra) {
    const bonds = await salvo(page, 'rpg/bonds')
    assert.ok(bonds.bonds[ult.lembra.npc]?.memoria.some(x => x.fato === ult.lembra.fato))
    await page.getByRole('button', { name: /^Pessoas/ }).click()
    await page.getByRole('heading', { name: 'Quem lembra de você' }).waitFor()
    const fala = page.getByText(dados.memoria[ult.id].pt, { exact: true })
    await fala.waitFor()
    if (capturarResultado && ['ms-segredo', 'ms-perdido', 'ms-vizinho', 'ms-festa'].includes(id)) {
      await fala.scrollIntoViewIfNeeded()
      await screenshot(page, out + '/' + run.no + '-memoria.png', false)
    }
    await button(page, 'Diário').click()
  }
  if (id === 'ms-segredo') {
    assert.equal(inv.items['ms-segredo-caixinha'], undefined)
    assert.equal(Boolean(inv.items['ms-segredo-raposa']), run.no.endsWith('-guardar'))
    const m = (await salvo(page, 'rpg/bonds')).bonds
    assert.equal(Boolean(m['ms-segredo-ida']), run.no.endsWith('-contar'))
    assert.equal(Boolean(m['ms-segredo-elke']), !run.no.endsWith('-contar'))
  }
  if (id === 'ms-vizinho' && run.no.endsWith('-emprestimo')) assert.equal(inv.items['ms-vizinho-carrinho'], undefined)
  await button(page, '← Missões de Freiburg').click()
  await card(page, id).getByLabel('Estado: concluída').waitFor()
  assert.ok((await card(page, id).innerText()).includes('Caminho concluído: ' + label))
  // Reabrir a conclusão não paga duas vezes; o caminho salvo continua visível no cartão.
  await selecionar(page, id)
  await page.getByText('Missão concluída', { exact: true }).waitFor()
  assert.deepEqual(await salvo(page, 'rpg/inv'), inv)
  await button(page, '← Missões de Freiburg').click()
  report.rotas.push({ id, nivel, largura: page.viewportSize().width, final: run.no, caminho: label, passagens, falhou, reparou, reload, corrigiuResposta, evidencias: run.evidencias.map(e => e.tipo), recompensas: ult.dar || {}, memoria: ult.lembra || null })
  console.log(id, nivel, label, 'OK')
}

// O A0 percorre as dez, inclusive os cinco contratempos da t1 com sua microcopy revisada.
const A0 = [
  ['ms-entrega', ['ms-entrega-recolher', 'ms-entrega-destino-errado', 'ms-entrega-reparar', 'ms-entrega-etiqueta-ajuda', 'ms-entrega-depositar']],
  ['ms-investigacao', ['ms-investigacao-pista-antiga', 'ms-investigacao-descartar-pista', 'ms-investigacao-testemunha-ajuda', 'ms-investigacao-contar']],
  ['ms-encomenda', ['ms-encomenda-aceitar', 'ms-encomenda-reservado', 'ms-encomenda-aceitar-recusa', 'ms-encomenda-comprar-ajuda', 'ms-encomenda-entregar-novo']],
  ['ms-troca', ['ms-troca-sem-material', 'ms-troca-oferta-ajuda', 'ms-troca-ordenar']],
  ['ms-emprego', ['ms-emprego-trocar-fichas', 'ms-emprego-reparar', 'ms-emprego-lista-ajuda', 'ms-emprego-organizar']],
  ['ms-vizinho', ['ms-vizinho-encostar', 'ms-vizinho-desobstruir', 'ms-vizinho-local-ajuda', 'ms-vizinho-levar']],
  ['ms-malentendido', ['ms-malentendido-confundir', 'ms-malentendido-rotulos-ajuda', 'ms-malentendido-mostrar']],
  ['ms-perdido', ['ms-perdido-atalho-errado', 'ms-perdido-retornar', 'ms-perdido-abrir-mapa', 'ms-perdido-plano-ajuda', 'ms-perdido-seguir']],
  ['ms-festa', ['ms-festa-som-alto', 'ms-festa-baixar', 'ms-festa-copos-ajuda', 'ms-festa-receber-dina']],
  ['ms-segredo', ['ms-segredo-recolher', 'ms-segredo-abrir-na-roda', 'ms-segredo-respeitar', 'ms-segredo-condicao-ajuda', 'ms-segredo-guardar']],
]
const B1 = [
  ['ms-vizinho', ['ms-vizinho-convidar', 'ms-vizinho-dividir']],
  ['ms-malentendido', ['ms-malentendido-confundir', 'ms-malentendido-confirmar', 'ms-malentendido-sentar']],
  ['ms-perdido', ['ms-perdido-perguntar', 'ms-perdido-acompanhar']],
  ['ms-festa', ['ms-festa-planejar', 'ms-festa-combinar', 'ms-festa-receber-milo']],
  ['ms-segredo', ['ms-segredo-recolher', 'ms-segredo-permissao', 'ms-segredo-contar']],
]
try {
  const a = await perfil('de', 'A0')
  await diario(a.page)
  await card(a.page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await filtros(a.page)
  for (const [id, passos] of A0) await roteiro(a.page, id, 'A0', passos, { capturarFalha: true, capturarResultado: id === 'ms-segredo' })
  assert.equal((await salvo(a.page, 'rpg/inv')).items.euro, 8)
  assert.equal(await a.page.getByLabel('Estado: concluída').count(), 10)
  await a.page.setViewportSize({ width: 1200, height: 1024 })
  await screenshot(a.page, out + '/diario-10-concluidas.png')
  await button(a.page, 'Gente e conversa').click()
  await screenshot(a.page, out + '/diario-gente-concluidas.png')
  await card(a.page, 'ms-segredo').scrollIntoViewIfNeeded()
  await screenshot(a.page, out + '/diario-gente-final.png', false)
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
  assert.ok(report.enumeracao.every(m => m.erros.length === 0))
  await a.context.close()
  await browser.close()

  const b = await perfil('de', 'B1', 360)
  await diario(b.page)
  await card(b.page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await filtros(b.page)
  for (const [id, passos] of B1) await roteiro(b.page, id, 'B1', passos, { capturarResultado: true })
  await b.context.close()
  await browser.close()

  const c = await perfil('de', 'B1', 320)
  await diario(c.page)
  await card(c.page, 'ms-segredo').getByLabel('Estado: nova').waitFor()
  await filtros(c.page)
  await roteiro(c.page, 'ms-vizinho', 'B1', ['ms-vizinho-buscar-carrinho', 'ms-vizinho-emprestar'])
  await roteiro(c.page, 'ms-segredo', 'B1', ['ms-segredo-recolher', 'ms-segredo-devolver'], { capturarResultado: true })
  await c.context.close()
  await browser.close()

  const fr = await perfil('fr', 'A0')
  await diario(fr.page)
  assert.equal(await fr.page.getByRole('heading', { name: 'Missões de Freiburg' }).count(), 0)
  assert.equal(await fr.page.locator('[data-missao]').count(), 0)
  report.isolamento = { fr: 'sem seção/cartões de Freiburg' }
  await fr.context.close()
  await browser.close()
  assert.deepEqual(report.erros, [])
} catch (err) {
  report.erroFatal = String(err)
  throw err
} finally {
  await browser?.close()
  await writeFile(out + '/roteiros.json', JSON.stringify(report, null, 2) + '\n')
}
