import assert from 'node:assert/strict'
import { noHorizontalScroll, openMobileReading, perfil, provePersisted } from '../lib.mjs'
import { reveal, textVisible, reviewCount } from '../estudo.mjs'

const reading = {
  id: 'portao-ja-ler', theme: 'proprio', title: '朝の読書',
  paragraphs: ['これは本です。毎朝読みます。'],
  glossary: [{ w: '本', lemma: '本', pt: 'livro', translit: 'hon' }],
  questions: [], started: Date.now(),
}

export default {
  id: '14-japones-celular',
  titulo: 'Japonês A1 no celular: primeira leitura, fonte Noto Sans JP e revisão l-ja',
  perfis: [perfil('ja', 'celular')],
  async run(ctx) {
    const { page } = ctx
    const content = await openMobileReading(ctx, reading, '本', 'livro')
    const font = await content.evaluate(async el => {
      const text = el.textContent
      const style = getComputedStyle(el)
      const family = 'Noto Sans JP'
      const descriptor = style.fontWeight + ' ' + style.fontSize + ' "' + family + '"'
      // check() sozinho dá true quando não existe @font-face. Exige faces
      // efetivamente carregadas para o texto, não apenas fonte declarada.
      const faces = await Promise.race([
        document.fonts.load(descriptor, text),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Fonte japonesa não carregou em 30 s')), 30000)),
      ])
      return { family: style.fontFamily, check: document.fonts.check(descriptor, text),
        faces: faces.map(f => ({ family: f.family, status: f.status })), text }
    })
    assert.match(font.family, /Noto Sans JP/)
    assert.ok(font.check && font.faces.length > 0 && font.faces.every(f => f.status === 'loaded'), 'Fonte japonesa não carregada: ' + JSON.stringify(font))
    ctx.note('Fonte do texto japonês: ' + font.family + '; document.fonts.check=true; ' + font.faces.length + ' faces loaded.')
    await page.getByRole('button', { name: 'Concluir leitura', exact: true }).click()
    await textVisible(page.getByText(/1 cards novos/))
    const created = await ctx.expectData('ja', d => {
      assert.equal(d.cards.length, 1)
      assert.equal(d.cards[0].lemma, '本')
      assert.equal(d.cards[0].front, 'これは**本**です。')
      assert.equal(d.cards[0].pt, 'livro')
      assert.equal(d.cards[0].state, 'new')
    })
    const card = created.cards[0]
    await page.getByRole('button', { name: 'Ir para os cards' }).click()
    await reveal(page, card)
    await noHorizontalScroll(ctx, 'card japonês')
    await ctx.shot('card-japones')
    await page.getByRole('button', { name: /^Bom/ }).click()
    await textVisible(page.getByText('0 agora', { exact: true }))
    await textVisible(page.getByText('Pronto.', { exact: true }))
    const check = d => {
      assert.equal(d.cards.length, 1)
      const c = d.docs['l-ja/cards/' + card.id]
      assert.ok(c, 'DADO_AUSENTE: card revisado l-ja')
      assert.equal(c.lemma, card.lemma)
      assert.equal(c.front, card.front)
      assert.equal(c.pt, card.pt)
      assert.equal(c.source, reading.title)
      assert.equal(c.reps, (card.reps || 0) + 1)
      assert.ok(c.due > c.last)
      const review = d.events.filter(e => e.kind === 'review')
      assert.equal(review.length, 1, 'DADO_AUSENTE: evento review l-ja')
      assert.equal(review[0].lang, 'ja')
      assert.equal(review[0].item, c.id)
      assert.equal(review[0].grade, 3)
      assert.equal(review[0].rv.after.due, c.due)
      assert.equal(review[0].rv.after.S, c.S)
      assert.equal(review[0].meta.flipped, true)
      assert.equal(reviewCount(d), 1)
      assert.equal(d.days.reduce((n, x) => n + x.readings, 0), 1)
      assert.equal(d.texts[0]?.id, reading.id)
      assert.equal(d.events.filter(e => e.kind === 'read_done' && e.lang === 'ja' && e.item === reading.id).length, 1)
      assert.equal(d.global.current, 'ja')
      assert.deepEqual(d.eventQueue, [])
      assert.equal(Object.keys(d.allDocs).filter(k => /^l-(de|ar)\/(?:cards|texts|events)\//.test(k)).length, 0)
    }
    await provePersisted(ctx, 'ja', check, d => Object.keys(d.docs).find(k => k.startsWith('l-ja/events/') && d.docs[k].events.some(e => e.kind === 'review')))
    ctx.note('Japonês A1: leitura e card reais, nota Bom, fila 1→0, evento de revisão e due coerentes em l-ja.')
  },
}
