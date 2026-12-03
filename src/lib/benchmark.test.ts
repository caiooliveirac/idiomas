import { describe, expect, it } from 'vitest'
import { benchmark, sm2Step } from './benchmark'
import { FSRS6_W, type Grade } from './fsrs'
import type { History } from './schedule/optimize'

const D = 864e5
/** Históricos sintéticos gerados por uma memória exponencial que cresce a cada acerto (FSRS deve ganhar do piso). */
function synth(n: number, seed = 7): History[] {
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  return Array.from({ length: n }, (_, c) => {
    const h: History = [{ t: c * 1000, g: 3 }]
    let S = 2, t = c * 1000
    for (let k = 0; k < 8; k++) {
      const gap = Math.max(1, Math.round(S * (0.5 + rnd() * 2)))
      t += gap * D
      const ok = rnd() < Math.pow(0.9, gap / S)
      h.push({ t, g: (ok ? 3 : 1) as Grade })
      S = ok ? S * 2.5 : Math.max(1, S * 0.4)
    }
    return h
  })
}

describe('benchmark de algoritmos (I-09)', () => {
  it('SM-2: intervalos 1, 6, 15 e volta a 1 no erro', () => {
    let st = { ef: 2.5, n: 0, I: 0 }
    const Is = [3, 3, 3, 1].map(g => (st = sm2Step(st, g as Grade)).I)
    expect(Is).toEqual([1, 6, 15, 1])
  })
  it('compara todos no mesmo conjunto e ordena por log loss', () => {
    const rows = benchmark(synth(150), FSRS6_W)
    expect(rows.map(r => r.id).sort()).toEqual(['fsrs5', 'fsrs6', 'media', 'sm2'])
    const n = rows[0].m.n
    expect(n).toBeGreaterThan(500); expect(rows.every(r => r.m.n === n)).toBe(true)
    for (let i = 1; i < rows.length; i++) expect(rows[i].m.logLoss).toBeGreaterThanOrEqual(rows[i - 1].m.logLoss)
    // num mundo de memória exponencial, o FSRS separa melhor o que se lembra do que a média (AUC)
    const by = Object.fromEntries(rows.map(r => [r.id, r.m]))
    expect(by.fsrs6.auc!).toBeGreaterThan(by.media.auc ?? 0.5)
  })
  it('pesos personalizados entram como linha própria', () => {
    const w = [...FSRS6_W]; w[0] = 0.5
    expect(benchmark(synth(20), w).some(r => r.id === 'atual')).toBe(true)
  })
})
