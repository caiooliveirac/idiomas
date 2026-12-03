import { describe, expect, it } from 'vitest'
import { schedule, DAY, type Card } from './fsrs'

// Teste de fumaça do harness (W01). Os testes de referência contra o ts-fsrs são do W02.
const card = (): Card => ({ id: 'c1', word: 'haus', lemma: 'Haus', front: '**Haus**', created: 0, state: 'new' })

describe('fsrs (fumaça)', () => {
  it('card novo com Bom entra em aprendizado e volta em minutos', () => {
    const c = schedule(card(), 3, 0)
    expect(c.state).toBe('learning')
    expect(c.due).toBe(10 * 6e4)
    expect(c.reps).toBe(1)
  })
  it('Fácil no card novo vai direto para revisão em dias', () => {
    const c = schedule(card(), 4, 0)
    expect(c.state).toBe('review')
    expect(c.due! / DAY).toBeGreaterThanOrEqual(1)
  })
  it('Errei numa revisão conta lapso e entra em reaprendizado', () => {
    let c = schedule(card(), 4, 0)
    c = schedule(c, 1, c.due!)
    expect(c.state).toBe('relearning')
    expect(c.lapses).toBe(1)
  })
})
