import { describe, it, expect } from 'vitest'
import { allTypes, typeOf, VARIATIONS, type Ctx } from './engine'
import './types'
import { confusables, leaks } from './item'
import { pickFormat, recordFx, evidenceLine } from './rotation'
import { produceVerdict } from './types/produce'

const de = { id: 'd1', lemma: 'gehen', front: 'Morgen **gehe** ich ins Krankenhaus.', pt: 'ir (a pé)', de: 'sich zu Fuß bewegen' }
const ja = { id: 'j1', lemma: '病院', front: '明日、**病院**に行きます。', pt: 'hospital' }
const ar = { id: 'a1', lemma: 'طبيب', front: 'أريد أن أرى **الطبيب** اليوم.', pt: 'médico' }
const deck = [de, ja, ar,
  { id: 'd2', lemma: 'geben', front: 'Er **gibt** mir das Buch.', pt: 'dar' },
  { id: 'd3', lemma: 'Haus', front: 'Das **Haus** ist alt.', pt: 'casa' },
  { id: 'd4', lemma: 'Hand', front: 'Meine **Hand** tut weh.', pt: 'mão' },
  { id: 'd5', lemma: 'Hund', front: 'Der **Hund** bellt laut.', pt: 'cachorro' }]
const X = (lang: string, o: Partial<Ctx> = {}): Ctx => ({ lang, tts: true, ai: true, deck, level: 'B1', ...o })

/** Resposta correta para cada tipo, a partir do gabarito. */
function rightAnswer(id: string, view: any, key: any): unknown {
  switch (id) {
    case 'choose': return key.ok
    case 'contrast': return view.options.indexOf(key.answer)
    case 'cloze': case 'audio-cloze': return key.answer
    case 'type': return key.answers[0]
    case 'dictation': return key.text
    case 'bricks': return key.b.tokens.map((_: string, i: number) => i)
    default: return undefined
  }
}
function wrongAnswer(id: string, view: any, key: any): unknown {
  switch (id) {
    case 'choose': return (key.ok + 1) % view.options.length
    case 'contrast': return view.options.findIndex((o: string) => o !== key.answer)
    case 'bricks': return key.b.tokens.map((_: string, i: number) => i).reverse()
    default: return 'zzz'
  }
}

describe('card engine: cada tipo, 5 variações, corretor estável', () => {
  for (const [lang, card] of [['de', de], ['ja', ja], ['ar', ar]] as const) {
    for (const t of allTypes()) {
      it(`${t.id} em ${lang}`, () => {
        const x = X(lang, lang === 'de' ? { confusers: { gehe: ['gebe'] } } : {})
        if (!t.available(card, x)) return
        const views = new Set<string>()
        for (let seed = 0; seed < VARIATIONS; seed++) {
          const p = t.prepare(card, x, seed)!
          expect(p).toBeTruthy()
          expect(t.prepare(card, x, seed)).toEqual(p) // determinístico por semente
          views.add(JSON.stringify(p.view))
          if (t.input === 'self' || t.input === 'ai') { expect(t.grade(null, p.view, p.key, lang)).toBeNull(); continue }
          expect(t.grade(rightAnswer(t.id, p.view, p.key), p.view, p.key, lang)!.verdict).toBe('ok')
          expect(t.grade(wrongAnswer(t.id, p.view, p.key), p.view, p.key, lang)!.verdict).toBe('wrong')
        }
        if (['choose', 'bricks', 'contrast'].includes(t.id)) expect(views.size).toBeGreaterThan(1)
      })
    }
  }
  it('todos os tipos mínimos estão registrados', () => {
    for (const id of ['flip', 'choose', 'contrast', 'cloze', 'audio-cloze', 'type', 'dictation', 'bricks', 'produce']) expect(typeOf(id as any)).toBeTruthy()
  })
})

describe('lacuna: forma de dicionário pede nova tentativa, pista varia', () => {
  const t = typeOf('cloze')!
  it('lema no lugar da forma flexionada é retry, não erro', () => {
    const p = t.prepare(de, X('de'), 0)!
    expect(t.grade('gehen', p.view, p.key, 'de')!.verdict).toBe('retry')
    expect(t.grade('gehe', p.view, p.key, 'de')!.verdict).toBe('ok')
    expect(t.grade('gehst', p.view, p.key, 'de')!.verdict).toBe('wrong')
  })
  it('pistas: significado, glosa (B1+) e forma de dicionário', () => {
    const kinds = new Set(Array.from({ length: 5 }, (_, s) => (t.prepare(de, X('de'), s)!.view as any).cue.kind))
    expect([...kinds].sort()).toEqual(['gloss', 'lemma', 'pt'])
    const beg = new Set(Array.from({ length: 5 }, (_, s) => (t.prepare(de, X('de', { level: 'A1' }), s)!.view as any).cue.kind))
    expect(beg.has('gloss')).toBe(false)
  })
  it('sem forma flexionada não usa o lema como pista (entregaria a resposta)', () => {
    const p = t.prepare(ja, X('ja'), 2)!
    expect((p.view as any).cue.kind).not.toBe('lemma')
  })
})

describe('qualidade e vizinhos', () => {
  it('vazamento: a resposta aparece de novo na frase', () => {
    expect(leaks({ id: 'x', lemma: 'Arzt', front: 'Der **Arzt** ruft den Arzt.' })).toBe(true)
    expect(leaks(de)).toBe(false)
    expect(typeOf('cloze')!.available({ id: 'x', lemma: 'Arzt', front: 'Der **Arzt** ruft den Arzt.' }, X('de'))).toBe(false)
  })
  it('vizinhos: confusões registradas primeiro, depois grafia parecida no baralho', () => {
    expect(confusables(de, deck, { gehe: ['gebe'] }, 'de')[0]).toBe('gebe')
    expect(confusables({ id: 'd3', lemma: 'Haus', front: 'Das **Haus** ist alt.' }, deck, undefined, 'de')).toEqual(['Hand'])
    expect(confusables({ id: 'd4', lemma: 'Hand', front: 'Meine **Hand** tut weh.' }, deck, undefined, 'de')).toEqual(['Hund', 'Haus'])
    expect(confusables(ja, deck, undefined, 'ja')).toEqual([])
  })
  it('contrastivo só aparece quando há vizinhos, e entra na escada logo após reconhecer', () => {
    expect(typeOf('contrast')!.available(ja, X('ja'))).toBe(false)
    const c = { ...deck[4], state: 'review', fx: recordFx(undefined, 'flip', true, 1) }
    expect(pickFormat(c, X('de')).format).toBe('contrast')
    expect(evidenceLine(c, X('de')).map(e => e.pt)).toContain('discrimina')
    expect(evidenceLine({ ...ja, fx: {} }, X('ja')).map(e => e.pt)).not.toContain('discrimina')
  })
  it('frase sua: veredito determinístico a partir do que o Claude apontou (D-34)', () => {
    expect(produceVerdict({ uses: false, errors: 0 })).toBe('wrong')
    expect(produceVerdict({ uses: true, errors: 0 })).toBe('ok')
    expect(produceVerdict({ uses: true, errors: 1 })).toBe('near')
    expect(produceVerdict({ uses: true, errors: 3 })).toBe('wrong')
  })
})
