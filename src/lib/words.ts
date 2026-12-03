// Mapa de palavras por idioma (ideia do Lute/LingQ): cada forma que você já viu tem um estado.
//   conhecida  -> estado 4 (lida sem marcar) ou 5 (ignorada)
//   aprendendo -> estados 1–3 (card FSRS ou escolha manual)
//   nova       -> estado 0
// Os estados finos vivem em lib/lexicon (W03); aqui ficam cobertura e frases 1T.
// Com isso a cobertura de qualquer texto ou legenda pode ser estimada ANTES de ler ou assistir,
// e as frases com exatamente uma palavra nova (frases 1T, i+1 puro) aparecem primeiro para minerar.
import { tokenize, norm } from './text'
import { wordStatus, cardMap, type LexData, type St } from './lexicon'

export type WStat = 'known' | 'learning' | 'new'

type Lex = LexData

/** Formas e lemas que estão em cards (compatível com a versão anterior). */
export function learningSet(d: Lex) { return new Set(cardMap(d.cards).keys()) }

/** Estado em três faixas, derivado do léxico com estados (0 nova, 1–3 aprendendo, 4–5 conhecida/ignorada). */
export const band = (s: St): WStat => (s === 0 ? 'new' : s <= 3 ? 'learning' : 'known')
export function statusOf(d: Lex, w: string): WStat { return band(wordStatus(d, w)) }

/** Classe CSS da palavra no texto: `lx s0`…`lx s5` (cores definidas em index.css). */
export const wordClass = (d: Lex, w: string) => ' lx s' + wordStatus(d, w)

export interface TextProfile { total: number; known: number; learning: number; fresh: number; cov: number; newTypes: [string, number][]; by: Record<St, number> }

/** Cobertura estimada pelo mapa: conhecidas + aprendendo sobre o total de palavras corridas. */
export function profile(d: Lex, text: string, lang: string): TextProfile {
  let known = 0, learning = 0, fresh = 0
  const types = new Map<string, number>(), by = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<St, number>
  for (const t of tokenize(text, lang)) {
    if (!t.word) continue
    const st = wordStatus(d, t.t), s = band(st)
    by[st]++
    if (s === 'known') known++
    else if (s === 'learning') learning++
    else { fresh++; const k = norm(t.t); types.set(k, (types.get(k) || 0) + 1) }
  }
  const total = known + learning + fresh
  return { total, known, learning, fresh, cov: total ? (known + learning) / total : 1, newTypes: [...types].sort((a, b) => b[1] - a[1]), by }
}

/** Frases com exatamente uma palavra nova (e não marcadas como já mineradas). */
export function oneT(d: Lex, sents: string[], lang: string) {
  const out: { i: number; s: string; w: string }[] = []
  sents.forEach((s, i) => {
    const nw = [...new Set(tokenize(s, lang).filter(t => t.word && statusOf(d, t.t) === 'new').map(t => t.t))]
    if (nw.length === 1 && tokenize(s, lang).filter(t => t.word).length >= 3) out.push({ i, s, w: nw[0] })
  })
  return out
}

/** Frases por quantidade de palavras novas distintas: 0T, 1T, 2T, ≥3T. Aprendendo não conta como nova. Frase com menos de 3 palavras fica de fora, como o seletor. */
export interface TBands { n: number; t0: number; t1: number; t2: number; t3: number }

export function tBands(d: Lex, sents: string[], lang: string): TBands {
  const b: TBands = { n: 0, t0: 0, t1: 0, t2: 0, t3: 0 }
  for (const s of sents) {
    const words = tokenize(s, lang).filter(t => t.word)
    if (words.length < 3) continue
    b.n++
    const nw = new Set(words.filter(t => statusOf(d, t.t) === 'new').map(t => norm(t.t))).size
    if (nw === 0) b.t0++
    else if (nw === 1) b.t1++
    else if (nw === 2) b.t2++
    else b.t3++
  }
  return b
}

/** Uma frase para a tela. Com o mapa pequeno, não chama o texto de difícil: quase tudo ainda é "novo". */
export function tBandsLine(b: TBands, mapSize: number): string {
  if (!b.n) return ''
  if (mapSize < 300) return 'O mapa ainda é pequeno: quase toda palavra conta como nova. Este retrato fica fiel depois de algumas leituras.'
  if (b.t0 === b.n) return 'Nenhuma palavra nova nestas frases. Serve para fluência, não para card novo.'
  const hard = b.t3 > b.t1 && b.t3 * 4 >= b.n
  const um = b.t1 === 1
  if (b.t1 > 0 && hard) return `${b.t1} ${um ? 'frase' : 'frases'} com uma palavra nova para minerar. As de 3 ou mais, ouça com legenda.`
  if (hard) return 'Muitas frases com 3 ou mais palavras novas. Melhor frase a frase, com legenda, do que minerar agora.'
  if (b.t1 > 0) return `${b.t1} ${um ? 'frase tem' : 'frases têm'} uma palavra nova: é o que vale minerar.`
  return 'Quase nada com uma palavra nova só. Dá para escutar; minerar rende pouco.'
}

/** Leitura do número: pronto (≥98%), com apoio (95–98%), difícil (<95%). Tom em português para a interface. */
export function verdict(cov: number, total: number, mapSize: number) {
  if (mapSize < 300) return { tone: 'muted', t: 'Seu mapa ainda é pequeno', p: 'O app só conhece as palavras que você já leu ou ouviu com ele. A estimativa melhora a cada sessão concluída.' }
  if (!total) return { tone: 'muted', t: '–', p: '' }
  if (cov >= 0.98) return { tone: 'ok', t: 'Pronto para você', p: 'Cobertura de input compreensível. Assista sem legenda e só confira depois.' }
  if (cov >= 0.95) return { tone: 'ink', t: 'Dá com apoio', p: 'Minere antes as frases com uma palavra nova, depois assista com legenda oculta.' }
  return { tone: 'red', t: 'Difícil por enquanto', p: 'Abaixo de 95% a compreensão cai muito. Use frase a frase, com legenda, ou escolha outro material.' }
}
