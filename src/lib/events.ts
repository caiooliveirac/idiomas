// W01 · Log único de aprendizagem (D-04). Toda modalidade grava eventos imutáveis por idioma.
//
// Onde ficam: data/users/<uid>/l-<lang>/events/<yyyy-mm>~<dispositivo>~<parte>
//   Um documento por (mês, dispositivo, parte) com até ~180 KB de eventos. O db do Artifact aceita
//   no máximo 25.000 documentos e 256 KiB por documento, então um documento por evento estouraria
//   em meses; um por dia e idioma também cresce demais com 25 idiomas.
// Como chegam lá: fila local (localStorage) → flush em lote. O flush lê o documento, faz a união
//   por id, grava e só então tira os eventos da fila. Reenviar é inofensivo (idempotente), e
//   offline os eventos esperam na fila. O dispositivo no nome do documento evita que dois
//   aparelhos sobrescrevam o mesmo documento (o db é last-writer-wins).
// Revisões de card levam o bloco `rv` com o que o FSRS precisa (estado antes, elapsed,
//   S/D antes e depois). revlogRows/revlogCsv exportam no formato do fsrs-optimizer.
//
// Este arquivo é puro até a seção "runtime": a parte de cima não toca em db, DOM nem relógio
// (o import do store só é usado lá embaixo).

import { schedule, type Card, type Grade, type SchedOpts } from './fsrs'
import * as db from './store'

export const EVENT_V = 1

export type EventKind =
  | 'review' | 'mark_word' | 'read_done' | 'listen' | 'output_recast' | 'dictation' | 'shadowing'
  | 'mine' | 'roleplay_turn' | 'drill' | 'card_add' | 'card_delete' | 'encounter'
export const EVENT_KINDS: EventKind[] = ['review', 'mark_word', 'read_done', 'listen', 'output_recast', 'dictation', 'shadowing', 'mine', 'roleplay_turn', 'drill', 'card_add', 'card_delete', 'encounter']
export type Modality = 'read' | 'listen' | 'speak' | 'write' | 'recall'
export const MODALITIES: Modality[] = ['read', 'listen', 'speak', 'write', 'recall']
/** ok = acertou/recuperou; fail = errou; partial = parcial; done = atividade concluída sem nota. */
export type Result = 'ok' | 'fail' | 'partial' | 'done'
export const RESULTS: Result[] = ['ok', 'fail', 'partial', 'done']

/** Estado do card como o FSRS numera: 0 New, 1 Learning, 2 Review, 3 Relearning. */
export type FsrsState = 0 | 1 | 2 | 3
export const STATE_NUM: Record<NonNullable<Card['state']>, FsrsState> = { new: 0, learning: 1, review: 2, relearning: 3 }

/** `sched` (dias de calendário agendados, FSRS-6/W02) é opcional e acrescentado em 2026-12-03 (append-only, D-32). */
export interface MemSnap { S?: number; D?: number; due?: number; state?: FsrsState; sched?: number }
/** Bloco de revisão FSRS (só em kind 'review'). */
export interface ReviewInfo {
  state: FsrsState          // estado do card ANTES desta revisão
  last: number | null       // epoch ms da revisão anterior (null na primeira)
  elapsed: number           // dias (fracionários) desde `last`; -1 na primeira revisão
  scheduled: number         // dias que estavam agendados (due - last); 0 na primeira
  ret: number               // retenção desejada usada no agendamento
  before: MemSnap
  after: MemSnap
}

export interface LearningEvent {
  id: string                // único; reenvio com o mesmo id não duplica
  t: number                 // epoch ms (UTC)
  lang: string              // código do idioma; sempre igual ao l-<lang> do caminho
  kind: EventKind
  item?: string             // card id, lema normalizado, id de texto/episódio…
  modality: Modality
  result: Result
  grade?: Grade             // 1–4 quando houver nota do aluno
  ms?: number               // duração da tentativa
  hints?: number            // pistas usadas
  n?: number                // quantidade (segundos ouvidos, palavras lidas, cards criados…)
  cefr?: string             // nível declarado do idioma no momento
  src: string               // quem gravou: 'cards', 'ler', 'ouvir', 'estudio', 'falar', 'treino', 'recast', 'w05'…
  v: number                 // versão do schema
  rv?: ReviewInfo
  items?: string[]          // encounter: formas/lemas vistos neste contexto (normalizados, sem repetição)
  meta?: Record<string, string | number | boolean>
}
export type EventInput = Omit<LearningEvent, 'id' | 't' | 'v' | 'lang'> & { id?: string; t?: number; lang?: string }

export interface Chunk { v: number; lang: string; dev: string; month: string; part: number; events: LearningEvent[] }

// ---------- criação e validação ----------

const rid = (rand: () => number) => Math.floor(rand() * 36 ** 6).toString(36).padStart(6, '0')
export const newEventId = (t: number, rand: () => number = Math.random) => 'e' + t.toString(36) + rid(rand)

export function makeEvent(x: EventInput, lang: string, t: number, rand: () => number = Math.random): LearningEvent {
  const e: LearningEvent = { ...x, id: x.id || newEventId(x.t ?? t, rand), t: x.t ?? t, lang: x.lang || lang, v: EVENT_V } as LearningEvent
  for (const k of Object.keys(e) as (keyof LearningEvent)[]) if (e[k] === undefined) delete e[k]
  return e
}

const isNum = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
/** Lista de problemas (vazia = válido). Também serve para validar eventos vindos de agentes (W12). */
export function validateEvent(e: any, lang?: string): string[] {
  const err: string[] = []
  if (!e || typeof e !== 'object') return ['não é objeto']
  if (typeof e.id !== 'string' || !e.id) err.push('id')
  if (!isNum(e.t) || e.t < 1e12) err.push('t')
  if (typeof e.lang !== 'string' || !e.lang) err.push('lang')
  else if (lang && e.lang !== lang) err.push(`lang ${e.lang} ≠ ${lang}`)
  if (!EVENT_KINDS.includes(e.kind)) err.push('kind')
  if (!MODALITIES.includes(e.modality)) err.push('modality')
  if (!RESULTS.includes(e.result)) err.push('result')
  if (e.grade !== undefined && ![1, 2, 3, 4].includes(e.grade)) err.push('grade')
  for (const k of ['ms', 'hints', 'n'] as const) if (e[k] !== undefined && (!isNum(e[k]) || e[k] < 0)) err.push(k)
  if (typeof e.src !== 'string' || !e.src) err.push('src')
  if (!isNum(e.v)) err.push('v')
  if (!err.length && jsonBytes(e) > EVENT_MAX_BYTES) err.push('grande demais')
  if (e.kind === 'review') {
    if (!e.item) err.push('review sem item')
    if (![1, 2, 3, 4].includes(e.grade)) err.push('review sem grade')
    const r = e.rv
    if (!r || ![0, 1, 2, 3].includes(r.state) || !isNum(r.elapsed) || !isNum(r.scheduled) || !isNum(r.ret)) err.push('rv')
  }
  if (e.items !== undefined && (!Array.isArray(e.items) || e.items.length > ENCOUNTER_MAX || e.items.some((x: unknown) => typeof x !== 'string' || !x || x.length > 80))) err.push('items')
  if (e.kind === 'encounter' && !(Array.isArray(e.items) && e.items.length)) err.push('encounter sem items')
  if (e.meta !== undefined && (typeof e.meta !== 'object' || Object.values(e.meta).some(v => !['string', 'number', 'boolean'].includes(typeof v)))) err.push('meta')
  return err
}

/** Nota 0–1 (ditado, shadowing, compreensão) → resultado. */
export const pctResult = (p: number): Result => (p >= 0.9 ? 'ok' : p >= 0.5 ? 'partial' : 'fail')

// ---------- encontros (EncounterLog, I-88) ----------

export const ENCOUNTER_MAX = 2000
/**
 * Um evento por contexto (texto lido, sessão do Estúdio, missão), não por palavra: um texto de
 * 300 palavras vira 1 evento de ~3 KB em vez de 300 eventos. `item` é o contexto; `items`, as
 * formas vistas (normalizadas, sem repetição, no máximo ENCOUNTER_MAX).
 */
export function encounterEvent(forms: Iterable<string>, ctx: { item?: string; modality: Modality; src: string; meta?: LearningEvent['meta'] }): EventInput | null {
  const items = [...new Set([...forms].map(f => String(f).trim()).filter(f => f && f.length <= 80))].slice(0, ENCOUNTER_MAX)
  if (!items.length) return null
  return { kind: 'encounter', result: 'done', n: items.length, items, ...ctx }
}

/** Quantas vezes cada forma foi encontrada (para W02/W03/W13). */
export function encounterCounts(events: LearningEvent[]): Map<string, { n: number; last: number }> {
  const m = new Map<string, { n: number; last: number }>()
  for (const e of events) if (e.kind === 'encounter') for (const f of e.items || []) { const x = m.get(f); m.set(f, { n: (x?.n || 0) + 1, last: Math.max(x?.last || 0, e.t) }) }
  return m
}

// ---------- revisão de card ----------

const snap = (c: Card): MemSnap => {
  const s: MemSnap = { state: STATE_NUM[c.state || 'new'] }
  if (c.S !== undefined) s.S = c.S
  if (c.D !== undefined) s.D = c.D
  if (c.due !== undefined) s.due = c.due
  if (c.sched !== undefined) s.sched = c.sched
  return s
}
const DAY_MS = 864e5

/** Evento de revisão a partir do card antes e depois de schedule(). */
export function reviewEvent(before: Card, after: Card, grade: Grade, now: number, ret: number, extra: Partial<EventInput> = {}): EventInput {
  const state = STATE_NUM[before.state || 'new']
  const last = state === 0 ? null : (before.last ?? null)
  const rv: ReviewInfo = {
    state, last,
    elapsed: last === null ? -1 : Math.max(0, (now - last) / DAY_MS),
    scheduled: last === null || before.due === undefined ? 0 : Math.max(0, (before.due - last) / DAY_MS),
    ret, before: snap(before), after: snap(after),
  }
  return { kind: 'review', modality: 'recall', item: before.id, grade, result: grade === 1 ? 'fail' : 'ok', t: now, src: 'cards', rv, ...extra }
}

/**
 * Reconstrói o estado do card reaplicando as revisões do log (D-04: estado derivado).
 * Só funciona para cards cujo histórico começa em New (os anteriores ao log não têm passado).
 */
export function rebuildCard(base: Card, events: LearningEvent[], opts: Omit<SchedOpts, 'ret' | 'plan'> = {}): Card {
  let c: Card = { id: base.id, word: base.word, lemma: base.lemma, front: base.front, de: base.de, pt: base.pt, why: base.why, translit: base.translit, domain: base.domain, source: base.source, created: base.created, state: 'new' }
  for (const e of events.filter(x => x.kind === 'review' && x.item === base.id).sort((a, b) => a.t - b.t)) {
    c = schedule(c, e.grade!, e.t, { ...opts, ret: e.rv?.ret ?? 0.9 })
    // a agenda (W02: prova, plantão, carga) decide o dia com dados do momento; o log guarda o que foi decidido
    const a = e.rv?.after
    if (a?.due !== undefined) c.due = a.due
    if (a?.sched !== undefined) c.sched = a.sched
  }
  for (const k of Object.keys(c) as (keyof Card)[]) if (c[k] === undefined) delete c[k]
  return c
}

// ---------- lotes (chunks) ----------

export const monthKey = (t: number) => new Date(t).toISOString().slice(0, 7)
export const chunkId = (month: string, dev: string, part: number) => `${month}~${dev}~${part}`
export const CHUNK_MAX_BYTES = 180_000
/** Bytes UTF-8 do JSON (o limite do db é em bytes; ja/ar/zh ocupam 2–3 bytes por caractere). */
const enc = new TextEncoder()
export const jsonBytes = (x: unknown) => enc.encode(JSON.stringify(x)).length
export const chunkBytes = (c: { events: LearningEvent[] }) => jsonBytes(c)
/** Um evento sozinho nunca passa disto (garante que sempre cabe num lote). */
export const EVENT_MAX_BYTES = 32_000

/** União por id, ordenada por tempo. Idempotente: mergeEvents(a, a) = a. */
export function mergeEvents(a: LearningEvent[], b: LearningEvent[]): LearningEvent[] {
  const m = new Map<string, LearningEvent>()
  for (const e of a) m.set(e.id, e)
  for (const e of b) if (!m.has(e.id)) m.set(e.id, e)
  return [...m.values()].sort((x, y) => x.t - y.t || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0))
}

// ---------- export para o otimizador FSRS ----------

export interface RevlogRow { card_id: string; review_time: number; review_rating: Grade; review_state: FsrsState; review_duration: number }

/**
 * Linhas no schema do fsrs-optimizer (README "Review Logs Schema"). Por padrão só entram cards cujo
 * primeiro evento registrado é New: o otimizador trata a primeira linha como a primeira revisão
 * (delta_t = -1), e um card antigo começaria no meio da história.
 */
export function revlogRows(events: LearningEvent[], opts: { complete?: boolean } = {}): RevlogRow[] {
  const complete = opts.complete ?? true
  const by = new Map<string, LearningEvent[]>()
  for (const e of events) if (e.kind === 'review' && e.item && e.grade && e.rv) (by.get(e.item) || by.set(e.item, []).get(e.item)!).push(e)
  const rows: RevlogRow[] = []
  for (const [id, list] of [...by.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
    list.sort((a, b) => a.t - b.t)
    if (complete && list[0].rv!.state !== 0) continue
    for (const e of list) rows.push({ card_id: id, review_time: e.t, review_rating: e.grade!, review_state: e.rv!.state, review_duration: Math.max(0, Math.round(e.ms || 0)) })
  }
  return rows
}
export const REVLOG_HEADER = 'card_id,review_time,review_rating,review_state,review_duration'
const csvCell = (s: string | number) => (typeof s === 'string' && /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : String(s))
export const revlogCsv = (rows: RevlogRow[]) => [REVLOG_HEADER, ...rows.map(r => [r.card_id, r.review_time, r.review_rating, r.review_state, r.review_duration].map(csvCell).join(','))].join('\n') + '\n'

/** Resumo para o contador de Progresso. */
export function summarize(events: LearningEvent[]) {
  const by: Partial<Record<EventKind, number>> = {}
  for (const e of events) by[e.kind] = (by[e.kind] || 0) + 1
  const reviews = events.filter(e => e.kind === 'review')
  const cards = new Set(reviews.map(e => e.item))
  const complete = new Set(revlogRows(events).map(r => r.card_id))
  return { total: events.length, by, reviews: reviews.length, cards: cards.size, completeCards: complete.size, first: events.length ? Math.min(...events.map(e => e.t)) : null }
}

// ---------- fila + flush (lógica testável com adaptador injetado) ----------

export interface EventStore {
  loadQueue(): LearningEvent[]
  saveQueue(q: LearningEvent[]): void
  getChunk(lang: string, id: string): Promise<Chunk | null>
  setChunk(lang: string, id: string, c: Chunk): Promise<void>
  getPart(lang: string, month: string): number
  setPart(lang: string, month: string, part: number): void
}

/** Exclusão mútua entre abas (Web Locks). Sem ela, duas abas do mesmo aparelho leem o mesmo lote e a última gravação apaga a outra. */
export type FlushLock = <T>(run: () => Promise<T>) => Promise<T>
const noLock: FlushLock = run => run()

export class EventLog {
  private flushing: Promise<number> | null = null
  constructor(private store: EventStore, public dev: string, private lock: FlushLock = noLock) {}

  record(e: LearningEvent) {
    const q = this.store.loadQueue()
    if (!q.some(x => x.id === e.id)) { q.push(e); this.store.saveQueue(q) }
  }
  pending(lang?: string) { const q = this.store.loadQueue(); return lang ? q.filter(e => e.lang === lang) : q }

  /** Grava a fila no db. Devolve quantos eventos saíram da fila. Não roda dois flushes ao mesmo tempo. */
  flush(): Promise<number> {
    if (!this.flushing) this.flushing = this.lock(() => this.doFlush()).finally(() => { this.flushing = null })
    return this.flushing
  }

  private async doFlush(): Promise<number> {
    const q = this.store.loadQueue()
    if (!q.length) return 0
    const groups = new Map<string, LearningEvent[]>()
    for (const e of q) { const k = e.lang + '|' + monthKey(e.t); (groups.get(k) || groups.set(k, []).get(k)!).push(e) }
    const done = new Set<string>()
    for (const [k, evs] of groups) {
      const [lang, month] = k.split('|')
      try {
        let part = this.store.getPart(lang, month)
        let rest = evs
        while (rest.length) {
          const id = chunkId(month, this.dev, part)
          const cur = (await this.store.getChunk(lang, id)) || { v: EVENT_V, lang, dev: this.dev, month, part, events: [] }
          const have = new Set(cur.events.map(e => e.id))
          rest.filter(e => have.has(e.id)).forEach(e => done.add(e.id))   // já gravados num flush interrompido
          rest = rest.filter(e => !have.has(e.id))
          if (!rest.length) break
          // cabe quanto couber; o resto vai para a parte seguinte (documento cheio)
          let size = chunkBytes(cur), n = 0
          for (const e of rest) { const s = jsonBytes(e) + 1; if (size + s > CHUNK_MAX_BYTES && (cur.events.length || n)) break; size += s; n++ }
          if (n) {
            const take = rest.slice(0, n)
            await this.store.setChunk(lang, id, { ...cur, events: mergeEvents(cur.events, take) })
            take.forEach(e => done.add(e.id))
            rest = rest.slice(n)
          }
          if (rest.length) { part++; this.store.setPart(lang, month, part) }
        }
      } catch (err) {
        console.warn('eventos: flush adiado', lang, month, err)
      }
    }
    if (done.size) this.store.saveQueue(this.store.loadQueue().filter(e => !done.has(e.id)))
    return done.size
  }
}

// ---------- runtime (db do Artifact ou localStorage) ----------


const mem: Record<string, string> = {}
const ls = {
  get(k: string) { try { return localStorage.getItem(k) } catch { return mem[k] ?? null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v) } catch { mem[k] = v } },
}
const evPath = (lang: string, id = '') => `l-${lang}/events${id ? '/' + id : ''}`

function deviceId() {
  let d = ls.get('id:evdev')
  if (!d) { d = rid(Math.random); ls.set('id:evdev', d) }
  return d
}

let log: EventLog | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let ctx: { lang: () => string; cefr: (lang: string) => string | undefined } = { lang: () => 'de', cefr: () => undefined }

/** navigator.locks quando existe (todas as abas do mesmo app e aparelho compartilham a fila e o documento do lote). */
export function webLock(nav: any = typeof navigator !== 'undefined' ? navigator : undefined): FlushLock {
  const locks = nav?.locks
  if (!locks?.request) return noLock
  return run => locks.request('idiomas:events:flush', () => run())
}

function runtimeStore(): EventStore {
  const qk = () => 'id:evq:' + (db.S.uid || 'local')
  return {
    loadQueue() { try { return JSON.parse(ls.get(qk()) || '[]') } catch { return [] } },
    saveQueue(q) { ls.set(qk(), JSON.stringify(q)) },
    getChunk: (lang, id) => db.get<Chunk>(evPath(lang, id)),
    setChunk: (lang, id, c) => db.setNow(evPath(lang, id), c),
    getPart: (lang, month) => +(ls.get(`id:evpart:${lang}:${month}`) || 0),
    setPart: (lang, month, part) => ls.set(`id:evpart:${lang}:${month}`, String(part)),
  }
}

/** Liga o log depois do initStore(). Esvazia a fila pendente e agenda flushes. */
export function startEvents(c: typeof ctx) {
  ctx = c
  log = new EventLog(runtimeStore(), deviceId(), webLock())
  const now = () => { log!.flush().catch(() => {}) }
  try {
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') now() })
    addEventListener('pagehide', now)
    setInterval(() => { if (log!.pending().length) now() }, 60_000)
  } catch { /* fora do navegador */ }
  now()
}

/** Grava um evento (lang e cefr preenchidos sozinhos). Nunca lança: o log não pode quebrar a tela. */
export function logEvent(x: EventInput, lang?: string): LearningEvent | null {
  try {
    const code = lang || x.lang || ctx.lang()
    const e = makeEvent({ cefr: ctx.cefr(code), ...x }, code, Date.now())
    const err = validateEvent(e)
    if (err.length) { console.warn('evento inválido', err, e); return null }
    if (!log) log = new EventLog(runtimeStore(), deviceId(), webLock())
    log.record(e)
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => { log!.flush().catch(() => {}) }, 4000)
    return e
  } catch (err) { console.warn('logEvent', err); return null }
}

export const flushEvents = () => (log ? log.flush() : Promise.resolve(0))

/** Todos os eventos do idioma (db + fila ainda não gravada), em ordem de tempo. */
export async function readEvents(lang: string, kind?: EventKind): Promise<LearningEvent[]> {
  const chunks = await db.list<Chunk>(evPath(lang))
  let all: LearningEvent[] = []
  // ordem de gravação (mês, parte numérica): em id repetido vale a primeira versão gravada (append-only)
  const ok = chunks.filter(c => c?.lang === lang && Array.isArray(c.events)).sort((a, b) => (a.month < b.month ? -1 : a.month > b.month ? 1 : a.part - b.part))
  for (const c of ok) all = mergeEvents(all, c.events)
  all = mergeEvents(all, log ? log.pending(lang) : [])
  return kind ? all.filter(e => e.kind === kind) : all
}
