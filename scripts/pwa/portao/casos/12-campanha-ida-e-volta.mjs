import assert from 'node:assert/strict'
import { allowCorpus503, firstGameFrame, openFirstTask, perfil, provePersisted } from '../lib.mjs'
import { assertReview, cardDocs, DE_CARDS, goTab, reveal, reviewCount, textVisible } from '../estudo.mjs'

async function activate(ctx, button) {
  await textVisible(button)
  if (ctx.perfil.tamanho === 'desktop') await button.press('Enter')
  else await button.tap()
}

async function menu(ctx, name) {
  const { page } = ctx
  if (ctx.perfil.tamanho === 'desktop') await page.keyboard.press('Escape')
  else await page.getByRole('button', { name: 'Menu do jogo', exact: true }).tap()
  await activate(ctx, page.getByRole('dialog', { name: 'Menu do jogo', exact: true }).getByRole('button', { name }))
}

async function closeDialog(ctx) {
  if (ctx.perfil.tamanho === 'desktop') await ctx.page.keyboard.press('Escape')
  else await ctx.page.getByRole('dialog').getByRole('button', { name: /Fechar/ }).tap()
  await ctx.page.getByRole('dialog').waitFor({ state: 'hidden' })
}

async function position(ctx) {
  const { page } = ctx
  if (ctx.perfil.tamanho === 'desktop') await page.keyboard.press('m')
  else await menu(ctx, /^Mapa\b/)
  const marker = page.locator('.hud-map-me[aria-label="Você"]')
  await textVisible(marker)
  // Normaliza pelo retângulo da praça (26×22 unidades do MapWin). O
  // ResizeObserver pode mudar a escala do mapa sem mover o personagem.
  const pos = await marker.evaluate(el => {
    const plaza = el.parentElement.querySelector('.hud-map-plaza')
    const n = (e, property) => parseFloat(e.style[property])
    return [
      26 * (n(el, 'left') - n(plaza, 'left')) / n(plaza, 'width') - 13,
      22 * (n(el, 'top') - n(plaza, 'top')) / n(plaza, 'height') - 11,
    ]
  })
  assert.ok(pos.every(Number.isFinite))
  await closeDialog(ctx)
  return pos
}

async function lightGraphics(ctx, frame) {
  if (frame.fallback || ctx.perfil.tamanho === 'celular') return
  const { page } = ctx
  // Desktop nasce em Alta mesmo com software rendering. Usar o ajuste da
  // própria UI, não patch de canvas/engine; celular já abre Leve com 2 núcleos.
  await menu(ctx, 'Ajustes')
  const button = page.getByRole('group', { name: 'Gráficos' }).getByRole('button', { name: 'Leve', exact: true })
  await button.waitFor({ state: 'visible' })
  if (await button.getAttribute('aria-pressed') !== 'true') await activate(ctx, button)
  assert.equal(await button.getAttribute('aria-pressed'), 'true')
  await closeDialog(ctx)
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
    const first = await firstGameFrame(ctx, lightGraphics)
    let local = first.fallback ? null : await position(ctx)
    // Sonda adicional de retomada após deslocamento: não mascara o defeito de
    // posição da cidade legada com uma comparação apenas do nome do mapa.
    if (process.env.PORTAO_T2_POSICAO === 'movida') {
      assert.ok(local, 'Sonda de coordenadas exige o modo 3D')
      // Em SwiftShader, 6 s de tecla podem equivaler a poucos passos do
      // motor. Escolhe um ponto de chão pelo mapa real, que mantém destino
      // até chegar. Não modifica pose nem lê a memória interna do engine.
      if (ctx.perfil.tamanho === 'desktop') await page.keyboard.press('m')
      else await menu(ctx, /^Mapa\b/)
      const map = page.locator('.hud-map')
      await textVisible(map.locator('.hud-map-me'))
      const point = await map.evaluate(el => {
        const plaza = el.querySelector('.hud-map-plaza')
        const r = el.getBoundingClientRect()
        const n = prop => parseFloat(plaza.style[prop])
        for (const dx of [-6, 6, -8, 8]) {
          const x = n('left') + n('width') * (0.5 + dx / 26)
          const y = n('top') + n('height') / 2
          if (x > 15 && x < r.width - 15 && y > 15 && y < r.height - 15 &&
              !document.elementFromPoint(r.left + x, r.top + y)?.closest('button')) return { x, y }
        }
        return null
      })
      assert.ok(point, 'Sonda: nenhum ponto livre no mapa')
      if (ctx.perfil.tamanho === 'desktop') await map.click({ position: point })
      else await map.tap({ position: point })
      await page.getByRole('dialog').waitFor({ state: 'hidden' })
      let moved
      for (let i = 0; i < 3; i++) {
        await page.waitForTimeout(20000) // apenas a sonda; tempo de andar em software
        moved = await position(ctx)
        ctx.note('Sonda deslocamento: ' + JSON.stringify({ inicial: local, movida: moved, segundos: (i + 1) * 20 }))
        if (dist(local, moved) > 2) break
      }
      assert.ok(dist(local, moved) > 2, 'Sonda não conseguiu deslocar personagem')
      local = moved
    }
    if (ctx.perfil.tamanho === 'celular') await ctx.shot('jogo')
    await menu(ctx, 'Meu caderno')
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
    ctx.note('Retorno ao estudo: fila 1, perfil e eventos iguais à partida.')
    await goTab(page, 'Hoje')
    await play()
    const second = await firstGameFrame(ctx, lightGraphics)
    assert.deepEqual(second, first, 'Local/vista da cidade mudou na reentrada')
    if (local) {
      const after = await position(ctx)
      ctx.note('Posição no mapa (unidades relativas à praça) antes/depois: ' + JSON.stringify({ antes: local, depois: after }))
      assert.ok(dist(local, after) < 0.4, 'Local não conservado no mapa ao voltar ao jogo')
    }
    if (ctx.perfil.tamanho === 'celular') await ctx.shot('jogo-retorno')
    await menu(ctx, 'Meu caderno')
    await page.waitForURL(/#hoje$/)
    await textVisible(page.getByRole('heading', { name: /^Hoje:/ }))
    check(await ctx.profileData('de'))
    // A desmontagem do WebGL por software pode deixar trabalho no compositor
    // depois que Hoje já montou. Espera uma captura real do estudo com prazo
    // finito antes da captura final de 8 s do runner; sem alterar ctx.shot.
    await page.locator('section.hud-full').waitFor({ state: 'detached' })
    await page.screenshot({ type: 'jpeg', quality: 40, animations: 'disabled', timeout: 60000 })
    ctx.note('Fila 1 → 1, nota anterior, agendamento, perfil e eventos preservados; ' +
      (first.fallback ? 'mesma cidade 2.5D' : 'mesma cidade e marcador no mapa na reentrada') + '.')
  },
}
