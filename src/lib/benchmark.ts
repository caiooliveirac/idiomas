// I-09 · Benchmark de algoritmos no histórico do próprio Caio, no espírito do srs-benchmark
// [INSPIRADO EM: open-spaced-repetition/srs-benchmark, https://github.com/open-spaced-repetition/srs-benchmark, métricas
// log loss, RMSE por bins e AUC]. Só lê: não muda pesos nem agenda (isso continua no otimizador do W02, com hold-out).
// Modelos: FSRS-6 padrão, os pesos em uso (personalizados), FSRS-5 padrão, SM-2 (curva exponencial 0,9^(t/I), a mesma
// suposição do srs-benchmark para algoritmos sem curva própria) e a média móvel de acertos (o piso que qualquer modelo
// precisa bater). Itens iguais aos do otimizador: cada revisão a ≥ 1 dia da anterior, lembrou = nota > 1.
import { dayNo, FSRS5_W, FSRS6_W, type Grade, type Metrics } from './fsrs'
import { evaluate, metricsOf, type History } from './schedule/optimize'

export interface BenchRow { id: 'fsrs6' | 'atual' | 'fsrs5' | 'sm2' | 'media'; name: string; m: Metrics }
interface It { y: number; t: number; nrev: number; lapses: number; time: number; p: { sm2: number } }

/** SM-2 clássico (SuperMemo 2 / Anki antigo): EF, repetições e intervalo; nota 1–4 → q 1, 3, 4, 5. */
export function sm2Step(st: { ef: number; n: number; I: number }, g: Grade) {
  const q = [0, 1, 3, 4, 5][g]
  const ef = Math.max(1.3, st.ef + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)))
  if (q < 3) return { ef, n: 0, I: 1 }
  const n = st.n + 1
  return { ef, n, I: n === 1 ? 1 : n === 2 ? 6 : Math.max(1, Math.round(st.I * ef)) }
}

function items(hs: History[]): It[] {
  const out: It[] = []
  for (const h of hs) {
    let st = { ef: 2.5, n: 0, I: 0 }, nrev = 0, lapses = 0
    for (let k = 0; k < h.length; k++) {
      if (k > 0) {
        const t = dayNo(h[k].t) - dayNo(h[k - 1].t)
        if (t >= 1) {
          out.push({ y: h[k].g > 1 ? 1 : 0, t, nrev, lapses, time: h[k].t, p: { sm2: st.I > 0 ? Math.pow(0.9, t / st.I) : 0.5 } })
          nrev++; if (h[k].g === 1) lapses++
        }
      }
      // revisões no mesmo dia (passos de aprendizagem) não mexem no SM-2 depois da primeira
      if (k === 0 || dayNo(h[k].t) !== dayNo(h[k - 1].t)) st = sm2Step(st, h[k].g)
    }
  }
  return out.sort((a, b) => a.time - b.time)
}

/** Compara os modelos no mesmo conjunto de revisões. `current` são os pesos em uso no idioma. */
export function benchmark(hs: History[], current: readonly number[]): BenchRow[] {
  const its = items(hs)
  let ok = 0
  const mean = its.map((it, i) => { const p = (ok + 0.9 * 4) / (i + 4); ok += it.y; return p })   // média com prior de 90 %, sem olhar o futuro
  const same = current.length === FSRS6_W.length && current.every((x, i) => Math.abs(x - FSRS6_W[i]) < 1e-9)
  const rows: BenchRow[] = [
    { id: 'fsrs6', name: 'FSRS-6 padrão', m: evaluate(hs, FSRS6_W) },
    ...(same ? [] : [{ id: 'atual' as const, name: 'FSRS-6 com os seus pesos', m: evaluate(hs, current) }]),
    { id: 'fsrs5', name: 'FSRS-5 padrão', m: evaluate(hs, FSRS5_W) },
    { id: 'sm2', name: 'SM-2 (Anki antigo)', m: metricsOf(its.map(x => x.p.sm2), its) },
    { id: 'media', name: 'Média de acertos (piso)', m: metricsOf(mean, its) },
  ]
  return rows.sort((a, b) => (a.m.logLoss || Infinity) - (b.m.logLoss || Infinity))
}
