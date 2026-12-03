// Mapa de palavras por idioma (ideia do Lute/LingQ): cada forma que você já viu tem um estado.
//   conhecida  -> está no léxico do idioma (lida sem marcar)
//   aprendendo -> virou card (FSRS)
//   nova       -> nunca vista com o app
// Com isso a cobertura de qualquer texto ou legenda pode ser estimada ANTES de ler ou assistir,
// e as frases com exatamente uma palavra nova (frases 1T, i+1 puro) aparecem primeiro para minerar.
import { tokenize, norm } from './text'
import type { Card } from './fsrs'

export type WStat = 'known' | 'learning' | 'new'

interface Lex { lex: Set<string>; cards: Card[] }

const learnCache = new WeakMap<Card[], { n: number; set: Set<string> }>()
export function learningSet(d: Lex) {
  const c = learnCache.get(d.cards)
  if (c && c.n === d.cards.length) return c.set
  const set = new Set<string>()
  d.cards.forEach(x => {
    if (x.word) set.add(norm(x.word))
    String(x.lemma || '').split(/[\s,;/()]+/).map(norm).filter(w => w.length > 2).forEach(w => set.add(w))
  })
  learnCache.set(d.cards, { n: d.cards.length, set })
  return set
}

export function statusOf(d: Lex, w: string): WStat {
  const k = norm(w)
  if (!k || /^\d+$/.test(k)) return 'known'
  if (learningSet(d).has(k)) return 'learning'
  return d.lex.has(k) ? 'known' : 'new'
}

export interface TextProfile { total: number; known: number; learning: number; fresh: number; cov: number; newTypes: [string, number][] }

/** Cobertura estimada pelo mapa: conhecidas + aprendendo sobre o total de palavras corridas. */
export function profile(d: Lex, text: string, lang: string): TextProfile {
  let known = 0, learning = 0, fresh = 0
  const types = new Map<string, number>()
  for (const t of tokenize(text, lang)) {
    if (!t.word) continue
    const s = statusOf(d, t.t)
    if (s === 'known') known++
    else if (s === 'learning') learning++
    else { fresh++; const k = norm(t.t); types.set(k, (types.get(k) || 0) + 1) }
  }
  const total = known + learning + fresh
  return { total, known, learning, fresh, cov: total ? (known + learning) / total : 1, newTypes: [...types].sort((a, b) => b[1] - a[1]) }
}

/** Frases com exatamente uma palavra nova (e não marcadas como já mineradas). */
export function oneT(d: Lex, sents: string[], lang: string) {
  const out: { i: number; s: string; w: string }[] = []
  sents.forEach((s, i) => {
    const nw = [...new Set(tokenize(s, lang).filter(t => t.word && statusOf(d, t.t) === 'new').map(t => t.t))]
    if (nw.length === 1 && tokenize(s, lang).filter(t => t.word).length >= 3) out.push({ i, s, w: nw[0] })
  })
  return out
}

/** Leitura do número: pronto (≥98%), com apoio (95–98%), difícil (<95%). Tom em português para a interface. */
export function verdict(cov: number, total: number, mapSize: number) {
  if (mapSize < 300) return { tone: 'muted', t: 'Seu mapa ainda é pequeno', p: 'O app só conhece as palavras que você já leu ou ouviu com ele. A estimativa melhora a cada sessão concluída.' }
  if (!total) return { tone: 'muted', t: '–', p: '' }
  if (cov >= 0.98) return { tone: 'ok', t: 'Pronto para você', p: 'Cobertura de input compreensível. Assista sem legenda e só confira depois.' }
  if (cov >= 0.95) return { tone: 'ink', t: 'Dá com apoio', p: 'Minere antes as frases com uma palavra nova, depois assista com legenda oculta.' }
  return { tone: 'red', t: 'Difícil por enquanto', p: 'Abaixo de 95% a compreensão cai muito. Use frase a frase, com legenda, ou escolha outro material.' }
}
