import { describe, it, expect } from 'vitest'
import { weekly, weeklyMd, success7, type RData } from './report'
import { createExperiment, recordTest } from '../experiments'

const D = 864e5, now = new Date(2026, 11, 10, 12).getTime()
const day = (n: number) => { const x = new Date(now - n * D); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }
const data = (): RData => ({
  prof: { gapEx: [
    { cat: 'Caso/Declinação', orig: 'mit der Mann', fix: 'mit dem Mann', date: day(1) }, { cat: 'Caso/Declinação', orig: 'mit der Mann', fix: 'mit dem Mann', date: day(2) },
    { cat: 'Caso/Declinação', orig: 'für dem Kind', fix: 'für das Kind', date: day(3) }, { cat: 'Conectivo', orig: 'weil ich habe', fix: 'weil ich … habe', date: day(2) },
    { cat: 'Conectivo', orig: 'x', fix: 'y', date: day(9) }, { cat: 'Conectivo', orig: 'x', fix: 'y', date: day(10) }, { cat: 'Gênero/Artigo', orig: 'a', fix: 'b', date: day(8) },
  ] },
  cards: [
    { lemma: 'Krankenhaus', front: 'Ich bin im **Krankenhaus**.', lapses: 3, last: now - 2 * D, created: now - 20 * D, state: 'review' },
    { lemma: 'alt', lapses: 5, last: now - 20 * D, created: now - 40 * D, state: 'review' },
    { lemma: 'neu1', created: now - 2 * D, domain: 'estudio', state: 'new' }, { lemma: 'neu2', created: now - 3 * D, domain: 'estudio' },
    { lemma: 'w1', created: now - 10 * D, state: 'review', lapses: 0 }, { lemma: 'w2', created: now - 9 * D, state: 'review', lapses: 1 },
  ],
  days: Object.fromEntries([0, 1, 2, 3].map(n => [day(n), { reviews: 10, again: 2, outputs: 1 }])),
  texts: [{ date: day(1), url: 'https://www.tagesschau.de/x' }, { date: day(12), url: 'u' }],
})

describe('relatório semanal', () => {
  it('categorias que pioraram, confusões repetidas, cards com lapso na semana', () => {
    const w = weekly(data(), now)
    expect(w.fell[0]).toEqual({ cat: 'Caso/Declinação', now: 3, before: 0 })
    expect(w.fell.find(f => f.cat === 'Conectivo')).toBeUndefined()   // 1 agora × 2 antes: melhorou
    expect(w.confusions[0]).toMatchObject({ orig: 'mit der Mann', n: 2 })
    expect(w.hardest.map(h => h.lemma)).toEqual(['Krankenhaus'])
    expect(w.reviews).toBe(40); expect(w.again).toBe(8)
    const md = weeklyMd(w, 'Alemão')
    expect(md).toContain('Caso/Declinação: 3 (antes 0)'); expect(md).toContain('Ich bin im Krankenhaus.'); expect(md).not.toContain('**')
  })
  it('semana vazia não quebra', () => {
    const md = weeklyMd(weekly({ prof: { gapEx: [] }, cards: [], days: {}, texts: [] }, now), 'Japonês')
    expect(md).toContain('nenhum piorou')
  })
})

describe('critério dos 7 dias', () => {
  it('proxy dos cards quando não há experimento', () => {
    const s = success7(data(), [], now)
    const by = Object.fromEntries(s.parts.map(p => [p.k, p]))
    expect(by.real.ok).toBe(true); expect(by.i1.v).toBe('2 frases'); expect(by.i1.ok).toBe(false)
    expect(by.cen.v).toBe('4 de 7 dias'); expect(by.rec.v).toBe('50%'); expect(by.rec.src).toContain('proxy'); expect(s.ok).toBe(false)
  })
  it('teste de 7 dias do experimento tem prioridade', () => {
    const e = createExperiment({ lang: 'de', title: 't', arms: ['retrieval', 'restudy'], items: [{ w: 'Hund', pt: 'cão', ex: '___' }, { w: 'Katze', pt: 'gato', ex: '___' }], seed: 1, now: now - 8 * D })
    e.studiedAt = now - 8 * D; e.items.forEach(i => { i.done = true; recordTest(e, i.id, 7, i.w, 1000, now - D) })
    const rec = success7(data(), [e], now).parts.find(p => p.k === 'rec')!
    expect(rec.v).toBe('100%'); expect(rec.src).toContain('experimentos'); expect(rec.ok).toBe(true)
  })
})

describe('conversa diária pelos eventos do W06 (W15, I-107)', () => {
  const turn = (n: number, w06 = 'turn') => ({ t: now - n * D, kind: 'roleplay_turn', meta: { w06 } })
  it('conta dias com fala do aluno numa missão, não dias com qualquer produção', () => {
    const evs = [turn(0), turn(0), turn(1), turn(5), turn(2, 'objective'), { t: now - 3 * D, kind: 'output_recast', meta: {} }, turn(9)]
    const cen = success7({ ...data(), events: evs }, [], now).parts.find(p => p.k === 'cen')!
    expect(cen.v).toBe('3 de 7 dias'); expect(cen.src).toContain('roleplay_turn'); expect(cen.ok).toBe(false)
  })
  it('sete dias seguidos de missão cumprem o critério', () => {
    const cen = success7({ ...data(), events: [0, 1, 2, 3, 4, 5, 6].map(n => turn(n)) }, [], now).parts.find(p => p.k === 'cen')!
    expect(cen.ok).toBe(true)
  })
  it('log ainda não lido: cai no proxy e diz que é proxy', () => {
    expect(success7(data(), [], now).parts.find(p => p.k === 'cen')!.src).toContain('proxy')
  })
})
