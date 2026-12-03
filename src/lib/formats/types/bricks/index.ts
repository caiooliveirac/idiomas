// Montar a frase: blocos embaralhados (a ordem muda com a semente). Blocos iguais são intercambiáveis.
// [INSPIRADO EM: LangTrainer Bricks, github.com/raydac/langtrainer, Apache-2.0]
import { register } from '../../engine'
import { bricks, bricksCorrect, shuffle, plainFront, type Bricks } from '../../item'
export default register<{ order: number[]; display: string[]; suffix: string; joiner: string }, { b: Bricks; text: string }>({
  id: 'bricks', pt: 'montar a frase', modality: 'read', input: 'bricks',
  available: (c, x) => !!bricks(c.front || '', x.lang),
  prepare(c, x, seed) {
    const b = bricks(c.front || '', x.lang)
    if (!b) return null
    let order = shuffle(b.tokens.map((_, i) => i), seed + 3)
    // nunca entrega a frase já montada
    if (order.every((v, i) => b.display[v] === b.display[i])) order = [...order.slice(1), order[0]]
    return { view: { order, display: b.display, suffix: b.suffix, joiner: b.joiner }, key: { b, text: plainFront(c) } }
  },
  grade: (a, _v, k) => (bricksCorrect(a as number[], k.b) ? { verdict: 'ok' } : { verdict: 'wrong', expected: k.text }),
})
