import { describe, it, expect } from 'vitest'
import { tracks, galaxy, mature, VOCAB_STEPS, COMP_N } from './tracks'
import { makeEvent, type LearningEvent } from '../events'
import type { Card } from '../fsrs'

const T0 = new Date(2026, 11, 1, 9).getTime()
const card = (i: number, S: number, domain = 'medicina'): Card => ({ id: 'c' + i, word: 'w' + i, lemma: 'w' + i, front: 'x', created: 0, state: 'review', S, domain })
const ev = (x: Partial<LearningEvent>, i = 0, lang = 'de') => makeEvent({ src: 't', modality: 'read', result: 'done', kind: 'read_done', ...x } as any, lang, T0 + i * 1000)
const view = (r: ReturnType<typeof tracks>, id: string) => r.views.find(v => v.id === id)!

describe('trilhas', () => {
  it('vocabulário conquista no limiar exato de maduros', () => {
    const cs = Array.from({ length: 50 }, (_, i) => card(i, 30))
    expect(view(tracks({ cards: cs, events: [], inputHours: 0 }), 'vocab').nodes[0].state).toBe('won')
    cs[0] = card(0, 20)
    expect(view(tracks({ cards: cs, events: [], inputHours: 0 }), 'vocab').nodes[0].state).toBe('locked')
  })
  it('patrulha quando os maduros caem abaixo do que já foi conquistado', () => {
    const cs = Array.from({ length: 40 }, (_, i) => card(i, 30))
    const r = tracks({ cards: cs, events: [], inputHours: 0, best: { vocab: 60 } })
    expect(view(r, 'vocab').nodes[0].state).toBe('patrol')
    expect(r.best.vocab).toBe(60)
  })
  it('minutos sozinhos não conquistam nada', () => {
    const evs = Array.from({ length: 300 }, (_, i) => ev({ kind: 'listen', modality: 'listen', result: 'done', n: 3600 }, i))
    const r = tracks({ cards: [], events: evs, inputHours: 2000 })
    expect(view(r, 'ouvir').nodes.every(n => n.state !== 'won')).toBe(true)
    expect(view(r, 'ouvir').nodes[0].state).toBe('evidence')
    for (const id of ['vocab', 'ler', 'falar', 'escrever']) expect(view(r, id).nodes.every(n => n.state === 'locked')).toBe(true)
  })
  it('ouvir: horas + compreensão medida conquistam', () => {
    const comp = Array.from({ length: COMP_N }, (_, i) => ev({ kind: 'listen', modality: 'listen', result: 'ok', meta: { comprehension: true, score: 0.9 } }, i))
    const r = tracks({ cards: [], events: comp, inputHours: 30 })
    const n = view(r, 'ouvir').nodes
    expect(n[0].state).toBe('won'); expect(n[1].state).toBe('won'); expect(n[2].state).toBe('locked')
  })
  it('ler conta textos distintos com cobertura alta; falar ignora autoavaliação', () => {
    const evs = [
      ev({ kind: 'read_done', item: 't1', meta: { coverage: 0.98, real: true } }), ev({ kind: 'read_done', item: 't1', meta: { coverage: 0.99, real: true } }, 1),
      ev({ kind: 'read_done', item: 't2', meta: { coverage: 0.9, real: true } }, 2), ev({ kind: 'read_done', item: 't3', meta: { coverage: 0.99, real: false } }, 3),
      ...Array.from({ length: 10 }, (_, i) => ev({ kind: 'shadowing', modality: 'speak', result: 'ok', meta: { score: 0.9, self: 2, asr: false } }, 10 + i)),
    ]
    const r = tracks({ cards: [], events: evs, inputHours: 0 })
    expect(view(r, 'ler').nodes[0].have).toBe(1)
    expect(view(r, 'falar').nodes[0].have).toBe(0)
  })
  it('vale igual em de, ja e ar', () => {
    for (const lang of ['de', 'ja', 'ar']) {
      const evs = Array.from({ length: 10 }, (_, i) => ev({ kind: 'dictation', modality: 'write', result: 'ok', meta: { score: 1 } }, i, lang))
      expect(view(tracks({ cards: [], events: evs, inputHours: 0 }), 'escrever').nodes[0].state).toBe('won')
    }
  })
  it('degraus de vocabulário crescentes', () => { expect([...VOCAB_STEPS].sort((a, b) => a - b)).toEqual(VOCAB_STEPS) })
})

describe('galáxia', () => {
  it('estrela por domínio, brilho = fração madura; nada acende sem maduros', () => {
    const cs = [card(1, 30, 'medicina'), card(2, 5, 'medicina'), card(3, 2, 'turismo'), { ...card(4, 40, 'turismo'), state: 'relearning' as const }]
    const g = galaxy(cs)
    expect(g.find(s => s.id === 'medicina')!.lit).toBe(0.5)
    expect(g.find(s => s.id === 'turismo')!.lit).toBe(0)
    expect(mature(cs[3])).toBe(false)
  })
})

describe('missões na trilha Falar (W15, D-42)', () => {
  it('objetivo aceito por voz (com citação literal) avança Falar; turno, revelação, texto e fim não', async () => {
    const { toEventInput } = await import('../scenario/evidence')
    const evid = (i: number, result: 'objective' | 'turn' | 'reveal' | 'end', modality: 'speak' | 'write', detail?: string) =>
      makeEvent(toEventInput({ id: `run-${i}-${result}`, t: T0 + i, lang: 'de', kind: 'roleplay_turn', item: 'apotheke/o' + i, modality, result, detail, src: 'w06', v: 1 }, 3), 'de', T0 + i)
    const evs = [
      ...Array.from({ length: 10 }, (_, i) => evid(i, 'objective', 'speak', 'Ich hätte gern etwas gegen Kopfschmerzen')),
      evid(20, 'turn', 'speak', '1'), evid(21, 'reveal', 'speak'), evid(22, 'objective', 'write', 'Ich brauche ein Rezept'), evid(23, 'end', 'speak', 'success'),
    ]
    const n = view(tracks({ cards: [], events: evs, inputHours: 0 }), 'falar').nodes
    expect(n[0].have).toBe(10); expect(n[0].state).toBe('won')
  })
})
