// W09 · Vizinhos confundíveis (I-89 do Meta: `nearNeighbourGroup`). Palavras de forma parecida que se trocam
// na memória: seit/sein/seid, bekommen/bequem, は/が, ذهب/زهب. Detecção puramente formal, sem dicionário:
// distância de edição pequena depois de tirar diacríticos (harakat do árabe, acentos), ou, em escrita sem
// espaços (han/kana), mesmo tamanho com um caractere diferente.
// [IDEIA ORIGINAL] trade-off: forma parecida não garante confusão real; por isso só vira misconception quando os
// dois itens do par já tiveram lapso (evidência), e o resto fica como aviso preventivo para o formato contrastivo do W05.

const strip = (s: string) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase().trim()
const ideographic = (s: string) => /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(s)

export function lev(a: string, b: string, cap = 3): number {
  const A = [...a], B = [...b]
  if (Math.abs(A.length - B.length) > cap) return cap + 1
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]
    for (let j = 1; j <= B.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    prev = cur
  }
  return prev[B.length]
}

/** Duas formas são vizinhas confundíveis? */
export function confusable(a: string, b: string): boolean {
  const x = strip(a), y = strip(b)
  if (!x || !y || x === y) return false
  const n = Math.min([...x].length, [...y].length)
  if (ideographic(x + y)) return [...x].length === [...y].length && lev(x, y) === 1
  if (n < 3) return false
  return lev(x, y) <= (n >= 7 ? 2 : 1)
}

export interface Lemmaish { lemma: string; lapses?: number }
/** Pares vizinhos num conjunto de itens; `both` = os dois já falharam (evidência de confusão). */
export function neighborPairs(items: Lemmaish[], max = 400) {
  const xs = items.slice(0, max), out: { a: string; b: string; both: boolean }[] = []
  for (let i = 0; i < xs.length; i++) for (let j = i + 1; j < xs.length; j++)
    if (confusable(xs[i].lemma, xs[j].lemma)) out.push({ a: xs[i].lemma, b: xs[j].lemma, both: (xs[i].lapses || 0) > 0 && (xs[j].lapses || 0) > 0 })
  return out
}
