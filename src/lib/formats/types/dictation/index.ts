// Ditado: ouve a frase do card e escreve tudo. Quase-acerto também quando ≥ 90 % dos caracteres batem.
import { register } from '../../engine'
import { plainFront } from '../../item'
import { judge, normalize, levenshtein, graphemes } from '../../answer'
export function gradeDictation(a: string, target: string, lang: string) {
  const j = judge(a, target, lang)
  if (j.verdict !== 'wrong' || !a.trim()) return { verdict: j.verdict, why: j.why, expected: target }
  const x = normalize(a, lang, true).replace(/\s/g, ''), y = normalize(target, lang, true).replace(/\s/g, '')
  const ratio = 1 - levenshtein(x, y) / Math.max(1, [...y].length)
  return ratio >= 0.9 ? { verdict: 'near' as const, why: 'pequenas diferenças', expected: target } : { verdict: 'wrong' as const, expected: target }
}
export default register<{ say: string; rate: number }, { text: string }>({
  id: 'dictation', pt: 'ditado', modality: 'listen', input: 'text',
  available: (c, x) => { const p = plainFront(c); return x.tts && p.trim() !== c.lemma.trim() && graphemes(p.replace(/\s/g, ''), x.lang).length >= 8 },
  prepare: (c, _x, seed) => ({ view: { say: plainFront(c), rate: [0.9, 1, 0.85, 1, 0.9][seed % 5] }, key: { text: plainFront(c) } }),
  grade: (a, _v, k, lang) => gradeDictation(String(a ?? ''), k.text, lang),
})
