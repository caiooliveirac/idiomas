import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { perfil } from '../lib.mjs'
import { DE_CARDS, cardDocs, reveal, textVisible, waitSw, assertReview, reviewEvents, reviewCount } from '../estudo.mjs'

export default {
  id: '06-atualizacao-com-resposta-em-curso',
  titulo: 'Build A → B aguarda a revisão e preserva respostas',
  perfis: [perfil('de', 'desktop', 'site-atualizacao')],
  async run(ctx) {
    const { page, build } = ctx
    await ctx.seed({ docs: cardDocs('de', DE_CARDS) })
    await ctx.open('#cards')
    await waitSw(page)
    const footer = page.locator('footer')
    assert.ok((await footer.innerText()).includes('versão ' + build.a.commit), 'rodapé D-86 inicial não corresponde ao Build A')
    await textVisible(page.getByText('2 agora', { exact: true }))
    const varied = page.getByRole('checkbox', { name: 'formatos variados' })
    await varied.uncheck()
    await textVisible(page.getByRole('button', { name: 'Virar', exact: true }))
    const shown = await page.locator('.sent').first().innerText()
    const card = DE_CARDS.find(c => c.front.replaceAll('**', '') === shown)
    assert.ok(card, 'card inicial não pertence à fixture')
    const next = DE_CARDS.find(c => c.id !== card.id)
    await reveal(page, card)
    await page.evaluate(() => { window.__portaoPaginaA = true })
    ctx.useBuildB()
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update())
    const notice = page.getByRole('button', { name: 'Nova versão disponível. Toque para atualizar.' })
    await notice.waitFor({ timeout: 15000 })
    await notice.click()
    await textVisible(page.getByText('Atualizo quando você terminar esta sessão.', { exact: true }))
    // Janela de observação deliberada: maior que o atraso de atualização ao ficar ocioso.
    await delay(2000)
    await textVisible(page.getByText('PT: ' + card.pt, { exact: true }))
    await textVisible(page.getByRole('button', { name: /^Bom/ }))
    assert.equal(await page.evaluate(() => window.__portaoPaginaA), true)
    assert.equal(await page.locator('meta[name="idiomas-build"]').getAttribute('content'), build.a.version)
    await ctx.shot('resposta-adiada')
    await page.getByRole('button', { name: /^Bom/ }).click()
    await textVisible(page.getByText('1 agora', { exact: true }))
    await reveal(page, next)
    assert.equal(await page.evaluate(() => window.__portaoPaginaA), true, 'recarregou entre os dois cards')
    const interim = await ctx.profileData('de')
    const rated = interim.cards.find(c => c.id === card.id)
    assert.equal(rated.reps, card.reps + 1)
    assert.ok(rated.due > rated.last)
    await page.getByRole('button', { name: /^Bom/ }).click()
    await page.waitForFunction(v => document.querySelector('meta[name="idiomas-build"]')?.content === v, build.b.version, { timeout: 20000 })
    await textVisible(page.getByText('0 agora', { exact: true }))
    await textVisible(page.getByText('Pronto.', { exact: true }))
    await textVisible(page.getByText('hoje 2', { exact: false }))
    assert.equal(await page.evaluate(() => window.__portaoPaginaA), undefined, 'não houve recarga real')
    assert.ok((await footer.innerText()).includes('versão ' + build.b.commit), 'rodapé D-86 não mudou para B')
    const saved = await ctx.expectData('de', d => {
      for (const c of DE_CARDS) assertReview(d, c)
      assert.equal(reviewEvents(d).length, 2)
      assert.equal(reviewCount(d), 2)
      assert.deepEqual(d.eventQueue, [])
    })
    assert.equal(new Set(reviewEvents(saved).map(e => e.id)).size, 2)
    const shells = await page.evaluate(async () => (await caches.keys()).filter(n => n.startsWith('idiomas-shell-')))
    assert.deepEqual(shells, ['idiomas-shell-' + build.b.version])
    ctx.note('Atualização adiada com resposta visível; não recarregou entre notas; rodapé A → B, 2 revisões e contagem do dia persistidas, shell antigo removido.')
  },
}
