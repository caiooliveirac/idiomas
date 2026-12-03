import { describe, it, expect } from 'vitest'
import { speechEncounter, sentenceWords } from './events'
import { compare } from './compare'
import { validateEvent, makeEvent } from '../events'

const valid = (e: any, lang: string) => validateEvent(makeEvent(e, lang, 1_765_000_000_000), lang)

describe('encounter do W11 (contrato do W01)', () => {
  it('ditado em alemão: palavras em items, a perdida em meta.missed', () => {
    const t = 'Der Patient hat seit gestern Fieber.'
    const r = compare(t, 'Der Patient hat gestern Fieber', 'de')
    const e = speechEncounter(t, 'de', 'digitar', { report: r })!
    expect(e).toMatchObject({ kind: 'encounter', result: 'done', modality: 'write', n: 6 })
    expect(e.items).toEqual(['der', 'patient', 'hat', 'seit', 'gestern', 'fieber'])
    expect(e.meta).toMatchObject({ via: 'dictation', missed: 'seit' })
    expect(valid(e, 'de')).toEqual([])
  })
  it('árabe: perdida casa pela normalização da comparação, item na forma do léxico', () => {
    const t = 'أَنَا طَبِيبٌ فِي المُسْتَشْفَى'
    const r = compare(t, 'انا طبيب المستشفي', 'ar')
    const e = speechEncounter(t, 'ar', 'falar', { report: r, stage: 'repetir' })!
    expect(e.items!.length).toBe(4)
    expect(String(e.meta!.missed).split('|').length).toBe(1)
    expect(e.meta).toMatchObject({ via: 'shadowing', asr: true, stage: 'repetir' })
    expect(valid(e, 'ar')).toEqual([])
  })
  it('japonês: item por palavra; perdida se um caractere dela faltou', () => {
    const t = '明日は雨です'
    expect(sentenceWords(t, 'ja').length).toBeGreaterThan(1)
    const r = compare(t, '明日雨です', 'ja')
    const e = speechEncounter(t, 'ja', 'digitar', { report: r })!
    expect(String(e.meta!.missed)).toContain('は')
    expect(String(e.meta!.missed).split('|').length).toBeLessThan(e.items!.length)
    expect(valid(e, 'ja')).toEqual([])
  })
  it('francês com apóstrofo: palavra inteira omitida conta como perdida', () => {
    const t = "L'hôpital est ouvert"
    const e = speechEncounter(t, 'fr', 'falar', { report: compare(t, 'est ouvert', 'fr') })!
    expect(String(e.meta!.missed)).toContain('hôpital')
  })
  it('tailandês: grupo com marcas combinantes perdido conta como perdido', () => {
    const e = speechEncounter('ที่', 'th', 'falar', { report: compare('ที่', '', 'th') })!
    expect(e.meta!.missed).toBe(e.items![0])
  })
  it('sem transcrição (ouvir, autoavaliação): sem missed', () => {
    const e = speechEncounter('Guten Morgen, Herr Doktor', 'de', 'ouvir')!
    expect(e.modality).toBe('listen'); expect(e.meta!.missed).toBeUndefined(); expect(e.items).toEqual(['guten', 'morgen', 'herr', 'doktor'])
  })
  it('frase sem palavras não gera evento', () => { expect(speechEncounter('…', 'de', 'ouvir')).toBeNull() })
})
