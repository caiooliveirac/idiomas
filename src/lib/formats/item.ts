// Um card, vários formatos: monta os dados de cada exercício a partir do mesmo item.
// Card: front = frase no idioma-alvo com a forma usada entre **asteriscos**; lemma; pt; de (glosa); translit.
import { graphemes } from './answer'

export interface ItemLike { id: string; lemma: string; front?: string; pt?: string; de?: string; translit?: string }

const MARK = /\*\*(.+?)\*\*/

/** Forma marcada na frase (a que o aluno viu), ou o lema. */
export const surface = (c: ItemLike) => (c.front?.match(MARK)?.[1] || c.lemma || '').trim()
export const plainFront = (c: ItemLike) => (c.front || c.lemma || '').replace(/\*\*/g, '')

/** Frase com lacuna no lugar da forma marcada. Sem marca, procura o lema na frase. */
export function clozeParts(c: ItemLike): { before: string; answer: string; after: string } | null {
  const f = c.front || ''
  const m = f.match(MARK)
  if (m && m.index !== undefined) return { before: f.slice(0, m.index).replace(/\*\*/g, ''), answer: m[1], after: f.slice(m.index + m[0].length).replace(/\*\*/g, '') }
  const p = plainFront(c), i = c.lemma ? p.toLocaleLowerCase().indexOf(c.lemma.toLocaleLowerCase()) : -1
  if (i < 0 || p.trim() === c.lemma.trim()) return null
  return { before: p.slice(0, i), answer: p.slice(i, i + c.lemma.length), after: p.slice(i + c.lemma.length) }
}

/** Respostas aceitas ao digitar o item (PT → idioma-alvo): lema e forma marcada. */
export const typeAnswers = (c: ItemLike) => [...new Set([c.lemma, surface(c)].filter(Boolean))]
export const clozeAnswers = (c: ItemLike) => { const p = clozeParts(c); return [...new Set([p?.answer, c.lemma].filter(Boolean) as string[])] }

// ---------- blocos (bricks) ----------
export interface Bricks { tokens: string[]; suffix: string; display: string[]; joiner: string }
const END_PUNCT = /[.!?…,;:。！？、،؟؛।]+$/u

/**
 * Divide a frase em blocos. Idiomas com espaço: por palavra; ja/zh/th: Intl.Segmenter, agrupando partículas
 * curtas ao bloco anterior para não virar sopa de letras. A pontuação final fica fixa no fim (LangTrainer) e
 * os rótulos vêm em minúsculas para a maiúscula não entregar a primeira palavra.
 */
export function bricks(sentence: string, lang: string, max = 12): Bricks | null {
  let s = sentence.replace(/\*\*/g, '').trim()
  const suffix = (s.match(END_PUNCT)?.[0] || '')
  s = s.slice(0, s.length - suffix.length).trim()
  let tokens: string[]
  const spaced = !['ja', 'zh', 'th'].includes(lang)
  if (spaced) tokens = s.split(/\s+/).filter(Boolean)
  else {
    const segs = 'Segmenter' in Intl ? [...new Intl.Segmenter(lang, { granularity: 'word' }).segment(s)] : [...s].map(x => ({ segment: x, isWordLike: true }))
    tokens = []
    for (const g of segs) {
      const t = g.segment
      if (!t.trim()) continue
      const glue = !g.isWordLike || (tokens.length > 0 && graphemes(t, lang).length === 1 && /\p{Script=Hiragana}/u.test(t))
      if (glue && tokens.length) tokens[tokens.length - 1] += t
      else tokens.push(t)
    }
  }
  // junta excesso de blocos em pares para caber na tela
  while (tokens.length > max) {
    const out: string[] = []
    for (let i = 0; i < tokens.length; i += 2) out.push(tokens[i + 1] !== undefined ? tokens[i] + (spaced ? ' ' : '') + tokens[i + 1] : tokens[i])
    tokens = out
  }
  if (tokens.length < 3) return null
  const display = tokens.map(t => t.toLocaleLowerCase(lang))
  return { tokens, suffix: suffix === '.' || suffix === '。' ? '' : suffix, display, joiner: spaced ? ' ' : '' }
}

/** A ordem montada lê a frase-alvo? Blocos iguais (dois "die") são intercambiáveis. */
export function bricksCorrect(order: number[], b: Bricks): boolean {
  if (order.length !== b.tokens.length) return false
  return order.every((idx, i) => b.display[idx] === b.display[i])
}

// ---------- escolhas ----------
/** Embaralhamento determinístico quando há semente (testes) ou aleatório. */
export function shuffle<T>(a: T[], seed?: number): T[] {
  const r = a.slice()
  let s = seed ?? Math.floor(Math.random() * 2 ** 31)
  const rnd = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff }
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}

/** n opções de significado (PT) para ouvir-e-escolher: a certa + distratores de outros cards sem repetir sentido. */
export function choices(c: ItemLike, deck: ItemLike[], n = 4, seed?: number): { label: string; ok: boolean }[] | null {
  const key = (s?: string) => (s || '').trim().toLocaleLowerCase()
  if (!c.pt) return null
  const seen = new Set([key(c.pt)])
  const pool = shuffle(deck.filter(x => x.id !== c.id && x.pt && key(x.lemma) !== key(c.lemma)), seed)
  const wrong: string[] = []
  for (const x of pool) { if (seen.has(key(x.pt))) continue; seen.add(key(x.pt)); wrong.push(x.pt!); if (wrong.length >= n - 1) break }
  if (wrong.length < Math.min(2, n - 1)) return null
  return shuffle([{ label: c.pt, ok: true }, ...wrong.map(label => ({ label, ok: false }))], seed)
}

// ---------- qualidade e vizinhos ----------
/**
 * Vazamento de pista (CardLint do Nutation): a resposta da lacuna aparece de novo na frase.
 * Card assim não serve para lacuna nem contrastivo.
 */
export function leaks(c: ItemLike): boolean {
  const p = clozeParts(c)
  if (!p) return false
  const a = p.answer.trim().toLocaleLowerCase()
  return a.length > 0 && (p.before + ' ' + p.after).toLocaleLowerCase().includes(a)
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim()
function osa(a: string, b: string): number {
  const A = [...a], B = [...b]
  const d = Array.from({ length: A.length + 1 }, (_, i) => Array.from({ length: B.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[A.length][B.length]
}

/**
 * Vizinhos que confundem: primeiro os pares que o aluno já confundiu (recast/W09), depois palavras do próprio
 * baralho com grafia parecida (até 1/3 das letras diferentes). Nunca a própria resposta.
 */
export function confusables(c: ItemLike, deck: ItemLike[], confusers: Record<string, string[]> | undefined, _lang: string, max = 3): string[] {
  const s = surface(c), fs = fold(s), out: string[] = []
  const add = (w: string) => { const t = w.trim(); if (t && fold(t) !== fs && !out.some(o => fold(o) === fold(t))) out.push(t) }
  for (const k of [s, c.lemma]) for (const w of confusers?.[k] || confusers?.[fold(k)] || []) add(w)
  const len = [...fs].length
  if (len >= 3) {
    const cand = deck.filter(x => x.id !== c.id).map(x => surface(x)).filter(w => w && !/\s/.test(w) === !/\s/.test(s))
      .map(w => ({ w, f: fold(w), d: osa(fold(w), fs) }))
      // até 1/3 das letras diferentes; em palavras curtas, mesma inicial e mesmo tamanho com até 2 trocas (Haus/Hand/Hund)
      .filter(x => x.d > 0 && (x.d <= Math.max(1, Math.floor(len / 3)) || (len >= 4 && x.d <= 2 && [...x.f].length === len && x.f[0] === fs[0])))
      .sort((a, b) => a.d - b.d)
    for (const x of cand) add(x.w)
  }
  return out.slice(0, max)
}
