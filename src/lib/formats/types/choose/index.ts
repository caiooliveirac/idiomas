// Ouvir e escolher: ouve a palavra, escolhe o significado entre 4. Distratores e ordem mudam com a semente.
import { register } from '../../engine'
import { choices, surface } from '../../item'
export default register<{ say: string; options: string[] }, { ok: number }>({
  id: 'choose', pt: 'ouvir e escolher', modality: 'listen', input: 'choice',
  available: (c, x) => x.tts && !!choices(c, x.deck, 4, 1),
  prepare(c, x, seed) {
    const ch = choices(c, x.deck, 4, seed + 1)
    if (!ch) return null
    return { view: { say: surface(c), options: ch.map(o => o.label) }, key: { ok: ch.findIndex(o => o.ok) } }
  },
  grade: (a, _v, k) => (a === k.ok ? { verdict: 'ok' } : { verdict: 'wrong' }),
})
