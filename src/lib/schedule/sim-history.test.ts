import { describe, expect, it } from 'vitest'
import { historiesFromEvents, encountersSince, encounterR } from './history'
import { simulateLoad, combineSims } from './simulate'
import { schedule, DAY, type Card } from '../fsrs'
import type { LearningEvent } from '../events'

const NOW = new Date(2026, 11, 3, 12).getTime()
const ev = (item: string, t: number, grade: 1 | 2 | 3 | 4, state: 0 | 1 | 2 | 3): LearningEvent => ({ id: item + t, t, lang: 'de', kind: 'review', item, modality: 'recall', result: grade === 1 ? 'fail' : 'ok', grade, src: 'cards', v: 1, rv: { state, last: null, elapsed: 0, scheduled: 0, ret: 0.9, before: {}, after: {} } })

describe('histórico a partir do log', () => {
  it('só cards que começam novos; conta os incompletos', () => {
    const evs = [ev('a', NOW, 3, 0), ev('a', NOW + 2 * DAY, 3, 2), ev('b', NOW, 3, 2), ev('b', NOW + DAY, 1, 2), ev('a', NOW + 6e5, 3, 1)]
    const h = historiesFromEvents(evs)
    expect(h.ids).toEqual(['a']); expect(h.incomplete).toBe(1)
    expect(h.complete[0].map(r => r.g)).toEqual([3, 3, 3])
    expect(h.complete[0][1].t).toBe(NOW + 6e5)
  })
  it('encontros depois da última revisão', () => {
    const e: LearningEvent = { id: 'x', t: NOW + DAY, lang: 'ja', kind: 'encounter', modality: 'read', result: 'done', src: 'ler', v: 1, items: ['病院', '夜勤'] }
    expect(encountersSince([e], '病院', NOW)).toBe(1)
    expect(encountersSince([e], '病院', NOW + 2 * DAY)).toBe(0)
  })
})

describe('simulador de carga (D-33)', () => {
  const deck: Card[] = Array.from({ length: 200 }, (_, i) => {
    let c: Card = { id: 'c' + i, word: 'w', lemma: 'w' + i, front: 'w', created: 0, state: 'new' }
    c = schedule(c, 3, NOW - (60 - (i % 50)) * DAY); c = schedule(c, 3, c.due!)
    return schedule(c, 3, c.due! + (i % 7) * DAY)
  })
  it('90 % custa mais revisões que 85 % e lembra mais', () => {
    const a = simulateLoad(deck, 0.85, { now: NOW, newPerDay: 5 }), b = simulateLoad(deck, 0.9, { now: NOW, newPerDay: 5 })
    expect(b.total30).toBeGreaterThan(a.total30)
    expect(b.avgR).toBeGreaterThan(a.avgR)
    expect(a.reviews).toHaveLength(30)
    expect(a.total7).toBeLessThanOrEqual(a.total30)
  })
  it('determinístico e ignora suspensos', () => {
    expect(simulateLoad(deck, 0.9, { now: NOW }).total30).toBe(simulateLoad(deck, 0.9, { now: NOW }).total30)
    const sus = deck.map(c => ({ ...c, suspended: { at: 0, why: 'x' } }))
    expect(simulateLoad(sus, 0.9, { now: NOW }).total30).toBe(0)
  })
})

describe('EncounterLog experimental', () => {
  it('reforço parcial, monotônico e limitado a 1', () => {
    expect(encounterR(0.8, 0)).toBe(0.8)
    expect(encounterR(0.8, 1)).toBeCloseTo(0.83, 6)
    expect(encounterR(0.8, 50)).toBeLessThanOrEqual(1)
  })
})

describe('simulador: novos e vários idiomas (revisão P4 do #62)', () => {
  const fresh = (n: number): Card[] => Array.from({ length: n }, (_, i) => ({ id: 'n' + i, word: 'w', lemma: 'n' + i, front: 'w', created: i, state: 'new' }))
  it('baralho só de novos tem carga no dia em que entram (passos de aprendizagem)', () => {
    const s = simulateLoad(fresh(30), 0.9, { now: NOW, newPerDay: 10 })
    expect(s.reviews[0]).toBe(20)
    expect(s.total7).toBeGreaterThanOrEqual(60)
  })
  it('soma por idioma: cada um com os próprios pesos e a própria cota', () => {
    const wSlow = [0.1, 0.2, 0.3, 0.5, 6.4133, 0.8334, 3.0194, 0.001, 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014, 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]
    const a = simulateLoad(fresh(20), 0.9, { now: NOW, newPerDay: 5 }), b = simulateLoad(fresh(20), 0.9, { now: NOW, newPerDay: 2, w: wSlow })
    const c = combineSims([a, b])
    expect(c.reviews[0]).toBe(a.reviews[0] + b.reviews[0])
    expect(c.total30).toBeCloseTo(a.total30 + b.total30, 9)
    expect(c.newPerDay).toBe(7)
    expect(c.avgR).toBeGreaterThanOrEqual(Math.min(a.avgR, b.avgR) - 1e-9)
    expect(c.avgR).toBeLessThanOrEqual(Math.max(a.avgR, b.avgR) + 1e-9)
  })
})
