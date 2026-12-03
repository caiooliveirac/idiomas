import { describe, it, expect } from 'vitest'
import { xpFor, xpLedger, reviewWeight, predictedR, XP_FIRST, XP_HINT } from './economy'
import { makeEvent, reviewEvent, type LearningEvent } from '../events'
import { schedule, type Card, type Grade, DAY } from '../fsrs'

const T0 = new Date(2026, 11, 1, 9).getTime()
let seq = 0
const rnd = () => ((seq++ * 7919) % 1000) / 1000

/** Card em Review com estabilidade S, revisado `ago` dias atrás. */
const reviewCard = (S: number, last: number): Card => ({ id: 'c' + S + '-' + last, word: 'x', lemma: 'x', front: 'x', created: 0, state: 'review', S, D: 5, last, due: last + S * DAY, reps: 3 })

function rev(c: Card, g: Grade, now: number, lang = 'de', extra: Partial<LearningEvent> = {}): LearningEvent {
  const after = schedule(c, g, now, 0.9)
  return makeEvent({ ...reviewEvent(c, after, g, now, 0.9), ...extra } as any, lang, now, rnd)
}
const ev = (x: Partial<LearningEvent>, t = T0, lang = 'de') => makeEvent({ src: 'test', modality: 'read', result: 'done', kind: 'read_done', ...x } as any, lang, t, rnd)

describe('economia: revisão de card', () => {
  it('no prazo (R≈0,9) paga ~10', () => {
    const c = reviewCard(10, T0 - 10 * DAY)          // FSRS: t = S → R = 0,9
    const e = rev(c, 3, T0)
    expect(predictedR(e)!).toBeCloseTo(0.9, 2)
    expect(xpFor(e)).toBeCloseTo(XP_FIRST, 0)
  })
  it('revisão gravada pelo FSRS-6 (meta.model 6) também dá R≈0,9 no prazo', () => {
    const c = reviewCard(10, T0 - 10 * DAY)
    const e = rev(c, 3, T0, 'de', { meta: { model: 6 } })
    expect(predictedR(e)!).toBeCloseTo(0.9, 2)
    expect(xpFor(e)).toBeCloseTo(XP_FIRST, 0)
  })
  it('Hard, Good e Easy pagam igual (nota honesta; anti-Carden)', () => {
    const c = reviewCard(10, T0 - 10 * DAY)
    const xs = ([2, 3, 4] as Grade[]).map(g => xpFor(rev(c, g, T0)))
    expect(new Set(xs).size).toBe(1)
  })
  it('erro paga 0 e nunca negativo', () => {
    const c = reviewCard(10, T0 - 30 * DAY)
    expect(xpFor(rev(c, 1, T0))).toBe(0)
  })
  it('revisão adiantada (card fácil) paga 0', () => {
    const c = reviewCard(100, T0 - 2 * DAY)          // R ≈ 0,995
    expect(reviewWeight(rev(c, 3, T0))).toBe(0)
    expect(xpFor(rev(c, 4, T0))).toBe(0)
  })
  it('card novo e em aprendizagem pagam 0', () => {
    const n: Card = { id: 'n', word: 'x', lemma: 'x', front: 'x', created: 0, state: 'new' }
    expect(xpFor(rev(n, 4, T0))).toBe(0)
    const l = schedule(n, 3, T0 - 600e3, 0.9)
    expect(xpFor(rev(l, 3, T0))).toBe(0)
  })
  it('pista reduz a base para 3', () => {
    const c = reviewCard(10, T0 - 10 * DAY)
    expect(xpFor(rev(c, 3, T0, 'de', { hints: 1 }))).toBeCloseTo(XP_HINT, 0)
  })
  it('atrasar não compensa: XP esperado por dia de calendário é maior no prazo', () => {
    // intervalo FSRS para atingir R: t ∝ R^-2 − 1 (DECAY −0,5)
    const perDay = (R: number) => {
      const S = 10, t = S * (Math.pow(R, -2) - 1) / (19 / 81)
      const x = xpFor(rev(reviewCard(S, T0 - t * DAY), 3, T0))
      return (R * x) / t
    }
    expect(perDay(0.9)).toBeGreaterThan(perDay(0.7))
    expect(perDay(0.9)).toBeGreaterThan(perDay(0.5))
  })
  it('200 revisões fáceis rendem menos que 20 revisões no prazo', () => {
    const easy = Array.from({ length: 200 }, (_, i) => rev(reviewCard(200, T0 - 1 * DAY), 4, T0 + i))
    const due = Array.from({ length: 20 }, (_, i) => rev(reviewCard(10, T0 - 10 * DAY), 3, T0 + i))
    expect(xpLedger(easy).total).toBeLessThan(xpLedger(due).total)
    expect(xpLedger(easy).total).toBe(0)
  })
  it('trocar todas as notas 3 por 4 não muda o total', () => {
    const cs = [5, 10, 20, 40].map(S => reviewCard(S, T0 - S * 1.2 * DAY))
    const a = xpLedger(cs.map((c, i) => rev(c, 3, T0 + i))).total
    const b = xpLedger(cs.map((c, i) => rev(c, 4, T0 + i))).total
    expect(a).toBe(b)
  })
})

describe('economia: outras evidências', () => {
  it('volume não paga: minutos, leitura concluída, marcar palavra, cards criados', () => {
    const xs = [
      ev({ kind: 'listen', modality: 'listen', result: 'done', n: 3600 }),
      ev({ kind: 'read_done', result: 'done', n: 900 }),
      ev({ kind: 'mark_word', result: 'done', item: 'haus' }),
      ev({ kind: 'card_add', modality: 'recall', result: 'done', item: 'c1' }),
      ev({ kind: 'encounter', result: 'done', items: ['a', 'b'] }),
    ]
    expect(xpLedger(xs).total).toBe(0)
  })
  it('autoavaliação não paga ("entendi", fala sem reconhecimento de voz)', () => {
    expect(xpFor(ev({ kind: 'listen', modality: 'listen', result: 'ok', meta: { cycle: true, score: 1 } }))).toBe(0)
    expect(xpFor(ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { self: 2, asr: false } }))).toBe(0)
    expect(xpFor(ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { cycle: true, score: 1 } }))).toBe(0)
  })
  it('compreensão, ditado e fala comparada pagam com fator de modalidade', () => {
    expect(xpFor(ev({ kind: 'listen', modality: 'listen', result: 'ok', meta: { comprehension: true, score: 1 } }))).toBe(12.5)
    expect(xpFor(ev({ kind: 'dictation', modality: 'write', result: 'ok', item: 'Satz', meta: { score: 0.95 } }))).toBe(15)
    expect(xpFor(ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { score: 0.92, asr: true, self: 2 } }))).toBe(15)
    expect(xpFor(ev({ kind: 'dictation', modality: 'listen', result: 'partial', meta: { score: 0.7 } }))).toBe(0)
  })
  it('produção: sem erro paga; poucos erros num texto longo paga 3; texto curto com erro não paga', () => {
    expect(xpFor(ev({ kind: 'output_recast', modality: 'write', result: 'ok', n: 30, meta: { errors: 0 } }))).toBe(15)
    expect(xpFor(ev({ kind: 'output_recast', modality: 'write', result: 'partial', n: 100, meta: { errors: 2 } }))).toBe(4.5)
    expect(xpFor(ev({ kind: 'output_recast', modality: 'write', result: 'partial', n: 10, meta: { errors: 1 } }))).toBe(0)
  })
  it('1ª tentativa: repetir o mesmo ditado no mesmo dia rende 0; no dia seguinte volta a valer', () => {
    const d = (t: number) => ev({ kind: 'dictation', modality: 'write', result: 'ok', item: 'Ich bin müde.', meta: { score: 1 } }, t)
    const L = xpLedger([d(T0), d(T0 + 60e3), d(T0 + 120e3), d(T0 + DAY)])
    expect(L.total).toBe(30)
    expect(L.paid).toBe(2)
  })
  it('erro na 1ª tentativa e acerto depois, no mesmo dia: 0', () => {
    const a = ev({ kind: 'dictation', modality: 'write', result: 'fail', item: 'x', meta: { score: 0.3 } }, T0)
    const b = ev({ kind: 'dictation', modality: 'write', result: 'ok', item: 'x', meta: { score: 1 } }, T0 + 1000)
    expect(xpLedger([a, b]).total).toBe(0)
  })
})

describe('economia: idiomas e determinismo', () => {
  it('funciona igual em de, ja e ar e separa por trilha', () => {
    for (const lang of ['de', 'ja', 'ar']) {
      const item = { de: 'Bahnhof', ja: '駅', ar: 'محطة' }[lang]!
      const xs = [
        rev(reviewCard(10, T0 - 10 * DAY), 3, T0, lang),
        ev({ kind: 'dictation', modality: 'write', result: 'ok', item, meta: { score: 1 } }, T0, lang),
        ev({ kind: 'listen', modality: 'listen', result: 'ok', item: 'ep1', meta: { comprehension: true } }, T0, lang),
      ]
      const L = xpLedger(xs)
      expect(L.byTrack.vocab).toBeCloseTo(10, 0)
      expect(L.byTrack.escrever).toBe(15)
      expect(L.byTrack.ouvir).toBe(12.5)
    }
  })
  it('mesmo log em outra ordem dá o mesmo resultado', () => {
    const xs = [5, 10, 20].map((S, i) => rev(reviewCard(S, T0 - S * DAY), 3, T0 + i))
    xs.push(ev({ kind: 'dictation', modality: 'write', result: 'ok', item: 'a', meta: { score: 1 } }, T0 + 5))
    expect(xpLedger([...xs].reverse())).toEqual(xpLedger(xs))
  })
})

describe('economia: achados da revisão do Codex (#42)', () => {
  it('tocar o episódio antes das perguntas não ocupa a 1ª tentativa', () => {
    const play = ev({ kind: 'listen', modality: 'listen', result: 'done', item: 'ep1', n: 300 }, T0)
    const quiz = ev({ kind: 'listen', modality: 'listen', result: 'ok', item: 'ep1', meta: { comprehension: true, score: 1 } }, T0 + 1000)
    expect(xpLedger([play, quiz]).total).toBe(12.5)
  })
  it('recast sem item: no máximo 5 pagos por dia', () => {
    const xs = Array.from({ length: 20 }, (_, i) => ev({ kind: 'output_recast', modality: 'write', result: 'ok', n: 30, meta: { errors: 0 } }, T0 + i))
    expect(xpLedger(xs).paid).toBe(5)
  })
})
