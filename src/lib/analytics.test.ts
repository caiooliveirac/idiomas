import { describe, expect, it } from 'vitest'
import { loadDelta, loadSentences } from './analytics'

const rows = [{ ret: 0.85, total7: 70, total30: 300, avgR: 0.86 }, { ret: 0.9, total7: 100, total30: 414, avgR: 0.905 }, { ret: 0.95, total7: 180, total30: 750, avgR: 0.95 }]
describe('custo da retenção (I-103)', () => {
  it('calcula a diferença relativa em 30 dias', () => {
    const d = loadDelta(rows, 0.85, 0.9)!
    expect(d.extra30).toBe(114); expect(d.pct30).toBeCloseTo(0.38); expect(d.perDay).toBeCloseTo(3.8)
    expect(loadDelta(rows, 0.8, 0.9)).toBeNull()
    expect(loadDelta([{ ret: 0.85, total7: 0, total30: 0, avgR: NaN }, rows[1]], 0.85, 0.9)).toBeNull()
  })
  it('gera a frase "+38 %" e a lembrança prevista', () => {
    const s = loadSentences(rows, 0.9)
    expect(s[0]).toBe('Se quiser 90 % em vez de 85 %: +38 % de revisões em 30 dias (+4 por dia).')
    expect(s[1]).toMatch(/95 % em vez de 90 %: \+81 %/)
    expect(s[2]).toMatch(/lembrança prevista.*91 %/)
  })
})
