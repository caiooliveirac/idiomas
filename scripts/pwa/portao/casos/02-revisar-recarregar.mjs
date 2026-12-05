import assert from 'node:assert/strict'
import { perfil } from '../lib.mjs'
import { importCard, reveal, textVisible, assertReview, reviewEvents, reviewCount } from '../estudo.mjs'

export default {
  id: '02-revisar-recarregar',
  titulo: 'Revisar card importado e recarregar sem duplicar evento',
  perfis: [perfil('de', 'desktop'), perfil('de', 'celular')],
  async run(ctx) {
    const card = await importCard(ctx)
    const page = ctx.page
    await reveal(page, card)
    await textVisible(page.getByText(card.lemma, { exact: true }).first())
    await page.getByRole('button', { name: /^Bom/ }).click()
    await textVisible(page.getByText('0 agora', { exact: true }))
    await textVisible(page.getByText('hoje 1', { exact: false }))
    await textVisible(page.getByText('Pronto.', { exact: true }))
    const beforeReload = await ctx.expectData('de', d => {
      assertReview(d, card)
      assert.equal(reviewEvents(d).length, 1)
      assert.equal(reviewCount(d), 1)
      assert.equal(d.days.reduce((n, x) => n + x.newCards, 0), 1)
      assert.deepEqual(d.eventQueue, [])
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    await textVisible(page.getByText('0 agora', { exact: true }))
    await textVisible(page.getByText('hoje 1', { exact: false }))
    await textVisible(page.getByText('Pronto.', { exact: true }))
    await textVisible(page.getByText(card.lemma, { exact: true }))
    // Lê de novo após boot; não usa a referência de card em memória do app.
    const after = await ctx.profileData('de')
    assert.deepEqual(after.cards, beforeReload.cards)
    assert.deepEqual(after.events, beforeReload.events)
    assert.deepEqual(after.eventQueue, [])
    assert.equal(reviewCount(after), 1)
    assert.equal(after.days.reduce((n, x) => n + x.newCards, 0), 1)
    ctx.note('Recarga: mesmo card e agendamento, mesmos eventos (1 review), hoje 1 e fila 0; nenhuma duplicação. ' +
      JSON.stringify({ id: after.cards[0].id, grade: reviewEvents(after)[0].grade, evento: reviewEvents(after)[0].id, due: after.cards[0].due, count: reviewCount(after) }))
  },
}
