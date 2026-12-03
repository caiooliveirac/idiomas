import { describe, expect, it } from 'vitest'
import { bktStep, pCorrect, step, label, fresh, DAY, PARAMS } from './bkt'
import { build, summary, topLevel, uncertain, type Evidence } from './index'
import fixture from './fixtures/bkt-pybkt.json'

describe('BKT: paridade com o pyBKT (predict_onestep, sem esquecimento)', () => {
  for (const [i, f] of fixture.entries()) {
    it(`caso ${i}: ${JSON.stringify(f.params)} ${f.seq.join('')}`, () => {
      const k = { ...f.params, forgetDay: 0 }
      let p = k.prior
      f.seq.forEach((c, t) => {
        expect(p).toBeCloseTo(f.pKnown[t], 5)
        expect(pCorrect(p, k)).toBeCloseTo(f.pCorrect[t], 5)
        p = bktStep(p, c === 1, k)
      })
    })
  }
})

const ev = (t: number, ok: boolean, level: Evidence['level'] = 'rcl', item = 'w:haus', w?: number): Evidence => ({ t: t * DAY, item, level, ok, w, modality: 'cards' })

describe('BKT: propriedades', () => {
  it('acerto nunca baixa p; erro nunca sobe', () => {
    for (const p of [0.05, 0.3, 0.6, 0.95]) for (const l of Object.keys(PARAMS) as (keyof typeof PARAMS)[]) {
      const s = { ...fresh(l), p, n: 1, last: 0 }
      expect(step(s, { t: 0, item: 'x', level: l, ok: true }).p).toBeGreaterThanOrEqual(p)
      expect(step(s, { t: 0, item: 'x', level: l, ok: false }).p).toBeLessThanOrEqual(p + PARAMS[l].learn * (1 - p) + 1e-9)
    }
  })
  it('esquecimento: o mesmo erro depois de meses deixa p mais baixo do que logo em seguida', () => {
    let s = step(undefined, ev(0, true)); s = step(s, ev(1, true)); s = step(s, ev(2, true))
    const soon = step(s, ev(3, true)).p, late = step(s, ev(200, true)).p
    expect(late).toBeLessThan(soon)
  })
  it('peso fraco mexe menos que peso cheio', () => {
    const a = step(undefined, ev(0, true, 'cmp', 'x', 1)).p, b = step(undefined, ev(0, true, 'cmp', 'x', 0.3)).p
    expect(b).toBeLessThan(a); expect(b).toBeGreaterThan(PARAMS.cmp.prior)
  })
})

describe('Rótulos: sem evidência ≠ não sabe', () => {
  it('nenhum evento → sem evidência', () => expect(label(undefined, 'prd', 0)).toBe('sem_evidencia'))
  it('um acerto só → incerto', () => expect(label(step(undefined, ev(0, true)), 'rcl', 0)).toBe('incerto'))
  it('cinco erros → não sabe', () => {
    let s; for (let i = 0; i < 5; i++) s = step(s, ev(i, false))
    expect(label(s, 'rcl', 5 * DAY)).toBe('nao_sabe')
  })
  it('acertos repetidos → domina', () => {
    let s; for (let i = 0; i < 6; i++) s = step(s, ev(i * 3, true))
    expect(label(s, 'rcl', 16 * DAY)).toBe('domina')
  })
})

describe('Snapshot', () => {
  const evs: Evidence[] = [ev(0, true), ev(1, false), ev(2, true), ev(3, true, 'prd'), ev(4, true, 'rcl', 'w:犬'), ev(5, false, 'rcl', 'w:كتاب'), ev(6, true, 'rec', 'w:كتاب')]
  it('incremental = de uma vez (idempotente)', () => {
    const all = build(evs), part = build(evs, build(evs.slice(0, 3)))
    expect(part).toEqual(all)
    expect(build(evs, all)).toEqual(all)          // reaplicar não muda nada
  })
  it('acerto em produzir dá evidência fraca para recuperar e reconhecer', () => {
    const s = build([ev(0, true, 'prd', 'w:x')])
    expect(s.items['w:x'].lv.rcl?.n).toBe(1); expect(s.items['w:x'].lv.rec?.n).toBe(1)
    expect(s.items['w:x'].lv.rcl!.nEff).toBeCloseTo(0.5)
  })
  it('funciona com lemas de escritas diferentes (de, ja, ar)', () => {
    const s = build(evs)
    expect(Object.keys(s.items).sort()).toEqual(['w:haus', 'w:犬', 'w:كتاب'].sort())
    const sm = summary(s, 7 * DAY)
    expect(Object.values(sm.prd).reduce((a, b) => a + b, 0)).toBe(3)
    expect(sm.prd.sem_evidencia).toBe(2)
  })
  it('topLevel e incertos', () => {
    const many: Evidence[] = []; for (let i = 0; i < 6; i++) many.push(ev(i * 3, true, 'rcl', 'w:a'))
    many.push(ev(1, true, 'rcl', 'w:b'))
    const s = build(many)
    expect(topLevel(s.items['w:a'], 16 * DAY)).toBe('rcl')
    expect(uncertain(s, 'rcl', 16 * DAY)).toEqual(['w:b'])
  })
})
