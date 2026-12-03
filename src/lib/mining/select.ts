// Seletor de frases para minerar (W04). Lógica pura, testada em select.test.ts.
//
// Regras (FINDINGS I-23, I-26, I-27; pontuação inspirada no card_score do AnkiMorphs):
//  - O número de palavras novas domina: i+1 (uma nova) sempre antes de i+2; com 3+ novas a frase sai.
//  - Valor da palavra-alvo: repetição nesta mídia (narrow input: quem aparece 6× vale mais que quem
//    aparece 1×), frequência geral (avaliação do Claude, quando houver), relevância para os temas do
//    Caio (tecnologia/IA, medicina) e ligação com os erros dele.
//  - Comprimento alvo: 5 a 14 palavras (curta demais não dá contexto; longa demais não se revisa).
//  - Palavras em aprendizado na frase reforçam (até 2), como o "learning morphs target" do AnkiMorphs.
//  - Uma frase por palavra-alvo (não minerar milhares de frases iguais) e limite diário.
import { tokenize, norm } from '../text'
import { statusOf, type WStat } from '../words'
import type { Card } from '../fsrs'
import type { Ratings } from './types'

export interface Lexy { lex: Set<string>; cards: Card[] }

export interface Candidate {
  /** índice da frase (cue) */
  i: number
  s: string
  /** palavras novas da frase, na forma em que aparecem */
  targets: string[]
  /** a palavra-alvo de maior valor (a que vira card) */
  target: string
  learning: number
  len: number
  score: number
  /** 1 (fácil) a 5 */
  diff: number
  /** motivos em português */
  why: string[]
}

export interface SelectOpts {
  /** máximo de frases hoje (limite diário total) */
  cap?: number
  /** quantas já foram mineradas hoje */
  minedToday?: number
  /** índices já minerados nesta sessão */
  mined?: number[]
  /** palavras (normalizadas) que aparecem nos erros recentes do Caio */
  errs?: Set<string>
  ratings?: Ratings
  /** aceita frases com 2 palavras novas quando faltam i+1 (padrão: sim) */
  allowTwo?: boolean
  /** tempos das falas (segundos; -1 sem tempo). Como o subs2srs, sai fala curta (< 0,6 s) ou longa (> 15 s) demais */
  times?: { a: number; b: number }[]
  /** faixa de frequência do lema no idioma, em milhares (1 = top 1.000), vinda do pacote do W10 (bandOf). Usada quando o LLM não deu nota de frequência. */
  band?: (w: string) => number | null
}

const LEN_LO = 5, LEN_HI = 14

/** Contagem de cada forma nova na mídia inteira e em quantas frases ela aparece. */
export function mediaFreq(d: Lexy, sents: string[], lang: string) {
  const n = new Map<string, number>(), spread = new Map<string, Set<number>>()
  sents.forEach((s, i) => tokenize(s, lang).forEach(t => {
    if (!t.word) return
    const k = norm(t.t); if (!k) return
    n.set(k, (n.get(k) || 0) + 1)
    if (!spread.has(k)) spread.set(k, new Set())
    spread.get(k)!.add(i)
  }))
  return { n, spread }
}

/** Valor de ensinar uma palavra nova agora (sem unidade; maior é melhor). */
export function bandBonus(b: number | null | undefined) {
  if (b == null) return 0
  return b <= 1 ? 2.4 : b <= 3 ? 1.2 : b <= 10 ? 0 : -1.2
}

export function wordValue(k: string, count: number, r: Ratings | undefined, errs?: Set<string>, band?: number | null) {
  const x = r?.[k]
  if (x?.skip) return 0
  let v = Math.log2(1 + count) * 2
  if (x?.f) v += (x.f - 3) * 1.2
  else v += bandBonus(band)
  if (x?.rel) v += x.rel * 1.5
  if (errs?.has(k)) v += 2.5
  return Math.max(0.1, v)
}

export function difficulty(unknown: number, len: number, learning: number) {
  let d = 1 + (unknown - 1) * 1.5 + (len > LEN_HI ? (len - LEN_HI) / 6 : 0) + (learning > 2 ? 0.5 : 0)
  return Math.max(1, Math.min(5, Math.round(d)))
}

export function selectSentences(d: Lexy, sents: string[], lang: string, o: SelectOpts = {}): Candidate[] {
  const { n: freq } = mediaFreq(d, sents, lang)
  const mined = new Set(o.mined || [])
  const status = new Map<string, WStat>()
  const st = (w: string) => { const k = norm(w); if (!status.has(k)) status.set(k, statusOf(d, w)); return status.get(k)! }
  const cands: Candidate[] = []
  const dup = new Set<string>()
  sents.forEach((s, i) => {
    if (mined.has(i)) return
    // linhas repetidas (refrão, legenda duplicada) só contam uma vez, como ExcludeDuplicateLines do subs2srs
    const key = norm(s.replace(/\s+/g, ''))
    if (dup.has(key)) return
    dup.add(key)
    const tm = o.times?.[i]
    if (tm && tm.a >= 0 && tm.b > tm.a && (tm.b - tm.a < 0.6 || tm.b - tm.a > 15)) return
    const words = tokenize(s, lang).filter(t => t.word)
    const len = words.length
    if (len < 3) return
    const targets = [...new Map(words.filter(t => st(t.t) === 'new').map(t => [norm(t.t), t.t])).values()]
      .filter(w => !o.ratings?.[norm(w)]?.skip && !(o.ratings?.[norm(w)] == null && looksLikeName(w, s, lang)))
    if (!targets.length || targets.length > 2) return
    if (targets.length === 2 && o.allowTwo === false) return
    const learning = new Set(words.filter(t => st(t.t) === 'learning').map(t => norm(t.t))).size
    const vals = targets.map(w => wordValue(norm(w), freq.get(norm(w)) || 1, o.ratings, o.errs, o.band?.(w)))
    const lenPen = len < LEN_LO ? (LEN_LO - len) * 2 : len > LEN_HI ? (len - LEN_HI) * 0.8 : 0
    const score = (targets.length === 1 ? 100 : 40) + 10 * (vals.reduce((a, b) => a + b, 0) / vals.length) + Math.min(2, learning) * 1.5 - lenPen
    const why: string[] = [targets.length === 1 ? '1 palavra nova (i+1)' : '2 palavras novas']
    const best = targets.map((w, k) => ({ w, v: vals[k] })).sort((a, b) => b.v - a.v)[0].w, top = norm(best)
    const c = freq.get(top) || 1
    if (c >= 2) why.push(`“${top}” aparece ${c}× nesta mídia`)
    const r = o.ratings?.[top]
    const bd = r?.f ? null : o.band?.(best)
    if ((r?.f && r.f >= 4) || bd === 1) why.push(bd === 1 ? 'top 1.000 do idioma' : 'frequente no idioma')
    if (r?.rel === 2) why.push('do seu tema')
    if (targets.some(w => o.errs?.has(norm(w)))) why.push('ligada a um erro seu')
    if (learning) why.push(`reforça ${learning} em aprendizado`)
    cands.push({ i, s, targets, target: best, learning, len, score, diff: difficulty(targets.length, len, learning), why })
  })
  // menos palavras novas sempre antes (i+1 > i+2), mesmo que a repetição de um i+2 pese muito; depois o valor
  cands.sort((a, b) => a.targets.length - b.targets.length || b.score - a.score || a.i - b.i)
  // uma frase por palavra-alvo: a melhor
  const seen = new Set<string>(), out: Candidate[] = []
  for (const c of cands) {
    const k = norm(c.target)
    if (seen.has(k)) continue
    seen.add(k); out.push(c)
  }
  const left = o.cap == null ? out.length : Math.max(0, o.cap - (o.minedToday || 0))
  return out.slice(0, left)
}

/** Nome próprio provável: maiúscula fora do início da frase, em línguas que não capitalizam substantivos.
 *  (Alemão e luxemburguês capitalizam todo substantivo; escritas sem caixa nunca caem aqui.) */
export function looksLikeName(w: string, sent: string, lang: string) {
  if (lang === 'de' || lang === 'lb') return false
  if (w[0] === w[0].toLocaleLowerCase() || w[0] === w[0].toLocaleUpperCase() && w[0] === w[0].toLocaleLowerCase()) return false
  const at = sent.indexOf(w)
  const before = sent.slice(0, Math.max(0, at)).trim()
  return before.length > 0 && !/[.!?…:¿¡«"“„—-]$/.test(before)
}

/** Cards minerados hoje (domínio estudio), para o limite diário. */
export function minedToday(cards: Card[], now = Date.now()) {
  const t = new Date(now); t.setHours(0, 0, 0, 0)
  return cards.filter(c => c.domain === 'estudio' && c.created >= t.getTime()).length
}

/** Palavras (normalizadas) que o recast corrigiu: as que estão na forma certa e não na errada. Liga a mineração aos erros. */
export function errorWords(gapEx: { orig?: string; fix?: string }[] | undefined, lang: string) {
  const out = new Set<string>()
  const ws = (x?: string) => new Set(tokenize(String(x || ''), lang).filter(t => t.word).map(t => norm(t.t)))
  ;(gapEx || []).slice(0, 60).forEach(e => { const o = ws(e?.orig); ws(e?.fix).forEach(k => { if (!o.has(k) && k.length > 1) out.add(k) }) })
  return out
}
