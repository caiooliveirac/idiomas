import { describe, expect, it } from 'vitest'
import { fromEvents, attempts, legacyCutoff } from './evidence'
import { build, label } from './index'
import type { LearningEvent } from '../events'

const D = 864e5
let k = 0
const ev = (x: Partial<LearningEvent>): LearningEvent => ({ id: 'e' + k++, t: 0, lang: 'de', kind: 'review', modality: 'recall', result: 'ok', src: 'cards', v: 1, ...x } as LearningEvent)
const cards: Record<string, string> = { c1: 'Haus', c2: '学生', c3: 'كتاب' }
const ctx = { lemmaOfCard: (id: string) => cards[id], isItem: (i: string) => ['w:haus', 'w:学生', 'w:كتاب'].includes(i) }

describe('eventos do W01 → evidências', () => {
  it('review: rcl por lema (de, ja, ar); Errei = falha; com dica = rec', () => {
    const e = fromEvents([ev({ item: 'c1', grade: 3 }), ev({ item: 'c2', grade: 1, t: 1 }), ev({ item: 'c3', grade: 3, hints: 1, t: 2 })], ctx)
    expect(e.map(x => [x.item, x.level, x.ok])).toEqual([['w:haus', 'rcl', true], ['w:学生', 'rcl', false], ['w:كتاب', 'rec', true]])
  })
  it('review depois de ≥ 21 dias também é evidência de retenção', () => {
    const e = fromEvents([ev({ item: 'c1', grade: 3, rv: { state: 2, last: 0, elapsed: 30, scheduled: 25, ret: 0.9, before: {}, after: {} } })], ctx)
    expect(e.map(x => x.level)).toEqual(['rcl', 'ret'])
  })
  it('card desconhecido ou sem nota não gera evidência', () => expect(fromEvents([ev({ item: 'zz', grade: 3 }), ev({ item: 'c1' })], ctx)).toEqual([]))
  it('mark_word marcado = compreensão falhou; desmarcado não conta', () => {
    const e = fromEvents([ev({ kind: 'mark_word', modality: 'read', src: 'ler', item: 'Haus', meta: { on: true, text: 't1' } }), ev({ kind: 'mark_word', src: 'ler', item: 'x', meta: { on: false, text: 't1' } })], ctx)
    expect(e).toEqual([{ t: 0, item: 'w:haus', level: 'cmp', ok: false, modality: 'read' }])
  })
  it('encounter: acerto fraco só para itens conhecidos e não marcados no mesmo texto', () => {
    const e = fromEvents([
      ev({ kind: 'mark_word', modality: 'read', src: 'ler', item: 'Haus', meta: { on: true, text: 't1' } }),
      ev({ kind: 'encounter', modality: 'read', src: 'ler', item: 't1', items: ['haus', '学生', 'qualquer'], t: 5 }),
    ], ctx)
    expect(e.filter(x => x.ok).map(x => [x.item, x.w])).toEqual([['w:学生', 0.3]])
  })
  it('recast: erros e usos por categoria; acerto em modalidade nova = transfere', () => {
    const e = fromEvents([
      ev({ kind: 'output_recast', modality: 'write', src: 'recast', meta: { cats: 'Caso/Declinação', used: 'Conjugação' } }),
      ev({ kind: 'output_recast', modality: 'speak', src: 'recast', t: D, meta: { cats: '', used: 'Conjugação|Ordem das palavras' } }),
    ], ctx)
    expect(e.map(x => [x.item, x.level, x.ok])).toEqual([
      ['c:Caso/Declinação', 'prd', false], ['c:Conjugação', 'prd', true], ['c:Conjugação', 'prd', true], ['c:Conjugação', 'trf', true], ['c:Ordem das palavras', 'prd', true],
    ])
  })
  it('do log ao rótulo: cinco revisões boas espaçadas → domina; nenhuma → sem evidência', () => {
    const evs = [0, 2, 5, 9, 14].map((d, i) => ev({ item: 'c1', grade: 3, t: d * D + i }))
    const s = build(fromEvents(evs, ctx))
    expect(label(s.items['w:haus'].lv.rcl, 'rcl', 15 * D)).toBe('domina')
    expect(label(s.items['w:haus'].lv.prd, 'prd', 15 * D)).toBe('sem_evidencia')
  })
  it('attempts e legacyCutoff', () => {
    expect(attempts([ev({ item: 'c1', grade: 1 })], () => 'leitura')).toEqual([{ t: 0, item: 'c1', topic: 'leitura', ok: false, hints: undefined }])
    expect(legacyCutoff([ev({ kind: 'output_recast', t: 7, meta: { cats: '' } }), ev({ kind: 'output_recast', t: 3, meta: { errors: 1 } })])).toBe(7)
  })
})
