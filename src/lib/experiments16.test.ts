// W16 · I-16: o E01 começa sozinho no Hoje e lembra os testes de 1, 7 e 30 dias pelo calendário do aparelho.
import { describe, it, expect } from 'vitest'
import { createExperiment, labInvite, remindersIcs, INVITE_MIN_CARDS, type Experiment } from './experiments'

const DAY = 864e5, T0 = Date.UTC(2026, 11, 3, 12)
const exp = (studied: boolean): Experiment => {
  const e = createExperiment({ lang: 'de', title: 'Recuperação × releitura (alemão, 2026-12-03)', arms: ['retrieval', 'restudy'], seed: 1, now: T0,
    items: Array.from({ length: 8 }, (_, i) => ({ w: 'Wort' + i, pt: 'palavra ' + i, ex: 'Das ___ ist hier.' })) })
  if (studied) { e.studiedAt = T0; e.items.forEach(it => { it.done = true }) }
  return e
}
const base = { cards: INVITE_MIN_CARDS, ai: true }

describe('convite do E01 no Hoje', () => {
  it('sem experimento: convida só com cards bastantes, Claude disponível e sem adiamento', () => {
    expect(labInvite([], { ...base, now: T0 })).toEqual({ kind: 'start' })
    expect(labInvite([], { ...base, cards: 5, now: T0 })).toBeNull()
    expect(labInvite([], { ...base, ai: false, now: T0 })).toBeNull()
    expect(labInvite([], { ...base, now: T0, snoozedUntil: T0 + DAY })).toBeNull()
    expect(labInvite([], { ...base, now: T0 + 2 * DAY, snoozedUntil: T0 + DAY })).toEqual({ kind: 'start' })
  })
  it('criado e não estudado: pede o estudo do dia 0', () => {
    const e = exp(false)
    expect(labInvite([e], { ...base, now: T0 })).toMatchObject({ kind: 'study', e })
  })
  it('estudado: mostra o próximo teste; na janela, pede o teste; terminado, volta a convidar', () => {
    const e = exp(true)
    expect(labInvite([e], { ...base, now: T0 + 3600e3 })).toMatchObject({ kind: 'next', delay: 1, at: T0 + DAY })
    expect(labInvite([e], { ...base, now: T0 + DAY + 1 })).toMatchObject({ kind: 'test', delay: 1, n: 8 })
    e.items.forEach(it => it.tests.push({ delay: 1, at: T0 + DAY, ok: true, ans: '', late: 0, ms: 1 }))
    expect(labInvite([e], { ...base, now: T0 + 2 * DAY })).toMatchObject({ kind: 'next', delay: 7 })
    for (const d of [7, 30]) e.items.forEach(it => it.tests.push({ delay: d, at: T0 + d * DAY, ok: true, ans: '', late: 0, ms: 1 }))
    expect(labInvite([e], { ...base, now: T0 + 31 * DAY })).toEqual({ kind: 'start' })
  })
  it('teste vencido tem prioridade sobre estudo pendente de outro experimento', () => {
    const a = exp(true), b = exp(false)
    expect(labInvite([b, a], { ...base, now: T0 + DAY + 1 })).toMatchObject({ kind: 'test', e: a })
  })
})

describe('lembretes de 1, 7 e 30 dias em .ics', () => {
  it('só depois do estudo do dia 0', () => expect(remindersIcs(exp(false), 'alemão', T0)).toBeNull())
  it('três eventos de dia inteiro com alarme, UID estável e CRLF', () => {
    const ics = remindersIcs(exp(true), 'alemão', T0)!
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true); expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(ics).toContain('DTSTART;VALUE=DATE:20261204'); expect(ics).toContain('DTSTART;VALUE=DATE:20261210'); expect(ics).toContain('DTSTART;VALUE=DATE:20270102')
    expect(ics.match(/TRIGGER;RELATED=START:PT9H/g)).toHaveLength(3)
    const e = exp(true)
    expect(ics).toContain(`UID:${e.id}-7d@idiomas`)
    expect(remindersIcs(e, 'alemão', T0 + 3600e3)!.replace(/DTSTAMP:\S+/g, '')).toBe(ics.replace(/DTSTAMP:\S+/g, '')) // reimportar atualiza
  })
  it('linhas dobradas em até 75 octetos (acentos contam 2)', () => {
    const ics = remindersIcs(exp(true), 'alemão', T0)!
    for (const l of ics.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    expect(ics).toMatch(/\r\n /) // houve dobra
  })
  it('janelas já fechadas não viram lembrete', () => {
    const ics = remindersIcs(exp(true), 'alemão', T0 + 20 * DAY)!
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1); expect(ics).toContain('30 dias')
  })
})
