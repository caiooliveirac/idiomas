// Simulador de carga (adendo Meta, D-33): quantas revisões nos próximos 7 e 30 dias com cada retenção-alvo.
// [INSPIRADO EM: simulador do FSRS (fsrs-rs simulation.rs / helper "workload vs DR"), https://github.com/open-spaced-repetition/fsrs-rs, BSD-3-Clause]
// Monte Carlo determinístico: cada card segue o modelo; lembra com probabilidade R; erro → reaprende no dia e volta.
import { modelFor, dayNo, isNew, type Card } from '../fsrs'
import { rng } from './agenda'

export interface SimResult { ret: number; days: number; reviews: number[]; total7: number; total30: number; lapses: number; avgR: number; newPerDay: number }

export function simulateLoad(cards: Card[], ret: number, opts: { now: number; w?: readonly number[] | null; days?: number; newPerDay?: number; runs?: number; seed?: string }): SimResult {
  const days = opts.days ?? 30, runs = opts.runs ?? 8, M = modelFor(opts.w), today = dayNo(opts.now)
  const reviews = new Array(days).fill(0)
  let lapses = 0, rSum = 0, rN = 0
  const r = rng(opts.seed ?? 'sim:' + ret)
  const newPool = cards.filter(isNew).length
  for (let run = 0; run < runs; run++) {
    // estado por card: [S, D, dia da última revisão, dia do vencimento]
    const st: [number, number, number, number][] = []
    for (const c of cards) {
      if (c.suspended || isNew(c)) continue
      if (!c.S || !c.D) continue
      const last = c.last ? dayNo(c.last) : today
      const due = c.state === 'review' ? Math.max(today, dayNo(c.due || opts.now)) : today
      st.push([c.S, c.D, last, due])
    }
    let pool = newPool
    for (let d = 0; d < days; d++) {
      const day = today + d
      // novos do dia
      const add = Math.min(pool, opts.newPerDay ?? 0); pool -= add
      for (let k = 0; k < add; k++) { const m = M.step(null, 0, 3); st.push([m.S, m.D, day, day + M.ivl(m.S, ret)]) }
      for (const x of st) {
        if (x[3] !== day) continue
        const t = day - x[2], R = M.R(t, x[0])
        rSum += R; rN++
        reviews[d]++
        const ok = r() < R
        let m = M.step({ S: x[0], D: x[1] }, t, ok ? 3 : 1)
        if (!ok) { lapses++; reviews[d]++; m = M.step(m, 0, 3) }
        x[0] = m.S; x[1] = m.D; x[2] = day; x[3] = day + M.ivl(m.S, ret)
      }
    }
  }
  const avg = reviews.map(v => v / runs)
  return { ret, days, reviews: avg, total7: avg.slice(0, 7).reduce((a, b) => a + b, 0), total30: avg.reduce((a, b) => a + b, 0), lapses: lapses / runs, avgR: rN ? rSum / rN : NaN, newPerDay: opts.newPerDay ?? 0 }
}
