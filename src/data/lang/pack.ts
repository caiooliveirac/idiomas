// Pacotes de dados linguísticos (W10). Gerados fora do app por scripts/data/build_pack.py e publicados
// ao lado do Artifact como lang/<code>.json (D-11). Não entram no bundle: cada idioma é baixado só quando usado.
// Contrato completo em docs/specs/W10-dados-linguisticos.md.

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
}
export interface PackIx { p: Pack; form: Map<string, number>; lemma: Map<string, number>; ex: Map<number, string[]> }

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
  return { p, form, lemma, ex }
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

/** Faixa de frequência do lema em milhares (1 = top 1.000), útil para "frequência" no Raio-X e no W03. */
export function bandOf(ix: PackIx, w: string): number | null {
  const l = lemmaOf(ix, w)
  return l ? Math.ceil(l.rank / 1000) : null
}

/** Atribuição curta para a interface (licenças CC BY-SA pedem crédito). */
export const credit = (p: Pack) => p.sources.map(s => `${s.name.split(' (')[0]} (${s.license.split(' (')[0].split(' /')[0]})`).join(' · ')
