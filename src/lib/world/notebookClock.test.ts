import { describe, expect, it } from 'vitest'
import { notebookClockAllowed, worldClockCounts, worldClockScope } from './notebookClock'

describe('tempo do caderno durante a travessia', () => {
  it('não mistura tempo de viagem/visita, mas uma atividade escolhida do caderno conta', () => {
    expect(worldClockCounts('de', 'de', false, false)).toBe(true)
    expect(worldClockCounts('de', 'fr', false, false)).toBe(false)
    expect(worldClockCounts('fr', 'de', false, false)).toBe(false)
    expect(worldClockCounts('de', undefined, false, false)).toBe(false)
    expect(worldClockCounts('de', 'de', true, false)).toBe(false)
    expect(worldClockCounts('de', 'fr', false, true)).toBe(true)
  })
  it('reload/lazy do beta não conta e desmontagem/fallback preservam a outra vista/língua', () => {
    expect(notebookClockAllowed('de', true)).toBe(false)
    expect(notebookClockAllowed('de', false)).toBe(true)
    const a = worldClockScope('de', false)
    const b = worldClockScope('de', true)
    try {
      expect(notebookClockAllowed('de', true)).toBe(false)
      expect(notebookClockAllowed('fr', false)).toBe(true)
      a()
      expect(notebookClockAllowed('de', true)).toBe(true)
    } finally { a(); b() }
    expect(notebookClockAllowed('de', false)).toBe(true)
    expect(notebookClockAllowed('de', true)).toBe(false)
  })
})
