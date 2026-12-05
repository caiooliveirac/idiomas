// Passos compartilhados pelos casos de estudo. Fixtures mínimas, sem IA e sem dados reais.
import assert from 'node:assert/strict'
import { dueCard, PREFIX } from './lib.mjs'

export const TEXTO = {
  titulo: 'Caderno fictício: manhã',
  paragrafos: ['Die Lampe steht am Fenster. Heute liest Mia dort ein Buch.'],
  lema: 'Lampe', alvo: 'lampe', front: 'Die **Lampe** steht am Fenster.',
}

export const DE_CARDS = [
  dueCard('portao-de-1', 'Wohnung', 'Die **Wohnung** ist hell.', 'apartamento'),
  dueCard('portao-de-2', 'Termin', 'Ich habe einen **Termin**.', 'compromisso'),
]
export const cardDocs = (lang, cards) => Object.fromEntries(cards.map(c => ['l-' + lang + '/cards/' + c.id, c]))

export async function textVisible(locator) {
  await locator.waitFor({ state: 'visible' })
  assert.ok(await locator.isVisible(), 'resultado deve estar visível')
}
export async function goTab(page, name) {
  await page.getByRole('navigation', { name: 'Seções' }).getByRole('button', { name }).click()
}

export async function showCard(page, card) {
  // A escolha explícita do formato frente/verso usa a própria UI, sem alterar a agenda.
  const varied = page.getByRole('checkbox', { name: 'formatos variados' })
  await varied.waitFor()
  if (await varied.isChecked()) await varied.uncheck()
  await textVisible(page.getByRole('button', { name: 'Virar', exact: true }))
  await textVisible(page.locator('.sent').filter({ hasText: card.front.replaceAll('**', '') }))
}
export async function reveal(page, card) {
  await showCard(page, card)
  await page.getByRole('button', { name: 'Virar', exact: true }).click()
  await textVisible(page.getByRole('button', { name: /^Bom/ }))
  if (card.pt) await textVisible(page.getByText('PT: ' + card.pt, { exact: true }))
}

export function assertImported(data) {
  const c = data.cards.find(c => c.lemma === TEXTO.lema)
  assert.ok(c, 'DADO_AUSENTE: card de Lampe em l-de')
  assert.equal(data.cards.length, 1, 'baralho importado deveria conter exatamente 1 card')
  assert.deepEqual(data.docs['l-de/cards/' + c.id], c)
  assert.equal(c.lemma, TEXTO.lema)
  assert.equal(c.word, TEXTO.alvo)
  assert.equal(c.source, TEXTO.titulo)
  assert.equal(c.front, TEXTO.front)
  assert.deepEqual(data.texts.map(t => [t.title, t.unknown]), [[TEXTO.titulo, [TEXTO.alvo]]])
  assert.equal(data.events.filter(e => e.kind === 'mark_word' && e.lang === 'de' && e.item === TEXTO.alvo && e.meta?.on === true).length, 1, 'evento de marcação ausente/duplicado')
  assert.equal(data.events.filter(e => e.kind === 'read_done' && e.lang === 'de' && e.item === data.texts[0].id && e.meta?.cards === 1).length, 1, 'evento de leitura ausente/duplicado')
  assert.equal(data.events.filter(e => e.kind === 'card_add' && e.lang === 'de' && e.item === c.id).length, 1, 'evento de criação ausente/duplicado')
  assert.equal(new Set(data.events.map(e => e.id)).size, data.events.length, 'id de evento repetido')
  assert.equal(data.global.current, 'de')
  return c
}

export async function importCard(ctx, { sabotage = false, screenshots = false } = {}) {
  const { page } = ctx
  // W20: static.mjs sem Postgres responde 503 à consulta opcional de gravação da palavra.
  // Só esta consulta da fixture é esperada; erro de script ou de outro recurso continua vermelho.
  ctx.allowConsole({
    name: 'corpus local sem Postgres (consulta opcional Lampe)',
    match: e => e.url === ctx.origin + '/api/corpus/word?lang=de&w=Lampe' &&
      e.text === 'Failed to load resource: the server responded with a status of 503 (Service Unavailable)',
  })
  await ctx.seed()
  await ctx.open('#ler')
  await page.getByLabel('Tema').selectOption('proprio')
  await page.getByLabel('Título ou fonte').fill(TEXTO.titulo)
  await page.getByPlaceholder(/^Cole aqui um texto/).fill(TEXTO.paragrafos.join('\n\n'))
  await page.getByRole('button', { name: 'Ler este texto', exact: true }).click()
  await textVisible(page.getByRole('heading', { name: TEXTO.titulo, exact: true }))
  const target = page.locator('article [data-w="Lampe"]')
  if (ctx.perfil.tamanho === 'celular') await target.tap()
  else await target.click()
  await textVisible(page.locator('article [data-w="Lampe"].on'))
  await textVisible(page.getByText(/1 marcadas/))
  await ctx.expectData('de', d => {
    const reading = d.docs['l-de/meta/current']
    assert.ok(reading, 'leitura em andamento ausente')
    assert.deepEqual(reading.marked, [TEXTO.alvo])
    assert.equal(reading.text.title, TEXTO.titulo)
    assert.deepEqual(reading.text.paragraphs, TEXTO.paragrafos)
  })
  await page.getByRole('button', { name: 'Fechar', exact: true }).click()
  if (screenshots) {
    await target.scrollIntoViewIfNeeded()
    await ctx.shot('primeira-tarefa')
  }
  await page.getByRole('button', { name: 'Concluir leitura', exact: true }).click()
  await textVisible(page.getByRole('heading', { name: 'Leitura salva' }))
  await textVisible(page.getByText(/1 cards novos/))
  await page.getByRole('button', { name: 'Ir para os cards' }).click()
  await showCard(page, { front: TEXTO.front })
  await textVisible(page.getByText('proprio · ' + TEXTO.titulo, { exact: true }))
  await textVisible(page.getByText('1 agora', { exact: true }))
  ctx.note('Tela: alvo marcado, leitura salva (1 card novo) e frase/fonte no card.')
  if (screenshots) await ctx.shot('card-com-fonte')

  if (sabotage) {
    // Intervenção deliberada APÓS observar a UI e ANTES da mesma asserção de persistência.
    // Se o portão só olhasse a tela, passaria. Não remove ou altera as asserções do caso.
    const data = await ctx.profileData('de')
    const c = data.cards.find(c => c.lemma === TEXTO.lema)
    assert.ok(c, 'Não foi possível sabotar: card já faltava antes da intervenção')
    const key = PREFIX + 'l-de/cards/' + c.id
    await page.evaluate(key => localStorage.removeItem(key), key)
    ctx.note('SABOTAGEM: removido ' + key + ' após confirmação da tela.')
  }
  const data = await ctx.expectData('de', d => { assertImported(d) })
  const c = assertImported(data)
  assert.equal(c.state, 'new')
  ctx.note('Perfil l-de: 1 card novo (Lampe), fonte e frase exatas; texto, marcação e eventos persistidos. ' +
    JSON.stringify({ id: c.id, lemma: c.lemma, source: c.source, front: c.front, eventos: data.events.map(e => e.kind) }))
  return c
}

export function reviewEvents(data) { return data.events.filter(e => e.kind === 'review') }
export function reviewCount(data) { return data.days.reduce((n, d) => n + d.reviews, 0) }

export function assertReview(data, before, grade = 3) {
  const card = data.cards.find(c => c.id === before.id)
  assert.ok(card, 'DADO_AUSENTE: card revisado ' + before.id)
  assert.deepEqual(data.docs['l-de/cards/' + card.id], card)
  assert.equal(card.lemma, before.lemma)
  assert.equal(card.source, before.source)
  assert.equal(card.front, before.front)
  assert.equal(card.reps, (before.reps || 0) + 1)
  assert.ok(card.last >= before.created && card.due > card.last && card.due > (before.due || 0), 'novo agendamento ausente')
  const reviews = reviewEvents(data).filter(e => e.item === before.id)
  assert.equal(reviews.length, 1, 'DADO_AUSENTE ou duplicado: evento review para ' + before.id)
  const e = reviews[0]
  assert.equal(e.lang, 'de')
  assert.equal(e.grade, grade)
  assert.equal(e.result, 'ok')
  assert.equal(e.rv.before.state, before.state === 'new' ? 0 : 2)
  assert.equal(e.rv.before.due, before.due)
  assert.equal(e.rv.after.due, card.due)
  assert.equal(e.rv.after.S, card.S)
  assert.equal(e.rv.after.D, card.D)
  assert.equal(e.t, card.last)
  assert.equal(e.meta.flipped, true)
  return e
}

export async function waitSw(page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15000 })
}

export const syncPanel = page => page.locator('section', { has: page.getByRole('heading', { name: 'Sincronização', exact: true }) })
export async function syncNow(page) {
  const button = syncPanel(page).getByRole('button', { name: 'Sincronizar agora', exact: true })
  await button.click()
  await button.waitFor()
}
export async function assertSynced(ctx) {
  await textVisible(syncPanel(ctx.page).getByText(/Nada esperando envio\./))
  return ctx.expectData('de', data => {
    assert.ok(data.sync?.seeded, 'estado de sync ausente ou não semeado')
    assert.deepEqual(data.sync.dirty, {}, 'fila de sync não está vazia')
  })
}

export async function offlineReview(ctx) {
  const { page, backend } = ctx
  const cards = DE_CARDS
  await ctx.seed({ docs: cardDocs('de', cards), sync: true })
  await ctx.open('#cards')
  await waitSw(page)
  // A semeadura e a rodada inicial terminam ANTES do corte; não contam como revisão.
  await goTab(page, 'Progresso')
  await syncNow(page)
  await assertSynced(ctx)
  await goTab(page, /^Cards/)
  await textVisible(page.getByText('2 agora', { exact: true }))
  assert.deepEqual(backend.events().filter(e => e.kind === 'review'), [])
  // A aplicação já está controlada pelo SW; espera pacote ativo e fontes usadas na tela.
  await page.evaluate(() => document.fonts.ready.then(() => {}))
  await page.waitForFunction(async () => !!(await caches.match('/lang/de.json', { cacheName: 'idiomas-lang-v1' })))
  await ctx.setNetwork(false)
  const beforeRequests = backend.requests
  const nav = await page.reload({ waitUntil: 'domcontentloaded' })
  assert.equal(nav.fromServiceWorker(), true, 'shell offline não veio do SW')
  await textVisible(page.getByText('2 agora', { exact: true }))
  const seen = []
  for (let i = 0; i < cards.length; i++) {
    // Não depende de empate na ordenação da fila: identifica a frase realmente presente.
    const varied = page.getByRole('checkbox', { name: 'formatos variados' })
    await varied.waitFor()
    if (await varied.isChecked()) await varied.uncheck()
    await textVisible(page.getByRole('button', { name: 'Virar', exact: true }))
    const text = await page.locator('.sent').first().innerText()
    const current = cards.find(x => text === x.front.replaceAll('**', ''))
    assert.ok(current && !seen.includes(current.id), 'card inesperado ou duplicado na fila offline: ' + text)
    seen.push(current.id)
    await reveal(page, current)
    if (seen.length === 1) await ctx.shot('resposta-offline')
    await page.getByRole('button', { name: /^Bom/ }).click()
  }
  await textVisible(page.getByText('0 agora', { exact: true }))
  await textVisible(page.getByText('Pronto.', { exact: true }))
  const data = await ctx.expectData('de', d => {
    assert.equal(reviewEvents(d).length, cards.length)
    for (const c of cards) assertReview(d, c)
    assert.equal(reviewCount(d), cards.length)
    assert.deepEqual(d.eventQueue, [])
    const dirty = d.sync?.dirty || {}
    assert.ok(Object.keys(dirty).some(p => p.startsWith('l-de/events/')), 'eventos offline não estão na fila de sync')
    for (const c of cards) assert.ok(Object.hasOwn(dirty, 'l-de/cards/' + c.id), 'card offline não está na fila de sync')
  })
  assert.equal(backend.requests, beforeRequests, 'houve rodada no backend durante o corte de rede')
  assert.deepEqual(backend.events().filter(e => e.kind === 'review'), [])
  ctx.note('Offline: shell pelo SW, 2 notas Bom, fila visível 2 → 0; 2 eventos e novos agendamentos locais, fila sync pendente, 0 revisões no backend. ' +
    JSON.stringify({ reviews: reviewEvents(data).map(e => e.id), dirty: Object.keys(data.sync.dirty) }))
  return { cards, data }
}
