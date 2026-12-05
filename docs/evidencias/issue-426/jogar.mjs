// #426: playtest no navegador (390×844, sem rede externa), duas rotas por missão.
// Execute com npm run dev -- --host 127.0.0.1 --port 5426 e:
// PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-426/jogar.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir, writeFile, copyFile } from 'node:fs/promises'
const require = createRequire((process.env.PLAYWRIGHT_ROOT || '/usr/lib/node_modules/playwright') + '/package.json')
const { chromium } = require('playwright')
const origin = process.env.SHOT_ORIGIN || 'http://127.0.0.1:5426'
const out = 'docs/evidencias/issue-426'
const out424 = 'docs/evidencias/issue-424/missoes'
await Promise.all([mkdir(out, { recursive: true }), mkdir(out424, { recursive: true })])
const report = { ambiente: 'Chromium headless, celular 390×844, fallback Cidade 2.5D, sem GPU física nem rede externa', rotas: [], erros: [], layout: [], isolamento: [] }
const button = (p, n) => p.getByRole('button', { name: n, exact: typeof n === 'string' })
const card = (p, id) => p.locator('[data-missao="' + id + '"]')
const prefix = s => new RegExp('^' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
const path = id => 'l-fr/rpg/quests/' + id
const salvo = (p, key) => p.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), key)
const deKeys = p => p.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith('id:local/l-de')).sort())
const events = (p, lang) => p.evaluate(async l => { const m = await import('/src/lib/events.ts'); await m.flushEvents(); return m.readEvents(l, 'roleplay_turn') }, lang)
const getData = (p, id) => p.evaluate(async id => {
  const { storyOf, MEMORIA_MUNDO, WORLD_CATALOG } = await import('/src/lib/rpg/stories.ts')
  const { MISSOES } = await import('/src/lib/rpg/packs/missoes/index.ts')
  const s = storyOf(id, 'A0'), edges = s.def.nos.flatMap(n => n.saidas)
  return {
    def: s.def, meta: MISSOES.find(m => m.id === id), edges,
    lines: Object.fromEntries(edges.filter(e => e.desafio).map(e => [e.id, s.lineFor(e.id)])),
    memories: Object.fromEntries(edges.filter(e => e.lembra).map(e => [e.id, MEMORIA_MUNDO[e.lembra.npc][e.lembra.fato]])),
    items: Object.fromEntries(edges.flatMap(e => Object.keys(e.dar || {})).map(k => [k, WORLD_CATALOG.get(k)?.glosa])),
  }
}, id)
async function profile(browser, nivel, lang = 'fr') {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 })
  await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort())
  await context.addInitScript(({ lang, nivel }) => {
    if (!localStorage.getItem('id:local/global')) {
      localStorage.setItem('id:local/global', JSON.stringify({ current: lang, langs: { fr: { status: 'focus', level: nivel }, de: { status: lang === 'de' ? 'focus' : 'later', level: 'B1' } } }))
      localStorage.setItem('id:local/l-de/meta/teste-426', JSON.stringify({ marcador: 'progresso de outro caderno' }))
      localStorage.setItem('id:local/l-de/rpg/npc/memoria', JSON.stringify({ v: 1, npcs: {} }))
    }
    localStorage.setItem('l-' + lang + '/game/world-view', '2d')
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 })
  }, { lang, nivel })
  const p = await context.newPage()
  p.setDefaultTimeout(20000)
  p.on('pageerror', e => report.erros.push(e.message))
  await p.goto(origin + '/#hoje', { waitUntil: 'domcontentloaded' })
  await button(p, 'Jogar').click()
  await button(p, 'Aventura').click()
  if (lang === 'de') await button(p, 'Diário').click()
  await p.getByRole('heading', { name: lang === 'fr' ? 'Missões de Saint-Claire' : 'Missões de Freiburg' }).waitFor()
  return { p, context }
}
async function layout(p, label) {
  const sizes = await p.locator('.hud-win-b').evaluate(el => ({ w: el.clientWidth, scrollW: el.scrollWidth }))
  assert.ok(sizes.scrollW <= sizes.w + 1, label + ': overflow lateral ' + JSON.stringify(sizes))
  report.layout.push({ label, ...sizes })
}
async function shot(p, file) {
  await p.locator('.hud-win-b').evaluate(el => el.scrollTo({ top: 0 }))
  await p.evaluate(() => document.fonts.ready)
  // Evitar capturar aviso transitório do TTS (headless sem vozes instaladas).
  await p.waitForFunction(() => !document.body.innerText.includes('A voz do sistema falhou'), null, { timeout: 10000 }).catch(() => {})
  await p.screenshot({ path: out + '/' + file, animations: 'disabled' })
  await copyFile(out + '/' + file, out424 + '/' + file)
}
async function enter(p, id, state = 'nova') {
  await card(p, id).getByLabel('Estado: ' + state).waitFor()
  await card(p, id).getByRole('button').click()
  await button(p, '← Missões de Saint-Claire').waitFor()
}
async function openChallenge(p, edge, line, nivel) {
  await button(p, prefix(edge.texto)).click()
  const v = line.nivel[nivel]
  await p.getByText(v.pergunta, { exact: true }).waitFor()
  return v
}
const R = {
  A0: {
    entrega: ['recolher','dois','reparar','confirmer','maos'],
    investigacao: ['estante','reparar','temoin','buscar-temoin','entregar'],
    troca: ['recolher','exigir','reparar','negocier','trocar'],
    radio: ['cancelar','reparar','lire','studio','difundir'],
    perdido: ['quai','reparar','diriger','guider'],
  },
  B1: {
    entrega: ['recolher','bon','depositar'],
    investigacao: ['ticket','buscar-ticket','depositar'],
    troca: ['recolher','prix','arrumar'],
    radio: ['lire','affiche','publicar'],
    perdido: ['plan-lire','accompagner'],
  },
}
async function play(p, nivel, slug) {
  const id = 'ms-fr-' + slug
  const data = await getData(p, id)
  const route = R[nivel][slug].map(s => id + '-' + s)
  await enter(p, id)
  let contratempo = false, reparo = false, recarregou = false, erros = 0
  const final = data.edges.find(e => e.id === route.at(-1))
  for (const edgeId of route) {
    const e = data.edges.find(x => x.id === edgeId)
    assert.ok(e, edgeId)
    if (nivel === 'B1' && slug === 'entrega' && edgeId.endsWith('-bon')) {
      // Mesmo desafio em B1, sem consultar traduções, depois volte e escolha a outra rota.
      const compare = data.edges.find(x => x.id.endsWith('-confirmer'))
      await openChallenge(p, compare, data.lines[compare.id], nivel)
      assert.equal(await p.getByText(data.lines[compare.id].nivel.B1.glosa, { exact: true }).count(), 0)
      await shot(p, 'desafio-b1.png')
      await button(p, 'Voltar').click()
    }
    if (e.desafio) {
      const l = data.lines[e.id]
      const v = await openChallenge(p, e, l, nivel)
      if (nivel === 'A0') {
        await p.getByText(v.glosa, { exact: true }).waitFor()
        if (slug === 'entrega' && edgeId.endsWith('-confirmer')) {
          await button(p, 'Pedir ajuda 1/5').click()
          await p.getByText(/Ajuda 1\/5:/).waitFor()
          await shot(p, 'desafio-a0.png')
        }
      }
      if (nivel === 'B1' && slug === 'investigacao') {
        // Erro, fechar desafio, reabrir: a tentativa não vira independente.
        await button(p, prefix(v.opcoes[(v.certa + 1) % v.opcoes.length])).click()
        await p.getByText(/Não foi isso\./).waitFor()
        await button(p, 'Voltar').click()
        await openChallenge(p, e, l, nivel)
        erros++
      }
      if (l.respostaDigitada) {
        await p.getByLabel('Sua resposta em francês').fill(v.opcoes[v.certa])
        await button(p, 'Conferir recado').click()
      } else await button(p, prefix(v.opcoes[v.certa])).click()
      await button(p, 'Continuar').click()
    } else await button(p, prefix(e.texto)).click()
    await p.waitForFunction(({ id, no }) => JSON.parse(localStorage.getItem('id:local/l-fr/rpg/quests/' + id) || 'null')?.no === no, { id, no: e.para })
    if (data.meta.falhas[e.para]) {
      contratempo = true
      await p.getByText('Contratempo — você pode reparar', { exact: true }).waitFor()
      await layout(p, id + '-falha')
      await shot(p, id + '.png')
    } else if (contratempo && !reparo) {
      reparo = true
      if (slug === 'entrega') {
        // Real reload após a recuperação. O cartão deve vir em andamento.
        await p.reload({ waitUntil: 'domcontentloaded' })
        await button(p, 'Aventura').click()
        await enter(p, id, 'em andamento')
        recarregou = true
      }
    }
  }
  const run = await salvo(p, path(id))
  assert.equal(run.terminada, true)
  assert.equal(run.no, final.para)
  assert.ok(run.evidencias.every(e => e.lingua === 'fr'))
  if (nivel === 'A0') {
    assert.ok(contratempo && reparo)
    assert.ok(run.evidencias.every(e => e.tipo === 'assistida'))
  }
  if (nivel === 'B1' && slug === 'investigacao') assert.ok(run.evidencias.some(e => e.tipo === 'assistida'))
  await p.getByText('Missão concluída', { exact: true }).waitFor()
  await p.getByText(data.meta.finais[run.no], { exact: false }).waitFor()
  const inv = await salvo(p, 'rpg/inv')
  for (const k of Object.keys(final.dar || {})) assert.equal(inv.items[k], 1, k)
  const bonds = await salvo(p, 'rpg/bonds')
  assert.ok(bonds.bonds[final.lembra.npc].memoria.some(m => m.fato === final.lembra.fato))
  await button(p, '← Missões de Saint-Claire').click()
  await card(p, id).getByLabel('Estado: concluída').waitFor()
  report.rotas.push({ nivel, id, passos: route, fim: run.no, recompensa: Object.keys(final.dar || {}), memoria: final.lembra, evidencias: run.evidencias, contratempo, reparo, recarregou, erros })
  console.log(nivel, id, run.no)
}
const browser = await chromium.launch({ headless: true, args: ['--disable-gpu', '--no-sandbox'] })
try {
  for (const nivel of ['A0','B1']) {
    const { p, context } = await profile(browser, nivel)
    const antes = await deKeys(p)
    assert.equal(await p.locator('[data-missao]').count(), 5)
    assert.equal(await p.locator('[data-missao^="ms-fr-"]').count(), 5)
    for (const slug of Object.keys(R[nivel])) await play(p, nivel, slug)
    await p.getByText('5/5 concluídas · escolha como ajudar.', { exact: true }).waitFor()
    assert.equal(await p.getByLabel('Estado: concluída').count(), 5)
    await layout(p, 'diario-' + nivel)
    if (nivel === 'B1') {
      await shot(p, 'diario-concluidas.png')
      // Os cinco estados devem caber na captura (sem composição ou montagem).
      const fifth = await card(p, 'ms-fr-perdido').boundingBox()
      const window = await p.locator('.hud-win-b').boundingBox()
      assert.ok(fifth.y + fifth.height <= window.y + window.height + 1, 'último cartão fora da área visível')
    }
    // Confere as falas de consequência pela UI real, além do documento rpg/bonds.
    await button(p, 'Pessoas ·').or(button(p, 'Pessoas')).first().click()
    await p.getByText('Quem lembra de você', { exact: true }).waitFor()
    const mem = report.rotas.filter(r => r.nivel === nivel)
    for (const r of mem) {
      const data = await getData(p, r.id)
      const frase = data.memories[r.passos.at(-1)].pt
      await p.getByText(frase, { exact: true }).waitFor()
    }
    report['memorias' + nivel] = mem.length
    if (nivel === 'B1') await shot(p, 'memorias.png')
    await button(p, 'Diário').click()
    const fr = await events(p, 'fr'), de = await events(p, 'de')
    assert.ok(fr.length >= 6)
    assert.ok(fr.every(e => e.lang === 'fr' && e.result === 'done'))
    assert.ok(fr.some(e => e.modality === 'write' && e.meta.formato === 'digitada'))
    assert.equal(de.length, 0)
    assert.deepEqual(await deKeys(p), antes)
    assert.ok(await p.evaluate(() => Object.keys(localStorage).some(k => k.startsWith('id:local/l-fr/events/'))))
    report.isolamento.push({ nivel, fr: fr.map(e => ({ item: e.item, modalidade: e.modality, tipo: e.meta.tipo, formato: e.meta.formato, tentativas: e.meta.tentativas })), eventosDe: de.length, chavesDeIntactas: true })
    await context.close()
  }
  const { p, context } = await profile(browser, 'B1', 'de')
  assert.equal(await p.locator('[data-missao]').count(), 10)
  assert.equal(await p.locator('[data-missao^="ms-fr-"]').count(), 0)
  report.alemao = { cartoes: 10, francesas: 0 }
  await context.close()
  assert.deepEqual(report.erros, [])
} finally {
  await browser.close()
  await writeFile(out + '/roteiros.json', JSON.stringify(report, null, 2) + '\n')
}
