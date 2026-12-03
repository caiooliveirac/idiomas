// "Rajada": recuperação rápida em grupos de até 7 itens com caixas de Leitner 0..2, porte do
// FlyLeitnerSession do LangTrainer. Acerto sobe uma caixa; acerto na caixa 2 forma o item; erro volta à 0.
// O grupo seguinte só entra quando todos do atual se formaram. É prática extra: não mexe no FSRS.
export const BUCKET = 7, MAX_BOX = 2

export interface Rajada { buckets: number[][]; bi: number; active: { i: number; box: number }[]; done: boolean; seed: number; tries: number; misses: number }

function rnd(s: Rajada) { s.seed = (s.seed * 1103515245 + 12345) & 0x7fffffff; return s.seed / 0x7fffffff }

export function newRajada(count: number, seed = Date.now() & 0x7fffffff): Rajada {
  const s: Rajada = { buckets: [], bi: 0, active: [], done: count === 0, seed, tries: 0, misses: 0 }
  const ord = Array.from({ length: count }, (_, i) => i)
  for (let i = ord.length - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]] }
  for (let i = 0; i < ord.length; i += BUCKET) s.buckets.push(ord.slice(i, i + BUCKET))
  if (!s.done) s.active = s.buckets[0].map(i => ({ i, box: 0 }))
  return s
}

/** Próximo item: sorteia entre os de menor caixa (os mais frágeis primeiro), evitando repetir o último. */
export function nextItem(s: Rajada, last = -1): number {
  if (s.done || !s.active.length) return -1
  const min = Math.min(...s.active.map(c => c.box))
  let pick = s.active.filter(c => c.box === min)
  if (pick.length > 1) pick = pick.filter(c => c.i !== last)
  return pick[Math.floor(rnd(s) * pick.length)].i
}

export function answer(s: Rajada, i: number, ok: boolean): Rajada {
  if (s.done) return s
  const n: Rajada = { ...s, active: s.active.map(c => ({ ...c })), tries: s.tries + 1, misses: s.misses + (ok ? 0 : 1) }
  const c = n.active.find(x => x.i === i)
  if (!c) return n
  if (!ok) c.box = 0
  else if (c.box >= MAX_BOX) n.active = n.active.filter(x => x !== c)
  else c.box++
  if (!n.active.length) {
    n.bi++
    if (n.bi >= n.buckets.length) n.done = true
    else n.active = n.buckets[n.bi].map(x => ({ i: x, box: 0 }))
  }
  return n
}

export const progress = (s: Rajada) => {
  const total = s.buckets.reduce((a, b) => a + b.length, 0)
  const gone = s.buckets.slice(0, s.bi).reduce((a, b) => a + b.length, 0) + (s.done ? 0 : (s.buckets[s.bi]?.length || 0) - s.active.length)
  return { total, graduated: s.done ? total : gone, bucket: Math.min(s.bi + 1, s.buckets.length), buckets: s.buckets.length }
}
