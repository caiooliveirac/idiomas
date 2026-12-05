import assert from 'node:assert/strict'
import { noHorizontalScroll, openMobileReading, perfil, provePersisted } from '../lib.mjs'
import { reveal, textVisible } from '../estudo.mjs'

const reading = {
  id: 'portao-ar-ler', theme: 'proprio', title: 'في البيت',
  paragraphs: ['هذا كتاب جديد. أنا أقرأ في البيت.'],
  glossary: [{ w: 'كتاب', lemma: 'كتاب', pt: 'livro', translit: 'kitāb' }],
  questions: [], started: Date.now(),
}

export default {
  id: '13-arabe-rtl-celular',
  titulo: 'Árabe A1 no celular: Hoje, leitura RTL, glosa PT e card',
  perfis: [perfil('ar', 'celular')],
  async run(ctx) {
    const { page } = ctx
    await openMobileReading(ctx, reading, 'كتاب', 'livro')
    await page.getByRole('button', { name: 'Concluir leitura', exact: true }).click()
    await textVisible(page.getByRole('heading', { name: 'Leitura salva' }))
    await textVisible(page.getByText(/1 cards novos/))
    await page.getByRole('button', { name: 'Ir para os cards' }).click()
    await reveal(page, { front: 'هذا **كتاب** جديد.', pt: 'livro' })
    assert.equal(await page.locator('.sent').getAttribute('dir'), 'rtl')
    await noHorizontalScroll(ctx, 'card RTL')
    await ctx.shot('card-rtl-com-glosa')
    const check = d => {
      assert.equal(d.cards.length, 1, 'DADO_AUSENTE: card l-ar')
      const c = d.cards[0]
      assert.equal(c.lemma, 'كتاب')
      assert.equal(c.pt, 'livro')
      assert.equal(c.front, 'هذا **كتاب** جديد.')
      assert.equal(c.source, reading.title)
      assert.equal(c.state, 'new')
      assert.deepEqual(d.docs['l-ar/cards/' + c.id], c)
      assert.equal(d.texts[0]?.id, reading.id)
      assert.deepEqual(d.texts[0].unknown, ['كتاب'])
      assert.equal(d.days.reduce((n, x) => n + x.readings, 0), 1)
      assert.equal(d.global.current, 'ar')
      assert.equal(Object.keys(d.allDocs).filter(k => /^l-(de|ja)\/(?:cards|texts|events)\//.test(k)).length, 0)
      assert.equal(d.events.filter(e => e.kind === 'card_add' && e.lang === 'ar' && e.item === c.id).length, 1)
      assert.equal(d.events.filter(e => e.kind === 'read_done' && e.lang === 'ar' && e.item === reading.id).length, 1)
    }
    await provePersisted(ctx, 'ar', check, d => 'l-ar/cards/' + d.cards[0].id)
    ctx.note('Árabe A1: primeira tarefa abriu de Hoje, dir=rtl no texto e card, PT: livro, 1 card criado em l-ar e eventos de leitura/criação.')
  },
}
