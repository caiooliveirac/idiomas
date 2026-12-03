// Lacuna de ouvido: ouve a frase inteira e escreve a palavra que falta. Prova compreensão auditiva do item no
// contexto, além da grafia. Velocidade varia com a semente.
import { register } from '../../engine'
import { clozeParts, leaks, plainFront } from '../../item'
import { gradeCloze, type ClozeView, type ClozeKey } from '../cloze'
export default register<ClozeView & { say: string }, ClozeKey>({
  id: 'audio-cloze', pt: 'lacuna de ouvido', modality: 'listen', input: 'text',
  available: (c, x) => x.tts && !!clozeParts(c) && !leaks(c) && plainFront(c).trim() !== c.lemma.trim(),
  prepare(c, _x, seed) {
    const p = clozeParts(c)
    if (!p) return null
    return { view: { before: p.before, after: p.after, size: [...p.answer].length, cue: null, audio: true, rate: [1, 0.9, 1, 0.85, 1][seed % 5], say: plainFront(c) }, key: { answer: p.answer, lemma: c.lemma } }
  },
  grade: (a, _v, k, lang) => gradeCloze(a, k, lang),
})
