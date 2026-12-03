// Traços de dificuldade de texto que rodam no navegador, sem rede e sem modelo (D-01).
// Cada traço é medido em qualquer um dos 25 idiomas com Intl.Segmenter. A ideia vem da
// literatura de readability clássica (comprimento de frase e de palavra, LIX, diversidade
// lexical) e das bases estudadas no W13: UniversalCEFR/ReadMe++ (rótulos), jReadability
// (Lee e Hasebe: frase + proporção de kango/wago no japonês) e o analisador do OpenJLPT
// (nível de cada kanji). Vocabulário não basta: frase, morfologia e diversidade entram juntas.
import { tokenize, sentences } from '../text'
import { kanjiLevel } from './kanji'

export interface TextFeatures {
  tokens: number        // palavras corridas
  sents: number         // frases
  msl: number           // palavras por frase
  mwl: number           // caracteres por palavra (grafemas)
  longR: number         // proporção de palavras longas (limiar por escrita)
  mattr: number         // diversidade lexical (MATTR, janela 25)
  commas: number        // vírgulas e afins por frase (proxy de subordinação)
  kanjiR?: number       // ja/zh: proporção de ideogramas entre os caracteres de palavras
  kanjiLvl?: number     // ja: nível JLPT médio dos kanji (1 = N5 … 6 = fora da lista)
  kanjiHard?: number    // ja: proporção de kanji N2 ou mais difícil
  rare?: number         // proporção de palavras fora das 2.000 mais frequentes (quando houver lista)
}

const HAN = /\p{Script=Han}/u
const LONG: Record<string, number> = { latin: 7, cyrillic: 7, greek: 7, arabic: 6, hebrew: 6, hangul: 3, han: 3, kana: 3, thai: 6, devanagari: 6 }
const COMMA = /[,;:،؛、，；]/g

const graphemes = (s: string) => {
  try { return [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)].length } catch { return [...s].length }
}

/** MATTR: média do type-token ratio em janelas móveis; estável para textos de tamanhos diferentes. */
export function mattr(words: string[], win = 25): number {
  if (!words.length) return 0
  if (words.length <= win) return new Set(words).size / words.length
  const cnt = new Map<string, number>()
  let types = 0, sum = 0
  for (let i = 0; i < words.length; i++) {
    const w = words[i]; const c = cnt.get(w) || 0; cnt.set(w, c + 1); if (!c) types++
    if (i >= win) { const o = words[i - win]; const k = cnt.get(o)! - 1; cnt.set(o, k); if (!k) types-- }
    if (i >= win - 1) sum += types / win
  }
  return sum / (words.length - win + 1)
}

/** rank: posição de frequência da forma (1 = mais frequente); null/undefined = fora da lista (conta como rara). */
export interface FeatureOpts { script?: string; rank?: (w: string) => number | null | undefined }

export function textFeatures(text: string, lang: string, o: FeatureOpts = {}): TextFeatures {
  const script = o.script || 'latin'
  const S = sentences(text, lang).filter(s => /\p{L}/u.test(s))
  const words = tokenize(text, lang).filter(t => t.word).map(t => t.t.toLocaleLowerCase())
  const n = words.length || 1, ns = Math.max(1, S.length)
  const lens = words.map(graphemes)
  const f: TextFeatures = {
    tokens: words.length, sents: S.length,
    msl: words.length / ns,
    mwl: lens.reduce((a, b) => a + b, 0) / n,
    longR: lens.filter(l => l >= (LONG[script] ?? 7)).length / n,
    mattr: mattr(words),
    commas: (text.match(COMMA) || []).length / ns,
  }
  if (script === 'kana' || script === 'han') {
    const chars = [...words.join('')]
    const han = chars.filter(c => HAN.test(c))
    f.kanjiR = chars.length ? han.length / chars.length : 0
    if (script === 'kana') {
      const lv = han.map(kanjiLevel)
      f.kanjiLvl = lv.length ? lv.reduce((a, b) => a + b, 0) / lv.length : 1
      f.kanjiHard = chars.length ? lv.filter(l => l >= 4).length / chars.length : 0
    }
  }
  if (o.rank) {
    const r = words.map(w => o.rank!(w) ?? Infinity)
    if (r.length) f.rare = r.filter(x => x > 2000).length / r.length
  }
  return f
}
