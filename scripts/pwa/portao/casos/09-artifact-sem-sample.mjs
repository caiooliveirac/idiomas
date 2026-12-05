import assert from 'node:assert/strict'
import { allowCorpus503, assertHostWrites, HOST_STORAGE, perfil, provePersisted, simulateHost } from '../lib.mjs'
import { reveal, textVisible, assertReview, reviewCount } from '../estudo.mjs'

const reading = {
  id: 'portao-host-ler', theme: 'proprio', title: 'Leitura fictícia do host',
  paragraphs: ['Der Koffer steht am Eingang. Mia wartet auf den Zug.'],
  glossary: [{ w: 'Koffer', lemma: 'Koffer', pt: 'mala', gloss: 'Gepäckstück' }],
  questions: [], started: Date.now(),
}

export default {
  id: '09-artifact-sem-sample',
  titulo: 'Artifact simulado sem sample: leitura e revisão pelo db do host',
  perfis: [perfil('de', 'desktop', 'artifact-simulado-sem-sample')],
  async run(ctx) {
    const { page } = ctx
    allowCorpus503(ctx, ['/api/corpus/word?lang=de&w=Koffer'])
    await simulateHost(ctx, { missing: ['sample'], docs: { 'l-de/meta/current': { text: reading, marked: [] } } })
    await ctx.open('/artifact.html#ler')
    await textVisible(page.getByRole('heading', { name: reading.title }))
    assert.equal(await page.getByRole('button', { name: 'Gerar texto', exact: true }).isDisabled(), true,
      'Sem sample, Gerar texto deveria estar indisponível')
    await textVisible(page.getByText('O Claude só gera textos com a página aberta no claude.ai.'))
    await page.getByLabel('Tema').selectOption('proprio')
    assert.ok(await page.getByPlaceholder(/^Cole aqui um texto/).isEditable())
    await page.locator('article [data-w="Koffer"]').click()
    await textVisible(page.getByText('PT: mala', { exact: true }))
    await ctx.expectData('de', d => {
      assert.deepEqual(d.docs['l-de/meta/current']?.marked, ['koffer'])
    }, 15000, HOST_STORAGE)
    await page.getByRole('button', { name: 'Fechar', exact: true }).click()
    await page.getByRole('button', { name: 'Concluir leitura' }).click()
    await textVisible(page.getByRole('heading', { name: 'Leitura salva' }))
    const created = await ctx.expectData('de', d => {
      assert.equal(d.cards.length, 1)
      assert.equal(d.cards[0].lemma, 'Koffer')
      assert.equal(d.cards[0].source, reading.title)
      assert.equal(d.cards[0].front, 'Der **Koffer** steht am Eingang.')
      assert.equal(d.cards[0].pt, 'mala')
      assert.equal(d.texts[0]?.id, reading.id)
    }, 15000, HOST_STORAGE)
    const card = created.cards[0]
    await page.getByRole('button', { name: 'Ir para os cards' }).click()
    await reveal(page, card)
    await page.getByRole('button', { name: /^Bom/ }).click()
    await textVisible(page.getByText('Pronto.', { exact: true }))
    await textVisible(page.getByText('0 agora', { exact: true }))
    const check = d => {
      assertReview(d, card)
      assert.equal(reviewCount(d), 1)
      assert.equal(d.texts.length, 1)
      assert.equal(d.texts[0].id, reading.id)
      assert.deepEqual(d.texts[0].unknown, ['koffer'])
      for (const kind of ['mark_word', 'card_add', 'read_done', 'review'])
        assert.equal(d.events.filter(e => e.lang === 'de' && e.kind === kind).length, 1, 'DADO_AUSENTE: evento ' + kind)
      assert.equal(d.days.reduce((n, x) => n + x.readings, 0), 1)
      assert.deepEqual(d.eventQueue, [])
      assert.equal(d.docs['l-de/meta/current'], undefined)
    }
    const data = await provePersisted(ctx, 'de', check, () => 'l-de/cards/' + card.id, HOST_STORAGE)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await textVisible(page.getByText('0 agora', { exact: true }))
    await textVisible(page.getByText('Pronto.', { exact: true }))
    const after = await ctx.profileData('de', HOST_STORAGE)
    check(after)
    assert.deepEqual(after.cards, data.cards)
    assert.deepEqual(after.events, data.events)
    await assertHostWrites(ctx, ['l-de/cards/' + card.id, 'l-de/texts/' + reading.id,
      ...Object.keys(data.docs).filter(k => k.startsWith('l-de/events/'))], ['sample', 'tts', 'dictation', 'mcp'])
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
    ctx.note('Leitura + card + nota Bom + reload no banco simulado; geração desativada com aviso e importação manual editável.')
  },
}
