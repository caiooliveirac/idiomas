// "Voo": a palavra atravessa a tela e precisa ser escrita antes de sair do outro lado. Porte do FlyGameModule do
// LangTrainer [INSPIRADO EM: LangTrainer, github.com/raydac/langtrainer, Apache-2.0]: voo de 20 s, tiro errado
// conta como falha mas o item continua voando, tempo esgotado mostra a resposta 5 s e o mesmo item volta a voar.
// A ordem dos itens é a mesma caixa de Leitner da Rajada (FlyLeitnerSession). Prática extra: não mexe no FSRS.
import { answer, nextItem, type Rajada } from './leitner'
import { graphemes } from './answer'

export const FLIGHT_MS = 20_000
export const ANSWER_SHOW_MS = 5_000
/** Mais tempo para respostas longas: 20 s até 10 letras, +1 s por letra a mais, no máximo 30 s. */
export function flightMs(answerText: string, lang: string, slow = false): number {
  const n = graphemes(String(answerText || '').replace(/\s/g, ''), lang).length
  const base = Math.min(30_000, FLIGHT_MS + Math.max(0, n - 10) * 1000)
  return slow ? Math.round(base * 1.5) : base
}

export type FlyPhase = 'flying' | 'shown' | 'done'
export interface Fly { r: Rajada; i: number; phase: FlyPhase; launched: number; ms: number; shots: number; missed: number; hits: number }

export const launch = (r: Rajada, i: number, now: number, ms: number, base?: Partial<Fly>): Fly =>
  ({ shots: 0, missed: 0, hits: 0, ...base, r, i, phase: r.done ? 'done' : 'flying', launched: now, ms })

/** Posição do item no voo, de 0 (entrando) a 1 (saindo). */
export const position = (f: Fly, now: number) => (f.phase === 'flying' ? Math.min(1, Math.max(0, (now - f.launched) / f.ms)) : 0)

/** Relógio: se o item chegou ao fim sem acerto, falha (caixa volta a 0) e a resposta fica à mostra. */
export function tick(f: Fly, now: number): Fly {
  if (f.phase !== 'flying' || position(f, now) < 1) return f
  return { ...f, r: answer(f.r, f.i, false), phase: 'shown', missed: f.missed + 1, launched: now }
}

/** Tiro: acerto derruba o item (sobe uma caixa); erro registra falha e o item continua voando, sem reiniciar o tempo. */
export function shoot(f: Fly, ok: boolean, now: number, nextMs: (i: number) => number): Fly {
  if (f.phase !== 'flying') return f
  const shots = f.shots + 1
  if (!ok) return { ...f, r: answer(f.r, f.i, false), shots }
  const r = answer(f.r, f.i, true)
  if (r.done) return { ...f, r, shots, hits: f.hits + 1, phase: 'done' }
  const i = nextItem(r, f.i)
  return launch(r, i, now, nextMs(i), { shots, hits: f.hits + 1, missed: f.missed })
}

/** Depois de mostrar a resposta, o mesmo item volta a voar (como no LangTrainer). */
export function relaunch(f: Fly, now: number, ms: number): Fly {
  if (f.phase !== 'shown') return f
  return launch(f.r, f.i, now, ms, f)
}
