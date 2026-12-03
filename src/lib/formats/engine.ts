// W05 · Card engine programável. Cada tipo de exercício mora na sua pasta (types/<id>/index.ts) e declara:
// quando está disponível, como montar a vista a partir do card e de uma semente (prepare) e como corrigir
// (grade). O agendador nunca sabe o tipo: ele só recebe a nota (Rating) que o aluno confirma.
// [INSPIRADO EM: Etude, github.com/Zibhelina/etude, AGPL-3.0 — só a ideia type.json/prepare/grade; nenhum código copiado]
import type { ItemLike } from './item'
import type { Verdict } from './answer'

export type Format = 'flip' | 'choose' | 'contrast' | 'cloze' | 'audio-cloze' | 'type' | 'dictation' | 'bricks' | 'produce' | 'pairs' | 'crossword' | 'rajada' | 'voo' | 'dialogo'
export type Modality = 'read' | 'listen' | 'speak' | 'write' | 'recall'

export interface Ctx {
  lang: string; tts: boolean; ai: boolean; deck: ItemLike[]; now?: number
  /** Pares confundidos conhecidos (W09/misconceptions ou recast): forma → formas com que o aluno confunde. */
  confusers?: Record<string, string[]>
  level?: string
}

/** Resultado de uma correção. `retry`: resposta certa na forma errada; não conta tentativa (Etude: "hint instead of grade"). */
export interface Graded { verdict: Verdict | 'retry'; why?: string; expected?: string }

export interface CardType<V = any, K = any> {
  id: Format
  pt: string
  modality: Modality
  /** como o aluno responde: texto, escolha, blocos, autoavaliação, ou correção pelo Claude */
  input: 'text' | 'choice' | 'bricks' | 'self' | 'ai'
  available(c: ItemLike, x: Ctx): boolean
  /** Vista e gabarito. Mesma semente → mesma variação; até 5 variações por item sem quebrar o corretor. */
  prepare(c: ItemLike, x: Ctx, seed: number): { view: V; key: K } | null
  /** Correção determinística (tipos 'ai' e 'self' devolvem null: quem corrige é o Claude ou o aluno). */
  grade(answer: unknown, view: V, key: K, lang: string): Graded | null
}

const REG = new Map<Format, CardType>()
export const register = <V, K>(t: CardType<V, K>) => { REG.set(t.id, t as CardType); return t }
export const typeOf = (f: Format) => REG.get(f)
export const allTypes = () => [...REG.values()]
export const VARIATIONS = 5
