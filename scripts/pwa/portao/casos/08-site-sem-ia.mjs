import assert from 'node:assert/strict'
import { perfil, noSiteAI, openFirstTask, provePersisted } from '../lib.mjs'
import { goTab, textVisible } from '../estudo.mjs'

const titulo = 'Pequeno texto do portão'
const texto = 'Mia geht heute zum Bahnhof. Sie kauft eine Fahrkarte und wartet auf den Zug.'

export default {
  id: '08-site-sem-ia',
  titulo: 'Hoje abre primeira tarefa; leitura manual termina sem sample',
  perfis: [perfil('de', 'desktop'), perfil('de', 'celular')],
  async run(ctx) {
    const { page } = ctx
    const noAI = await noSiteAI(ctx)
    await ctx.seed({ langs: { de: { status: 'focus', level: 'A1' } } })
    await ctx.open('#hoje')
    await openFirstTask(ctx, /^Ler:/)
    await textVisible(page.getByText('O Claude só gera textos com a página aberta no claude.ai.'))
    assert.equal(await page.getByRole('button', { name: 'Gerar texto', exact: true }).isDisabled(), true)
    await page.getByLabel('Tema').selectOption({ label: 'Colar um texto meu' })
    await page.getByLabel('Título ou fonte').fill(titulo)
    await page.getByPlaceholder(/^Cole aqui um texto/).fill(texto)
    await page.getByRole('button', { name: 'Ler este texto' }).click()
    await textVisible(page.getByRole('heading', { name: titulo }))
    await textVisible(page.locator('article .read').filter({ hasText: texto }))
    await page.locator('article .read').scrollIntoViewIfNeeded()
    await ctx.shot('primeira-tarefa')
    // Prova a leitura em curso antes de concluí-la (mesma fronteira do 01).
    // Sonda rápida separada para M2: put atrasado pode ressuscitar meta/current.
    if (process.env.PORTAO_T2_RASCUNHO !== 'rapido') await ctx.expectData('de', d => {
      assert.equal(d.docs['l-de/meta/current']?.text.title, titulo)
      assert.deepEqual(d.docs['l-de/meta/current'].text.paragraphs, [texto])
    })
    await page.getByRole('button', { name: 'Concluir leitura' }).click()
    await textVisible(page.getByRole('heading', { name: 'Leitura salva' }))
    await textVisible(page.getByText(/0 cards novos/))
    const check = d => {
      assert.equal(d.texts.length, 1, 'DADO_AUSENTE: texto concluído em l-de')
      const [t] = d.texts
      assert.equal(t.title, titulo)
      assert.equal(t.theme, 'proprio')
      assert.equal(t.coverage, 1)
      assert.equal(t.words, 14)
      assert.deepEqual(t.unknown, [])
      assert.equal(d.days.reduce((n, x) => n + x.readings, 0), 1)
      assert.equal(d.days.reduce((n, x) => n + x.words, 0), t.words)
      assert.equal(d.events.filter(e => e.kind === 'read_done' && e.item === t.id && e.lang === 'de' && e.n === t.words && e.meta.cards === 0).length, 1)
      assert.equal(d.docs['l-de/meta/current'], undefined)
      assert.equal(d.global.current, 'de')
    }
    await goTab(page, 'Hoje')
    await textVisible(page.locator('main ol li').filter({ has: page.getByRole('heading', { name: /^Ler:/ }) }).locator('[aria-label="feito"]'))
    const d = await provePersisted(ctx, 'de', check, d => 'l-de/texts/' + d.texts[0].id)
    await noAI()
    ctx.note('Hoje: leitura marcada feita; texto manual, ' + d.texts[0].words + ' palavras, evento read_done e contagem diária em l-de.')
  },
}
