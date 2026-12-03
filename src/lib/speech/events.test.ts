import { describe, it, expect } from 'vitest'
import { speechEvents, sentenceWords, emitSpeech, setSpeechSink, pendingSpeech } from './events'
import { compare } from './compare'

describe('eventos do W11', () => {
  it('ditado em alemão: evento da atividade + encounter por palavra, com a que faltou como fail', () => {
    const t = 'Der Patient hat seit gestern Fieber.'
    const r = compare(t, 'Der Patient hat gestern Fieber', 'de')
    const ev = speechEvents(t, 'de', 'digitar', r.coverage, { report: r })
    expect(ev[0]).toMatchObject({ kind: 'dictation', modality: 'write', result: 'partial', n: 6 })
    const enc = ev.filter(e => e.kind === 'encounter')
    expect(enc.map(e => e.item)).toEqual(['der', 'patient', 'hat', 'seit', 'gestern', 'fieber'])
    expect(enc.find(e => e.item === 'seit')!.result).toBe('fail')
    expect(enc.filter(e => e.result === 'ok').length).toBe(5)
  })
  it('shadowing em árabe: modalidade fala, palavras sem repetição', () => {
    const t = 'أنا طبيب، أنا هنا'
    const r = compare(t, 'انا طبيب انا هنا', 'ar')
    const ev = speechEvents(t, 'ar', 'falar', r.coverage, { report: r, self: 2, stage: 'repetir' })
    expect(ev[0]).toMatchObject({ kind: 'shadowing', modality: 'speak', result: 'ok' })
    expect(ev[0].meta).toMatchObject({ self: 2, stage: 'repetir', asr: true })
    expect(ev.filter(e => e.kind === 'encounter').length).toBe(3)
  })
  it('árabe: palavra perdida bate com a forma normalizada (harakat e alef)', () => {
    const t = 'أَنَا طَبِيبٌ فِي المُسْتَشْفَى'
    const r = compare(t, 'انا طبيب المستشفي', 'ar')
    const enc = speechEvents(t, 'ar', 'falar', r.coverage, { report: r }).filter(e => e.kind === 'encounter')
    expect(enc.map(e => e.item)).toEqual(['انا', 'طبيب', 'في', 'المستشفي'])
    expect(enc.find(e => e.item === 'في')!.result).toBe('fail')
  })
  it('japonês: item por palavra (Segmenter), falha se um caractere dela faltou', () => {
    const t = '明日は雨です'
    expect(sentenceWords(t, 'ja').length).toBeGreaterThan(1)
    const r = compare(t, '明日雨です', 'ja')
    const enc = speechEvents(t, 'ja', 'digitar', r.coverage, { report: r }).filter(e => e.kind === 'encounter')
    expect(enc.some(e => e.result === 'fail' && e.item!.includes('は'))).toBe(true)
    expect(enc.some(e => e.result === 'ok')).toBe(true)
  })
  it('ouvir só com autoavaliação: encontros "done"', () => {
    const ev = speechEvents('Guten Morgen', 'de', 'ouvir', 1)
    expect(ev[0]).toMatchObject({ kind: 'listen', result: 'ok' })
    expect(ev.slice(1).every(e => e.result === 'done')).toBe(true)
  })
  it('fila até ligar o sink, depois entrega em ordem', () => {
    setSpeechSink(null)
    emitSpeech(speechEvents('eins zwei', 'de', 'ouvir', 1), 'de')
    expect(pendingSpeech()).toBe(3)
    const got: string[] = []
    setSpeechSink((e, lang) => got.push(lang + ':' + e.kind))
    expect(got).toEqual(['de:listen', 'de:encounter', 'de:encounter'])
    expect(pendingSpeech()).toBe(0)
    setSpeechSink(null)
  })
})
