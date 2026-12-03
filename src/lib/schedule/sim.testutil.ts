// Aluno sintético para testar o otimizador e o simulador de carga (só testes).
import { FSRS6_W, FSRS5_W, model, DAY, type Grade } from '../fsrs'
import type { History } from './optimize'
/** Aluno sintético: a memória segue os pesos `truth`; o app agenda com `sched`. */
export function simulate(truth: readonly number[], nCards: number, seed = 1, sched: readonly number[] = FSRS6_W, horizon = 365): History[] {
  let a = seed
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const T = model(truth), A = model(sched)
  const t0 = new Date(2026, 0, 1, 12).getTime()
  const out: History[] = []
  for (let c = 0; c < nCards; c++) {
    const start = t0 + Math.floor(rnd() * 120) * DAY
    let day = 0, h: History = []
    // primeira vista + um passo no mesmo dia
    let g: Grade = rnd() < 0.2 ? 1 : rnd() < 0.15 ? 4 : 3
    let mt = T.step(null, 0, g), ma = A.step(null, 0, g)
    h.push({ t: start, g })
    if (g !== 4) { g = 3; mt = T.step(mt, 0, g); ma = A.step(ma, 0, g); h.push({ t: start + 10 * 6e4, g }) }
    while (day < horizon) {
      const ivl = Math.max(1, Math.round(A.ivl(ma.S, 0.9) * (0.8 + 0.5 * rnd())))
      day += ivl
      const r = T.R(ivl, mt.S)
      g = rnd() < r ? (rnd() < 0.1 ? 2 : rnd() < 0.1 ? 4 : 3) : 1
      mt = T.step(mt, ivl, g); ma = A.step(ma, ivl, g)
      h.push({ t: start + day * DAY, g })
      if (g === 1) { mt = T.step(mt, 0, 3); ma = A.step(ma, 0, 3); h.push({ t: start + day * DAY + 6e5, g: 3 }) }
    }
    out.push(h)
  }
  return out
}
/** Memória "verdadeira" diferente do padrão: o FSRS-5 (curva mais íngreme). */
export const TRUTH = FSRS5_W

