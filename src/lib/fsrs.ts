// FSRS-5 (Free Spaced Repetition Scheduler), parâmetros padrão publicados pelo projeto open-spaced-repetition.
import type { MineCtx } from './mining/types'
export const MIN = 6e4, DAY = 864e5
const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621]
const DECAY = -0.5, FACTOR = 19 / 81

export type Grade = 1 | 2 | 3 | 4
export interface Card {
  id: string; word: string; lemma: string; front: string; de?: string; pt?: string; why?: string; translit?: string
  domain?: string; source?: string; created: number
  /** W04: contexto da frase minerada de mídia real (fonte, tempo, vizinhas, tradução, clipe) */
  ctx?: MineCtx
  state?: 'new' | 'learning' | 'review' | 'relearning'; due?: number; S?: number; D?: number; reps?: number; lapses?: number; last?: number
}

const clampD = (d: number) => Math.min(10, Math.max(1, d))
export const retrievability = (t: number, s: number) => Math.pow(1 + FACTOR * t / s, DECAY)
const ivl = (s: number, r: number) => Math.min(36500, Math.max(1, Math.round(s / FACTOR * (Math.pow(r, 1 / DECAY) - 1))))
const D0 = (g: number) => clampD(W[4] - Math.exp(W[5] * (g - 1)) + 1)
const nextD = (d: number, g: number) => clampD(W[7] * D0(4) + (1 - W[7]) * (d + (-W[6] * (g - 3)) * (10 - d) / 9))
const recallS = (d: number, s: number, r: number, g: number) =>
  s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp((1 - r) * W[10]) - 1) * (g === 2 ? W[15] : 1) * (g === 4 ? W[16] : 1))
const forgetS = (d: number, s: number, r: number) => Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp((1 - r) * W[14]))
const shortS = (s: number, g: number) => s * Math.exp(W[17] * (g - 3 + W[18]))

export function schedule(c: Card, g: Grade, now: number, ret = 0.9): Card {
  const n: Card = { ...c, reps: (c.reps || 0) + 1, last: now }
  if (!c.state || c.state === 'new') {
    n.S = W[g - 1]; n.D = D0(g)
    if (g === 4) { n.state = 'review'; n.due = now + ivl(n.S, ret) * DAY }
    else { n.state = 'learning'; n.due = now + [1, 6, 10][g - 1] * MIN }
  } else if (c.state !== 'review') {
    n.S = shortS(c.S!, g); n.D = nextD(c.D!, g)
    if (g < 3) n.due = now + (g === 1 ? 5 : 10) * MIN
    else { n.state = 'review'; n.due = now + ivl(n.S, ret) * DAY }
  } else {
    const t = Math.max(0, (now - (c.last || now)) / DAY), r = retrievability(t, c.S!)
    n.D = nextD(c.D!, g)
    if (g === 1) { n.S = forgetS(c.D!, c.S!, r); n.state = 'relearning'; n.lapses = (c.lapses || 0) + 1; n.due = now + 10 * MIN }
    else { n.S = recallS(c.D!, c.S!, r, g); n.due = now + ivl(n.S, ret) * DAY }
  }
  return n
}

export const fmtInterval = (ms: number) => {
  const m = ms / MIN
  if (m < 60) return Math.max(1, Math.round(m)) + ' min'
  if (m < 1440) return Math.round(m / 60) + ' h'
  const d = Math.round(m / 1440)
  if (d < 31) return d + ' d'
  if (d < 365) return Math.round(d / 30) + ' m'
  return (d / 365).toFixed(1) + ' a'
}

export const isNew = (c: Card) => !c.state || c.state === 'new'
export function dueQueue(cards: Card[], newLeft: number, now = Date.now()) {
  const due = cards.filter(c => !isNew(c) && (c.due || 0) <= now).sort((a, b) => (a.due || 0) - (b.due || 0))
  const fresh = cards.filter(isNew).sort((a, b) => a.created - b.created).slice(0, Math.max(0, newLeft))
  return [...due, ...fresh]
}
