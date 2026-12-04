// W19 (D-75): duas portas com cópias locais convergem pelo servidor, sem perder progresso.
import { describe, it, expect } from 'vitest'
import { SyncEngine, type SyncDeps, type SyncBody } from './sync'
import { EventLog, makeEvent, reviewEvent, type Chunk, type LearningEvent } from './events'
import { schedule, type Card } from './fsrs'
// @ts-ignore módulo .mjs do servidor, sem tipos
import { runSync, memStore } from '../../server/sync.mjs'

function local() {
  const m = new Map<string, any>()
  return {
    m,
    get: async (n: string) => (m.has(n) ? JSON.parse(JSON.stringify(m.get(n))) : null),
    list: async (n: string) => [...m.entries()].filter(([k]) => k.startsWith(n + '/') && !k.slice(n.length + 1).includes('/')).map(([k, v]) => ({ id: k.slice(n.length + 1), ...v })),
    rawSet: async (n: string, d: unknown) => { m.set(n, d) },
    rawDel: async (n: string) => { m.delete(n) },
    idle: async () => {},
  }
}

function device(server: any, name: string, maxBytes = 1024 * 1024) {
  const l = local()
  const sent: SyncBody[] = []
  const deps: SyncDeps = { ...l, device: name, maxBytes, langs: ['de', 'es'], send: async b => { sent.push(b); return runSync(server, JSON.parse(JSON.stringify(b))) } }
  const e = new SyncEngine(deps)
  const write = (n: string, d: unknown, t: number) => { l.m.set(n, d); e.mark(n, t) }
  const del = (n: string, t: number) => { l.m.delete(n); e.mark(n, t) }
  return { l, e, sent, write, del }
}

describe('SyncEngine', () => {
  it('aparelho novo puxa antes de mandar e não pisa no progresso de verdade', async () => {
    const srv = memStore()
    const art = device(srv, 'artifact')
    art.l.m.set('global', { current: 'de', minutes: 30 })
    art.l.m.set('l-de', { level: 'B2' })
    art.l.m.set('l-de/cards/a', { id: 'a', reps: 7, last: 100 })
    await art.e.round()
    expect(srv.docs.size).toBe(3)

    const web = device(srv, 'web-1')
    web.l.m.set('global', { current: 'es', minutes: 10 })   // padrão de um navegador antigo
    web.l.m.set('l-de', { level: 'A0' })
    await web.e.round()
    expect(web.sent[0].push).toEqual([])                     // primeira chamada só puxa
    expect(web.l.m.get('global')).toEqual({ current: 'de', minutes: 30 })
    expect(web.l.m.get('l-de')).toEqual({ level: 'B2' })
    expect(web.l.m.get('l-de/cards/a')).toEqual({ id: 'a', reps: 7, last: 100 })
  })

  it('ligar a sync num aparelho que já estudou não perde o estudo dele (achado do Codex)', async () => {
    const srv = memStore()
    const art = device(srv, 'artifact')
    art.l.m.set('l-de', { level: 'B2' })
    art.l.m.set('l-de/cards/a', { id: 'a', reps: 2, last: 10 })
    await art.e.round()
    const web = device(srv, 'web-1')
    web.l.m.set('l-de', { level: 'A0' })
    web.l.m.set('l-de/cards/a', { id: 'a', reps: 10, last: 99 })
    web.l.m.set('l-de/days/d1', { id: 'd1', reviews: 30 })
    await web.e.round()
    expect(web.l.m.get('l-de/cards/a').reps).toBe(10)
    expect(srv.docs.get('l-de/cards/a').data.reps).toBe(10)
    expect(srv.docs.get('l-de/days/d1').data.reviews).toBe(30)
    expect(web.l.m.get('l-de')).toEqual({ level: 'B2' })
  })

  it('navegador ligado antes do Artifact não manda perfil padrão por cima do real', async () => {
    const srv = memStore()
    const web = device(srv, 'web-1')
    web.l.m.set('global', { current: 'en' })
    web.l.m.set('l-de', { level: 'A0' })
    web.l.m.set('l-de/days/d1', { id: 'd1', reviews: 3 })
    await web.e.round()
    expect([...srv.docs.keys()]).toEqual(['l-de/days/d1'])
    const art = device(srv, 'artifact')
    art.l.m.set('global', { current: 'de' })
    art.l.m.set('l-de', { level: 'B2' })
    await art.e.round(); await web.e.round()
    expect(web.l.m.get('l-de')).toEqual({ level: 'B2' })
    expect(web.l.m.get('global')).toEqual({ current: 'de' })
  })

  it('voz escolhida no site antes de ligar a sync sobe, e a mais recente vence (D-79, achado do Codex)', async () => {
    const srv = memStore()
    const art = device(srv, 'artifact')
    art.l.m.set('l-de', { level: 'B2' })
    art.l.m.set('l-de/voice', { narr: 'A'.repeat(20), t: 100 })
    await art.e.round()
    const web = device(srv, 'web-1')
    web.l.m.set('l-de', { level: 'A0' })
    web.l.m.set('l-es', { level: 'A0' })
    web.l.m.set('l-de/voice', { narr: 'B'.repeat(20), t: 200 })
    web.l.m.set('l-es/voice', { narr: 'C'.repeat(20), t: 50 })
    await web.e.round()
    expect(srv.docs.get('l-de/voice').data.narr).toBe('B'.repeat(20))
    expect(srv.docs.get('l-es/voice').data.narr).toBe('C'.repeat(20))
    expect(srv.docs.get('l-de').data.level).toBe('B2')
    await art.e.round()
    expect(art.l.m.get('l-de/voice').narr).toBe('B'.repeat(20))
  })

  it('estudo nos dois lados no mesmo dia: cards pelo que revisou mais, dia somando o melhor', async () => {
    const srv = memStore()
    const art = device(srv, 'artifact'), web = device(srv, 'web-1')
    art.write('l-de', { level: 'B2' }, 1); await art.e.round(); await web.e.round()
    art.write('l-de/cards/a', { id: 'a', reps: 3, last: 10 }, 100)
    web.write('l-de/cards/a', { id: 'a', reps: 4, last: 20 }, 90)
    art.write('l-de/days/2026-12-03', { id: '2026-12-03', reviews: 12, sec: { cards: 300 } }, 100)
    web.write('l-de/days/2026-12-03', { id: '2026-12-03', reviews: 5, readings: 1, sec: { ler: 200 } }, 110)
    await art.e.round(); await web.e.round(); await art.e.round()
    for (const d of [art, web]) {
      expect(d.l.m.get('l-de/cards/a').reps).toBe(4)
      expect(d.l.m.get('l-de/days/2026-12-03')).toEqual({ id: '2026-12-03', reviews: 12, readings: 1, sec: { cards: 300, ler: 200 } })
    }
    expect(art.e.pending + web.e.pending).toBe(0)
  })

  it('card apagado some dos dois lados', async () => {
    const srv = memStore()
    const art = device(srv, 'artifact'), web = device(srv, 'web-1')
    art.write('l-de', {}, 1); art.write('l-de/cards/x', { id: 'x', reps: 1 }, 1)
    await art.e.round(); await web.e.round()
    expect(web.l.m.has('l-de/cards/x')).toBe(true)
    web.del('l-de/cards/x', 50)
    await web.e.round(); await art.e.round()
    expect(art.l.m.has('l-de/cards/x')).toBe(false)
  })

  it('mudança local durante a rodada não é sobrescrita e vai na próxima', async () => {
    const srv = memStore()
    const a = device(srv, 'artifact')
    a.write('global', { v: 1 }, 10); await a.e.round()
    await runSync(srv, { device: 'web', since: 0, push: [{ path: 'global', data: { v: 2 }, t: 20 }] })
    a.write('global', { v: 3 }, 30)
    await a.e.round()
    expect(a.l.m.get('global')).toEqual({ v: 3 })
    expect(srv.docs.get('global').data).toEqual({ v: 3 })
  })

  it('pagina envio e recebimento grandes', async () => {
    const srv = memStore()
    const a = device(srv, 'artifact', 32 * 1024)
    a.write('l-de', {}, 1)
    for (let i = 0; i < 60; i++) a.write(`l-de/texts/t${i}`, { body: 'x'.repeat(1500) }, i + 2)
    await a.e.round()
    expect(srv.docs.size).toBe(61)
    expect(a.sent.length).toBeGreaterThan(3)
    const b = device(srv, 'web-2', 32 * 1024)
    await b.e.round()
    expect([...b.l.m.keys()].filter(k => k.startsWith('l-de/texts/')).length).toBe(60)
  })
})

it('preserva revisões offline e mantém ids únicos mesmo com flush repetido e resposta perdida', async () => {
  const server = memStore()
  const copy = local()
  const pushes: string[][] = []
  let online = true
  let loseAck = false
  const engine = new SyncEngine({
    ...copy, device: 'web-offline', maxBytes: 1024 * 1024,
    send: async body => {
      if (!online) throw new TypeError('offline')
      const ids = body.push.flatMap(item => (item.data as Chunk)?.events?.map(event => event.id) ?? [])
      if (ids.length) pushes.push(ids)
      const result = await runSync(server, body)
      if (ids.length && loseAck) {
        loseAck = false
        throw new TypeError('resposta perdida depois da gravação')
      }
      return result
    },
  })
  let queue: LearningEvent[] = []
  const pathFor = (lang: string, id: string) => `l-${lang}/events/${id}`
  const log = new EventLog({
    loadQueue: () => queue,
    saveQueue: next => { queue = next },
    getChunk: (lang, id) => copy.get(pathFor(lang, id)),
    setChunk: async (lang, id, chunk) => {
      const path = pathFor(lang, id)
      await copy.rawSet(path, chunk)
      engine.mark(path, Date.now())
    },
    getPart: () => 0,
    setPart: () => {},
  }, 'web-offline')

  await engine.round()
  online = false
  const reviews = ['Haus', 'Hund'].map((word, i) => {
    const now = 1700000000000 + i
    const card: Card = { id: `card-${i}`, lemma: word, word, front: word, pt: '', domain: 'teste', created: now, state: 'new' }
    const after = schedule(card, 3, now, { ret: 0.9 })
    return makeEvent(reviewEvent(card, after, 3, now, 0.9), 'de', now)
  })
  reviews.forEach(event => log.record(event))
  await Promise.all([log.flush(), log.flush()])
  // Simula o encerramento entre gravar o lote e limpar a fila.
  queue = reviews.slice()
  await log.flush()
  expect(queue).toHaveLength(0)
  await expect(engine.round()).rejects.toThrow('offline')
  expect(engine.pending).toBe(1)
  expect(server.docs.size).toBe(0)

  online = true
  loseAck = true
  await expect(engine.round()).rejects.toThrow('resposta perdida')
  expect(engine.pending).toBe(1)
  await Promise.all([engine.round(), engine.round()])
  expect(engine.pending).toBe(0)
  const received = [...server.docs.values()].flatMap(doc => doc.data.events.map(event => event.id))
  const ids = reviews.map(event => event.id)
  expect(pushes).toEqual([ids, ids])
  expect(received).toEqual(ids)
  expect(new Set(received).size).toBe(2)
})
