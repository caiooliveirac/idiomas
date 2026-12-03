// Teste de tamanho de vocabulário (X_Lex, Meara) montado com dados reais do pacote do idioma (W10).
// Antes: o Claude "imaginava" quais palavras estavam nas faixas 1–5 mil e inventava as pseudopalavras.
// Agora: as faixas vêm da frequência somada por lema (wordfreq + lemas UD/UniMorph) e as pseudopalavras
// saem de uma cadeia de Markov de letras treinada nos lemas reais e são conferidas contra as 20 mil formas
// do pacote (e contra compostos de duas formas conhecidas). O Claude só entra para o que o pacote não cobre:
// pseudopalavras em escritas não alfabéticas e romanização.
import type { PackIx } from './pack'
import { credit, lemmaOf, normKey } from './pack'

export interface VocabTestDraft { bands: { band: number; words: string[] }[]; pseudo: string[]; translit?: Record<string, string>; src: 'pack' | 'claude' }

export const BANDS = [1000, 2000, 3000, 4000, 5000]
const PER_BAND = 12, N_PSEUDO = 15
/** Escritas em que letras se combinam livremente: aí a cadeia de Markov gera pseudopalavras plausíveis. */
export const ALPHABETIC = new Set(['latin', 'cyrillic', 'greek', 'arabic', 'hebrew'])
const COMPOUNDING = new Set(['de', 'nl', 'sv', 'no', 'da', 'fi', 'hu'])

export function rng(seed: number) {
  let a = seed >>> 0
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
function shuffle<T>(a: T[], r: () => number) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

const isAcronym = (w: string) => w.length > 1 && w === w.toLocaleUpperCase() && /\p{Lu}/u.test(w)

/** Lemas ranqueados sem nomes próprios; cada um com o rank X_Lex (1 = mais frequente). */
export function rankedLemmas(ix: PackIx, script: string) {
  const minLen = ALPHABETIC.has(script) ? 3 : 1
  const out: { w: string; pos: string; r: number }[] = []
  ix.p.lemmas.forEach((w, i) => {
    const pos = ix.p.pos[i]
    if (pos === 'P' || /[^\p{L}\p{M}'’\-]/u.test(w) || /^-|-$/.test(w)) return
    out.push({ w, pos, r: out.length + 1 })
  })
  return out.filter(x => [...x.w].length >= minLen && !isAcronym(x.w))
}

export function bandWords(ix: PackIx, script: string, r: () => number) {
  const ranked = rankedLemmas(ix, script)
  return BANDS.map(band => {
    const inBand = ranked.filter(x => x.r > band - 1000 && x.r <= band)
    let pool = inBand.filter(x => 'NVA'.includes(x.pos))
    if (pool.length < PER_BAND * 3) pool = inBand.filter(x => 'NVADX'.includes(x.pos))
    return { band, words: shuffle(pool, r).slice(0, PER_BAND).map(x => x.w) }
  })
}

/** Pseudopalavras: o lote do pipeline quando existe; senão, cadeia de Markov de ordem 3 sobre os lemas de
 *  conteúdo, rejeitando qualquer coisa que o pacote reconheça (reserva para pacotes antigos). */
export function pseudowords(ix: PackIx, script: string, r: () => number, n = N_PSEUDO): string[] {
  if (!ALPHABETIC.has(script)) return []
  // Preferência: o lote validado no pipeline (conferido contra centenas de milhares de formas, não só as do pacote).
  if ((ix.p.pseudo?.length || 0) >= n) return shuffle(ix.p.pseudo!, r).slice(0, n)
  const lang = ix.p.lang
  const train = rankedLemmas(ix, script).filter(x => 'NVA'.includes(x.pos) && x.r <= 10000).map(x => x.w)
  if (train.length < 300) return []
  const O = 3, B = '\u0002', E = '\u0003'
  const next = new Map<string, string[]>()
  for (const w of train) {
    const s = B.repeat(O) + w + E
    for (let i = O; i < s.length; i++) { const k = s.slice(i - O, i); const a = next.get(k); if (a) a.push(s[i]); else next.set(k, [s[i]]) }
  }
  const known = (k: string) => ix.form.has(k) || ix.lemma.has(k)
  const compound = (k: string) => {
    if (!COMPOUNDING.has(lang)) return false
    for (let i = 3; i <= k.length - 3; i++) {
      const a = k.slice(0, i), b = k.slice(i)
      if (known(a) && (known(b) || known(b.replace(/^s/, '')))) return true
    }
    return false
  }
  const trainSet = new Set(train.map(w => normKey(w, lang)))
  const out = new Set<string>()
  for (let tries = 0; tries < 4000 && out.size < n; tries++) {
    let ctx = B.repeat(O), w = ''
    while (w.length < 16) {
      const opts = next.get(ctx); if (!opts) break
      const c = opts[Math.floor(r() * opts.length)]
      if (c === E) break
      w += c; ctx = ctx.slice(1) + c
    }
    const k = normKey(w, lang), len = [...w].length
    if (len < 4 || len > 11 || known(k) || trainSet.has(k) || compound(k) || out.has(w)) continue
    out.add(w)
  }
  return [...out]
}

/** Teste completo a partir do pacote. pseudo vazio = escrita não alfabética: completar com o Claude. */
export function packVocabTest(ix: PackIx, script: string, seed: number): VocabTestDraft {
  const r = rng(seed)
  return { bands: bandWords(ix, script, r), pseudo: pseudowords(ix, script, r), src: 'pack' }
}

/** Itens embaralhados do teste, com a chave usada por scoreVocab (Train.tsx): "<faixa>:<palavra>" ou "p:<palavra>". */
export function testItems(t: { bands: { band: number; words: string[] }[]; pseudo: string[] }, r: () => number = Math.random) {
  return shuffle([...t.bands.flatMap(b => b.words.map(w => ({ w, k: b.band + ':' + w }))), ...t.pseudo.map(w => ({ w, k: 'p:' + w }))], r)
}

/** Monta o teste para a tela do medidor. Ordem: pacote do idioma (sem Claude nas escritas alfabéticas);
 *  Claude completa pseudopalavras/romanização quando precisa; sem pacote, volta ao teste 100% gerado. */
export async function buildVocabTest(o: {
  code: string; script: string; nonLatin: boolean; ai: boolean; seed: number
  load: (c: string) => Promise<PackIx | null>
  ask: (prompt: string) => Promise<any>
  assistPrompt: (lang: string, words: string[], needPseudo: boolean) => string
  fullPrompt: (lang: string, seed: number) => string
}): Promise<(VocabTestDraft & { credit?: string }) | null> {
  const ix = await o.load(o.code)
  if (ix) {
    const d: VocabTestDraft & { credit?: string } = { ...packVocabTest(ix, o.script, o.seed), credit: credit(ix.p) }
    const needP = d.pseudo.length < N_PSEUDO
    if ((needP || o.nonLatin) && o.ai) {
      const a = await o.ask(o.assistPrompt(o.code, d.bands.flatMap(b => b.words), needP)).catch(() => null)
      if (a?.translit && typeof a.translit === 'object') d.translit = a.translit
      // pseudopalavras do Claude só entram se o pacote não as reconhecer como palavra real
      if (needP) d.pseudo = (Array.isArray(a?.pseudo) ? a.pseudo : []).map(String).filter((w: string) => w && !ix.form.has(normKey(w, ix.p.lang)) && !lemmaOf(ix, w)).slice(0, N_PSEUDO)
    }
    if (d.pseudo.length >= 10 && d.bands.every(b => b.words.length >= 8)) return d
  }
  if (!o.ai) return null
  const j = await o.ask(o.fullPrompt(o.code, o.seed % 997)).catch(() => null)
  if (!j?.bands?.length || !j?.pseudo?.length) return null
  return { bands: j.bands, pseudo: j.pseudo, translit: j.translit, src: 'claude' }
}

/** O pacote do idioma consegue montar o teste sozinho (sem Claude)? Usado para habilitar o botão fora do claude.ai. */
export const packSelfSufficient = (ix: PackIx | null, script: string) => !!ix && ALPHABETIC.has(script) && (ix.p.pseudo?.length || 0) >= N_PSEUDO
