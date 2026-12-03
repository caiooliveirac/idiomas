// Léxico com estados (W03). Modelo inspirado no LUTE v3 / LWT (termo com status, pai = lema),
// no LinguaCafe (forma ligada a base_word) e no LingQ (azul = nova, amarelo = aprendendo).
//
// Estados (iguais para os 25 idiomas):
//   0 nova         nunca vista ou marcada de novo como nova
//   1–3 aprendendo  1 = acabou de entrar, 3 = quase lá (por card FSRS ou escolha manual)
//                   (card maduro, estabilidade ≥ 21 dias, já conta como 4)
//   4 conhecida    lida sem marcar (o antigo `lex: Set`) ou marcada como conhecida
//   5 ignorada     nome próprio, sigla, palavra de outro idioma: não conta como desconhecida
//
// Persistência: l-<lang>/meta/lexicon continua igual ({known}), e o que é novo (status manual,
// lema, glosa curta, registro) vai para l-<lang>/meta/lexstate. A migração é aditiva e não perde
// nada: um léxico antigo sem lexstate produz exatamente os mesmos estados de antes.
import type { Card } from '../fsrs'
import { norm } from '../text'

export type St = 0 | 1 | 2 | 3 | 4 | 5
export const ST_NAME: Record<St, string> = { 0: 'nova', 1: 'aprendendo 1', 2: 'aprendendo 2', 3: 'aprendendo 3', 4: 'conhecida', 5: 'ignorada' }

/** Entrada por forma (chaves curtas: o documento inteiro vai para o db). */
export interface LexEntry {
  s?: St        // status manual (vence card e conhecida)
  l?: string    // lema (forma normalizada do pai); estado herda dele quando a forma não tem estado próprio
  g?: string    // glosa curta em português
  r?: string    // registro ou sentido quando o Claude informou (coloquial, técnico, formal…)
}
export type LexMap = Record<string, LexEntry>

export interface LexData {
  lex: Set<string>; cards: Card[]; lx?: LexMap
  /** Lema vindo do pacote de dados do idioma (W10: UD + UniMorph), já em `lemmaKey`. Usado só quando a forma não tem lema próprio. */
  lem?: (k: string) => string | undefined
}

export const MAX_KNOWN = 15000
export const MAX_ENTRIES = 20000

/** Chave de lema: normaliza e tira artigo/partícula inicial ("der Hund" → "hund", "to go" → "go"). */
const ARTS = /^(der|die|das|ein|eine|el|la|los|las|le|les|l'|il|lo|gli|un|una|uno|the|a|an|to|de|het|en|ett|o|os|as)$/i
export function lemmaKey(lemma: string): string {
  const parts = String(lemma || '').split(/[\s,;/()]+/).filter(Boolean)
  const w = parts.find(p => !ARTS.test(p)) || parts[0] || ''
  return norm(w)
}

/**
 * Estado vindo de um card FSRS pela estabilidade (dias até a retenção cair a 90%):
 * < 2 d → 1, < 7 d → 2, < 21 d → 3, ≥ 21 d em revisão → 4 (card maduro, como o Migaku faz).
 */
export const MATURE_DAYS = 21
export function cardStatus(c: Card): St {
  const S = c.S || 0
  if (!c.state || c.state === 'new' || S < 2) return 1
  if (S < 7) return 2
  if (S < MATURE_DAYS || c.state !== 'review') return 3
  return 4
}

/** Card de frase inteira (explosão): o lema é a própria frase. Não ensina as palavras soltas. */
export const isSentenceCard = (c: Card) => {
  const l = String(c.lemma || '').trim()
  return /[.!?…。！？؟]$/.test(l) || (!!l && l === String(c.front || '').replace(/\*\*/g, '').trim().slice(0, l.length) && !/\*\*/.test(c.front || '') && /\s/.test(l))
}

const cardCache = new WeakMap<Card[], { n: number; sig: number; m: Map<string, St> }>()
/** Mapa forma/lema → estado de aprendizagem a partir dos cards (o card mais avançado vence). */
export function cardMap(cards: Card[]): Map<string, St> {
  const sig = cards.reduce((a, c) => a + (c.reps || 0), 0)
  const hit = cardCache.get(cards)
  if (hit && hit.n === cards.length && hit.sig === sig) return hit.m
  const m = new Map<string, St>()
  const put = (k: string, s: St) => { if (k && (m.get(k) || 0) < s) m.set(k, s) }
  cards.forEach(c => {
    const s = cardStatus(c)
    if (c.word) put(norm(c.word), s)
    // lema curto ("der Hund", "sich freuen auf") ensina suas palavras; card de frase inteira não
    const parts = String(c.lemma || '').split(/[\s,;/()]+/).filter(Boolean)
    // (artigos como "die" em "die Atemnot" ficam de fora: antes viravam "aprendendo" e poluíam a cobertura)
    if (parts.length <= 4 && !isSentenceCard(c)) parts.filter(p => !ARTS.test(p)).map(norm).filter(w => w.length > 2).forEach(w => put(w, s))
  })
  cardCache.set(cards, { n: cards.length, sig, m })
  return m
}

/** Estado próprio da forma, sem herdar do lema. undefined = não sabemos nada dela. */
function own(d: LexData, k: string): St | undefined {
  const e = d.lx?.[k]
  if (e?.s !== undefined) return e.s
  const c = cardMap(d.cards).get(k)
  if (c !== undefined) return c
  if (d.lex.has(k)) return 4
  return undefined
}

/**
 * Estado de uma palavra como aparece no texto.
 * Ordem: status manual > card FSRS > conhecida (Set antigo) > estado do lema > 0.
 * Números puros contam como conhecidos (como antes).
 */
export function wordStatus(d: LexData, w: string): St {
  const k = norm(w)
  if (!k || /^\d+$/.test(k)) return 4
  const s = own(d, k)
  if (s !== undefined) return s
  const l = lemmaFor(d, k)
  if (l && l !== k) { const p = own(d, l); if (p !== undefined) return p }
  return 0
}

/** Lema da forma: o do léxico (escolhido/aprendido) vence o do pacote do W10. */
export const lemmaFor = (d: LexData, k: string) => d.lx?.[k]?.l || d.lem?.(k)

export const isKnownish = (s: St) => s === 4 || s === 5
export const isLearning = (s: St) => s >= 1 && s <= 3

/** Pega (ou cria) a entrada e a move para o fim: a ordem de `lx` é a ordem de uso. */
function touch(d: LexData, k: string): LexEntry {
  const m = (d.lx ||= {})
  const e = m[k] || {}
  delete m[k]; m[k] = e
  return e
}

/** Define o estado manual. 4 também entra no Set antigo; 0 sai dele. */
export function setStatus(d: LexData, w: string, s: St) {
  const k = norm(w); if (!k) return
  touch(d, k).s = s
  if (s === 4) d.lex.add(k)
  else d.lex.delete(k)
}

/** Remove o estado manual (volta ao automático: card / leitura / lema). */
export function clearStatus(d: LexData, w: string) {
  const k = norm(w), e = d.lx?.[k]; if (!e) return
  delete e.s
  if (!e.l && !e.g && !e.r) delete d.lx![k]
}

/** Liga a forma ao lema (pai). Não liga a si mesma. Guarda glosa e registro se vierem. */
export function link(d: LexData, form: string, lemma?: string, info: { g?: string; r?: string } = {}) {
  const k = norm(form); if (!k) return false
  const l = lemma ? lemmaKey(lemma) : ''
  const e = d.lx?.[k]
  const changed = (l && l !== k && e?.l !== l) || (info.g && !e?.g) || (info.r && !e?.r)
  if (!changed) return false
  const x = touch(d, k)
  if (l && l !== k) x.l = l
  if (info.g && !x.g) x.g = info.g.slice(0, 80)
  if (info.r && !x.r) x.r = info.r.slice(0, 40)
  return true
}

/** Ao concluir uma leitura: forma sem estado (0) e não marcada vira conhecida (LUTE: "mark rest as known"). */
export function markRestKnown(d: LexData, words: string[], marked: Set<string>) {
  let n = 0
  for (const w of words) {
    const k = norm(w)
    if (k.length < 2 || marked.has(k)) continue
    if (wordStatus(d, k) === 0) { d.lex.add(k); n++ }
  }
  return n
}

/**
 * Persistência em dois documentos, cada um abaixo do teto de 256 KiB do db:
 *   l-<lang>/meta/lexicon   {known: string[]}            (formato antigo, intocado)
 *   l-<lang>/meta/lexstate  {v: 2, e: {forma: "s|lema|glosa|registro"}}
 * A ordem de inserção de `e` é a ordem de uso (touch reinsere), então cortar do início
 * remove o que foi mexido há mais tempo.
 */
export const DOC_BUDGET = 230 * 1024
const bytes = (x: unknown) => new TextEncoder().encode(JSON.stringify(x)).length
const clean = (x: string) => x.replace(/\|/g, '/')

export function encodeEntry(e: LexEntry): string {
  return [e.s ?? '', e.l ?? '', clean(e.g ?? ''), clean(e.r ?? '')].join('|').replace(/\|+$/, '')
}
export function decodeEntry(raw: unknown): LexEntry | null {
  if (typeof raw !== 'string') return null
  const [s, l, g, r] = raw.split('|'), e: LexEntry = {}
  if (s !== undefined && /^[0-5]$/.test(s)) e.s = +s as St
  if (l) e.l = l
  if (g) e.g = g
  if (r) e.r = r
  return Object.keys(e).length ? e : null
}

export function fromDocs(known: { known?: unknown } | null | undefined, state: { e?: unknown } | null | undefined): { lex: Set<string>; lx: LexMap } {
  const lx: LexMap = {}
  const e = state?.e && typeof state.e === 'object' ? state.e as Record<string, unknown> : {}
  for (const [k, v] of Object.entries(e)) { const x = k && decodeEntry(v); if (x) lx[k] = x }
  const arr = Array.isArray(known?.known) ? (known!.known as unknown[]).filter((x): x is string => typeof x === 'string') : []
  return { lex: new Set(arr), lx }
}

/** Corta do início até caber no orçamento de bytes (e no teto de itens). */
function fit<T>(items: T[], max: number, size: (a: T[]) => number) {
  let a = items.length > max ? items.slice(-max) : items
  let b = size(a)
  while (b > DOC_BUDGET && a.length) { const cut = Math.max(1, Math.ceil(a.length * (1 - DOC_BUDGET / b) * 1.05)); a = a.slice(cut); b = size(a) }
  return a
}

export function toDocs(d: LexData): { known: { known: string[] }; state: { v: 2; e: Record<string, string> } } {
  const known = fit([...d.lex], MAX_KNOWN, a => bytes({ known: a }))
  if (known.length < d.lex.size) d.lex = new Set(known)
  const ents = fit(Object.entries(d.lx || {}).map(([k, v]) => [k, encodeEntry(v)] as [string, string]).filter(x => x[1]), MAX_ENTRIES, a => bytes({ v: 2, e: Object.fromEntries(a) }))
  if (d.lx && ents.length < Object.keys(d.lx).length) { const keep = new Set(ents.map(x => x[0])); for (const k of Object.keys(d.lx)) if (!keep.has(k)) delete d.lx[k] }
  return { known: { known }, state: { v: 2, e: Object.fromEntries(ents) } }
}

/** Contagem por estado em todo o léxico (para o painel). */
export function counts(d: LexData) {
  const c = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<St, number>
  const keys = new Set<string>([...d.lex, ...Object.keys(d.lx || {}), ...cardMap(d.cards).keys()])
  keys.forEach(k => { c[wordStatus(d, k)]++ })
  return c
}

/**
 * Itens de um evento `encounter` (W01): as formas vistas e, junto, o lema de cada uma quando o
 * léxico o conhece. Assim o reencontro de "ging" também conta para "gehen" (FINDINGS I-88).
 */
export function encounterItems(d: LexData, forms: Iterable<string>): string[] {
  const out = new Set<string>()
  for (const f of forms) {
    const k = norm(f); if (!k || /^\d+$/.test(k)) continue
    out.add(k)
    const l = lemmaFor(d, k); if (l && l !== k) out.add(l)
  }
  return [...out]
}

export type Origin = 'manual' | 'card' | 'lido' | 'lema' | 'nova'
export interface LexRow { k: string; st: St; origin: Origin; l?: string; g?: string; r?: string }

/** De onde vem o estado da forma (para a lista do léxico explicar cada cor). */
export function originOf(d: LexData, k: string): Origin {
  if (d.lx?.[k]?.s !== undefined) return 'manual'
  if (cardMap(d.cards).has(k)) return 'card'
  if (d.lex.has(k)) return 'lido'
  const l = lemmaFor(d, k)
  if (l && l !== k && wordStatus(d, l) !== 0) return 'lema'
  return 'nova'
}

/**
 * Lista do léxico inteiro com filtro por faixa e busca (forma, lema ou glosa).
 * Ordem: o mexido por último primeiro (entradas do lexstate na ordem LRU invertida), depois o resto.
 */
export function listRows(d: LexData, o: { band?: 'all' | 'new' | 'learning' | 'known' | 'ignored' | 'manual'; q?: string; limit?: number } = {}): { rows: LexRow[]; total: number } {
  const q = norm(o.q || ''), gq = (o.q || '').trim().toLocaleLowerCase()
  const seen = new Set<string>(), keys: string[] = []
  const push = (k: string) => { if (k && !seen.has(k)) { seen.add(k); keys.push(k) } }
  Object.keys(d.lx || {}).reverse().forEach(push)
  ;[...cardMap(d.cards).keys()].forEach(push)
  ;[...d.lex].reverse().forEach(push)
  const want = (st: St, k: string) => {
    switch (o.band || 'all') {
      case 'new': return st === 0
      case 'learning': return st >= 1 && st <= 3
      case 'known': return st === 4
      case 'ignored': return st === 5
      case 'manual': return d.lx?.[k]?.s !== undefined
      default: return true
    }
  }
  const rows: LexRow[] = []
  let total = 0
  for (const k of keys) {
    const st = wordStatus(d, k)
    if (!want(st, k)) continue
    const e = d.lx?.[k]
    if (q && !k.includes(q) && !(e?.l || '').includes(q) && !(gq && (e?.g || '').toLocaleLowerCase().includes(gq))) continue
    total++
    if (rows.length < (o.limit ?? 200)) rows.push({ k, st, origin: originOf(d, k), l: e?.l, g: e?.g, r: e?.r })
  }
  return { rows, total }
}
