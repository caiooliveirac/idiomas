// W08 fatia 5: camada RPG do mentor-residencia (fera da semana, foco, equipamento, combos, bestiário).
import { describe, it, expect } from 'vitest'
import { makeEvent, type LearningEvent } from '../events'
import { DAY } from '../fsrs'
import { xpLedger, TRACKS, type Track } from './economy'
import { weekDays } from './week'
import type { Attr } from './hero'
import {
  beast, beastFor, beastHp, ghostXp, prevWeeks, combos, recoveredIn, longRecalls, gearOf, pickFocus, focusOf,
  suggestFocus, recordKill, killsBy, BEASTS, HP_MIN, COMBO_HP, type Combo,
} from './rpg'

const WEEK = '2026-11-30'                       // segunda-feira
const T0 = new Date(2026, 10, 30, 9).getTime()  // segunda, 9 h
let seq = 0
const rnd = () => ((seq++ * 7919) % 1000) / 1000
const ev = (x: Partial<LearningEvent>, t = T0) => makeEvent({ src: 't', modality: 'recall', result: 'done', kind: 'read_done', ...x } as any, 'de', t, rnd)
const rev = (item: string, grade: 1 | 2 | 3 | 4, t: number, elapsed: number, state: 0 | 1 | 2 | 3 = 2, hints = 0) =>
  ev({ kind: 'review', item, grade, result: grade === 1 ? 'fail' : 'ok', hints, rv: { state, last: t - elapsed * DAY, elapsed, scheduled: elapsed, ret: 0.9, before: { S: 10, state }, after: { S: 20 } } } as any, t)
const zero = () => Object.fromEntries(TRACKS.map(t => [t, 0])) as Record<Track, number>
const attr = (id: Track, won: number, total: number, patrol = 0): Attr => ({ id, name: id, won, patrol, total, frac: won / total })

describe('fera da semana', () => {
  it('a fraqueza gira por semana e é determinística por idioma', () => {
    expect(beastFor('de', WEEK)).toEqual(beastFor('de', WEEK))
    const ws = [WEEK, ...prevWeeks(WEEK, 4)]
    expect(new Set(ws.map(w => beastFor('de', w).id)).size).toBe(5)       // 5 semanas seguidas, 5 feras
    expect(BEASTS.map(b => b.weak).sort()).toEqual([...TRACKS].sort())
  })
  it('semanas anteriores são segundas-feiras', () => {
    expect(prevWeeks(WEEK, 2)).toEqual(['2026-11-23', '2026-11-16'])
  })
  it('HP é o seu ritmo das 4 semanas fechadas, com piso e desconto de plantão', () => {
    const byDay: Record<string, number> = { '2026-11-24': 100, '2026-11-17': 100, '2026-11-10': 100, '2026-11-03': 100, '2026-11-30': 999 }
    expect(ghostXp(byDay, WEEK)).toBe(100)                                    // a semana corrente não entra
    expect(beastHp(100, 0)).toBe(100)
    expect(beastHp(100, 2)).toBe(76)
    expect(beastHp(1000, 7)).toBe(550)                                        // piso de 55 %
    expect(beastHp(0, 0)).toBe(HP_MIN)
  })
  it('volume sem evidência não tira HP', () => {
    const evs = Array.from({ length: 500 }, (_, i) => ev({ kind: 'read_done', modality: 'read', result: 'done', n: 300 }, T0 + i * 60e3))
    const L = xpLedger(evs)
    const wbt = zero(); for (const t of TRACKS) wbt[t] = L.byTrack[t]
    const cs = combos({ week: WEEK, events: evs, weekByTrack: wbt, boss: 'ready' })
    const v = beast({ lang: 'de', week: WEEK, today: '2026-12-02', weekByTrack: wbt, byDay: L.byDay, shieldDays: 0, focus: null, gear: [], combos: cs })
    expect(v.dealt).toBe(0)
    expect(cs.every(c => !c.done)).toBe(true)
  })
  it('fraqueza, foco e equipamento multiplicam só o XP da própria trilha; combo tira 10 % do HP', () => {
    const def = beastFor('de', WEEK), other = TRACKS.find(t => t !== def.weak)!
    const wbt = zero(); wbt[def.weak] = 20; wbt[other] = 20
    const gear = gearOf([attr(other, 3, 3)])                                  // épico: +20 %
    const done: Combo = { id: 'triade', title: 'x', desc: '', have: 3, need: 3, done: true, go: '', next: '' }
    const v = beast({ lang: 'de', week: WEEK, today: WEEK, weekByTrack: wbt, byDay: {}, shieldDays: 0, focus: other, gear, combos: [done] })
    const weak = v.log.find(l => l.tags.includes('fraqueza'))!, foc = v.log.find(l => l.tags.includes('foco'))!
    expect(weak.dmg).toBe(30)
    expect(foc.dmg).toBe(Math.round(20 * 1.55))
    expect(v.log.find(l => l.tags.includes('combo'))!.dmg).toBe(Math.round(HP_MIN * COMBO_HP))
    expect(v.hp).toBe(HP_MIN)
    expect(v.defeated).toBe(true)
    expect(v.expected).toBe(Math.round(HP_MIN / 7))                          // segunda: 1/7 do ritmo
  })
  it('item enferrujado (território em patrulha) não dá bônus', () => {
    const def = beastFor('de', WEEK), other = TRACKS.find(t => t !== def.weak)!
    const wbt = zero(); wbt[other] = 10
    const v = beast({ lang: 'de', week: WEEK, today: WEEK, weekByTrack: wbt, byDay: {}, shieldDays: 0, focus: null, gear: gearOf([attr(other, 3, 3, 1)]), combos: [] })
    expect(v.dealt).toBe(10)
  })
})

describe('foco da semana', () => {
  it('trava até domingo e expira na semana seguinte', () => {
    const f = pickFocus(null, WEEK, 'ouvir', T0)
    expect('error' in f).toBe(false)
    expect(focusOf(f as any, WEEK)).toBe('ouvir')
    expect('error' in pickFocus(f as any, WEEK, 'ler', T0)).toBe(true)
    expect(focusOf(f as any, '2026-12-07')).toBe(null)
    expect('error' in pickFocus(f as any, '2026-12-07', 'ler', T0)).toBe(false)
  })
  it('sugere a trilha mais fraca, ou a fraqueza da fera', () => {
    const def = BEASTS[0]
    expect(suggestFocus(attr('falar', 0, 4), def)).toBe('falar')
    expect(suggestFocus(null, def)).toBe(def.weak)
  })
})

describe('equipamento', () => {
  it('três graus pela fração de territórios', () => {
    const g = gearOf([attr('vocab', 0, 7), attr('ler', 2, 5), attr('falar', 3, 4), attr('escrever', 1, 4)])
    expect(g.map(x => x.tier)).toEqual([1, 2, 3, 1])
    expect(g[0].next).toEqual({ name: 'Fichário de campo', need: 3 })
    expect(g[1].next).toEqual({ name: 'Biblioteca de bolso', need: 2 })
    expect(g[2].next).toBe(null)
    expect(g[3].next!.need).toBe(1)
  })
})

describe('combos de sinergia', () => {
  const days = new Set(weekDays(WEEK))
  it('ciclo do erro exige acerto limpo em outro dia', () => {
    const sameDay = [rev('a', 1, T0, 10), rev('a', 3, T0 + 600e3, 0, 3)]
    expect(recoveredIn(sameDay, days)).toEqual([])
    const nextDay = [rev('a', 1, T0 - 3 * DAY, 10), rev('a', 3, T0 + DAY, 3, 3)]
    expect(recoveredIn(nextDay, days)).toEqual(['a'])
    const hint = [rev('a', 1, T0 - 3 * DAY, 10), rev('a', 3, T0 + DAY, 3, 3, 1)]
    expect(recoveredIn(hint, days)).toEqual([])
    const drill = [ev({ kind: 'drill', item: 'd1', result: 'fail' }, T0 - DAY), ev({ kind: 'drill', item: 'd1', result: 'ok' }, T0)]
    expect(recoveredIn(drill, days)).toEqual(['d1'])
    const self = [
      ev({ kind: 'shadowing', modality: 'speak', item: 's1', result: 'fail', meta: { self: 1, asr: false } } as any, T0 - DAY),
      ev({ kind: 'shadowing', modality: 'speak', item: 's1', result: 'ok', meta: { self: 4, asr: false } } as any, T0),
    ]
    expect(recoveredIn(self, days)).toEqual([])                               // autoavaliação não é evidência
  })
  it('memória longa conta revisões vencidas com ≥ 21 dias', () => {
    expect(longRecalls([rev('a', 3, T0, 25), rev('b', 3, T0, 20), rev('c', 1, T0, 30), rev('d', 3, T0, 30, 1)], days)).toBe(1)
  })
  it('tríade e ponte saem do XP por trilha; chefe trancado mostra o motivo', () => {
    const wbt = zero(); wbt.vocab = 5; wbt.ouvir = 5; wbt.escrever = 3
    const cs = combos({ week: WEEK, events: [], weekByTrack: wbt, boss: 'locked' })
    const by = Object.fromEntries(cs.map(c => [c.id, c]))
    expect(by.triade.done).toBe(true)
    expect(by.ponte.done).toBe(true)
    expect(by.chefe.locked).toBeTruthy()
    const only = zero(); only.vocab = 5
    const c2 = Object.fromEntries(combos({ week: WEEK, events: [], weekByTrack: only, boss: 'defeated' }).map(c => [c.id, c]))
    expect(c2.triade.done).toBe(false); expect(c2.ponte.have).toBe(0); expect(c2.chefe.done).toBe(true)
  })
})

describe('bestiário', () => {
  it('grava a fera derrubada uma vez e não apaga', () => {
    const wbt = zero(); wbt.vocab = 500
    const v = beast({ lang: 'de', week: WEEK, today: WEEK, weekByTrack: wbt, byDay: {}, shieldDays: 0, focus: null, gear: [], combos: [] })
    const b = recordKill(null, WEEK, v, T0)!
    expect(b[WEEK].beast).toBe(v.def.id)
    expect(recordKill(b, WEEK, v, T0 + 1)).toBe(null)
    expect(killsBy(b)[v.def.id]).toBe(1)
    const lost = beast({ lang: 'de', week: WEEK, today: WEEK, weekByTrack: zero(), byDay: {}, shieldDays: 0, focus: null, gear: [], combos: [] })
    expect(recordKill(null, WEEK, lost, T0)).toBe(null)
  })
})
