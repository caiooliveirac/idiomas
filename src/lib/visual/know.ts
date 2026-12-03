// W07 fatia 3 · "O que já sei" numa cena: cada objeto acende pelo que há de evidência (card FSRS da cena ou estado
// do léxico do W03), nunca por tempo de tela ou por ter aberto a cena (D-35). Puro: o estado vem por parâmetro.
import type { LangPack, Scene } from './types'

export type Know = 0 | 1 | 2 // 0 sem evidência · 1 aprendendo · 2 firme (card maduro ou palavra conhecida)
/** St do léxico (0 nova, 1–3 aprendendo, 4 conhecida, 5 ignorada) → Know. Ignorada conta como firme: o Caio disse que sabe. */
export const knowOf = (st: number): Know => (st >= 4 ? 2 : st >= 1 ? 1 : 0)

/**
 * Estado de cada objeto: o maior entre o card da cena (`cardSt`, St do card ou undefined) e a palavra no léxico (`wordSt`).
 * Sem pacote (cena gerada ainda sem vocabulário neste idioma) só o card conta.
 */
export function sceneKnow(s: Scene, p: LangPack | null | undefined, cardSt: (k: string) => number | undefined, wordSt: (lemma: string) => number): Record<string, Know> {
  const out: Record<string, Know> = {}
  for (const o of s.objects) {
    const c = cardSt(o.k), it = p?.items[o.k]
    const w = it ? Math.max(wordSt(it.lemma), wordSt(it.w)) : 0
    out[o.k] = Math.max(knowOf(c ?? 0), knowOf(w)) as Know
  }
  return out
}
export function knowSummary(k: Record<string, Know>) {
  const v = Object.values(k)
  return { firm: v.filter(x => x === 2).length, learning: v.filter(x => x === 1).length, total: v.length }
}
