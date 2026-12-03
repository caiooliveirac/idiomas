import { describe, it, expect } from 'vitest'
import { makeEvent, validateEvent } from '../events'
import { verdictResult } from './log'
import { MODALITY, CARD_FORMATS } from './rotation'

describe('eventos do W05 no schema do W01', () => {
  it('cada formato vira um evento drill válido', () => {
    for (const f of [...CARD_FORMATS, 'pairs', 'crossword', 'rajada'] as const) for (const v of ['ok', 'near', 'wrong', 'done'] as const) {
      const e = makeEvent({ kind: 'drill', modality: MODALITY[f], result: verdictResult(v), item: 'c1', src: 'w05', ms: 1200, hints: 1, meta: { format: f } }, 'ja', 1.8e12)
      expect(validateEvent(e, 'ja')).toEqual([])
    }
  })
  it('veredito → resultado', () => {
    expect(['ok', 'near', 'wrong', 'done'].map(v => verdictResult(v as any))).toEqual(['ok', 'partial', 'fail', 'done'])
  })
})
