import assert from 'node:assert/strict'
import { perfil } from '../lib.mjs'
import { offlineReview, assertSynced, goTab, syncPanel, syncNow, textVisible, reviewEvents } from '../estudo.mjs'

export default {
  id: '05-retomada-de-rede',
  titulo: 'Retomar rede, preservar fila no 503 e sincronizar sem duplicar',
  perfis: [perfil('de', 'desktop', 'site-offline-retomada')],
  async run(ctx) {
    const { page, backend } = ctx
    const { cards, data } = await offlineReview(ctx)
    backend.online = false
    await ctx.setNetwork(true)
    await goTab(page, 'Progresso')
    await syncNow(page)
    await textVisible(syncPanel(page).getByText(/A sincronização está desligada no servidor/))
    assert.ok(backend.unavailable > 0)
    await ctx.expectData('de', d => assert.ok(Object.keys(d.sync?.dirty || {}).some(p => p.startsWith('l-de/events/')), 'fila sumiu no 503'))
    assert.deepEqual(backend.events().filter(e => e.kind === 'review'), [])
    backend.online = true
    await syncNow(page)
    const synced = await assertSynced(ctx)
    assert.deepEqual(reviewEvents(synced), reviewEvents(data))
    const received = () => backend.events().filter(e => e.kind === 'review')
    const expected = reviewEvents(data)
    assert.equal(received().length, expected.length)
    assert.equal(new Set(received().map(e => e.id)).size, expected.length)
    assert.deepEqual(received().sort((a, b) => a.id.localeCompare(b.id)), [...expected].sort((a, b) => a.id.localeCompare(b.id)))
    for (const before of cards) {
      const remote = backend.store.docs.get('l-de/cards/' + before.id)
      assert.ok(remote && !remote.deleted, 'card ausente no backend: ' + before.id)
      const local = synced.cards.find(c => c.id === before.id)
      assert.equal(remote.data.due, local.due)
      assert.equal(remote.data.reps, local.reps)
    }
    const remoteDays = [...backend.store.docs].filter(([p, d]) => p.startsWith('l-de/days/') && !d.deleted)
    assert.equal(remoteDays.reduce((n, [, d]) => n + d.data.reviews, 0), expected.length, 'contagem diária ausente no backend')
    const pushesWithReviews = () => backend.pushes.filter(push => push.some(d => d.data?.events?.some(e => e.kind === 'review'))).length
    assert.equal(pushesWithReviews(), 1)
    await syncNow(page)
    await assertSynced(ctx)
    assert.equal(pushesWithReviews(), 1, 'novo sync reenviou as revisões')
    assert.equal(received().length, expected.length)
    assert.equal(new Set(received().map(e => e.id)).size, expected.length)
    const paths = await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async name =>
      (await (await caches.open(name)).keys()).map(r => new URL(r.url).pathname)))).flat())
    assert.ok(paths.length > 0, 'Cache Storage vazio: prova de exclusão de /api seria vacuamente verdadeira')
    assert.ok(paths.every(p => !/^\/(?:api|mcp)(?:\/|$)/.test(p)), '/api ou /mcp em cache')
    ctx.note('Retomada: 503 manteve a fila; UI Nada esperando envio + dirty={} após sync; 2 reviews idênticos no memStore (0 duplicados; 1 envio), /api e /mcp fora do cache.')
  },
}
