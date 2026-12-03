// Comparação de citações independente de escrita: o Claude precisa citar a fala do aluno,
// e o código confere se a citação está mesmo lá. Funciona sem espaços (ja, zh, th) e com árabe/hebraico.

const ARABIC_MARKS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g   // harakat, tatweel
const HEBREW_MARKS = /[֑-ׇ]/g                                         // niqqud, cantilação

/** NFKC, minúsculas, sem diacríticos de vocalização, pontuação de qualquer escrita vira espaço, espaços colapsados. */
export function normQ(s: string): string {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(ARABIC_MARKS, '')
    .replace(HEBREW_MARKS, '')
    .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة(?=\s|$)/g, 'ه')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Versão sem nenhum espaço, para escritas sem separação de palavras ou quando o ditado junta/separa termos. */
const tight = (s: string) => normQ(s).replace(/\s/g, '')

/**
 * A citação aparece na fala? Exige pelo menos 2 caracteres significativos (evita "a", "ja").
 * Aceita diferença só de espaços e pontuação.
 */
export function quoteIn(quote: string, text: string): boolean {
  const q = tight(quote), t = tight(text)
  if ([...q].length < 2) return false
  return t.includes(q)
}

/** O valor de um slot foi mencionado? Aceita qualquer palavra significativa do valor (ex.: sobrenome do culpado). */
export function mentions(text: string, value: string): boolean {
  const t = tight(text), v = normQ(value)
  if (!v) return false
  if (t.includes(v.replace(/\s/g, ''))) return true
  // palavra significativa: 3+ letras latinas/cirílicas, ou 2+ em escritas densas (CJK, hangul)
  return v.split(' ').filter(w => [...w].length >= 3 || ([...w].length >= 2 && /[\p{Script=Han}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(w))).some(w => t.includes(w))
}
