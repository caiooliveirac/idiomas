import assert from 'node:assert/strict'
import { allowCorpus503, assertHostWrites, HOST_STORAGE, perfil, provePersisted, simulateHost } from '../lib.mjs'
import { goTab, textVisible } from '../estudo.mjs'

const ep = {
  id: 'portao-ep', title: 'No ponto de ônibus', topic: 'viagem', minutes: 2,
  speakers: { a: 'Mia', b: 'Leo' },
  lines: [{ s: 'a', t: 'Wann kommt der Bus?' }, { s: 'b', t: 'Der Bus kommt gleich.' }],
  questions: ['Wann kommt der Bus?'], key: ['Gleich.'],
  vocab: [{ w: 'Bus', lemma: 'Bus', gloss: 'Verkehrsmittel', pt: 'ônibus' }],
}

export default {
  id: '10-artifact-sem-voz',
  titulo: 'Artifact simulado sem tts/dictation: transcrição e card, sem falsa escuta',
  perfis: [perfil('de', 'celular', 'artifact-simulado-sem-tts-dictation')],
  async run(ctx) {
    const { page } = ctx
    allowCorpus503(ctx, ['/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=6'])
    await simulateHost(ctx, { missing: ['tts', 'dictation'], noSystemVoice: true, docs: { 'l-de/meta/episode': { ep } } })
    await ctx.open('/artifact.html#ouvir')
    await textVisible(page.getByText(ep.title, { exact: true }))
    assert.equal(await page.getByRole('button', { name: 'Tocar', exact: true }).isDisabled(), true, 'TTS ausente: tocar deveria estar desativado')
    await textVisible(page.getByText('Este aparelho não oferece voz para a página.'))
    await page.getByRole('button', { name: 'Ver transcrição' }).click()
    await textVisible(page.getByRole('heading', { name: 'Transcrição', exact: true }))
    await textVisible(page.locator('.read').filter({ hasText: 'Der Bus kommt gleich.' }))
    await textVisible(page.getByRole('button', { name: 'Bus · ônibus' }))
    await page.getByRole('heading', { name: 'Transcrição', exact: true }).scrollIntoViewIfNeeded()
    await ctx.shot('alternativa-textual')
    await page.getByRole('button', { name: 'Transformar em cards' }).click()
    await textVisible(page.getByRole('button', { name: '1 cards criados' }))
    await goTab(page, 'Falar e escrever')
    await page.getByRole('button', { name: 'Dar opinião', exact: true }).click()
    const input = page.getByPlaceholder('Escreva no idioma, ou toque em Falar.')
    await textVisible(input)
    assert.equal(await page.getByRole('button', { name: '● Falar', exact: true }).count(), 0, 'Ditado ausente: microfone do host não deveria aparecer')
    const draft = 'Ich finde die Reise sehr schön.'
    await input.fill(draft)
    assert.equal(await input.inputValue(), draft)
    assert.equal(await page.evaluate(() => localStorage.getItem('idiomas:rascunho:de:produzir-falar')), draft)
    const check = d => {
      assert.equal(d.cards.length, 1, 'DADO_AUSENTE: card da transcrição')
      const [card] = d.cards
      assert.equal(card.lemma, 'Bus')
      assert.equal(card.pt, 'ônibus')
      assert.equal(card.source, ep.title)
      assert.equal(card.front, 'Wann kommt der **Bus**?')
      assert.equal(d.events.filter(e => e.lang === 'de' && e.kind === 'card_add' && e.item === card.id).length, 1)
      assert.equal(d.events.filter(e => ['listen', 'dictation', 'shadowing', 'output_recast'].includes(e.kind)).length, 0)
      assert.equal(d.days.reduce((n, x) => n + x.listened + x.outputs, 0), 0)
      assert.equal(Object.keys(d.docs).filter(k => k.startsWith('l-de/listen/')).length, 0)
      assert.deepEqual(d.docs['l-de/meta/episode'], { ep })
    }
    const d = await provePersisted(ctx, 'de', check, d => 'l-de/cards/' + d.cards[0].id, HOST_STORAGE)
    await assertHostWrites(ctx, ['l-de/cards/' + d.cards[0].id, ...Object.keys(d.docs).filter(k => k.startsWith('l-de/events/'))], ['sample', 'tts', 'dictation'])
    ctx.note('Voz não disponível; transcrição aberta e card Bus criado pelo db. Falar (Dar opinião) recebe texto e salva rascunho sem botão de ditado. Nenhuma escuta/fala fictícia contabilizada.')
  },
}
