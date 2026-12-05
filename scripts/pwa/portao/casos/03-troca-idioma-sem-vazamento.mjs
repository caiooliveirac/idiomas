import assert from 'node:assert/strict'
import { perfil, dueCard } from '../lib.mjs'
import { DE_CARDS, cardDocs, showCard, textVisible } from '../estudo.mjs'

const LANG = { de: ['Alemão', 'Deutsch'], ja: ['Japonês', '日本語'], ar: ['Árabe', 'العربية'] }
const JA_CARD = dueCard('portao-ja-1', '本', '**本**を読みます。', 'livro')
const AR_CARD = dueCard('portao-ar-1', 'كتاب', 'هذا **كتاب** جديد.', 'livro')

async function switchTo(ctx, from, to) {
  const page = ctx.page
  const toggle = page.getByRole('button', { name: 'Idioma aberto: ' + LANG[from][0] + '. Trocar' })
  const option = page.getByRole('button', { name: new RegExp(LANG[to][1] + ' ' + LANG[to][0]) })
  if (ctx.perfil.tamanho === 'celular') { await toggle.tap(); await option.tap() }
  else { await toggle.click(); await option.click() }
  await textVisible(page.getByRole('heading', { name: 'Cards · ' + LANG[to][1], exact: true }))
  assert.equal(await page.locator('main').getAttribute('lang'), to)
  await ctx.expectData(to, d => assert.equal(d.global.current, to))
  ctx.language(to)
}

export default {
  id: '03-troca-idioma-sem-vazamento',
  titulo: 'Trocar de → ja → ar → de, sem misturar baralhos',
  perfis: [perfil('de', 'desktop'), perfil('de', 'celular')],
  async run(ctx) {
    const page = ctx.page
    await ctx.seed({
      langs: { ja: { status: 'focus', level: 'A1' }, ar: { status: 'focus', level: 'A1' } },
      docs: { ...cardDocs('de', DE_CARDS), ...cardDocs('ja', [JA_CARD]), ...cardDocs('ar', [AR_CARD]) },
    })
    await ctx.open('#cards')
    await textVisible(page.getByRole('heading', { name: 'Cards · Deutsch', exact: true }))
    await textVisible(page.getByText('2 agora', { exact: true }))
    const de = await ctx.profileData('de')
    assert.equal(de.cards.length, 2)
    for (const card of DE_CARDS) assert.deepEqual(de.cards.find(c => c.id === card.id), card)
    await switchTo(ctx, 'de', 'ja')
    for (const [lang, card] of [['ja', JA_CARD], ['ar', AR_CARD]]) {
      if (lang === 'ar') await switchTo(ctx, 'ja', 'ar')
      await textVisible(page.getByText('1 agora', { exact: true }))
      await showCard(page, card)
      for (const german of DE_CARDS) {
        assert.equal(await page.getByText(german.lemma, { exact: true }).count(), 0, 'lema alemão na tela ' + lang)
      }
      const data = await ctx.profileData(lang)
      assert.deepEqual(data.cards, [card])
      assert.deepEqual(data.events, [])
      assert.deepEqual(data.eventQueue, [])
      const stored = JSON.stringify(data.docs)
      for (const german of DE_CARDS) {
        assert.ok(!stored.includes(german.id) && !stored.includes(german.lemma), 'vazamento nas chaves/conteúdo l-' + lang)
      }
      if (lang === 'ar') {
        assert.equal(await page.locator('.sent').filter({ hasText: 'هذا كتاب جديد.' }).getAttribute('dir'), 'rtl')
        await ctx.shot('rtl')
      }
    }
    await switchTo(ctx, 'ar', 'de')
    await textVisible(page.getByText('2 agora', { exact: true }))
    const deck = page.locator('section', { has: page.getByRole('heading', { name: 'Baralho', exact: true }) })
    for (const card of DE_CARDS) await textVisible(deck.getByText(card.lemma, { exact: true }))
    const after = await ctx.profileData('de')
    assert.deepEqual(after.cards, de.cards)
    assert.deepEqual(after.events, de.events)
    ctx.note('de (2) → ja (1 próprio) → ar (1 próprio, dir=rtl) → de (2 idênticos); documentos e filas isolados, global.current persistido.')
  },
}
