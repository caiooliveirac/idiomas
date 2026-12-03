import { describe, expect, it } from 'vitest'
import { planDay, reconcile, newAllowance, fuzzRange, examWindow, dayMode, weekday, defaultAgenda, agendaOf, loadMap, rng, type AgendaCfg } from './agenda'
import { dayOfDate } from '../fsrs'

const T = dayOfDate('2026-12-03')!            // quinta-feira
const iso = (d: number) => new Date(d * 864e5).toISOString().slice(0, 10)
const cfg = (x: Partial<AgendaCfg> = {}): AgendaCfg => ({ ...defaultAgenda(), ...x })
const empty = () => 0
const plan = (ivl: number, c: AgendaCfg = cfg(), exam: number | null = null, load: (d: number) => number = empty, seed = 'c1:3') => planDay({ ivl, today: T, seed, load, cfg: c, exam })

describe('básico', () => {
  it('dia da semana', () => { expect(weekday(T)).toBe(4) })
  it('faixa de fuzz do Anki', () => {
    expect(fuzzRange(1)).toEqual([1, 1])
    expect(fuzzRange(2)).toEqual([2, 2])
    expect(fuzzRange(10)).toEqual([8, 12])     // delta = 1 + 0.15·4.5 + 0.1·3 = 1.975
    expect(fuzzRange(100)[1] - fuzzRange(100)[0]).toBeGreaterThan(8)
    expect(fuzzRange(500, 365)[1]).toBe(365)
  })
  it('determinístico pela semente', () => {
    expect(plan(30).day).toBe(plan(30).day)
    const a = new Set(Array.from({ length: 30 }, (_, i) => plan(30, cfg(), null, empty, 'c' + i).day))
    expect(a.size).toBeGreaterThan(1)
    expect(rng('x')()).toBe(rng('x')())
  })
  it('agendaOf completa campos faltando', () => {
    expect(agendaOf({ cap: 50 } as any)).toMatchObject({ cap: 50, maxIvl: 36500, blocked: [] })
    expect(agendaOf(null).easy).toHaveLength(7)
  })
})

describe('prova-prazo', () => {
  const exam = T + 20
  it('nada vence depois da véspera da prova', () => {
    for (const ivl of [1, 5, 15, 19, 25, 60, 400]) {
      const d = plan(ivl, cfg(), exam).day
      expect(d).toBeLessThanOrEqual(exam - 1)
      expect(d).toBeGreaterThan(T)
    }
  })
  it('intervalo que passaria da prova vira revisão na semana final', () => {
    const r = plan(60, cfg(), exam)
    expect(r.day).toBeGreaterThanOrEqual(exam - 7)
    expect(r.why.join()).toMatch(/semana/)
  })
  it('intervalo curto não é afetado', () => { expect(plan(3, cfg(), exam).day).toBe(plan(3).day) })
  it('prova no passado ou hoje não afeta', () => {
    expect(plan(60, cfg(), T).day).toBe(plan(60).day)
    expect(plan(60, cfg(), T - 3).day).toBe(plan(60).day)
  })
  it('prova amanhã: vence no máximo no dia da prova', () => { expect(plan(30, cfg(), T + 1).day).toBe(T + 1) })
  it('prova em 3 dias: semana final encolhe para o que resta', () => {
    const d = plan(30, cfg(), T + 3).day
    expect(d).toBeGreaterThanOrEqual(T + 1); expect(d).toBeLessThanOrEqual(T + 2)
  })
  it('janela pura', () => {
    expect(examWindow(30, 40, T, T + 20)).toEqual([13, 19, 'revisão final na semana da prova'])
    expect(examWindow(10, 25, T, T + 20)).toEqual([10, 19, 'cortado para antes da prova'])
  })
})

describe('plantão', () => {
  it('dia único bloqueado nunca é escolhido', () => {
    const c = cfg({ blocked: [{ from: iso(T + 10), to: iso(T + 10), mode: 'off' }] })
    expect(dayMode(c, T + 10)).toBe('off')
    for (let i = 0; i < 40; i++) expect(plan(10, c, null, empty, 's' + i).day).not.toBe(T + 10)
  })
  it('faixa inteira bloqueada antecipa para o dia livre anterior', () => {
    const c = cfg({ blocked: [{ from: iso(T + 3), to: iso(T + 15), mode: 'off', note: 'plantão' }] })
    const r = plan(10, c)
    expect(r.day).toBe(T + 2)
    expect(r.why).toContain('antecipado por plantão')
  })
  it('bloqueio começando amanhã adia quando não há dia antes', () => {
    const c = cfg({ blocked: [{ from: iso(T + 1), to: iso(T + 4), mode: 'off' }] })
    const r = plan(2, c)
    expect(r.day).toBe(T + 5)
    expect(r.why).toContain('adiado por plantão')
  })
  it('dia leve recebe menos que um dia normal', () => {
    const c = cfg({ blocked: [{ from: iso(T + 10), to: iso(T + 10), mode: 'light' }] })
    expect(dayMode(c, T + 10)).toBe('light')
    const load = (d: number) => (d === T + 10 ? 40 : 30)
    const n = Array.from({ length: 200 }, (_, i) => plan(10, c, null, load, 'k' + i).day).filter(d => d === T + 10).length
    expect(n).toBe(0)
  })
  it('cards novos: zero em plantão, metade em dia leve', () => {
    const c = cfg({ blocked: [{ from: iso(T), to: iso(T), mode: 'off' }] })
    expect(newAllowance(10, T, 0, c)).toBe(0)
    expect(newAllowance(10, T, 0, cfg({ blocked: [{ from: iso(T), to: iso(T), mode: 'light' }] }))).toBe(5)
    expect(newAllowance(10, T, 0, cfg())).toBe(10)
    const e = [1, 1, 1, 1, 1, 1, 1]; e[weekday(T)] = 0
    expect(newAllowance(10, T, 0, cfg({ easy: e }))).toBe(0)
    e[weekday(T)] = 0.5
    expect(newAllowance(10, T, 0, cfg({ easy: e }))).toBe(5)
  })
})

describe('carga, easy days e teto', () => {
  it('prefere o dia vazio', () => {
    const load = (d: number) => (d === T + 9 ? 0 : 50)
    expect(plan(10, cfg(), null, load).day).toBe(T + 9)
  })
  it('easy day (domingo folga) evita o domingo', () => {
    const c = cfg({ easy: [0, 1, 1, 1, 1, 1, 1] })
    const days = Array.from({ length: 100 }, (_, i) => plan(10, c, null, () => 10, 'e' + i).day)
    expect(days.some(d => weekday(d) === 0)).toBe(false)
  })
  it('teto: dia cheio quase nunca recebe', () => {
    const c = cfg({ cap: 30 })
    const load = (d: number) => (d === T + 10 ? 30 : 29)
    const n = Array.from({ length: 200 }, (_, i) => plan(10, c, null, load, 't' + i).day).filter(d => d === T + 10).length
    expect(n).toBe(0)
    expect(newAllowance(10, T, 30, c)).toBe(0)
  })
  it('acima de 90 dias não balanceia, mas ainda espalha', () => {
    const d = plan(200).day
    const [lo, hi] = fuzzRange(200)
    expect(d - T).toBeGreaterThanOrEqual(lo); expect(d - T).toBeLessThanOrEqual(hi)
  })
})

describe('reconcile', () => {
  it('tira cards de plantão (antecipa) e respeita a prova', () => {
    const c = cfg({ blocked: [{ from: iso(T + 10), to: iso(T + 12), mode: 'off' }] })
    const cards = [
      { id: 'a', due: T + 11, last: T - 10 },
      { id: 'b', due: T + 5, last: T - 2 },
      { id: 'c', due: T + 40, last: T - 30 },
      { id: 'd', due: T, last: T - 3 },
    ]
    const moves = reconcile(cards, c, T, T + 30, loadMap(cards.map(x => x.due)))
    const m = Object.fromEntries(moves.map(x => [x.id, x]))
    expect(m.a.to).toBeLessThan(T + 10); expect(m.a.to).toBeGreaterThan(T)
    expect(m.b).toBeUndefined()
    expect(m.c.to).toBeGreaterThanOrEqual(T + 23); expect(m.c.to).toBeLessThanOrEqual(T + 29)
    expect(m.d).toBeUndefined()
  })
  it('sem dia livre antes, adia para depois do bloqueio', () => {
    const c = cfg({ blocked: [{ from: iso(T + 1), to: iso(T + 4), mode: 'off' }] })
    const moves = reconcile([{ id: 'a', due: T + 2, last: T }], c, T, null, new Map())
    expect(moves[0].to).toBe(T + 5)
  })
  it('adiamento depois de um bloqueio longo espalha em vez de empilhar no primeiro dia livre (crítica 2)', () => {
    const c = cfg({ blocked: [{ from: iso(T + 1), to: iso(T + 20), mode: 'off' }] })
    const cards = Array.from({ length: 40 }, (_, i) => ({ id: 'k' + i, due: T + 2 + (i % 18), last: T - 30 }))
    const moves = reconcile(cards, c, T, null, new Map())
    expect(moves).toHaveLength(40)
    const per = new Map<number, number>(); for (const m of moves) per.set(m.to, (per.get(m.to) || 0) + 1)
    expect(Math.min(...moves.map(m => m.to))).toBe(T + 21)
    expect(Math.max(...per.values())).toBeLessThan(15)   // antes: os 40 caíam em T+21
    expect(Math.max(...moves.map(m => m.to))).toBeLessThanOrEqual(T + 21 + Math.ceil(0.15 * 50))
  })
  it('card que vence no dia da prova também é antecipado (revisão do Codex no #27)', () => {
    const moves = reconcile([{ id: 'a', due: T + 20, last: T - 10 }], cfg(), T, T + 20, new Map())
    expect(moves).toHaveLength(1); expect(moves[0].to).toBeLessThan(T + 20); expect(moves[0].to).toBeGreaterThanOrEqual(T + 13)
  })
  it('dia leve: metade da cota inteira, descontando o que já entrou hoje (revisão do Codex no #27)', () => {
    const light = cfg({ blocked: [{ from: iso(T), to: iso(T), mode: 'light' }] })
    expect(newAllowance(10, T, 0, light, 0)).toBe(5)
    expect(newAllowance(10, T, 0, light, 3)).toBe(2)
    expect(newAllowance(10, T, 0, light, 5)).toBe(0)
    expect(newAllowance(10, T, 0, light, 9)).toBe(0)
    expect(newAllowance(10, T, 0, cfg(), 4)).toBe(6)
  })
  it('agenda sem bloqueio nem prova não move nada', () => {
    expect(reconcile([{ id: 'a', due: T + 9, last: T - 1 }], cfg(), T, null, new Map())).toEqual([])
  })
})
