import { describe, expect, it } from 'vitest'
import { step, pCorrect, PARAMS, DAY } from './bkt'
import type { LevelState } from './types'

// Dados sintéticos pelo processo gerador do BKT (como pyBKT/generate/synthetic_data): o estimador
// precisa prever bem respostas de um aluno cujo estado verdadeiro conhecemos.
function rng(seed: number) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) }

function auc(y: number[], p: number[]) {
  const idx = p.map((_, i) => i).sort((a, b) => p[a] - p[b]); let r = 0, pos = 0
  idx.forEach((i, k) => { if (y[i]) { r += k + 1; pos++ } })
  return (r - pos * (pos + 1) / 2) / (pos * (y.length - pos))
}

describe('estimador em dados sintéticos', () => {
  it('previsões discriminam (AUC ≥ 0,75) e são calibradas (erro por decil ≤ 0,08)', () => {
    const R = rng(42), k = PARAMS.rcl, y: number[] = [], p: number[] = [], known: number[] = [], est: number[] = []
    for (let item = 0; item < 300; item++) {
      let truth = R() < k.prior, s: LevelState | undefined
      for (let t = 0; t < 12; t++) {
        const pred = s ? s.p : k.prior
        const ok = truth ? R() > k.slip : R() < k.guess
        y.push(+ok); p.push(pCorrect(pred, k))
        s = step(s, { t: t * DAY * 0, item: 'i' + item, level: 'rcl', ok })
        if (!truth && R() < k.learn) truth = true
      }
      known.push(+truth); est.push(s!.p)
    }
    expect(auc(y, p)).toBeGreaterThanOrEqual(0.75)
    const order = p.map((_, i) => i).sort((a, b) => p[a] - p[b])
    for (let d = 0; d < 10; d++) {
      const sl = order.slice(Math.floor(d * order.length / 10), Math.floor((d + 1) * order.length / 10))
      const mp = sl.reduce((a, i) => a + p[i], 0) / sl.length, my = sl.reduce((a, i) => a + y[i], 0) / sl.length
      expect(Math.abs(mp - my)).toBeLessThanOrEqual(0.08)
    }
    // o estado final estimado separa quem aprendeu de quem não aprendeu
    expect(auc(known, est)).toBeGreaterThanOrEqual(0.9)
  })
})
