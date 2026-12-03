import { describe, expect, it } from 'vitest'
import { buildExport, cardsCsv, csvCell, EXPORT_FORMAT } from './exportData'

describe('exportação', () => {
  it('JSON traz formato, versão e data', () => {
    const e = buildExport({ current: 'de' }, { de: { cards: [] } }, Date.UTC(2026, 11, 3))
    expect(e).toMatchObject({ format: EXPORT_FORMAT, v: 1, exportedAt: '2026-12-03T00:00:00.000Z', langs: { de: { cards: [] } } })
  })
  it('CSV escapa vírgulas, aspas, quebras e fórmulas', () => {
    expect(csvCell('a,b')).toBe('"a,b"')
    expect(csvCell('diz "oi"')).toBe('"diz ""oi"""')
    expect(csvCell('linha\nnova')).toBe('"linha\nnova"')
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)")
    expect(csvCell(undefined)).toBe('')
    expect(csvCell(3.5)).toBe('3.5')
  })
  it('CSV dos cards em de, ja e ar', () => {
    const csv = cardsCsv({
      de: [{ id: 'c1', word: 'waage', lemma: 'die Waage', front: 'Die **Waage**, bitte', created: 1, pt: 'balança' }],
      ja: [{ id: 'c2', word: '病院', lemma: '病院', front: '**病院**', created: 2, translit: 'byōin' }],
      ar: [{ id: 'c3', word: 'مستشفى', lemma: 'مستشفى', front: '**مستشفى**', created: 3, needsReview: true }],
    })
    const lines = csv.replace('﻿', '').trim().split('\r\n')
    expect(lines[0].startsWith('lang,id,lemma,word,front')).toBe(true)
    expect(lines).toHaveLength(4)
    expect(lines[1]).toContain('"Die **Waage**, bitte"')
    expect(lines[2]).toContain('byōin')
    expect(lines[3].startsWith('ar,c3,مستشفى')).toBe(true)
    expect(lines[3].endsWith(',true')).toBe(true)
  })
})
