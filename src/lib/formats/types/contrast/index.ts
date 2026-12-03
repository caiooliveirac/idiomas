// Contrastivo: a lacuna com a forma certa e os vizinhos que confundem (pares do recast/W09 ou palavras do baralho
// que se parecem). Treina discriminação, não só lembrança. [INSPIRADO EM: nearNeighbourGroup, contribuição do Meta (I-89)]
import { register } from '../../engine'
import { clozeParts, confusables, shuffle } from '../../item'
export default register<{ before: string; after: string; options: string[] }, { answer: string }>({
  id: 'contrast', pt: 'qual destas?', modality: 'read', input: 'choice',
  available: (c, x) => !!clozeParts(c) && confusables(c, x.deck, x.confusers, x.lang).length > 0,
  prepare(c, x, seed) {
    const p = clozeParts(c)
    if (!p) return null
    const opts = shuffle([p.answer, ...confusables(c, x.deck, x.confusers, x.lang).slice(0, 3)], seed + 11)
    return { view: { before: p.before, after: p.after, options: opts }, key: { answer: p.answer } }
  },
  grade: (a, v, k) => (v.options[a as number] === k.answer ? { verdict: 'ok' } : { verdict: 'wrong', expected: k.answer }),
})
