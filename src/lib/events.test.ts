import { describe, expect, it } from 'vitest'
import { schedule, DAY, MIN, type Card, type Grade } from './fsrs'
import {
  makeEvent, validateEvent, reviewEvent, rebuildCard, mergeEvents, revlogRows, revlogCsv, REVLOG_HEADER, summarize,
  chunkId, monthKey, EventLog, CHUNK_MAX_BYTES, encounterEvent, encounterCounts, ENCOUNTER_MAX, jsonBytes, EVENT_MAX_BYTES, webLock, type FlushLock, type Chunk, type EventStore, type LearningEvent,
} from './events'
import * as contracts from '../contracts'

const T0 = Date.UTC(2026, 11, 3, 9, 0, 0)
let seed = 1
const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
const newCard = (id = 'c1', lemma = 'Haus'): Card => ({ id, word: lemma.toLowerCase(), lemma, front: `**${lemma}**`, created: T0, state: 'new', domain: 'prova', source: 'Ler' })

/** Simula o hook do Cards.tsx: schedule() + evento de revisão. */
function study(c: Card, seq: [Grade, number][], lang = 'de', ret = 0.9) {
  const evs: LearningEvent[] = []
  for (const [g, t] of seq) {
    const after = schedule(c, g, t, ret)
    evs.push(makeEvent(reviewEvent(c, after, g, t, ret, { ms: 4200 }), lang, t, rand))
    c = after
  }
  return { card: c, evs }
}

describe('makeEvent / validateEvent', () => {
  it('gera evento válido com id, versão e idioma', () => {
    const e = makeEvent({ kind: 'read_done', modality: 'read', result: 'done', item: 't1', n: 350, src: 'ler', cefr: 'B2.1' }, 'de', T0, rand)
    expect(e.id).toMatch(/^e[0-9a-z]+$/)
    expect(e).toMatchObject({ t: T0, lang: 'de', v: 1 })
    expect(validateEvent(e)).toEqual([])
    expect('grade' in e).toBe(false) // nada de undefined serializado
  })
  it('rejeita idioma trocado, kind desconhecido e revisão sem rv', () => {
    const e = makeEvent({ kind: 'listen', modality: 'listen', result: 'done', src: 'ouvir' }, 'ja', T0, rand)
    expect(validateEvent(e, 'ar')).toContain('lang ja ≠ ar')
    expect(validateEvent({ ...e, kind: 'xpto' })).toContain('kind')
    expect(validateEvent({ ...e, kind: 'review', item: 'c1', grade: 3 })).toContain('rv')
    expect(validateEvent({ ...e, meta: { a: { b: 1 } } })).toContain('meta')
    expect(validateEvent(null)).toEqual(['não é objeto'])
  })
  it('sobrevive a ida e volta em JSON (serialização do db)', () => {
    const { evs } = study(newCard(), [[3, T0], [3, T0 + 10 * MIN], [4, T0 + 3 * DAY]])
    const back = JSON.parse(JSON.stringify(evs))
    expect(back).toEqual(evs)
    back.forEach((e: any) => expect(validateEvent(e, 'de')).toEqual([]))
  })
})

describe('reviewEvent', () => {
  it('primeira revisão: estado New, elapsed -1, sem last', () => {
    const c = newCard(), after = schedule(c, 3, T0)
    const e = reviewEvent(c, after, 3, T0, 0.9)
    expect(e.rv).toMatchObject({ state: 0, last: null, elapsed: -1, scheduled: 0, ret: 0.9 })
    expect(e.rv!.after).toMatchObject({ state: 1, S: after.S, D: after.D, due: after.due })
    expect(e.result).toBe('ok')
  })
  it('revisão seguinte: elapsed e scheduled em dias fracionários, S/D antes e depois', () => {
    const { card } = study(newCard(), [[4, T0]])
    const t = card.due! + 6 * 3600e3
    const e = reviewEvent(card, schedule(card, 1, t, 0.9), 1, t, 0.9)
    expect(e.rv!.state).toBe(2)
    expect(e.rv!.last).toBe(T0)
    expect(e.rv!.scheduled).toBeCloseTo((card.due! - T0) / DAY, 6)
    expect(e.rv!.elapsed).toBeCloseTo(e.rv!.scheduled + 0.25, 6)
    expect(e.rv!.before.S).toBe(card.S)
    expect(e.rv!.after.state).toBe(3)
    expect(e.result).toBe('fail')
  })
})

describe('rebuildCard (estado derivado do log)', () => {
  it('reaplicar as revisões reproduz o card salvo, inclusive lapso e mesmo dia', () => {
    const seq: [Grade, number][] = [[3, T0], [1, T0 + 2 * MIN], [3, T0 + 8 * MIN], [3, T0 + 20 * MIN], [3, T0 + 4 * DAY], [1, T0 + 15 * DAY], [3, T0 + 15 * DAY + 10 * MIN], [2, T0 + 19 * DAY]]
    const { card, evs } = study(newCard(), seq)
    const shuffled = [...evs].reverse()
    expect(rebuildCard(newCard(), shuffled)).toEqual(card)
  })
  it('com agenda (planner) e pesos pessoais: S/D/estado do modelo + due/sched do log (W02)', () => {
    const w = [0.3, 1.5, 2.5, 9, 6.2, 0.8, 3, 0.002, 1.9, 0.17, 0.8, 1.5, 0.06, 0.26, 1.6, 0.6, 1.9, 0.54, 0.09, 0.07, 0.15]
    const plan = (_c: Card, ivl: number, now: number) => Math.floor(now / DAY) + ivl + 3 // empurra 3 dias (plantão)
    let c = newCard(); const evs: LearningEvent[] = []
    for (const [g, t] of [[3, T0], [3, T0 + 10 * MIN], [3, T0 + 6 * DAY], [1, T0 + 30 * DAY], [3, T0 + 30 * DAY + 10 * MIN]] as [Grade, number][]) {
      const a = schedule(c, g, t, { ret: 0.9, w, plan })
      evs.push(makeEvent(reviewEvent(c, a, g, t, 0.9), 'de', t, rand)); c = a
    }
    expect(rebuildCard(newCard(), evs, { w })).toEqual(c)
  })
  it('ignora revisões de outros cards', () => {
    const a = study(newCard('a', 'Haus'), [[3, T0], [3, T0 + 10 * MIN]])
    const b = study(newCard('b', 'Baum'), [[1, T0 + MIN]])
    expect(rebuildCard(newCard('a', 'Haus'), [...a.evs, ...b.evs])).toEqual(a.card)
  })
})

describe('mergeEvents (idempotência)', () => {
  it('união por id, ordenada, e reaplicar não muda nada', () => {
    const { evs } = study(newCard(), [[3, T0], [3, T0 + 10 * MIN], [3, T0 + 2 * DAY]])
    const m1 = mergeEvents(evs.slice(0, 2), evs.slice(1))
    expect(m1).toEqual(evs)
    expect(mergeEvents(m1, m1)).toEqual(m1)
    expect(mergeEvents(m1, [...evs].reverse())).toEqual(m1)
  })
})

describe('export para o fsrs-optimizer', () => {
  const old: Card = { ...newCard('velho', 'alt'), state: 'review', S: 10, D: 5, last: T0 - 5 * DAY, due: T0 + 5 * DAY, reps: 4 }
  const a = study(newCard('a', 'Haus'), [[3, T0], [3, T0 + 10 * MIN], [4, T0 + 3 * DAY]])
  const legacy = study(old, [[3, T0 + DAY]])
  const evs = mergeEvents(a.evs, legacy.evs)

  it('só cards com histórico completo (começam em New) por padrão', () => {
    const rows = revlogRows(evs)
    expect(rows.map(r => r.card_id)).toEqual(['a', 'a', 'a'])
    expect(rows[0]).toEqual({ card_id: 'a', review_time: T0, review_rating: 3, review_state: 0, review_duration: 4200 })
    expect(rows.map(r => r.review_state)).toEqual([0, 1, 2])
    expect(revlogRows(evs, { complete: false })).toHaveLength(4)
  })
  it('CSV com o cabeçalho do schema e uma linha por revisão', () => {
    const csv = revlogCsv(revlogRows(evs))
    const lines = csv.trim().split('\n')
    expect(lines[0]).toBe(REVLOG_HEADER)
    expect(lines[1]).toBe(`a,${T0},3,0,4200`)
    expect(lines).toHaveLength(4)
  })
  it('ids com vírgula ou aspas são escapados', () => {
    expect(revlogCsv([{ card_id: 'x,"y"', review_time: 1, review_rating: 3, review_state: 0, review_duration: 0 }]).split('\n')[1]).toBe('"x,""y""",1,3,0,0')
  })
  it('summarize conta por tipo e cards completos', () => {
    const s = summarize(evs)
    expect(s).toMatchObject({ total: 4, reviews: 4, cards: 2, completeCards: 1, first: T0 })
  })
})

// ---------- fila e flush com db falso ----------

function fakeStore(opts: { failSet?: () => boolean } = {}) {
  const docs = new Map<string, Chunk>(), parts = new Map<string, number>()
  let queue: LearningEvent[] = []
  const store: EventStore = {
    loadQueue: () => JSON.parse(JSON.stringify(queue)),
    saveQueue: q => { queue = JSON.parse(JSON.stringify(q)) },
    getChunk: async (lang, id) => { const d = docs.get(`l-${lang}/events/${id}`); return d ? JSON.parse(JSON.stringify(d)) : null },
    setChunk: async (lang, id, c) => {
      if (opts.failSet?.()) throw { code: 'unavailable' }
      const s = JSON.stringify(c)
      if (s.length > 256 * 1024) throw { code: 'invalid_argument' }
      docs.set(`l-${lang}/events/${id}`, JSON.parse(s))
    },
    getPart: (lang, m) => parts.get(lang + m) || 0,
    setPart: (lang, m, p) => { parts.set(lang + m, p) },
  }
  const all = (lang: string) => [...docs.entries()].filter(([k]) => k.startsWith(`l-${lang}/`)).reduce((acc, [, c]) => mergeEvents(acc, c.events), [] as LearningEvent[])
  return { store, docs, all, queue: () => queue }
}
const ev = (lang: string, t: number, extra: object = {}) => makeEvent({ kind: 'mark_word', modality: 'read', result: 'done', item: 'wort', src: 'ler', ...extra }, lang, t, rand)

describe('EventLog: fila idempotente, offline e lotes', () => {
  it('grava em l-<lang>/events/<mês>~<disp>~0 e esvazia a fila', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'dev1')
    const e = ev('de', T0); log.record(e); log.record(e)
    expect(f.queue()).toHaveLength(1)
    expect(await log.flush()).toBe(1)
    expect([...f.docs.keys()]).toEqual([`l-de/events/${chunkId('2026-12', 'dev1', 0)}`])
    expect(f.queue()).toEqual([])
  })
  it('separa idiomas: de, ja e ar nunca dividem documento', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    log.record(ev('de', T0, { item: 'Haus' })); log.record(ev('ja', T0 + 1, { item: '家' })); log.record(ev('ar', T0 + 2, { item: 'بيت' }))
    await log.flush()
    expect(f.docs.size).toBe(3)
    for (const [k, c] of f.docs) { expect(k.startsWith(`l-${c.lang}/`)).toBe(true); c.events.forEach(e => expect(e.lang).toBe(c.lang)) }
    expect(f.all('ja')[0].item).toBe('家')
    expect(f.all('ar')[0].item).toBe('بيت')
  })
  it('offline: falha mantém a fila e o próximo flush grava sem duplicar', async () => {
    let fail = true
    const f = fakeStore({ failSet: () => fail }), log = new EventLog(f.store, 'd')
    log.record(ev('de', T0)); log.record(ev('de', T0 + 1))
    expect(await log.flush()).toBe(0)
    expect(f.queue()).toHaveLength(2)
    fail = false
    expect(await log.flush()).toBe(2)
    expect(f.all('de')).toHaveLength(2)
  })
  it('flush interrompido depois de gravar (fila não foi limpa) não duplica', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    const a = ev('de', T0), b = ev('de', T0 + 1)
    log.record(a); log.record(b); await log.flush()
    f.store.saveQueue([a, b]) // simula aba que morreu antes de limpar a fila
    log.record(ev('de', T0 + 2))
    await log.flush()
    expect(f.all('de')).toHaveLength(3)
    expect(f.queue()).toEqual([])
  })
  it('dois dispositivos no mesmo mês não se sobrescrevem', async () => {
    const f = fakeStore()
    const x = new EventLog(f.store, 'pc')
    x.record(ev('de', T0)); await x.flush()
    const yq: LearningEvent[] = [ev('de', T0 + 5)]
    const ys = { ...f.store, loadQueue: () => yq.slice(), saveQueue: (q: LearningEvent[]) => { yq.length = 0; yq.push(...q) } }
    await new EventLog(ys, 'cel').flush()
    expect(f.docs.size).toBe(2)
    expect(f.all('de')).toHaveLength(2)
  })
  it('documento cheio rola para a parte seguinte e nenhum passa de 256 KiB', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    const big = 'x'.repeat(400)
    // Prepara a fila persistida de uma vez. record() reserializa toda a fila a cada evento.
    const batch = Array.from({ length: 1200 }, (_, i) => ev('de', T0 + i, { meta: { s: big } }))
    f.store.saveQueue(batch)
    expect(await log.flush()).toBe(1200)
    expect(f.docs.size).toBeGreaterThan(1)
    for (const c of f.docs.values()) expect(jsonBytes(c)).toBeLessThanOrEqual(CHUNK_MAX_BYTES)
    expect(f.all('de')).toHaveLength(1200)
    // segundo lote continua na última parte
    log.record(ev('de', T0 + 5000)); await log.flush()
    expect(f.all('de')).toHaveLength(1201)
  })
  it('mede bytes UTF-8: 600 ditados em japonês não passam do limite (revisão do Codex no #24)', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    const jp = '日本語の文を書き取りの練習で使います。'.repeat(7).slice(0, 120)
    const batch = Array.from({ length: 600 }, (_, i) => ev('ja', T0 + i, {
      kind: 'dictation', modality: 'listen', result: 'ok', item: jp,
    }))
    f.store.saveQueue(batch)
    expect(await log.flush()).toBe(600)
    expect(f.docs.size).toBeGreaterThan(1)
    for (const c of f.docs.values()) expect(jsonBytes(c)).toBeLessThanOrEqual(CHUNK_MAX_BYTES)
  }, 30_000)   // Mesmo teste de volume em bytes: 600 ditados UTF-8 levaram 5,2 s no CI compartilhado.
  it('evento acima de EVENT_MAX_BYTES é inválido', () => {
    const e = ev('ar', T0, { meta: { s: 'ب'.repeat(EVENT_MAX_BYTES / 2) } })
    expect(validateEvent(e)).toContain('grande demais')
  })
  it('meses diferentes vão para documentos diferentes', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    log.record(ev('de', Date.UTC(2026, 10, 30, 23))); log.record(ev('de', Date.UTC(2026, 11, 1, 1)))
    await log.flush()
    expect([...f.docs.values()].map(c => c.month).sort()).toEqual(['2026-11', '2026-12'])
    expect(monthKey(Date.UTC(2026, 11, 1, 1))).toBe('2026-12')
  })
  it('flushes simultâneos não gravam duas vezes', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    log.record(ev('de', T0))
    const [a, b] = await Promise.all([log.flush(), log.flush()])
    expect(a + b).toBe(2) // a mesma promessa
    expect(f.all('de')).toHaveLength(1)
  })
})

describe('duas abas do mesmo aparelho (revisão P4 do #24)', () => {
  // As duas abas compartilham a fila (localStorage) e o id do aparelho, então gravam no mesmo lote.
  // getChunk lento deixa as duas lerem o lote vazio antes de qualquer gravação.
  function twoTabs(lock?: FlushLock) {
    const f = fakeStore()
    // a aba A lê devagar: B grava primeiro e A sobrescreve com o lote que leu antes
    const slow = (ms: number): EventStore => ({ ...f.store, getChunk: async (l, id) => { const c = await f.store.getChunk(l, id); await new Promise(r => setTimeout(r, ms)); return c } })
    const a = new EventLog(slow(15), 'pc', lock), b = new EventLog(slow(1), 'pc', lock)
    return { f, a, b }
  }
  it('sem trava, a última gravação pode apagar a outra (o risco existe)', async () => {
    const { f, a, b } = twoTabs()
    a.record(ev('de', T0))
    const pa = a.flush()
    b.record(ev('de', T0 + 1))
    await Promise.all([pa, b.flush()])
    expect(f.all('de').length).toBeLessThan(2)
  })
  it('com a trava entre abas, nada se perde', async () => {
    let tail: Promise<unknown> = Promise.resolve()
    const mutex: FlushLock = run => { const p = tail.then(run); tail = p.catch(() => {}); return p }
    const { f, a, b } = twoTabs(mutex)
    a.record(ev('de', T0))
    const pa = a.flush()
    b.record(ev('de', T0 + 1))
    await Promise.all([pa, b.flush()])
    await a.flush(); await b.flush()
    expect(f.all('de')).toHaveLength(2)
    expect(f.queue()).toEqual([])
  })
  it('webLock usa navigator.locks quando existe e cai para execução direta sem ele', async () => {
    const names: string[] = []
    const nav = { locks: { request: (n: string, cb: () => Promise<number>) => { names.push(n); return cb() } } }
    expect(await webLock(nav)(async () => 7)).toBe(7)
    expect(names).toEqual(['idiomas:events:flush'])
    expect(await webLock({})(async () => 8)).toBe(8)
  })
})

describe('encounter (EncounterLog)', () => {
  it('um evento por contexto, formas sem repetição, em de, ja e ar', () => {
    for (const [lang, forms] of [['de', ['haus', 'das', 'haus']], ['ja', ['家', 'に', '家']], ['ar', ['بيت', 'في', 'بيت']]] as const) {
      const e = makeEvent(encounterEvent(forms, { item: 't1', modality: 'read', src: 'ler' })!, lang, T0, rand)
      expect(e.items).toEqual([forms[0], forms[1]])
      expect(e.n).toBe(2)
      expect(validateEvent(e, lang)).toEqual([])
    }
  })
  it('sem formas não gera evento; corta em ENCOUNTER_MAX; valida items', () => {
    expect(encounterEvent([], { modality: 'read', src: 'ler' })).toBeNull()
    const many = encounterEvent(Array.from({ length: ENCOUNTER_MAX + 50 }, (_, i) => 'w' + i), { modality: 'listen', src: 'estudio' })!
    expect(many.items).toHaveLength(ENCOUNTER_MAX)
    const e = makeEvent({ kind: 'encounter', modality: 'read', result: 'done', src: 'ler' }, 'de', T0, rand)
    expect(validateEvent(e)).toContain('encounter sem items')
    expect(validateEvent({ ...e, items: [1] })).toContain('items')
  })
  it('encounterCounts soma encontros e guarda o último', () => {
    const a = makeEvent(encounterEvent(['haus', 'baum'], { modality: 'read', src: 'ler' })!, 'de', T0, rand)
    const b = makeEvent(encounterEvent(['haus'], { modality: 'listen', src: 'estudio' })!, 'de', T0 + DAY, rand)
    const m = encounterCounts([a, b])
    expect(m.get('haus')).toEqual({ n: 2, last: T0 + DAY })
    expect(m.get('baum')).toEqual({ n: 1, last: T0 })
  })
})

describe('append-only (D-32)', () => {
  it('nenhum flush altera ou remove evento já gravado', async () => {
    const f = fakeStore(), log = new EventLog(f.store, 'd')
    for (let i = 0; i < 30; i++) log.record(ev('de', T0 + i * MIN))
    await log.flush()
    const before = JSON.stringify(f.all('de'))
    for (let i = 0; i < 300; i++) log.record(ev('de', T0 + DAY + i, { meta: { s: 'x'.repeat(500) } }))
    await log.flush()
    // conflito: alguém tenta regravar um id antigo com outro conteúdo; a versão gravada vence
    const old = JSON.parse(before)[0]
    log.record({ ...old, result: 'fail' }); await log.flush()
    const after = f.all('de')
    expect(JSON.stringify(after.slice(0, 30))).toBe(before)
    expect(after).toHaveLength(330)
  })
  it('contratos reexportam o schema', () => {
    expect(contracts.EVENT_KINDS).toContain('encounter')
    expect(contracts.REVLOG_HEADER).toBe(REVLOG_HEADER)
  })
})
