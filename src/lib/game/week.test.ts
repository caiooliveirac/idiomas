import { describe, it, expect } from 'vitest'
import { weekStart, weekDays, weekRec, weekState, toggleShield, SHIELD_MONTH_MAX } from './week'

const set = (...d: string[]) => new Set(d)

describe('semana', () => {
  it('começa na segunda (ISO)', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-30')   // quinta → segunda
    expect(weekStart('2026-12-06')).toBe('2026-11-30')   // domingo
    expect(weekStart('2026-11-30')).toBe('2026-11-30')
    expect(weekDays('2026-11-30')).toHaveLength(7)
  })
  it('conta 0–7 e o congelamento cobre só 1 dia, sem acumular', () => {
    const w = weekRec('2026-11-23', set('2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26'), set(), 5, '2026-12-03')
    expect(w.days).toBe(4); expect(w.freeze).toBe(true); expect(w.credited).toBe(5); expect(w.met).toBe(true)
    const w2 = weekRec('2026-11-23', set('2026-11-23', '2026-11-24', '2026-11-25'), set(), 5, '2026-12-03')
    expect(w2.freeze).toBe(false); expect(w2.met).toBe(false)
  })
  it('semana vazia não ganha congelamento', () => {
    expect(weekRec('2026-11-23', set(), set(), 2, '2026-12-03').credited).toBe(0)
  })
  it('plantão conta como dia de estudo', () => {
    const w = weekRec('2026-11-23', set('2026-11-23', '2026-11-24', '2026-11-25'), set('2026-11-26', '2026-11-27'), 5, '2026-12-03')
    expect(w.shield).toBe(2); expect(w.met).toBe(true)
  })
  it('semana corrente nunca é falha e não usa congelamento antes de acabar', () => {
    const s = weekState(set('2026-11-30'), set(), '2026-12-01')
    expect(s.current.partial).toBe(true); expect(s.current.freeze).toBe(false)
    expect(s.run).toBe(0)
  })
  it('falhar uma semana zera a série mas não apaga semanas anteriores', () => {
    const act = set(...weekDays('2026-11-09').slice(0, 5), ...weekDays('2026-11-16').slice(0, 1), ...weekDays('2026-11-23').slice(0, 5))
    const s = weekState(act, set(), '2026-11-30')
    expect(s.weeks.map(w => w.met).slice(0, 3)).toEqual([true, false, true])
    expect(s.run).toBe(1); expect(s.best).toBe(1)
  })
  it('meta sobe depois de 4 semanas cumpridas e desce depois de 3 falhadas', () => {
    const wk = ['2026-10-05', '2026-10-12', '2026-10-19', '2026-10-26']
    const s = weekState(set(...wk.flatMap(w => weekDays(w))), set(), '2026-11-02')
    expect(s.goal).toBe(6)
    const s2 = weekState(set('2026-10-05'), set(), '2026-11-02')
    expect(s2.goal).toBe(4)
  })
})

describe('escudo de plantão', () => {
  it('marca só hoje ou adiante', () => {
    expect('error' in toggleShield([], '2026-12-01', '2026-12-03')).toBe(true)
    expect(toggleShield([], '2026-12-05', '2026-12-03')).toEqual({ list: ['2026-12-05'] })
  })
  it('desmarca dia futuro, não passado', () => {
    expect(toggleShield(['2026-12-05'], '2026-12-05', '2026-12-03')).toEqual({ list: [] })
    expect('error' in toggleShield(['2026-12-01'], '2026-12-01', '2026-12-03')).toBe(true)
  })
  it(`no máximo ${SHIELD_MONTH_MAX} por mês`, () => {
    const l = Array.from({ length: SHIELD_MONTH_MAX }, (_, i) => `2026-12-${String(i + 10).padStart(2, '0')}`)
    expect('error' in toggleShield(l, '2026-12-30', '2026-12-03')).toBe(true)
    expect('list' in toggleShield(l, '2027-01-02', '2026-12-03')).toBe(true)
  })
})

import { blockDays, toggleShieldBlock } from './week'
describe('escudo pela agenda do W02', () => {
  it('expande bloqueios em dias', () => {
    expect(blockDays([{ from: '2026-12-30', to: '2027-01-01', mode: 'off' }])).toEqual(['2026-12-30', '2026-12-31', '2027-01-01'])
  })
  it('marca como bloqueio leve de um dia e desmarca', () => {
    const r = toggleShieldBlock([], '2026-12-05', '2026-12-03')
    expect(r).toEqual({ blocks: [{ from: '2026-12-05', to: '2026-12-05', mode: 'light', note: 'plantão' }] })
    expect(toggleShieldBlock((r as any).blocks, '2026-12-05', '2026-12-03')).toEqual({ blocks: [] })
  })
  it('não desmarca dia de um bloqueio maior nem marca dia passado', () => {
    const b = [{ from: '2026-12-10', to: '2026-12-12', mode: 'off' as const }]
    expect('error' in toggleShieldBlock(b, '2026-12-11', '2026-12-03')).toBe(true)
    expect('error' in toggleShieldBlock([], '2026-12-01', '2026-12-03')).toBe(true)
  })
})
