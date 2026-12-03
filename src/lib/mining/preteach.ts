// Pré-ensino antes do play (W04, FINDINGS I-26): as 5–10 palavras novas que mais sobem a cobertura
// desta mídia. Seleção gulosa por ocorrências, como o modo COVERAGE_PCT do anki_miner (corpus_aggregator):
// o menor prefixo do ranking que leva a cobertura ao alvo (98%), com teto de palavras.
import { tokenize, norm } from '../text'
import { statusOf } from '../words'
import type { Lexy } from './select'
import type { Ratings } from './types'

export interface PreWord { k: string; w: string; n: number; first: number; v: number }
export interface PreTeach { words: PreWord[]; total: number; covNow: number; covAfter: number }

export function preteach(d: Lexy, sents: string[], lang: string, o: { max?: number; min?: number; target?: number; ratings?: Ratings } = {}): PreTeach {
  const max = o.max ?? 10, min = o.min ?? 5, target = o.target ?? 0.98
  let total = 0, covered = 0
  const m = new Map<string, PreWord>()
  sents.forEach((s, i) => tokenize(s, lang).forEach(t => {
    if (!t.word) return
    total++
    if (statusOf(d, t.t) !== 'new') { covered++; return }
    const k = norm(t.t)
    const x = m.get(k)
    if (x) x.n++
    else m.set(k, { k, w: t.t, n: 1, first: i, v: 0 })
  }))
  const r = o.ratings || {}
  const list = [...m.values()].filter(x => !r[x.k]?.skip && x.k.length > 1)
  list.forEach(x => { const q = r[x.k]; x.v = x.n * (1 + ((q?.f || 3) - 3) * 0.15 + (q?.rel || 0) * 0.15) })
  // palavra que aparece uma vez só entra se o Claude disser que é muito frequente no idioma
  const ranked = list.filter(x => x.n >= 2 || (r[x.k]?.f || 0) >= 5).sort((a, b) => b.v - a.v || a.first - b.first)
  const covNow = total ? covered / total : 1
  const words: PreWord[] = []
  let cov = covered
  for (const x of ranked) {
    if (words.length >= max) break
    if (words.length >= min && total && cov / total >= target) break
    words.push(x); cov += x.n
  }
  return { words, total, covNow, covAfter: total ? cov / total : 1 }
}
