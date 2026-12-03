// Contexto da frase minerada (W04). Mesma regra do surroundingSubtitles do asbplayer:
// raio em número de falas e em tempo (padrão do asbplayer: 2 falas / 10 s; aqui 1 fala, que basta
// para o card e cabe na tela do celular).
import type { Cue } from '../subs'
import type { MineCtx } from './types'

const has = (c?: Cue) => !!c && typeof c.a === 'number' && c.a >= 0

/** Frase anterior e seguinte, se estiverem a até `secs` segundos (ou sempre, em texto sem tempos). */
export function around(cues: Cue[], i: number, secs = 10) {
  const c = cues[i], p = cues[i - 1], n = cues[i + 1]
  const near = (x?: Cue) => !!x && (!has(c) || !has(x) || Math.abs(x.a - c.a) <= secs)
  return { prev: near(p) ? p!.t : undefined, next: near(n) ? n!.t : undefined }
}

export function buildCtx(cues: Cue[], i: number, base: Omit<MineCtx, 'prev' | 'next' | 'a' | 'b'>): MineCtx {
  const c = cues[i], ctx: MineCtx = { ...base, ...around(cues, i) }
  if (has(c)) { ctx.a = +c.a.toFixed(2); ctx.b = +(c.b > c.a ? c.b : c.a + 2).toFixed(2) }
  Object.keys(ctx).forEach(k => (ctx as any)[k] === undefined && delete (ctx as any)[k])
  return ctx
}

/** "Título · 12:34" como o miscinfo do mpvacious. */
export const ctxLine = (x: MineCtx) => {
  const t = typeof x.a === 'number' ? ` · ${Math.floor(x.a / 60)}:${String(Math.floor(x.a % 60)).padStart(2, '0')}` : ''
  return x.src + t
}

/** Janela do clipe de áudio com folga (asbplayer: 0 ms antes, 500 ms depois), limitada a 15 s. */
export function clipWindow(a: number, b: number, padA = 0.15, padB = 0.5, max = 15) {
  const s = Math.max(0, a - padA), e = Math.min(b + padB, s + max)
  return { s, e }
}
