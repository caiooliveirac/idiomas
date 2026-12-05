import assert from 'node:assert/strict'
import { allowCorpus503, firstGameFrame, openFirstTask, perfil, provePersisted } from '../lib.mjs'
import { assertReview, cardDocs, DE_CARDS, goTab, reveal, reviewCount, textVisible } from '../estudo.mjs'

async function menu(page, name) {
  await page.getByRole('button', { name: 'Menu do jogo', exact: true }).click()
  await page.getByRole('dialog', { name: 'Menu do jogo', exact: true }).getByRole('button', { name }).click()
}

async function position(page) {
  await menu(page, /^Mapa\b/)
  const marker = page.locator('.hud-map-me[aria-label="Você"]')
  await textVisible(marker)
  const pos = await marker.evaluate(el => [parseFloat(el.style.left), parseFloat(el.style.top)])
  assert.ok(pos.every(Number.isFinite))
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  return pos
}

async function lightGraphics(ctx, frame) {
  if (frame.fallback) return
  const { page } = ctx
  await menu(page, 'Ajustes')
  const button = page.getByRole('group', { name: 'Gráficos' }).getByRole('button', { name: 'Leve', exact: true })
  await button.waitFor({ state: 'visible' })
  if (await button.getAttribute('aria-pressed') !== 'true') await button.click()
  assert.equal(await button.getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').waitFor({ state: 'hidden' })
  ctx.note('Gráficos Leve pela UI (ambiente sem GPU física).')
}

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

// O tempo ativo da aba é contabilizado a cada 15 s; não é uma mudança da
// proficiência/fila. Compara todos os outros campos do dia, inclusive notas.
function study(d) {
  return { global: d.global, profile: d.profile, cards: d.cards, events: d.events, pending: d.eventQueue,
    texts: d.texts, lexicon: d.docs['l-de/meta/lexicon'], lexstate: d.docs['l-de/meta/lexstate'],
    days: d.days.map(({ sec, ...day }) => day) }
}

export default {
  id: '12-campanha-ida-e-volta',
  titulo: 'Hoje → Jogar → caderno → Jogar: primeiro quadro, local e fila preservados',
  perfis: [perfil('de', 'desktop'), perfil('de', 'celular')],
  async run(ctx) {
    const { page } = ctx
    // SwiftShader pode atrasar operações de UI enquanto desenha a cidade.
    page.setDefaultTimeout(60000)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    for (const path of ['/world/hd/manifest.json', '/world/hd/people/parts/manifest.json']) {
      ctx.allowConsole({
        name: 'HD opcional ausente no checkout local: ' + path,
        match: e => e.url === ctx.origin + path &&
          e.text === 'Failed to load resource: the server responded with a status of 404 (Not Found)',
      })
    }
    allowCorpus503(ctx, [
      '/api/corpus/sentences?lang=de&lemma=Wohnung&audio=1&maxWords=14&limit=24',
      '/api/corpus/sentences?lang=de&lemma=Termin&audio=1&maxWords=14&limit=24',
      '/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=24',
    ])
    // Mesmo perfil gráfico leve do roteiro #122 para software rendering.
    await ctx.context.addInitScript(() => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 }))
    const cards = DE_CARDS
    await ctx.seed({ docs: cardDocs('de', cards) })
    await ctx.open('#hoje')
    await openFirstTask(ctx, 'Revisar cards (FSRS)')
    await textVisible(page.getByText('2 agora', { exact: true }))
    const varied = page.getByRole('checkbox', { name: 'formatos variados' })
    if (await varied.isChecked()) await varied.uncheck()
    await textVisible(page.getByRole('button', { name: 'Virar', exact: true }))
    const sentence = await page.locator('.sent').innerText()
    const reviewed = cards.find(c => c.front.replaceAll('**', '') === sentence)
    assert.ok(reviewed, 'Card fora da fixture')
    await reveal(page, reviewed)
    await page.getByRole('button', { name: /^Bom/ }).click()
    await textVisible(page.getByText('1 agora', { exact: true }))
    const before = await ctx.expectData('de', d => {
      assertReview(d, reviewed)
      assert.equal(d.cards.length, 2)
      assert.equal(d.events.filter(e => e.kind === 'review').length, 1)
      assert.equal(reviewCount(d), 1)
      assert.ok(d.profile)
      assert.deepEqual(d.eventQueue, [])
    })
    await goTab(page, 'Hoje')
    await textVisible(page.getByRole('heading', { name: /^Hoje:/ }))
    const play = () => page.getByRole('banner').getByRole('button', { name: 'Jogar', exact: true }).click()
    await play()
    await page.waitForURL(/#jogar$/)
    const first = await firstGameFrame(ctx)
    await lightGraphics(ctx, first)
    let local = first.fallback ? null : await position(page)
    // Sonda adicional de retomada após deslocamento: não mascara o defeito de
    // posição da cidade legada com uma comparação apenas do nome do mapa.
    if (process.env.PORTAO_T2_POSICAO === 'movida') {
      assert.ok(local, 'Sonda de coordenadas exige o modo 3D')
      await page.keyboard.down('ArrowUp')
      await page.waitForTimeout(2200)
      await page.keyboard.up('ArrowUp')
      await page.waitForTimeout(500)
      const moved = await position(page)
      assert.ok(dist(local, moved) > 2, 'Sonda não conseguiu deslocar personagem')
      ctx.note('Sonda deslocamento: ' + JSON.stringify({ inicial: local, movida: moved }))
      local = moved
    }
    await ctx.shot('jogo')
    await menu(page, 'Meu caderno')
    await page.waitForURL(/#hoje$/)
    await textVisible(page.getByRole('heading', { name: /^Hoje:/ }))
    await goTab(page, /^Cards/)
    await textVisible(page.getByText('1 agora', { exact: true }))
    await textVisible(page.getByText('hoje 1', { exact: false }))
    const check = d => {
      assert.equal(d.cards.length, 2, 'DADO_AUSENTE: card na ida/volta da Campanha')
      assert.deepEqual(study(d), study(before), 'Perfil/agenda/eventos mudaram na ida e volta')
    }
    await provePersisted(ctx, 'de', check, () => 'l-de/cards/' + cards.find(c => c.id !== reviewed.id).id)
    await goTab(page, 'Hoje')
    await play()
    const second = await firstGameFrame(ctx)
    await lightGraphics(ctx, second)
    assert.deepEqual(second, first, 'Local/vista da cidade mudou na reentrada')
    if (local) {
      const after = await position(page)
      ctx.note('Posição no mapa antes/depois: ' + JSON.stringify({ antes: local, depois: after }))
      assert.ok(dist(local, after) < 1, 'Local não conservado no mapa ao voltar ao jogo')
    }
    await ctx.shot('jogo-retorno')
    await menu(page, 'Meu caderno')
    await page.waitForURL(/#hoje$/)
    await textVisible(page.getByRole('heading', { name: /^Hoje:/ }))
    check(await ctx.profileData('de'))
    ctx.note('Fila 1 → 1, nota anterior, agendamento, perfil e eventos preservados; ' +
      (first.fallback ? 'mesma cidade 2.5D' : 'mesma cidade e marcador no mapa na reentrada') + '.')
  },
}
