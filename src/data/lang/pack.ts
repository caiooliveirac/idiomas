// Pacotes de dados linguísticos (W10). Gerados fora do app por scripts/data/build_pack.py e publicados
// ao lado do Artifact como lang/<code>.json (D-11). Não entram no bundle: cada idioma é baixado só quando usado.
// Contrato completo em docs/specs/W10-dados-linguisticos.md.
import type { SourceRef } from '../../lib/corpus/types'
import { attribution, itemUrl } from '../../lib/corpus/sources'

export interface PackSource { id: string; name: string; url: string; license: string; use: string; split?: string }
export interface Pack {
  v: 1; lang: string; built: string; top: number
  sources: PackSource[]
  forms: string[]                 // formas por frequência, normalizadas (minúsculas)
  z: number[]                     // Zipf × 10 de cada forma
  lemmas: string[]                // lemas por frequência somada das formas, na grafia do dicionário
  pos: string                     // 1 char por lema: N V A D F P(próprio) X(desconhecido)
  fl: number[]                    // forma -> índice do lema (-1: a forma é o próprio lema)
  ex: [number, string, number][]  // [lema, frase, fonte]
  pseudo?: string[]               // pseudopalavras validadas no pipeline contra o vocabulário completo do wordfreq
  // W10 fatia 2 (Kaikki/Wiktextract e Tatoeba), opcionais:
  g?: string                      // 1 char por lema: m f n c p(só plural) ou '-'
  pl?: string[]                   // plural por lema: '' sem dado, '=' igual, '+X' lema+X, senão por extenso
  ipa?: string[]                  // IPA por lema (só os mais frequentes)
  lv?: string                     // KELLY: nível CEFR por lema, '1'..'6' (A1..C2) ou '-'
  tx?: [number, string, string, 'pt' | 'en', number, string][]  // [lema, frase real, tradução, idioma da tradução, id Tatoeba, autor]
  // W20 (Corpus Engine, P0): frase real de qualquer fonte, com licença própria. O tx continua lido (compatível).
  cx?: [number, string, string, 'pt' | 'en', string, string, string, string][]  // [lema, frase, tradução, idioma, fonte, item, autor, licença]
}
/** `id` e `url` ficam por compatibilidade (id numérico do Tatoeba; 0 em outra fonte). O crédito vem de `ref`. */
export interface RealSentence { text: string; tr: string; trLang: 'pt' | 'en'; id: number; author: string; url: string; ref: SourceRef }
export interface PackIx { p: Pack; form: Map<string, number>; lemma: Map<string, number>; ex: Map<number, string[]>; tx: Map<number, RealSentence[]> }

/** Mesma normalização do pipeline (packlib.norm_form) e próxima do `norm` do app; tira vocalização em ar/he. */
export function normKey(s: string, lang: string) {
  let t = String(s).normalize('NFC')
  if (lang === 'ar') t = t.replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
  else if (lang === 'he') t = t.replace(/[֑-ׇ]/g, '')
  return t.toLocaleLowerCase().replace(/[^\p{L}\p{M}\-]/gu, '')
}

export function validPack(x: any): x is Pack {
  return !!x && x.v === 1 && Array.isArray(x.forms) && Array.isArray(x.lemmas) && Array.isArray(x.fl) && Array.isArray(x.z)
    && typeof x.pos === 'string' && x.forms.length === x.z.length && x.forms.length === x.fl.length && x.lemmas.length === x.pos.length
}

export function indexPack(p: Pack): PackIx {
  const form = new Map<string, number>(), lemma = new Map<string, number>(), ex = new Map<number, string[]>()
  p.forms.forEach((f, i) => { if (!form.has(f)) form.set(f, i) })
  p.lemmas.forEach((l, i) => { const k = normKey(l, p.lang); if (!lemma.has(k)) lemma.set(k, i) })
  for (const [li, t] of p.ex || []) { const a = ex.get(li) || []; a.push(t); ex.set(li, a) }
  const tx = new Map<number, RealSentence[]>()
  const push = (li: number, r: RealSentence) => { const a = tx.get(li) || []; a.push(r); tx.set(li, a) }
  for (const r of Array.isArray(p.tx) ? p.tx : []) {
    if (!Array.isArray(r) || typeof r[1] !== 'string' || typeof r[2] !== 'string') continue
    const id = Number(r[4]) || 0, author = String(r[5] || '')
    const ref: SourceRef = { source: 'tatoeba', item: String(id), license: 'CC BY 2.0 FR', author: author || undefined }
    push(r[0], { text: r[1], tr: r[2], trLang: r[3] === 'pt' ? 'pt' : 'en', id, author, url: itemUrl(ref), ref })
  }
  for (const r of Array.isArray(p.cx) ? p.cx : []) {
    if (!Array.isArray(r) || typeof r[1] !== 'string' || typeof r[2] !== 'string' || typeof r[4] !== 'string' || !r[7]) continue
    const ref: SourceRef = { source: r[4], item: String(r[5] || ''), license: String(r[7]), author: r[6] ? String(r[6]) : undefined }
    push(r[0], { text: r[1], tr: r[2], trLang: r[3] === 'pt' ? 'pt' : 'en', id: r[4] === 'tatoeba' ? Number(r[5]) || 0 : 0, author: String(r[6] || ''), url: itemUrl(ref), ref })
  }
  return { p, form, lemma, ex, tx }
}

// ---------- carregamento sob demanda ----------
const cache = new Map<string, Promise<PackIx | null>>()
export const packUrl = (code: string) => `lang/${code}.json`

/** Baixa o pacote do idioma (uma vez por sessão). null se não existir ou se o runtime não deixar buscar. */
export function loadPack(code: string, get: (u: string) => Promise<any> = defaultGet): Promise<PackIx | null> {
  if (!cache.has(code)) {
    cache.set(code, get(packUrl(code)).then(j => (validPack(j) && j.lang === code ? indexPack(j) : null)).catch(() => null))
  }
  return cache.get(code)!
}
export const forgetPacks = () => cache.clear()

async function defaultGet(u: string) {
  if (typeof fetch !== 'function') return null
  const r = await fetch(u, { cache: 'force-cache' })
  return r.ok ? r.json() : null
}

// ---------- consultas ----------
/** Rank (1 = mais frequente) da forma, ou null se fora das `top` formas do pacote. */
export function rankOf(ix: PackIx, w: string): number | null {
  const i = ix.form.get(normKey(w, ix.p.lang))
  return i === undefined ? null : i + 1
}

export function zipfOf(ix: PackIx, w: string): number | null {
  const i = ix.form.get(normKey(w, ix.p.lang))
  return i === undefined ? null : ix.p.z[i] / 10
}

/** Lema da forma (com rank do lema e POS). Formas desconhecidas devolvem null. */
export function lemmaOf(ix: PackIx, w: string): { lemma: string; rank: number; pos: string } | null {
  const k = normKey(w, ix.p.lang)
  const fi = ix.form.get(k)
  let li = fi !== undefined ? (ix.p.fl[fi] >= 0 ? ix.p.fl[fi] : ix.lemma.get(k)) : ix.lemma.get(k)
  if (li === undefined) return null
  return { lemma: ix.p.lemmas[li], rank: li + 1, pos: ix.p.pos[li] }
}

export function examplesOf(ix: PackIx, w: string): string[] {
  const l = lemmaOf(ix, w)
  return l ? ix.ex.get(l.rank - 1) || [] : []
}

/** Frases reais (Tatoeba ou outra fonte do corpus, W20) com tradução, para o lema da forma. Preferir a uma frase gerada (I-96). */
export function realOf(ix: PackIx, w: string): RealSentence[] {
  const l = lemmaOf(ix, w)
  return l ? ix.tx.get(l.rank - 1) || [] : []
}

// Escritas sem espaço entre palavras (ou com partícula colada, ko): a frase real do pacote foi escolhida por um
// analisador (W20, seg.py), então o alvo pode estar dentro de um pedaço maior (사람이, ฉันชอบกิน).
const GLUED = new Set(['ko', 'th', 'zh', 'ja'])
const formsCache = new WeakMap<PackIx, Map<number, string[]>>()
function formsOfLemma(ix: PackIx, li: number): string[] {
  let m = formsCache.get(ix)
  if (!m) {
    m = new Map()
    ix.p.forms.forEach((f, i) => { const l = ix.p.fl[i] >= 0 ? ix.p.fl[i] : ix.lemma.get(f); if (l !== undefined) { const a = m!.get(l) || []; a.push(f); m!.set(l, a) } })
    formsCache.set(ix, m)
  }
  return m.get(li) || []
}

/** Marca o alvo com ** na frase. Primeiro por palavra inteira; em ko/th/zh/ja, também dentro do pedaço
 *  (coreano só no começo do eojeol, onde fica o radical). null se não achar. */
export function markTarget(ix: PackIx, text: string, li: number): string | null {
  let hit = false
  const front = text.replace(/[\p{L}\p{M}'’-]+/gu, t => {
    if (hit) return t
    const l = lemmaOf(ix, t)
    if (l && l.rank - 1 === li) { hit = true; return `**${t}**` }
    return t
  })
  if (hit) return front
  const lang = ix.p.lang
  if (!GLUED.has(lang)) return null
  const lemma = ix.p.lemmas[li]
  const cands = [...new Set([lemma, ...(lang === 'ko' && lemma.endsWith('다') && lemma.length > 1 ? [lemma.slice(0, -1)] : []), ...formsOfLemma(ix, li)])]
    .filter(Boolean).sort((a, b) => b.length - a.length)
  const low = text.toLocaleLowerCase()
  for (const c of cands) {
    let i = low.indexOf(c.toLocaleLowerCase())
    while (i >= 0) {
      const prev = i === 0 ? '' : text[i - 1]
      if (lang !== 'ko' || !prev || /[\s\p{P}]/u.test(prev)) return `${text.slice(0, i)}**${text.slice(i, i + c.length)}**${text.slice(i + c.length)}`
      i = low.indexOf(c.toLocaleLowerCase(), i + 1)
    }
  }
  return null
}

/** I-96 (frase real > frase inventada): frente do card com a frase real (qualquer fonte) e a forma do lema entre **,
 *  e o contexto de atribuição (vai no verso pelo MinedCtx). null se o pacote não tem frase para o lema. */
export function realCardFront(ix: PackIx, lemma: string): { front: string; tr: string; ctx: { src: string; url: string; author?: string; lic: string; tr: string; why: string[] } } | null {
  const target = lemmaOf(ix, lemma)?.rank
  if (!target) return null
  for (const r of realOf(ix, lemma)) {
    const front = markTarget(ix, r.text, target - 1)
    if (!front) continue
    const src = attribution(r.ref).split(' · ')[0]
    return { front, tr: r.tr, ctx: { src, url: r.url, author: r.author || undefined, lic: r.ref.license, tr: (r.trLang === 'en' ? 'EN: ' : '') + r.tr, why: ['frase real'] } }
  }
  return null
}

// Artigo definido por gênero onde ele não depende do som seguinte (fr l', it lo/l' ficam com o nome do gênero).
// sv/da: artigo indefinido (en/ett), que é o que se decora junto do substantivo.
const ART: Record<string, Record<string, string>> = {
  de: { m: 'der', f: 'die', n: 'das', p: 'die' }, es: { m: 'el', f: 'la', p: 'los' }, nl: { m: 'de', f: 'de', c: 'de', n: 'het', p: 'de' },
  sv: { c: 'en', n: 'ett' }, da: { c: 'en', n: 'et' },
}
export const GENDER_PT: Record<string, string> = { m: 'masculino', f: 'feminino', n: 'neutro', c: 'comum', p: 'só plural' }

/** Gênero, artigo, plural e IPA do lema (Kaikki). null quando o pacote não tem nada para ele. */
export function wordInfo(ix: PackIx, w: string): { lemma: string; pos: string; g?: string; art?: string; plural?: string; ipa?: string; cefr?: string } | null {
  const l = lemmaOf(ix, w)
  if (!l) return null
  const i = l.rank - 1, p = ix.p
  const g = p.g && p.g[i] && p.g[i] !== '-' ? p.g[i] : undefined
  const code = p.pl?.[i] || ''
  const plural = !code ? undefined : code === '=' ? l.lemma : code[0] === '+' ? l.lemma + code.slice(1) : code
  const ipa = p.ipa?.[i] || undefined
  const lv = Number(p.lv?.[i]), cefr = lv >= 1 && lv <= 6 ? ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'][lv - 1] : undefined
  if (!g && !plural && !ipa && !cefr) return null
  return { lemma: l.lemma, pos: l.pos, g, art: g ? ART[p.lang]?.[g] : undefined, plural, ipa, cefr }
}

/** Uma linha curta: "der Hund · Pl. die Hunde · /hʊnt/". */
export function infoLine(i: NonNullable<ReturnType<typeof wordInfo>>, lang: string): string {
  const parts: string[] = []
  if (i.g) parts.push(i.art ? `${i.art} ${i.lemma}` : `${i.lemma} (${GENDER_PT[i.g] || i.g})`)
  if (i.plural && i.g !== 'p') parts.push(`Pl. ${ART[lang]?.p ? ART[lang].p + ' ' : ''}${i.plural}`)
  if (i.ipa) parts.push(`/${i.ipa}/`)
  if (i.cefr) parts.push(`${i.cefr} (KELLY)`)
  return parts.join(' · ')
}

/** Faixa de frequência do lema em milhares (1 = top 1.000), útil para "frequência" no Raio-X e no W03. */
export function bandOf(ix: PackIx, w: string): number | null {
  const l = lemmaOf(ix, w)
  return l ? Math.ceil(l.rank / 1000) : null
}

/** Atribuição curta para a interface (licenças CC BY-SA pedem crédito). */
export const credit = (p: Pack) => p.sources.map(s => `${s.name.split(' (')[0]} (${s.license.split(' (')[0].split(' /')[0]})`).join(' · ')
