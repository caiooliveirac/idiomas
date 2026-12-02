// Tokenização multilíngue com Intl.Segmenter: funciona para chinês, japonês e tailandês, que não usam espaços.
export interface Tok { t: string; word: boolean }

const segCache = new Map<string, Intl.Segmenter>()
const seg = (lang: string) => {
  if (!segCache.has(lang)) segCache.set(lang, new Intl.Segmenter(lang, { granularity: 'word' }))
  return segCache.get(lang)!
}

export function tokenize(text: string, lang: string): Tok[] {
  if (typeof Intl === 'undefined' || !('Segmenter' in Intl)) {
    return text.split(/([\p{L}\p{M}][\p{L}\p{M}\-’']*)/u).map((t, i) => ({ t, word: i % 2 === 1 })).filter(x => x.t)
  }
  return [...seg(lang).segment(text)].map(s => ({ t: s.segment, word: !!s.isWordLike && /\p{L}/u.test(s.segment) }))
}

export const norm = (s: string) => String(s).toLocaleLowerCase().replace(/[^\p{L}\p{M}\-]/gu, '')

export function sentences(text: string, lang: string): string[] {
  if ('Segmenter' in Intl) return [...new Intl.Segmenter(lang, { granularity: 'sentence' }).segment(text)].map(s => s.segment.trim()).filter(Boolean)
  return text.match(/[^.!?…。！？]+[.!?…。！？]+/g) || [text]
}

export const countWords = (text: string, lang: string) => tokenize(text, lang).filter(t => t.word).length

export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

const pad = (n: number) => String(n).padStart(2, '0')
export const dkey = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
export const today = () => dkey(new Date())

// Destaca **palavra** como <b>, a partir de texto escapado
export const boldMarks = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')

export function wordDiff(a: string, b: string): { t: string; op: 'eq' | 'del' | 'ins' }[] {
  const A = a.split(/\s+/).filter(Boolean), B = b.split(/\s+/).filter(Boolean)
  const n = A.length, m = B.length
  if (n * m > 250000) return [{ t: b, op: 'eq' }]
  const L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const o: { t: string; op: 'eq' | 'del' | 'ins' }[] = []
  let i = 0, j = 0
  while (i < n && j < m) {
    if (A[i] === B[j]) { o.push({ t: A[i], op: 'eq' }); i++; j++ }
    else if (L[i + 1][j] >= L[i][j + 1]) o.push({ t: A[i++], op: 'del' })
    else o.push({ t: B[j++], op: 'ins' })
  }
  while (i < n) o.push({ t: A[i++], op: 'del' })
  while (j < m) o.push({ t: B[j++], op: 'ins' })
  return o
}
