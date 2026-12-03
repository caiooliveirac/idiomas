import { describe, it, expect } from 'vitest'
import { encounterRows, evalEncounter, predict, logLoss, MIN_REVIEWS, curve as retrievability } from './encounter'
import { rng } from '../experiments'
import type { LearningEvent } from '../events'

const D = 864e5
const rev = (id: string, item: string, t: number, last: number, S: number, grade: 1 | 3): LearningEvent =>
  ({ id, t, lang: 'de', kind: 'review', item, modality: 'recall', result: grade > 1 ? 'ok' : 'fail', grade, src: 'cards', v: 1, rv: { state: 2, last, elapsed: (t - last) / D, scheduled: 10, ret: 0.9, before: { S }, after: {} } } as any)
const enc = (id: string, t: number, items: string[]): LearningEvent => ({ id, t, lang: 'de', kind: 'encounter', modality: 'read', result: 'done', items, src: 'ler', v: 1 } as any)

describe('linhas', () => {
  it('liga o card às formas e pega o último encontro entre as revisões', () => {
    const ev = [enc('e1', 5 * D, ['hund']), enc('e2', 8 * D, ['hunde', 'katze']), enc('e3', 12 * D, ['hund']), rev('r1', 'c1', 10 * D, 0, 10, 3), rev('r2', 'c2', 10 * D, 0, 10, 1)]
    const rows = encounterRows(ev, new Map([['c1', ['hund', 'hunde']], ['c2', ['maus']]]))
    expect(rows).toHaveLength(2)
    expect(rows.find(r => r.y === 1)!.gap).toBeCloseTo(2)   // e2 a 8 d; e3 é depois da revisão
    expect(rows.find(r => r.y === 0)!.gap).toBeNull()
  })
  it('ignora primeira revisão e cards em aprendizagem', () => {
    const r = rev('r', 'c1', 10 * D, 0, 10, 3); (r.rv as any).state = 1
    expect(encounterRows([r], new Map())).toHaveLength(0)
  })
  it('w = 0 é o FSRS puro; w = 1 conta o encontro como revisão', () => {
    const row = { t: 0, y: 1 as const, S: 5, elapsed: 20, gap: 2 }
    expect(predict(row, 0)).toBeCloseTo(retrievability(20, 5)); expect(predict(row, 1)).toBeCloseTo(retrievability(2, 5))
  })
})

function synth(effect: boolean, n = 8000) {
  const r = rng(effect ? 11 : 12)
  return Array.from({ length: n }, (_, i) => {
    const S = 1 + r() * 6, elapsed = 3 + r() * 40, gap = r() < 0.6 ? r() * elapsed : null
    const pTrue = retrievability(effect && gap != null ? elapsed - 0.8 * (elapsed - gap) : elapsed, S)
    return { t: i, y: (r() < pTrue ? 1 : 0) as 0 | 1, S, elapsed, gap }
  })
}
describe('avaliação temporal', () => {
  it('sem dados suficientes, diz quanto falta', () => { const e = evalEncounter(synth(true, 50)); expect(e.enough).toBe(false); expect(e.verdict).toContain(`50/${MIN_REVIEWS}`) })
  it('quando o encontro ajuda de verdade, acha w > 0 e melhora o teste', () => {
    const e = evalEncounter(synth(true)); expect(e.w).toBeGreaterThan(0); expect(e.z).toBeGreaterThan(2); expect(e.verdict).toContain('melhorou')
  })
  it('quando não ajuda, não inventa ganho', () => {
    const rows = synth(false), e = evalEncounter(rows)
    expect(e.verdict).not.toContain('melhorou')
    expect(logLoss(rows, 1)).toBeGreaterThan(logLoss(rows, 0))
  })
})
