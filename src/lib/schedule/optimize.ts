// Otimizador pessoal do FSRS-6 e métricas de calibração (W02, D-14).
// [INSPIRADO EM: fsrs-rs training.rs / training_v6.rs / parameter_initialization.rs, https://github.com/open-spaced-repetition/fsrs-rs, BSD-3-Clause]
// Método: pré-treino de S0 por nota (BCE + prior |s − padrão|/16, Laplace, S0 monotônico); depois Adam sobre os 21 pesos
// com gradiente numérico central, L2 para os pesos iniciais (desvios PARAMS_STDDEV, peso 0,5), peso de recência
// 0,25 + 0,75·(i/(n−1))³, cosine annealing, limites do FSRS-6, e só aceita o resultado se a perda em hold-out melhora.
// Mínimos do fsrs-rs: < 8 itens → pesos atuais; < 64 → só S0.
import { FSRS6_W, W_BOUNDS, S_MIN, S_MAX, clipW, dayNo, type Grade, type Metrics } from '../fsrs'

export interface Review { t: number; g: Grade }
/** Histórico de um card, em ordem de tempo, começando na primeira revisão do card novo. */
export type History = Review[]

const PARAMS_STDDEV = [6.43, 9.66, 17.58, 27.85, 0.57, 0.28, 0.6, 0.12, 0.39, 0.18, 0.33, 0.3, 0.09, 0.16, 0.57, 0.25, 1.03, 0.31, 0.32, 0.14, 0.27]
const L2 = 0.5, EPS = 1e-7
export const MIN_ITEMS = 8, MIN_TRAIN = 64, RECOMMENDED = 400
/** Com poucos dados o fsrs-rs faz só ~5 passos de Adam por época; garantimos ao menos MIN_STEPS passos (até 30 épocas). */
const MIN_STEPS = 80
/** Tolerância do hold-out: diferenças menores que isso em log loss são ruído com centenas de itens. */
const HOLDOUT_TOL = 0.005

// ---------- forward rápido (mesmas fórmulas do fsrs.ts, sem arredondamento a 8 casas) ----------
const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
function curve(w: number[]) { const decay = -w[20]; const factor = Math.pow(0.9, 1 / decay) - 1; return { decay, factor } }
interface Item { card: number; k: number; t: number; y: number; wt: number; time: number; nrev: number; lapses: number }
/** Prepara itens: cada revisão com t ≥ 1 dia depois da primeira vira um alvo (lembrou = nota > 1). */
interface Seq { days: number[]; g: Grade[] }
function prep(hs: History[]): { seqs: Seq[]; items: Item[] } {
  const seqs: Seq[] = [], items: Item[] = []
  hs.forEach(h => {
    if (h.length < 2) { if (h.length) seqs.push({ days: h.map(r => dayNo(r.t)), g: h.map(r => r.g) }); return }
    const s: Seq = { days: h.map(r => dayNo(r.t)), g: h.map(r => r.g) }
    const ci = seqs.push(s) - 1
    let nrev = 0, lapses = 0
    for (let k = 1; k < h.length; k++) {
      const dt = s.days[k] - s.days[k - 1]
      if (dt >= 1) { items.push({ card: ci, k, t: dt, y: h[k].g > 1 ? 1 : 0, wt: 1, time: h[k].t, nrev, lapses }); nrev++; if (h[k].g === 1) lapses++ }
    }
  })
  items.sort((a, b) => a.time - b.time)
  const n = items.length
  items.forEach((it, i) => { it.wt = n > 1 ? 0.25 + 0.75 * Math.pow(i / (n - 1), 3) : 1 })
  return { seqs, items }
}

/** Probabilidade prevista para cada item (mesma ordem de `items`). */
function predict(w: number[], seqs: Seq[], items: Item[], only?: Set<number>): Float64Array {
  const { decay, factor } = curve(w)
  const D0 = (g: number) => w[4] - Math.exp((g - 1) * w[5]) + 1
  const D04 = D0(4)
  const byCard = new Map<number, number[]>()
  items.forEach((it, i) => { if (!only || only.has(it.card)) { let a = byCard.get(it.card); if (!a) byCard.set(it.card, (a = [])); a.push(i) } })
  const out = new Float64Array(items.length)
  for (const [ci, idx] of byCard) {
    const s = seqs[ci]
    const want = new Map(idx.map(i => [items[i].k, i]))
    let S = clamp(w[s.g[0] - 1], S_MIN, S_MAX), D = clamp(D0(s.g[0]), 1, 10)
    for (let k = 1; k < s.g.length; k++) {
      const t = s.days[k] - s.days[k - 1], g = s.g[k]
      const r = Math.pow(1 + factor * t / S, decay)
      const i = want.get(k); if (i != null) out[i] = r
      let nS: number
      if (t === 0) { const sinc = Math.pow(S, -w[19]) * Math.exp(w[17] * (g - 3 + w[18])); nS = S * (g >= 2 ? Math.max(sinc, 1) : sinc) }
      else if (g === 1) nS = Math.min(w[11] * Math.pow(D, -w[12]) * (Math.pow(S + 1, w[13]) - 1) * Math.exp((1 - r) * w[14]), S / Math.exp(w[17] * w[18]))
      else nS = S * (1 + Math.exp(w[8]) * (11 - D) * Math.pow(S, -w[9]) * (Math.exp((1 - r) * w[10]) - 1) * (g === 2 ? w[15] : 1) * (g === 4 ? w[16] : 1))
      const nd = D + (-w[6] * (g - 3)) * (10 - D) / 9
      D = clamp(w[7] * D04 + (1 - w[7]) * nd, 1, 10)
      S = clamp(nS, S_MIN, S_MAX)
    }
  }
  return out
}

function bce(p: number, y: number) { const q = clamp(p, EPS, 1 - EPS); return -(y * Math.log(q) + (1 - y) * Math.log(1 - q)) }

// ---------- métricas (wiki "The Metric", srs-benchmark) ----------
const binT = (x: number) => (x <= 0 ? 0 : +(2.48 * Math.pow(2.57, Math.floor(Math.log(x) / Math.log(2.57)))).toFixed(2))
const binN = (x: number) => (x <= 0 ? 0 : Math.round(1.52 * Math.pow(1.58, Math.floor(Math.log(x) / Math.log(1.58)))))
const binL = (x: number) => (x <= 0 ? 0 : Math.round(1.4 * Math.pow(1.48, Math.floor(Math.log(x) / Math.log(1.48)))))
export function metricsOf(ps: ArrayLike<number>, items: { y: number; t: number; nrev: number; lapses: number }[]): Metrics {
  const n = items.length
  if (!n) return { n: 0, logLoss: NaN, rmseBins: NaN, auc: null }
  let ll = 0
  const bins = new Map<string, [number, number, number]>()
  for (let i = 0; i < n; i++) {
    const it = items[i], p = ps[i]
    ll += bce(p, it.y)
    const k = binT(it.t) + '|' + binN(it.nrev) + '|' + binL(it.lapses)
    const b = bins.get(k) || [0, 0, 0]; b[0] += p; b[1] += it.y; b[2]++; bins.set(k, b)
  }
  let se = 0
  for (const [p, y, c] of bins.values()) se += c * Math.pow(p / c - y / c, 2)
  return { n, logLoss: ll / n, rmseBins: Math.sqrt(se / n), auc: auc(ps, items.map(x => x.y)) }
}
/** AUC por postos (Mann–Whitney), com empates divididos. */
export function auc(ps: ArrayLike<number>, ys: number[]): number | null {
  const pos = ys.filter(y => y === 1).length, neg = ys.length - pos
  if (!pos || !neg) return null
  const idx = ys.map((_, i) => i).sort((a, b) => ps[a] - ps[b])
  let rank = 0, sumPos = 0
  for (let i = 0; i < idx.length;) {
    let j = i; while (j + 1 < idx.length && ps[idx[j + 1]] === ps[idx[i]]) j++
    const r = (i + j + 2) / 2
    for (let k = i; k <= j; k++) if (ys[idx[k]] === 1) sumPos += r
    rank = j + 1; i = rank
  }
  return (sumPos - pos * (pos + 1) / 2) / (pos * neg)
}

/** Métricas de calibração dos pesos `w` sobre os históricos. */
export function evaluate(hs: History[], w: readonly number[] = FSRS6_W): Metrics {
  const { seqs, items } = prep(hs)
  return metricsOf(predict(clipW(w), seqs, items), items)
}

/** Curva de esquecimento de um card: R em função dos dias desde a última revisão (para a ficha do card). */
export function forgettingCurve(S: number, w: readonly number[] = FSRS6_W, days = Math.max(30, Math.ceil(S * 3)), pts = 40) {
  const { decay, factor } = curve(clipW(w))
  return Array.from({ length: pts + 1 }, (_, i) => { const t = (i / pts) * days; return { t, r: Math.pow(1 + factor * t / S, decay) } })
}

// ---------- pré-treino de S0 ----------
function initS0(seqs: Seq[], avgRecall: number, w0: number[]): { s0: number[]; counts: number[] } {
  // primeiro intervalo de longo prazo de cada card: nota inicial, dias, lembrou
  const groups = new Map<number, Map<number, [number, number]>>()
  for (const s of seqs) {
    let k = 1; while (k < s.g.length && s.days[k] - s.days[k - 1] < 1) k++
    if (k >= s.g.length) continue                        // fsrs-rs: nota da 1ª revisão + 1ª revisão de longo prazo
    const t = s.days[1] - s.days[0], g0 = s.g[0]
    const m = groups.get(g0) || new Map(); const c = m.get(t) || [0, 0]; c[0] += s.g[1] > 1 ? 1 : 0; c[1]++; m.set(t, c); groups.set(g0, m)
  }
  const { decay, factor } = curve(w0)
  const s0 = w0.slice(0, 4), counts = [0, 0, 0, 0]
  for (const [g, m] of groups) {
    const data = [...m.entries()].map(([t, [r, n]]) => ({ t, n, y: (r + avgRecall) / (n + 1) }))   // Laplace
    counts[g - 1] = data.reduce((a, d) => a + d.n, 0)
    const def = w0[g - 1]
    const f = (s: number) => data.reduce((a, d) => { const p = clamp(Math.pow(1 + factor * d.t / s, decay), EPS, 1 - EPS); return a - d.n * (d.y * Math.log(p) + (1 - d.y) * Math.log(1 - p)) }, 0) + Math.abs(s - def) / 16
    // busca ternária em escala log (objetivo unimodal em s)
    let lo = Math.log(S_MIN), hi = Math.log(100)
    for (let i = 0; i < 100; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (f(Math.exp(a)) < f(Math.exp(b))) hi = b; else lo = a }
    s0[g - 1] = Math.exp((lo + hi) / 2)
  }
  // smooth_and_fill: S0 não diminui com a nota; o lado com mais dados manda
  for (let pass = 0; pass < 6; pass++) for (const [a, b] of [[0, 1], [1, 2], [2, 3], [0, 2], [1, 3], [0, 3]]) {
    if (s0[a] > s0[b] && (counts[a] || counts[b])) { if (counts[a] > counts[b]) s0[b] = s0[a]; else s0[a] = s0[b] }
  }
  return { s0, counts }
}

// ---------- treino ----------
export interface OptOptions { epochs?: number; lr?: number; batch?: number; seed?: number; holdout?: number; onProgress?: (f: number) => void }
export interface OptResult {
  w: number[]; mode: 'default' | 's0' | 'full'; accepted: boolean; reason: string
  /** Pesos treinados (aceitos ou não), para inspeção. */
  candidate: number[]
  n: number; reviews: number
  /** Hold-out por tempo: pesos atuais × novos nos últimos `holdout` itens. */
  holdout: { n: number; before: Metrics; after: Metrics } | null
  /** Todos os itens, pesos atuais × finais. */
  before: Metrics; after: Metrics
  warn: string | null
}

function rand(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

function train(seqs: Seq[], items: Item[], init: number[], o: Required<Omit<OptOptions, 'onProgress' | 'holdout'>>, tick?: (f: number) => void): number[] {
  if (items.length < MIN_TRAIN) return init
  const total = items.length
  const byCard = new Map<number, number[]>(); items.forEach((it, i) => { const a = byCard.get(it.card) || []; a.push(i); byCard.set(it.card, a) })
  const cards = [...byCard.keys()], rnd = rand(o.seed)
  let w = [...init]
  const m = new Array(21).fill(0), v = new Array(21).fill(0)
  const b1 = 0.9, b2 = 0.999
  // lotes de cards com ~batch itens cada
  const steps: number[][][] = []
  const perEpoch = Math.max(1, Math.ceil(total / o.batch))
  const epochs = Math.min(30, Math.max(o.epochs, Math.ceil(MIN_STEPS / perEpoch)))
  for (let e = 0; e < epochs; e++) {
    const order = [...cards]; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
    const ep: number[][] = []; let cur: number[] = [], cnt = 0
    for (const c of order) { cur.push(c); cnt += byCard.get(c)!.length; if (cnt >= o.batch) { ep.push(cur); cur = []; cnt = 0 } }
    if (cur.length) ep.push(cur)
    steps.push(ep)
  }
  const T = steps.reduce((a, e) => a + e.length, 0)
  let it = 0, best = w, bestLoss = Infinity
  const fullLoss = (ww: number[]) => { const p = predict(ww, seqs, items); let s = 0, ws = 0; items.forEach((x, i) => { s += x.wt * bce(p[i], x.y); ws += x.wt }); return s / ws + L2 * penalty(ww, init) / total }
  for (const ep of steps) {
    for (const batch of ep) {
      const set = new Set(batch), idx = batch.flatMap(c => byCard.get(c)!)
      const lossAt = (ww: number[]) => { const p = predict(ww, seqs, items, set); let s = 0, ws = 0; for (const i of idx) { s += items[i].wt * bce(p[i], items[i].y); ws += items[i].wt } return s / ws + L2 * penalty(ww, init) / total }
      const grad = new Array(21).fill(0)
      for (let j = 0; j < 21; j++) {
        const h = 1e-4 * Math.max(1, Math.abs(w[j]))
        const wp = [...w], wm = [...w]; wp[j] += h; wm[j] -= h
        grad[j] = (lossAt(wp) - lossAt(wm)) / (2 * h)
      }
      it++
      const lr = o.lr * 0.5 * (1 + Math.cos(Math.PI * (it - 1) / T))
      w = w.map((x, j) => {
        m[j] = b1 * m[j] + (1 - b1) * grad[j]; v[j] = b2 * v[j] + (1 - b2) * grad[j] * grad[j]
        const mh = m[j] / (1 - Math.pow(b1, it)), vh = v[j] / (1 - Math.pow(b2, it))
        return clamp(x - lr * mh / (Math.sqrt(vh) + 1e-8), W_BOUNDS[j][0], W_BOUNDS[j][1])
      })
      tick?.(it / T)
    }
    const L = fullLoss(w); if (L < bestLoss) { bestLoss = L; best = [...w] }
  }
  return best
}
function penalty(w: number[], init: number[]) { let s = 0; for (let i = 0; i < 21; i++) s += Math.pow((w[i] - init[i]) / PARAMS_STDDEV[i], 2); return s }

/**
 * Otimiza os pesos a partir dos históricos. `current` são os pesos em uso (padrão: FSRS-6 padrão).
 * Relatório de hold-out: treina nos primeiros (1 − holdout) itens por tempo e mede nos últimos; só aceita se melhora.
 */
export function optimize(hs: History[], current: readonly number[] = FSRS6_W, opts: OptOptions = {}): OptResult {
  const o = { epochs: opts.epochs ?? 5, lr: opts.lr ?? 0.04, batch: opts.batch ?? 512, seed: opts.seed ?? 42 }
  const cur = clipW(current)
  const { seqs, items } = prep(hs)
  const reviews = hs.reduce((a, h) => a + h.length, 0)
  const before = metricsOf(predict(cur, seqs, items), items)
  const base: OptResult = { w: cur, candidate: cur, mode: 'default', accepted: false, reason: '', n: items.length, reviews, holdout: null, before, after: before, warn: null }
  if (items.length < MIN_ITEMS) return { ...base, reason: `Poucos dados: ${items.length} revisões avaliáveis (mínimo ${MIN_ITEMS}).`, warn: `Faltam dados. Com menos de ${RECOMMENDED} revisões os pesos personalizados mudam pouco.` }
  const avg = items.reduce((a, x) => a + x.y, 0) / items.length
  const fit = (its: Item[], tick?: (f: number) => void) => {
    const { s0 } = initS0(seqs.filter((_, ci) => its.some(x => x.card === ci)), avg, cur)
    const init = clipW([...s0, ...cur.slice(4)])
    return { w: train(seqs, its, init, o, tick), mode: (its.length < MIN_TRAIN ? 's0' : 'full') as OptResult['mode'] }
  }
  // hold-out temporal
  const hf = opts.holdout ?? 0.2
  let holdout: OptResult['holdout'] = null
  const cut = Math.floor(items.length * (1 - hf))
  if (items.length >= MIN_TRAIN * 2 && hf > 0) {
    const trainIt = items.slice(0, cut), test = items.slice(cut)
    const r = fit(trainIt, f => opts.onProgress?.(f * 0.5))
    holdout = { n: test.length, before: metricsOf(subset(predict(cur, seqs, items), items, test), test), after: metricsOf(subset(predict(r.w, seqs, items), items, test), test) }
  }
  const r = fit(items, f => opts.onProgress?.(holdout ? 0.5 + f * 0.5 : f))
  const after = metricsOf(predict(r.w, seqs, items), items)
  const better = after.logLoss < before.logLoss && (!holdout || holdout.after.logLoss <= holdout.before.logLoss + HOLDOUT_TOL)
  const warn = reviews < RECOMMENDED ? `Só ${reviews} revisões: o ajuste é provisório (recomendado ≥ ${RECOMMENDED}).` : null
  if (!better) return { ...base, candidate: r.w, mode: r.mode, holdout, after, warn, reason: after.logLoss >= before.logLoss ? 'Os pesos novos não explicaram melhor o seu histórico; mantive os atuais.' : 'Os pesos novos erraram mais nas revisões mais recentes (hold-out); mantive os atuais.' }
  return { ...base, w: r.w, candidate: r.w, mode: r.mode, accepted: true, holdout, after, warn, reason: r.mode === 's0' ? 'Ajustei só a estabilidade inicial (poucos dados para o resto).' : 'Pesos personalizados aceitos: explicam melhor o seu histórico e não pioraram nas revisões mais recentes.' }
}
function subset(ps: Float64Array, all: Item[], part: Item[]) { const pos = new Map(all.map((x, i) => [x, i])); return part.map(x => ps[pos.get(x)!]) }
