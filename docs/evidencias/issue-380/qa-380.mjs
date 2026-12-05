// QA adversarial da revisão #380 (missão #318, r2t6).
// Verifica no app real em Chromium (sem rede externa, sem voz e sem LLM):
// 1. Duas abas concorrentes no reencontro da Lanterna (nota única FSRS, mesmo reps/diário)
//    + auditoria de vazamento no DOM inteiro (texto, atributos) e nos textos enviados ao TTS.
// 2. Compra real da caneca -> guardar Pfand -> Cards -> encontro em Pessoas com Toni Wehrle
//    em alemão puro (sem português no TTS nem no <p lang="de">) + consulta à ficha (Again).
// 3. Corrida entre duas abas: Cards (revisão direta) vs Pessoas (encontro NPC) no mesmo card
//    + isolamento de carta homógrafa em francês.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdir } from 'node:fs/promises'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
let pw
try { pw = require('playwright') } catch { pw = require('/usr/lib/node_modules/playwright') }
const { chromium } = pw

const url = process.env.APP_URL || 'http://127.0.0.1:41740'
const origin = new URL(url).origin
assert(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(url).hostname), 'Use somente servidor local.')
const outDir = process.env.EVIDENCIAS || dirname(fileURLToPath(import.meta.url))
await mkdir(outDir, { recursive: true })

const START = new Date('2026-12-05T10:30:00Z').getTime()
const DAY = 86400000
const btn = (p, name) => p.getByRole('button', { name, exact: typeof name === 'string' })
const saved = (p, key) => p.evaluate(k => JSON.parse(localStorage.getItem('id:local/' + k) || 'null'), key)
const cards = (p, lang = 'de') => p.evaluate(l => Object.keys(localStorage).filter(k => k.startsWith(`id:local/l-${l}/cards/`)).map(k => JSON.parse(localStorage.getItem(k))), lang)
const events = (p, lang = 'de') => p.evaluate(l => {
  const q = JSON.parse(localStorage.getItem('id:evq:local') || '[]')
  const chunks = Object.keys(localStorage).filter(k => k.startsWith(`id:local/l-${l}/events/`)).flatMap(k => JSON.parse(localStorage.getItem(k)).events)
  return [...new Map([...q, ...chunks].filter(e => e.lang === l).map(e => [e.id, e])).values()]
}, lang)

async function installTtsSpy(ctx) {
  await ctx.addInitScript(() => {
    window.__ttsCalls = []
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const origSpeak = window.speechSynthesis.speak?.bind(window.speechSynthesis)
      window.speechSynthesis.speak = u => {
        window.__ttsCalls.push({ text: String(u?.text || ''), lang: String(u?.lang || '') })
        if (origSpeak) try { origSpeak(u) } catch { /* sem voz no container */ }
      }
    }
  })
}

async function auditNoLeak(p, containerLocator, forbiddenRe, label) {
  const dump = await containerLocator.evaluate(el => {
    const attrs = []
    for (const node of [el, ...el.querySelectorAll('*')]) {
      for (const a of node.attributes || []) attrs.push(`${node.tagName.toLowerCase()}[${a.name}=${a.value}]`)
    }
    return {
      text: el.innerText || '',
      html: el.outerHTML || '',
      attrs: attrs.join('\n'),
      tts: window.__ttsCalls || [],
    }
  })
  assert.doesNotMatch(dump.text, forbiddenRe, `${label}: vazou no texto visível`)
  assert.doesNotMatch(dump.attrs, forbiddenRe, `${label}: vazou em atributo do DOM`)
  assert.doesNotMatch(dump.html, forbiddenRe, `${label}: vazou no outerHTML`)
  for (const call of dump.tts) {
    assert.doesNotMatch(call.text, forbiddenRe, `${label}: vazou no texto enviado ao TTS`)
  }
  return dump
}

async function snap(p, name) {
  await p.waitForTimeout(200)
  await p.screenshot({ path: join(outDir, name + '.png'), animations: 'disabled' })
  console.log('captura', name)
}

async function makeContext(browser, level = 'A1', extraInit = null) {
  const ctx = await browser.newContext({
    viewport: level === 'B1' ? { width: 1000, height: 850 } : { width: 390, height: 844 },
    deviceScaleFactor: 1, isMobile: level !== 'B1', hasTouch: level !== 'B1',
    timezoneId: 'Europe/Berlin', locale: 'pt-BR', colorScheme: 'light', reducedMotion: 'reduce',
  })
  const ttsHttp = []
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url())
    if (u.origin !== origin) return r.abort()
    if (u.pathname.startsWith('/api/tts')) ttsHttp.push(u.searchParams.get('t') || '')
    if (u.pathname.startsWith('/api/')) return r.fulfill({ status: 503, contentType: 'application/json', body: '{}' })
    return r.continue()
  })
  await installTtsSpy(ctx)
  await ctx.addInitScript(({ level, extraInit }) => {
    if (localStorage.getItem('qa380:init')) return
    localStorage.setItem('qa380:init', '1')
    localStorage.setItem('id:local/global', JSON.stringify({
      current: 'de', minutes: 60,
      langs: { de: { status: 'focus', level }, en: { status: 'later', level: 'B2' }, fr: { status: 'later', level: 'A1' } },
    }))
    localStorage.setItem('l-de/game/world-view', '2d')
    if (extraInit) {
      for (const [k, v] of Object.entries(extraInit)) localStorage.setItem(k, JSON.stringify(v))
    }
  }, { level, extraInit })
  return { ctx, ttsHttp }
}

const browser = await chromium.launch({ headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] })
try {
  // ---------- Cenário 1: Duas abas concorrentes na Lanterna + auditoria DOM/TTS ----------
  {
    const { ctx, ttsHttp } = await makeContext(browser, 'A1')
    const p1 = await ctx.newPage()
    const errs = []
    p1.on('pageerror', e => errs.push(e.message))
    await p1.clock.setFixedTime(new Date(START))
    await p1.goto(url + '/#jogar')
    await btn(p1, 'Aventura').click({ timeout: 30000 })
    await btn(p1, /^A lanterna da segunda cadeira · capítulo 1:/).click()
    await btn(p1, 'Entrar na oficina').click()
    await btn(p1, /^Aceitar a lanterna, virá-la/).click()
    await btn(p1, 'Inspecionar a lembrança na Bolsa').click()
    await p1.getByRole('heading', { name: 'die rote Laterne' }).waitFor()
    await btn(p1, 'Mostrar glossário').click()
    await p1.getByRole('checkbox', { name: /Ein Platz ist frei/ }).check()
    await btn(p1, /^Guardar na revisão/).click()
    await p1.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('id:local/l-de/cards/')))
    const cNovo = (await cards(p1))[0]
    assert.equal(cNovo.pt, 'há um lugar livre (para alguém se sentar)', 'card.pt deve guardar a glosa do termo')
    assert.equal(cNovo.de, '', 'card.de não pode receber glosa em português')
    assert.equal(cNovo.ctx.tr, 'Há um lugar livre.', 'ctx.tr preserva tradução da frase')
    assert.equal(cNovo.due, undefined)
    await btn(p1, 'Abrir Cards').click()
    await p1.waitForURL('**/#cards')
    await p1.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
    await btn(p1, 'Virar').click()
    await btn(p1, /^Fácil/).click()
    await p1.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('id:local/l-de/cards/') && JSON.parse(localStorage.getItem(k)).reps === 1))
    const c1 = (await cards(p1))[0]
    await btn(p1, 'Jogar').click()
    await btn(p1, 'Aventura').click()
    await btn(p1, /^A lanterna da segunda cadeira · capítulo 1:/).click()
    for (const acao of ['Desdobrar o recibo', 'Levar o recibo ao Antiquariat Brandt', 'Procurar a Dr. Lenz no Stadtarchiv', 'Voltar à oficina com a foto', 'Levar a lanterna para casa']) {
      await btn(p1, acao).click()
    }
    await p1.getByText('Capítulo concluído', { exact: true }).waitFor()
    // Avança dois dias jogados até depois do due.
    const t2 = START + DAY
    await p1.waitForTimeout(350)
    await p1.clock.setFixedTime(new Date(t2))
    await p1.goto(url + '/#jogar'); await p1.reload()
    await btn(p1, 'Aventura').click({ timeout: 30000 })
    const t3 = c1.due + 8 * 3600000
    await p1.waitForTimeout(350)
    await p1.clock.setFixedTime(new Date(t3))
    await p1.goto(url + '/#jogar'); await p1.reload()
    await btn(p1, 'Aventura').click({ timeout: 30000 })
    await btn(p1, /^A lanterna da segunda cadeira · capítulo 2:/).click()
    await btn(p1, 'Puxar a cadeira').click()
    const enc1 = p1.getByRole('article', { name: 'Conversa com Frau Sommer' })
    await enc1.waitFor()

    // Abre uma SEGUNDA ABA real no mesmo contexto (compartilha localStorage + Web Locks).
    const p2 = await ctx.newPage()
    p2.on('pageerror', e => errs.push(e.message))
    await p2.clock.setFixedTime(new Date(t3))
    await p2.goto(url + '/#jogar')
    await btn(p2, 'Aventura').click({ timeout: 30000 })
    await btn(p2, /^A lanterna da segunda cadeira · capítulo 2:/).click()
    const enc2 = p2.getByRole('article', { name: 'Conversa com Frau Sommer' })
    await enc2.waitFor()

    // Auditoria de vazamento antes da tentativa (texto, glosa, atributos do DOM e TTS).
    await btn(p1, 'Olhar a foto').click()
    await p1.getByText('Sommer aproxima a fotografia.', { exact: true }).waitFor()
    await snap(p1, '01-lanterna-auditoria-sem-vazamento')
    await btn(p1, 'Ouvir a Frau Sommer').click()
    await btn(p1, 'Ouvir a pista').click()
    await p1.waitForTimeout(250)
    const leakRe = /(?:Ein |Der )?Platz ist (?:noch )?frei|Ein freier Platz/i
    const dump = await auditNoLeak(p1, enc1, leakRe, 'Lanterna antes da tentativa')
    for (const t of ttsHttp) assert.doesNotMatch(t, leakRe, 'HTTP TTS vazou resposta')

    // Submete nas DUAS ABAS simultaneamente!
    await p1.getByLabel('O que você diria a Sommer? (em alemão)').fill('Ein Platz ist noch frei!')
    await p2.getByLabel('O que você diria a Sommer? (em alemão)').fill('Wir schließen um sechs.')
    await Promise.all([
      btn(p1, 'Responder à Frau Sommer').click(),
      btn(p2, 'Responder à Frau Sommer').click(),
    ])
    await p1.getByText('Registro da revisão', { exact: true }).waitFor({ timeout: 12000 })
    await p2.getByText('Registro da revisão', { exact: true }).waitFor({ timeout: 12000 })
    await p1.waitForTimeout(400)
    const cFinal = (await cards(p1))[0]
    const evs = (await events(p1)).filter(e => e.kind === 'review')
    const npcEvs = evs.filter(e => e.meta?.momento === 'lanterna-gravacao-reencontro')
    assert.equal(npcEvs.length, 1, 'Duas abas concorrentes devem emitir exatamente 1 evento review NPC')
    assert.equal(cFinal.reps, 2, 'reps deve ir de 1 para 2 (nunca 3)')
    const diaHoje = new Date(t3).toISOString().slice(0, 10)
    const diaDoc = await saved(p1, `l-de/days/${diaHoje}`)
    assert.equal(diaDoc.reviews, 1, 'diário do dia deve contabilizar 1 revisão, nunca 2')
    await p1.getByText(/A voz do sistema falhou/).waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {})
    await snap(p1, '02-duas-abas-nota-unica')
    assert.equal(errs.length, 0, 'erros JS: ' + errs.join('; '))
    console.log('OK C1 duas abas + auditoria DOM/TTS | TTS capturados:', dump.tts.length, '| reviews NPC:', npcEvs.length, '| reps:', cFinal.reps, '| day.reviews:', diaDoc.reviews)
    await ctx.close()
  }

  // ---------- Cenário 2: Compra real (Pfand) -> Toni Wehrle em alemão puro + consulta à ficha ----------
  {
    const { ctx } = await makeContext(browser, 'A1')
    const p = await ctx.newPage()
    const errs = []
    p.on('pageerror', e => errs.push(e.message))
    await p.clock.setFixedTime(new Date(START))
    await p.goto(url + '/#jogar')
    await btn(p, 'Aventura').click({ timeout: 30000 })
    // Ganha 8 euros na missão da feirante sem seeding.
    await btn(p, /^Ouvir o pedido da Frau Yilmaz/).click()
    await btn(p, 'Ver o texto').click()
    await btn(p, 'Ajuda para achar um pedaço do mapa dela').click()
    await btn(p, 'Continuar').click()
    await btn(p, /^Ajudar a Frau Yilmaz a desmontar a banca/).click()
    await btn(p, 'Ver o texto').click()
    await btn(p, '8 euros').click()
    await btn(p, 'Continuar').click()
    await btn(p, 'Bolsa').click()
    await btn(p, 'Lojas').click()
    await btn(p, /^Comprar e ficar com a caneca/).click()
    await p.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/rpg/inv') || 'null')?.items?.tasse === 1)
    assert.equal(await btn(p, /^Comprar e ficar com a caneca/).isDisabled(), true, 'Peça única bloqueia segunda compra')
    await btn(p, 'Abrir inventário').click()
    await p.locator('.inv-tile').filter({ hasText: 'die Glühweintasse' }).click()
    await p.getByRole('heading', { name: 'die Glühweintasse' }).waitFor()
    await p.locator('.inv-term').filter({ has: p.locator('b', { hasText: /^Pfand$/ }) }).locator('input').check()
    await btn(p, /^Guardar na revisão/).click()
    await p.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('id:local/l-de/cards/')))
    const cNovo = (await cards(p))[0]
    assert.equal(cNovo.lemma, 'Pfand')
    assert.equal(cNovo.pt, 'caução retornável')
    assert.equal(cNovo.de, '')
    // Primeira revisão em Cards para estabelecer vencimento real.
    await p.goto(url + '/#cards')
    await p.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
    await btn(p, 'Virar').click()
    await btn(p, /^Fácil/).click()
    await p.waitForFunction(() => Object.keys(localStorage).some(k => k.startsWith('id:local/l-de/cards/') && JSON.parse(localStorage.getItem(k)).reps === 1))
    const c1 = (await cards(p))[0]
    // Avança para sábado 19/12/2026 às 11:30 (Natal ativo e após o due de 12/12).
    const tDue = Math.max(c1.due + 8 * 3600000, new Date('2026-12-19T10:30:00Z').getTime())
    await p.clock.setFixedTime(new Date(tDue))
    await p.goto(url + '/#jogar'); await p.reload()
    await btn(p, 'Aventura').click({ timeout: 30000 })
    await btn(p, /^Pessoas/).click()
    await p.getByText('Toni Wehrle tem um pedido para você', { exact: true }).waitFor()
    const cardToni = p.getByText('Toni Wehrle tem um pedido para você', { exact: true }).locator('../../..')
    await cardToni.getByRole('button', { name: 'Ouvir o pedido' }).click()
    const enc = p.getByRole('article', { name: 'Pedido de revisão por NPC' })
    await enc.waitFor()
    await p.getByText(/A voz do sistema falhou/).waitFor({ state: 'hidden', timeout: 8000 }).catch(() => {})
    await snap(p, '03-toni-pfand-alemao-puro')
    await btn(p, 'Ouvir de novo').click()
    await p.waitForTimeout(250)
    const dump = await auditNoLeak(p, enc, /\bPfand\b/i, 'Toni Pfand antes da tentativa')
    const falaDe = await enc.locator('p[lang="de"]').first().innerText()
    assert.doesNotMatch(falaDe, /caução/i, 'Fala alemã / TTS jamais pode conter português')
    assert.match(falaDe, /Tasse oder Flasche/, 'Dica curada em alemão para Pfand deve aparecer')
    assert.match(dump.text, /Toni Wehrle lembra da sua visita/, 'Motivo usa nome do NPC, não "Ele lembra"')
    assert.match(dump.text, /05\/12\/2026/, 'Data formatada em pt-BR')

    // Agora o jogador abre a Bolsa e espia a ficha da caneca durante o pedido!
    await btn(p, 'Bolsa').click()
    await btn(p, 'Inventário').click()
    await p.locator('.inv-tile').filter({ hasText: 'die Glühweintasse' }).click()
    await p.getByRole('heading', { name: 'die Glühweintasse' }).waitFor()
    await btn(p, /^Pessoas/).click()
    await p.getByText(/Você voltou à fonte da gravação nesta conversa/).waitFor()
    await p.getByLabel('Sua resposta em alemão').fill('Pfand')
    await btn(p, 'Entregar resposta').click()
    await p.getByText('Fonte consultada', { exact: true }).waitFor()
    await p.getByText('De novo · Again', { exact: true }).waitFor()
    const [ev] = (await events(p)).filter(e => e.kind === 'review' && e.meta?.where === 'npc:toni-wehrle')
    assert.equal(ev.grade, 1)
    assert.equal(ev.meta.consultouFonte, true)
    assert.equal(ev.meta.independente, false)
    await snap(p, '04-pfand-consultou-fonte-again')
    assert.equal(errs.length, 0, 'erros JS: ' + errs.join('; '))
    console.log('OK C2 Pfand real -> Toni alemão puro + consulta à ficha = Again(1)')
    await ctx.close()
  }

  // ---------- Cenário 3: Corrida entre duas abas (Pessoas vs Cards) + isolamento FR ----------
  {
    const brot = {
      id: 'pao', lemma: 'das Brot', word: 'das Brot', front: 'Ich kenne **das Brot**.', pt: 'pão',
      domain: 'cotidiano', source: 'leitura', created: START - 10 * DAY, state: 'review',
      last: START - 5 * DAY, due: START - DAY, S: 5, D: 4, reps: 3, v: 6,
    }
    const fr = { ...brot, lemma: 'pain', word: 'pain', front: 'Je connais **le pain**.', pt: 'pão (controle FR)' }
    const { ctx } = await makeContext(browser, 'A1', {
      'id:local/l-de/cards/pao': brot,
      'id:local/l-fr/cards/pao': fr,
    })
    const tabNpc = await ctx.newPage()
    const tabCards = await ctx.newPage()
    const errs = []
    tabNpc.on('pageerror', e => errs.push(e.message))
    tabCards.on('pageerror', e => errs.push(e.message))
    await tabNpc.clock.setFixedTime(new Date(START))
    await tabCards.clock.setFixedTime(new Date(START))

    // Tab A abre encontro da Frau Hug.
    await tabNpc.goto(url + '/#jogar')
    await btn(tabNpc, 'Aventura').click({ timeout: 30000 })
    await btn(tabNpc, /^Pessoas/).click()
    await tabNpc.getByText('Frau Hug tem um pedido para você', { exact: true }).waitFor()
    await btn(tabNpc, 'Ouvir o pedido').click()
    const enc = tabNpc.getByRole('article', { name: 'Pedido de revisão por NPC' })
    await enc.waitFor()
    await auditNoLeak(tabNpc, enc, /\bBrot\b/i, 'Frau Hug Brot antes da tentativa')

    // Tab B vai direto a Cards e revisa o MESMO card.
    await tabCards.goto(url + '/#cards')
    await tabCards.getByRole('checkbox', { name: 'formatos variados' }).uncheck()
    await btn(tabCards, 'Virar').click()
    await btn(tabCards, /^Bom/).click()
    await tabCards.waitForFunction(() => JSON.parse(localStorage.getItem('id:local/l-de/cards/pao')).reps === 4)

    // Agora Tab A tenta responder no encontro já aberto!
    await tabNpc.getByLabel('Sua resposta em alemão').fill('Brot')
    await btn(tabNpc, 'Entregar resposta').click()
    await tabNpc.getByRole('heading', { name: 'Encontros de hoje' }).waitFor({ timeout: 10000 })
    const revsDe = (await events(tabNpc, 'de')).filter(e => e.kind === 'review')
    assert.equal(revsDe.length, 1, 'Apenas a revisão direta em Cards deve existir; NPC não pode duplicar')
    assert.equal(revsDe[0].src, 'cards')
    assert.equal((await saved(tabNpc, 'l-de/cards/pao')).reps, 4)
    assert.deepEqual(await saved(tabNpc, 'l-fr/cards/pao'), fr, 'Card francês homônimo intacto')
    assert.equal((await events(tabNpc, 'fr')).length, 0, 'Nenhum evento vazou para l-fr')
    await snap(tabNpc, '05-corrida-cards-npc-sem-duplicar')
    assert.equal(errs.length, 0, 'erros JS: ' + errs.join('; '))
    console.log('OK C3 corrida Cards x Pessoas em 2 abas + isolamento FR | reviews DE:', revsDe.length, '| reps:', 4)
    await ctx.close()
  }

  console.log('OK QA-380 — todos os cenários adversariais aprovados.')
} finally {
  await browser.close()
}
