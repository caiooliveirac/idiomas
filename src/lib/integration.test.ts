// I-108 · Integração de ponta a ponta com os módulos reais (sem tela e sem banco): importar texto → frases → sessão
// → missão → analytics → exportar → reimportar. Cada etapa usa a saída da anterior; os eventos passam no
// validador do log (W01). O que este teste não cobre: a tela, o `db` real e o `sample` (isso é o uso real, P1).
import { describe, expect, it } from 'vitest'
import { parseSubs } from './subs'
import { selectSentences } from './mining/select'
import { sessionQueue } from './mastery/queue'
import { grammarGraph } from './mastery/prereq'
import { schedule, type Card } from './fsrs'
import { makeEvent, validateEvent, reviewEvent, encounterEvent, type LearningEvent } from './events'
import { MISSIONS } from '../data/missions'
import { newRun, step, finish } from './scenario/engine'
import { toEventInput } from './scenario/evidence'
import { weekly, success7, talkDays } from './cefr/report'
import { plan } from './director'
import { buildExport, cardsCsv } from './exportData'
import { parseDeck, toInboxDocs } from './importCards'
import { validate } from './agentInbox'
import { norm } from './text'

const NOW = Date.parse('2026-12-03T15:00:00Z')
const TEXT = `Herr Brandt hat seit gestern Atemnot.
Die Ärztin misst den Blutdruck und hört die Lunge ab.
Der Patient hat Wasser in den Beinen.
Wir geben ein Diuretikum und kontrollieren morgen das Gewicht.
Die Waage zeigt vier Kilo mehr als letzte Woche.
Das ist ein typisches Zeichen der Herzinsuffizienz.`
const KNOWN = 'herr hat seit gestern die misst den und hört der patient in den wir geben ein kontrollieren morgen das zeigt vier kilo mehr als letzte woche ist ein typisches zeichen lunge ab wasser beinen ärztin blutdruck gewicht waage'.split(' ')

describe('ponta a ponta (I-108)', () => {
  it('importar texto → minerar → sessão → missão → analytics → exportar → reimportar', () => {
    const events: LearningEvent[] = []
    let k = 0
    const log = (x: Parameters<typeof makeEvent>[0], t = NOW) => { const e = makeEvent(x, 'de', t + k++, () => 0.5); expect(validateEvent(e, 'de')).toEqual([]); events.push(e) }

    // 1. importar texto (Estúdio: texto puro vira uma fala por frase)
    const { cues, kind } = parseSubs(TEXT, 'de')
    expect(kind).toBe('text'); expect(cues).toHaveLength(6)
    const enc = encounterEvent(cues.flatMap(c => c.t.split(/\s+/).map(norm)), { modality: 'read', src: 'estudio', item: 'txt1' })
    if (enc) log(enc)

    // 2. frases i+1 viram cards
    const cands = selectSentences({ lex: new Set(KNOWN), cards: [] }, cues.map(c => c.t), 'de')
    expect(cands.length).toBeGreaterThanOrEqual(2)
    let cards: Card[] = cands.map((c, i) => ({ id: 'm' + i, word: norm(c.target), lemma: c.target, front: c.s.replace(c.target, `**${c.target}**`), pt: 'glosa', domain: 'estudio', created: NOW - 60e3, state: 'new' } as Card))
    cards.forEach(c => log({ kind: 'mine', item: c.id, modality: 'read', result: 'done', src: 'estudio' }))

    // 3. sessão do dia: os novos entram pela fila (cota e intercalação) e cada nota vira evento de revisão
    const q = sessionQueue(cards, { now: NOW, allowance: 20, doneReviews: 0, doneNew: 0, graph: grammarGraph('de'), node: () => undefined }).queue
    expect(q.map(c => c.id).sort()).toEqual(cards.map(c => c.id).sort())
    cards = cards.map(c => { const after = schedule(c, 3, NOW, 0.9); log(reviewEvent(c, after, 3, NOW, 0.9)); return after })
    expect(cards.every(c => c.state !== 'new')).toBe(true)

    // 4. missão: um turno com objetivo cumprido gera roleplay_turn válido
    const m = MISSIONS.find(x => x.id === 'consulta')!
    let run = newRun(m, 'de', 'B2.1', { world: { queixa: 'Atemnot', inicio: 'seit gestern', remedios: 'Ramipril', alergia: 'keine', medo: 'Herzinfarkt', hipotese: 'Herzinsuffizienz' }, names: {}, targets: [] }, NOW, 'run1')
    const r = step(m, run, 'Guten Tag, ich bin Dr. Silva.', { reply: 'Guten Tag.', claims: [{ objective: 'apresentar', quote: 'ich bin Dr. Silva' }] }, NOW + 1000)
    run = finish(m, r.run, NOW + 2000)
    ;[...r.events, ...run.events.slice(r.run.events.length)].forEach(e => log(toEventInput(e)))
    expect(talkDays(events).size).toBe(1)

    // 5. analytics: relatório e critério de 7 dias leem os mesmos dados
    const dayKey = new Date(NOW).toLocaleDateString('sv')
    const data = { prof: { gapEx: [{ cat: 'Kasus', orig: 'mit den Patient', fix: 'mit dem Patienten', date: dayKey }] }, cards, days: { [dayKey]: { reviews: cards.length, again: 0, outputs: 1 } }, texts: [{ date: dayKey, source: 'Estúdio' }], events }
    const w = weekly(data, NOW)
    expect(w.reviews).toBe(cards.length); expect(w.confusions[0]).toMatchObject({ orig: 'mit den Patient', cat: 'Kasus' })
    const s = success7(data, [], NOW)
    expect(s.parts.find(p => p.k === 'real')!.ok).toBe(true)
    expect(s.parts.find(p => p.k === 'cen')!.src).toMatch(/roleplay_turn/)
    // o diretor de um dia de simulação manda para a missão
    expect(plan({ minutes: 30, beginner: false, goal: 'fala', due: 0, newLeft: 0, secPerCard: 8, week: {}, today: { min: 0, reviews: 0, again: 0 }, hour: 10, sim: true }).items.some(x => x.a === 'missao')).toBe(true)

    // 6. exportar e reimportar: o CSV volta com os mesmos cards e a caixa recusa as duplicatas
    const exp = buildExport({ current: 'de' }, { de: { cards, events } }, NOW)
    expect(JSON.parse(JSON.stringify(exp)).langs.de.events).toHaveLength(events.length)
    const back = parseDeck(cardsCsv({ de: cards }))
    expect(back.rows.map(x => x.lemma)).toEqual(cards.map(c => c.lemma))
    const { docs } = toInboxDocs(back.rows, 'de', NOW)
    const v = validate(docs[0], { lang: 'de', level: 'B2.1', now: NOW, cards })
    expect(v.status).toBe('rejected'); expect(v.problems.every(p => p.code === 'duplicate')).toBe(true)
    expect(validate(docs[0], { lang: 'de', level: 'B2.1', now: NOW, cards: [] }).status).toBe('ok')
  })
})
