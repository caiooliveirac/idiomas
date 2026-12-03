// Correção de respostas digitadas ou ditadas, para qualquer um dos 25 idiomas.
// Bases: AnswerMatcher do Loopky (estrito x tolerante, quase-acerto só por acento, parênteses não contam,
// CJK sem espaços), typeanswer.rs do Anki (NFC e marcas combinantes) e TypingComparisonUtils do LangTrainer.
// Nada aqui escolhe a nota do FSRS: o veredito só sugere; a nota final é do aluno.

export type Verdict = 'ok' | 'near' | 'wrong'
export interface Judged { verdict: Verdict; expected: string; why?: string }

const NO_SPACES = new Set(['ja', 'zh', 'th'])
/** Escritas em que os sinais vocálicos são opcionais na escrita comum: nunca contam como erro. */
const OPTIONAL_MARKS = new Set(['ar', 'he'])
const ARTICLES: Record<string, string[]> = {
  de: ['der', 'die', 'das', 'ein', 'eine'], nl: ['de', 'het', 'een'], fr: ['le', 'la', 'les', 'l', 'un', 'une'],
  es: ['el', 'la', 'los', 'las', 'un', 'una'], it: ['il', 'lo', 'la', 'i', 'gli', 'le', 'l', 'un', 'una'], sv: ['en', 'ett'], no: ['en', 'ei', 'et'], da: ['en', 'et'], el: ['ο', 'η', 'το'],
}
const PARENS = /\([^()]*\)|（[^（）]*）|\[[^\[\]]*\]/g

export function stripAsides(s: string): string {
  const t = s.replace(PARENS, ' ').replace(/\s+/g, ' ').trim()
  return t && /[\p{L}\p{N}]/u.test(t) ? t : s
}

/**
 * Forma comparável. Estrita: NFKC (largura), minúsculas, sem pontuação, espaços colapsados.
 * Tolerante: além disso, sem marcas combinantes (acentos, harakat, niqqud, dakuten) e com
 * as grafias alternativas de teclado (ß→ss, ä→ae…) dobradas.
 */
export function normalize(s: string, lang: string, lenient = false): string {
  let t = stripAsides(String(s ?? '')).normalize('NFKC').toLocaleLowerCase(lang)
  t = t.replace(/ـ/g, '') // tatweel árabe
  // faixas: cantilação e niqqud hebraicos U+0591–05C7; sinais corânicos U+0610–061A; harakat U+064B–0652 e U+0656–065F (hamza U+0653–0655 conta); alef curto U+0670; marcas U+06D6–06ED
  if (OPTIONAL_MARKS.has(lang)) t = t.normalize('NFD').replace(/[֑-ׇؐ-ًؚ-ْٖ-ٰٟۖ-ۭ]/g, '').normalize('NFC')
  if (lenient) {
    t = t.replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/œ/g, 'oe').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i')
    if (lang === 'de') t = t.replace(/([aou])e/g, '$1') // "Aerzte" ≈ "Ärzte"
    t = t.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC')
    if (lang === 'ar') t = t.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ؤئ]/g, 'ء')
  }
  t = t.replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()
  return t
}

const despace = (s: string) => s.replace(/ /g, '')

function same(a: string, b: string, spaceBlind: boolean) {
  return !!b && (a === b || (spaceBlind && despace(a) === despace(b)))
}

/** Distância de edição com transposição de vizinhos (OSA): "huas" ↔ "haus" custa 1. */
export function levenshtein(a: string, b: string): number {
  const A = [...a], B = [...b]
  const d = Array.from({ length: A.length + 1 }, (_, i) => Array.from({ length: B.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)))
  for (let i = 1; i <= A.length; i++) for (let j = 1; j <= B.length; j++) {
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    if (i > 1 && j > 1 && A[i - 1] === B[j - 2] && A[i - 2] === B[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
  }
  return d[A.length][B.length]
}

/** Divide alternativas escritas no próprio card: "Arzt / Ärztin", "ok; okay". */
export function alternatives(expected: string | string[]): string[] {
  const list = Array.isArray(expected) ? expected : [expected]
  const out: string[] = []
  for (const e of list) for (const p of String(e ?? '').split(/\s*[\/;|｜]\s*/)) { const q = p.trim(); if (q && !out.includes(q)) out.push(q) }
  return out
}

/**
 * Julga uma resposta contra uma ou mais respostas aceitas.
 * ok: igual na forma estrita. near: só acento, grafia de teclado, artigo faltando ou um erro de digitação
 * numa palavra longa. wrong: o resto. Resposta vazia nunca é ok.
 */
export function judge(typed: string, expected: string | string[], lang: string): Judged {
  const alts = alternatives(expected)
  const first = alts[0] || ''
  const a = normalize(typed, lang)
  if (!a) return { verdict: 'wrong', expected: first, why: 'em branco' }
  const blind = (e: string) => NO_SPACES.has(lang) || lang === 'ko' || /[-‐‑/]/.test(e) || /[-‐‑/]/.test(typed)
  for (const e of alts) if (same(a, normalize(e, lang), blind(e))) return { verdict: 'ok', expected: e }
  const al = normalize(typed, lang, true)
  for (const e of alts) if (same(al, normalize(e, lang, true), blind(e))) return { verdict: 'near', expected: e, why: 'acento ou grafia' }
  const arts = ARTICLES[lang]
  if (arts) for (const e of alts) {
    const n = normalize(e, lang, true).split(' ')
    if (n.length > 1 && arts.includes(n[0]) && al === n.slice(1).join(' ')) return { verdict: 'near', expected: e, why: 'faltou o artigo' }
    const t = al.split(' ')
    if (n.length > 1 && t.length === n.length && arts.includes(n[0]) && arts.includes(t[0]) && t[0] !== n[0] && t.slice(1).join(' ') === n.slice(1).join(' ')) return { verdict: 'near', expected: e, why: 'artigo trocado' }
  }
  for (const e of alts) {
    const b = normalize(e, lang, true)
    const len = [...despace(b)].length, x = despace(al), y = despace(b)
    // terminação a mais ou a menos (Termin/Termine, gehe/gehen) é flexão, não digitação: conta como erro
    if (x !== y && (x.startsWith(y) || y.startsWith(x))) return { verdict: 'wrong', expected: e, why: 'confira a terminação' }
    if (len >= 6 && levenshtein(x, y) === 1) return { verdict: 'near', expected: e, why: 'erro de digitação' }
  }
  return { verdict: 'wrong', expected: first }
}

/** Grafemas (letra + marcas combinantes juntas), para cruzadas e diffs. */
export function graphemes(s: string, lang = 'en'): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) return [...new Intl.Segmenter(lang, { granularity: 'grapheme' }).segment(s)].map(x => x.segment)
  return [...s]
}

export type DiffTok = { t: string; op: 'eq' | 'miss' | 'extra' }
/** Diff por grafema entre o digitado e o esperado, no estilo do "type answer" do Anki. */
export function charDiff(typed: string, expected: string, lang = 'en'): DiffTok[] {
  const A = graphemes(typed.trim(), lang), B = graphemes(expected.trim(), lang)
  const n = A.length, m = B.length
  if (n * m > 40000) return [{ t: expected, op: 'eq' }]
  const eq = (x: string, y: string) => x.toLocaleLowerCase(lang) === y.toLocaleLowerCase(lang)
  const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = eq(A[i], B[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const o: DiffTok[] = []
  const push = (t: string, op: DiffTok['op']) => { const l = o[o.length - 1]; if (l && l.op === op) l.t += t; else o.push({ t, op }) }
  let i = 0, j = 0
  while (i < n && j < m) {
    if (eq(A[i], B[j])) { push(B[j], 'eq'); i++; j++ }
    else if (L[i + 1][j] >= L[i][j + 1]) push(A[i++], 'extra')
    else push(B[j++], 'miss')
  }
  while (i < n) push(A[i++], 'extra')
  while (j < m) push(B[j++], 'miss')
  return o
}

/**
 * Nota sugerida a partir do veredito e das dicas. Nunca sugere "Fácil": acertar digitando não diz se foi fácil,
 * e "Fácil" infla o intervalo do FSRS. O aluno confirma ou troca (princípio do AnswerMatcher do Loopky).
 */
export function suggestGrade(v: Verdict, _ms = 0, hints = 0): 1 | 2 | 3 | 4 {
  if (v === 'wrong') return 1
  if (v === 'near' || hints > 0) return 2
  return 3
}
