// W15 · Revisão dentro do texto, à la Orbit (I-88, W03). Cards em revisão que já venceram e cujas palavras aparecem
// num parágrafo ganham uma pergunta no fim desse parágrafo; a nota vai para o mesmo agendador (FSRS + agenda).
// [INSPIRADO EM: Orbit, Andy Matuschak, https://github.com/andymatuschak/orbit, Apache-2.0 — prompts de revisão
// embutidos no texto ("mnemonic medium")]. [IDEIA ORIGINAL] aqui o texto é escolhido pelo aluno e os prompts vêm do
// baralho dele: só aparecem cards que já venceram (não antecipa revisão) e no máximo um por parágrafo. Puro.
import { isNew, type Card } from '../fsrs'
import { norm } from '../text'

const ARTICLES = /^(der|die|das|den|dem|des|ein|eine|el|la|los|las|le|les|l'|il|lo|gli|un|una|une|the|a|an|de|het|en|ett)$/i
/** Formas que procuramos no texto: a palavra do card, o lema e o lema sem artigo. */
export function keysOf(c: Pick<Card, 'word' | 'lemma'>): string[] {
  const out = new Set<string>()
  for (const s of [c.word, c.lemma]) {
    if (!s) continue
    const parts = String(s).split(/[\s,(]+/).filter(Boolean)
    const main = parts.find(w => !ARTICLES.test(w)) || parts[0]
    if (parts.length <= 2 && main) out.add(norm(main))
    out.add(norm(String(s)))
  }
  return [...out].filter(k => [...k].length >= 2)
}

export const dueInText = (c: Card, now: number) => !isNew(c) && c.state === 'review' && !c.suspended && !c.needsReview && (c.due || 0) <= now

/**
 * Parágrafo → card perguntado no fim dele. `words[pi]` são as palavras do parágrafo (já normalizadas);
 * em escrita sem espaços (ja, zh, th) também vale achar a forma dentro do texto cru.
 */
export function inTextPrompts(words: string[][], raw: string[], cards: Card[], now: number, o: { max?: number; noSpaces?: boolean } = {}): Record<number, string> {
  const max = o.max ?? 4, used = new Set<string>(), out: Record<number, string> = {}
  const due = cards.filter(c => dueInText(c, now)).sort((a, b) => (a.due || 0) - (b.due || 0))
  if (!due.length) return out
  const keyed = due.map(c => ({ c, keys: keysOf(c) }))
  for (let pi = 0; pi < words.length && Object.keys(out).length < max; pi++) {
    const set = new Set(words[pi]), text = o.noSpaces ? norm(raw[pi] || '') : ''
    const hit = keyed.find(x => !used.has(x.c.id) && x.keys.some(k => set.has(k) || (o.noSpaces && text.includes(k))))
    if (hit) { out[pi] = hit.c.id; used.add(hit.c.id) }
  }
  return out
}
