import { useEffect, useReducer } from 'react'
import * as db from './lib/store'
import { startSync } from './lib/sync'
import { LANGS, type Level, type Status } from './lib/languages'
import { schedule, effectiveW, dayNo, isNew, type Card, type FsrsFit } from './lib/fsrs'
import { agendaOf, newAllowance, type AgendaCfg } from './lib/schedule/agenda'
import { blockDays } from './lib/game/week'
import { sessionQueue } from './lib/mastery/queue'
import { grammarGraph } from './lib/mastery/prereq'
import { snapFor, constructionState } from './lib/mastery/live'
import { today, norm, dkey } from './lib/text'
import type { Cue } from './lib/subs'
import { fromDocs, toDocs, lemmaKey, type LexMap } from './lib/lexicon'
import { loadPack, lemmaOf } from './data/lang/pack'
import { processInbox, buildSummary, agentEventId, type InboxDoc, type FsrsParams } from './lib/agentInbox'
import { startEvents, logEvent, reviewEvent } from './lib/events'

export interface LangProfile {
  /** W16 (I-16): convite do E01 no Hoje adiado até esta data (epoch ms) */
  labSnooze?: number
  level: Level; minutes: number; newPerDay: number; retention: number; examDate: string
  series: { title: string; folge: number; summary: string }
  gaps: Record<string, number>; gapEx: { cat: string; orig: string; fix: string; date: string }[]
  analysis: null | { date: string; summary: string; focus: string[]; risk: string; levelEstimate: string }
  vocabTests?: VocabTest[]
  interf?: Record<string, number>   // erros de interferência por idioma de origem (pt, es, de…)
  mineCap?: number                  // W04: limite diário de frases mineradas no Estúdio (padrão 15)
  inputGoal?: number                // meta diária de input compreensível (min)
  inputBase?: number                // horas de input antes do app (estimativa do próprio aluno)
  fsrs?: FsrsFit                    // pesos FSRS-6 otimizados no app para este idioma (W02)
  goal?: 'escuta' | 'leitura' | 'fala' | 'prova'   // objetivo do idioma, usado pelo diretor do dia (W09)
  fsrsParams?: FsrsParams           // pesos do FSRS vindos de um agente (W12, caixa de entrada); quem usa é o W02
}
export interface VocabTest { date: string; est: number; fa: number; bands: { band: number; hit: number; adj: number }[]; src?: 'pack' | 'claude' }
export interface Day { id: string; reviews: number; again: number; newCards: number; readings: number; words: number; listened: number; listenSec: number; outputs: number; drills?: number; sec: Record<string, number> }
export interface TextRec { id: string; date: string; title: string; theme: string; folge?: number | null; words: number; unknown: string[]; coverage: number; url?: string; source?: string }
export interface ListenRec { id: string; date: string; title: string; kind: 'gerado' | 'externo'; minutes: number; score?: number | null }
export interface Reading {
  id: string; theme: string; title: string; paragraphs: string[]; paragraphs_pt?: string[]; paragraphs_translit?: string[]
  glossary: { w: string; lemma?: string; gloss?: string; pt?: string; translit?: string }[]; questions: string[]; summary?: string; folge?: number | null; answer?: string; started: number
  /** Texto real: fonte citada; alt guarda a outra versão (original ou adaptada) para alternar. */
  source?: { name: string; url?: string; license?: string; author?: string }; libId?: string; cefr?: string; adapted?: boolean
  alt?: { title: string; paragraphs: string[]; paragraphs_pt?: string[]; paragraphs_translit?: string[]; glossary: Reading['glossary']; questions: string[] }
  analysis?: any; xray?: any
}
export interface LangData { prof: LangProfile; cards: Card[]; days: Record<string, Day>; texts: TextRec[]; listen: ListenRec[]; lex: Set<string>; lx?: LexMap; lem?: (k: string) => string | undefined; cur: Reading | null; marked: Set<string>; ep?: Episode | null; studio?: StudioSess | null; loaded: boolean }
/** Sessão do Estúdio: legenda ou transcrição de mídia real (ou ditado ao vivo) estudada frase a frase. */
export interface StudioSess { id: string; title: string; kind: 'timed' | 'stamped' | 'text' | 'live'; cues: Cue[]; marked: string[]; mined: number[]; pos: number; sec: number; created: number; media?: string; xray?: any
  /** W04: tema, link/licença da fonte, avaliações de palavras pelo Claude e pré-ensino já visto */
  topic?: string; url?: string; lic?: string; rate?: Record<string, import('./lib/mining/types').WordRating>; pre?: boolean }
export interface Episode { id: string; title: string; topic: string; minutes: number; speakers: Record<string, string>; lines: { s: string; t: string }[]; questions: string[]; key: string[]; vocab: { w: string; lemma?: string; gloss?: string; pt?: string; translit?: string }[]; xray?: any }
export interface Global { current: string; langs: Record<string, { status: Status; level: Level }>; minutes: number; freeze?: { have: number; used: string[]; earned: string[]; shield?: string[] }; agenda?: AgendaCfg; fsrs?: FsrsFit }

const SERIES_DE = 'Folge 1 „Nachtdienst“: Rafael, brasilianischer Assistenzarzt der Inneren Medizin im Stadtklinikum Nord in Berlin, hat Nachtdienst. Herr Brandt (78, Herzinsuffizienz) wurde mit fast 4 kg Gewichtszunahme aufgenommen; seine Waage zu Hause misst, aber niemand sieht die Daten. Rafael notiert: „Was wäre, wenn die Waage selbst Alarm schlagen könnte?“, denkt an DiGA („Apps auf Rezept“) und speichert die Datei „Idee_Waage“.'

export const defaultGlobal = (): Global => ({
  current: 'de', minutes: 60,
  langs: Object.fromEntries(LANGS.map(l => [l.code, l.code === 'de' ? { status: 'focus', level: 'B2.1' } : l.code === 'en' ? { status: 'maintain', level: 'B2' } : { status: 'later', level: 'A0' }])) as Global['langs'],
})
export const defaultProfile = (code: string, level: Level): LangProfile => ({
  level, minutes: 30, newPerDay: code === 'de' ? 10 : 15, retention: 0.9, examDate: '',
  series: code === 'de' ? { title: 'Diagnose: Gründer', folge: 1, summary: SERIES_DE } : { title: 'Doutor em trânsito', folge: 0, summary: '' },
  gaps: {}, gapEx: [], analysis: null,
})
export const emptyDay = (id = today()): Day => ({ id, reviews: 0, again: 0, newCards: 0, readings: 0, words: 0, listened: 0, listenSec: 0, outputs: 0, sec: {} })

// ---------- store singleton ----------
type Toast = { id: number; msg: string }
export const app = {
  ready: false,
  global: defaultGlobal(),
  data: {} as Record<string, LangData>,
  view: 'jogar',
  toasts: [] as Toast[],
  v: 0,
}
const subs = new Set<() => void>()
export const bump = () => { app.v++; subs.forEach(f => f()) }
export function useApp() {
  const [, force] = useReducer((x: number) => x + 1, 0)
  useEffect(() => { subs.add(force); return () => { subs.delete(force) } }, [])
  return app
}
export function toast(msg: string) {
  const t = { id: Date.now() + Math.random(), msg }; app.toasts.push(t); bump()
  setTimeout(() => { app.toasts = app.toasts.filter(x => x !== t); bump() }, 4000)
}
db.setErrorHandler(toast)

export const go = (v: string) => { app.view = v; try { history.replaceState(null, '', '#' + v) } catch { /* */ } bump(); window.scrollTo({ top: 0 }) }

// ---------- paths ----------
const lp = (c: string, n = '') => `l-${c}${n ? '/' + n : ''}`

export async function loadLang(code: string) {
  if (app.data[code]?.loaded) return app.data[code]
  const lvl = app.global.langs[code]?.level || 'A0'
  const [prof, cards, days, texts, listen, lex, cur, ep, st, lxs] = await Promise.all([
    db.get<LangProfile>(lp(code)), db.list<Card>(lp(code, 'cards')), db.list<Day>(lp(code, 'days')), db.list<TextRec>(lp(code, 'texts')),
    db.list<ListenRec>(lp(code, 'listen')), db.get<{ known: string[] }>(lp(code, 'meta/lexicon')), db.get<{ text: Reading; marked: string[] }>(lp(code, 'meta/current')),
    db.get<{ ep: Episode }>(lp(code, 'meta/episode')), db.get<{ s: StudioSess }>(lp(code, 'meta/studio')), db.get<{ e: Record<string, string> }>(lp(code, 'meta/lexstate')),
  ])
  if (lxs) lexStateSeen.add(code)
  const d: LangData = {
    prof: { ...defaultProfile(code, lvl), ...(prof || {}) }, cards: cards || [], days: {}, texts: (texts || []).sort((a, b) => (a.id < b.id ? -1 : 1)),
    listen: (listen || []).sort((a, b) => (a.id < b.id ? -1 : 1)), ...fromDocs(lex, lxs), cur: cur?.text || null, marked: new Set(cur?.marked || []), ep: ep?.ep || null, studio: st?.s || null, loaded: true,
  }
  ;(days || []).forEach(x => { d.days[x.id] = { ...emptyDay(x.id), ...x } })
  d.prof.level = lvl
  app.data[code] = d
  // W03 + W10: lemas do pacote do idioma ligam flexões ao lema na cobertura (sem gravar nada no db)
  loadPack(code).then(ix => { if (!ix) return; const memo = new Map<string, string | undefined>(); d.lem = k => { if (!memo.has(k)) { const r = lemmaOf(ix, k); memo.set(k, r ? lemmaKey(r.lemma) : undefined) } return memo.get(k) }; bump() }).catch(() => {})
  if (!prof) saveProf(code)
  bump()
  checkInbox(code)
  return d
}

/** W19: o servidor mandou documentos novos; recarrega o que está em memória. */
export async function reloadFrom(paths: string[]) {
  if (paths.includes('global')) {
    const g = await db.get<Global>('global')
    if (g) app.global = { ...defaultGlobal(), ...g, langs: { ...defaultGlobal().langs, ...(g.langs || {}) } }
  }
  const codes = new Set(paths.map(p => p.match(/^l-([a-z]{2})(\/|$)/)?.[1]).filter((c): c is string => !!c && !!app.data[c]?.loaded))
  for (const c of codes) { app.data[c].loaded = false; await loadLang(c) }
  bump()
}

export async function boot() {
  await db.initStore()
  // W19 (D-75): antes de ler qualquer coisa, puxa do servidor o que mudou em outro aparelho
  await startSync(reloadFrom).catch(e => console.warn('sync', e))
  startEvents({ lang: () => app.global.current, cefr: c => app.global.langs[c]?.level })
  try {
    const g = await db.withTimeout(db.get<Global>('global'), 15000)
    if (g) app.global = { ...defaultGlobal(), ...g, langs: { ...defaultGlobal().langs, ...(g.langs || {}) } }
    else db.put('global', app.global)
    const active = LANGS.filter(l => app.global.langs[l.code]?.status !== 'later').map(l => l.code)
    await db.withTimeout(Promise.all([...new Set([app.global.current, ...active])].map(loadLang)), 20000)
  } catch (e) { console.warn(e); toast('Não consegui carregar todos os dados. Tente recarregar a página.') }
  app.ready = true; checkFreeze(); bump()
  try { document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkInbox(app.global.current) }) } catch { /* sem DOM */ }
}

// ---------- mutations ----------
export const L = (code = app.global.current) => app.data[code]
export const saveGlobal = () => db.put('global', app.global, 400)
export const saveProf = (code = app.global.current) => db.put(lp(code), L(code).prof, 600)
export function day(code = app.global.current) { const d = L(code); const k = today(); return d.days[k] || (d.days[k] = emptyDay(k)) }
export const saveDay = (code = app.global.current) => db.put(lp(code, 'days/' + day(code).id), day(code), 1500)
export const saveCard = (c: Card, code = app.global.current) => db.put(lp(code, 'cards/' + c.id), c)
export const delCard = (id: string, code = app.global.current) => { const cx = L(code).cards.find(c => c.id === id)?.ctx, clip = cx?.clip, img = cx?.img; if (clip && !L(code).cards.some(c => c.id !== id && c.ctx?.clip === clip)) db.del(lp(code, 'clips/' + clip)); if (img && !L(code).cards.some(c => c.id !== id && c.ctx?.img === img)) db.del(lp(code, 'frames/' + img)); logEvent({ kind: 'card_delete', modality: 'recall', result: 'done', item: id, src: 'cards' }, code); L(code).cards = L(code).cards.filter(c => c.id !== id); db.del(lp(code, 'cards/' + id)); bump() }
export const saveText = (t: TextRec, code = app.global.current) => { L(code).texts.push(t); db.put(lp(code, 'texts/' + t.id), t) }
export const saveListen = (t: ListenRec, code = app.global.current) => { L(code).listen.push(t); db.put(lp(code, 'listen/' + t.id), t) }
/** Léxico com estados (W03): `meta/lexicon` continua igual; `meta/lexstate` guarda status manual, lema, glosa e registro. */
const lexStateSeen = new Set<string>()   // idiomas cujo lexstate já existe: gravar mesmo vazio, senão "Automático" na última entrada não persiste
export const saveLex = (code = app.global.current) => { const d = L(code), x = toDocs(d); db.put(lp(code, 'meta/lexicon'), x.known, 500); if (lexStateSeen.has(code) || Object.keys(d.lx || {}).length) { lexStateSeen.add(code); db.put(lp(code, 'meta/lexstate'), x.state, 500) } }
export const saveEp = (code = app.global.current) => { const d = L(code); if (d.ep) db.put(lp(code, 'meta/episode'), { ep: d.ep }, 1000); else db.del(lp(code, 'meta/episode')) }
export const saveStudio = (code = app.global.current, delay = 1500) => { const d = L(code); if (d.studio) db.put(lp(code, 'meta/studio'), { s: d.studio }, delay); else db.del(lp(code, 'meta/studio')) }
export const saveCur = (code = app.global.current) => { const d = L(code); if (d.cur) db.put(lp(code, 'meta/current'), { text: d.cur, marked: [...d.marked] }, 1000); else db.del(lp(code, 'meta/current')) }

export function addCards(raw: Partial<Card>[], domain: string, source: string, code = app.global.current) {
  const d = L(code), now = Date.now(), have = new Set(d.cards.map(c => norm(c.lemma)))
  let n = 0
  raw.forEach((x, i) => {
    if (!x.lemma || have.has(norm(x.lemma))) return
    const c: Card = { id: 'c' + now.toString(36) + i, word: x.word || norm(String(x.lemma)).slice(0, 40), lemma: x.lemma, front: x.front || `**${x.lemma}**`, de: x.de || '', pt: x.pt || '', why: x.why, translit: x.translit, domain, source, created: now + i, state: 'new' }
    if (x.ctx) c.ctx = x.ctx
    if (x.cat) c.cat = String(x.cat).slice(0, 40)
    d.cards.push(c); saveCard(c, code); have.add(norm(c.lemma)); n++
    logEvent({ kind: 'card_add', modality: 'recall', result: 'done', item: c.id, src: source.slice(0, 60), meta: { domain, lemma: String(c.lemma).slice(0, 80) } }, code)
  })
  bump(); return n
}

export function setLang(code: string) { app.global.current = code; saveGlobal(); loadLang(code); bump() }
export function setStatus(code: string, status: Status) { app.global.langs[code].status = status; saveGlobal(); if (status !== 'later') loadLang(code); bump() }
export function setLevel(code: string, level: Level) { app.global.langs[code].level = level; if (L(code)) { L(code).prof.level = level; saveProf(code) } saveGlobal(); bump() }

/** Fila do dia: a agenda (W02) decide o quê; a ordem é intercalada por tópico, no máx. 5 seguidos do mesmo domínio (W09). */
export const queueFor = (code = app.global.current) => {
  const d = L(code); if (!d) return []
  const now = Date.now(), cfg = agendaOf(app.global.agenda)
  const load = cfg.cap > 0 ? Object.values(app.data).reduce((n, x) => n + x.cards.filter(c => c.state === 'review' && (c.due || 0) <= now).length + (x.days[today()]?.reviews || 0), 0) : 0
  const dy = day(code), g = grammarGraph(code), node = nodeOf(code)
  // a tela de cards recalcula a fila a cada nota e mostra só o primeiro: lembramos os tópicos já mostrados
  // para que o limite de 5 seguidos valha entre notas, não só dentro de um cálculo
  const head = qHead[code], rec = (qRecent[code] ||= [])
  if (head && !d.cards.some(c => c.id === head.id && !c.suspended && (isNew(c) || (c.due || 0) <= now))) { rec.push(head.topic); if (rec.length > 5) rec.shift() }
  // W15: agenda (W02) decide quantos novos o dia comporta; o construtor de sessão (W09) aplica ~20 %, pré-requisito e espalhamento
  const out = sessionQueue(d.cards.filter(c => !c.needsReview), {
    now, w: effectiveW(d.prof, app.global), allowance: newAllowance(d.prof.newPerDay, dayNo(now), load, cfg, dy.newCards),
    doneReviews: Math.max(0, dy.reviews - dy.newCards), doneNew: dy.newCards, recent: rec, graph: g, node,
  }).queue
  qHead[code] = out[0] ? { id: out[0].id, topic: out[0].domain || 'geral' } : undefined
  return out
}
/** Domínio de uma construção (nó do grafo) agora: snapshot do log se já lido, senão os erros do recast. */
const nodeOf = (code: string) => { const snap = snapFor(code, L(code).prof.gapEx), now = Date.now(); return (n: string) => constructionState(snap, n, now) }
const qHead: Record<string, { id: string; topic: string } | undefined> = {}
const qRecent: Record<string, string[]> = {}
/** Aprova (ou corrige e aprova) um card criado por agente: a partir daí ele entra na fila (W12). */
export function approveCard(id: string, patch: Partial<Card> = {}, code = app.global.current) {
  const c = L(code)?.cards.find(x => x.id === id); if (!c) return
  Object.assign(c, patch); delete c.needsReview; saveCard(c, code); bump()
}
export const focusLangs = () => LANGS.filter(l => app.global.langs[l.code]?.status === 'focus')
export const maintainLangs = () => LANGS.filter(l => app.global.langs[l.code]?.status === 'maintain')

/** Dia com estudo real em algum idioma (sem contar congelamento nem escudo). */
const studied = (k: string) => Object.values(app.data).some(d => { const x = d.days[k]; return x && (x.reviews || x.readings || x.outputs || x.listened || x.newCards || x.listenSec || x.drills) })
/** W08: dias com estudo real (para a constância semanal). */
export const studiedDays = () => { const s = new Set<string>(); for (const d of Object.values(app.data)) for (const [k, x] of Object.entries(d.days)) if (x && (x.reviews || x.readings || x.outputs || x.listened || x.newCards || x.listenSec || x.drills)) s.add(k); return s }
/** W08: dias de escudo de plantão marcados. */
export const shieldDays = () => new Set([...(app.global.freeze?.shield || []), ...blockDays(agendaOf(app.global.agenda).blocked)])
/** Dia conta para a sequência com qualquer estudo, congelamento gasto ou escudo de plantão (W08). */
const activeDay = (k: string) => (app.global.freeze?.used || []).includes(k) || shieldDays().has(k) || studied(k)
export function streak(): number {
  let n = 0; const d = new Date()
  if (!activeDay(dkey(d))) d.setDate(d.getDate() - 1)
  while (activeDay(dkey(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}
/**
 * Congelamento de sequência (ideia do Duolingo): ganha 1 a cada 7 dias seguidos, guarda até 2,
 * e ele cobre sozinho um dia perdido. A sequência premia constância, não maratona.
 */
export function checkFreeze() {
  const f = app.global.freeze || (app.global.freeze = { have: 0, used: [], earned: [] })
  const y = new Date(); y.setDate(y.getDate() - 1)
  const y2 = new Date(); y2.setDate(y2.getDate() - 2)
  let changed = false
  if (!activeDay(dkey(y)) && activeDay(dkey(y2)) && f.have > 0) { f.used.push(dkey(y)); f.have--; changed = true; toast('Um congelamento cobriu o dia de ontem: sua sequência continua.') }
  const n = streak()
  if (n > 0 && n % 7 === 0) {
    const s = new Date(); if (!activeDay(dkey(s))) s.setDate(s.getDate() - 1); s.setDate(s.getDate() - n + 1)
    const key = dkey(s) + '+' + n
    if (!f.earned.includes(key)) { f.earned.push(key); f.earned = f.earned.slice(-20); if (f.have < 2) { f.have++; toast(`${n} dias seguidos: você ganhou um congelamento de sequência.`) } changed = true }
  }
  f.used = f.used.slice(-60)
  if (changed) saveGlobal()
}

// ---------- caixa de entrada para agentes (W12, docs/agent-api.md) ----------
const inboxAt: Record<string, number> = {}
/** Lê l-<lang>/inbox, aplica o que passa na validação e grava o resumo l-<lang>/agent/summary. No máximo 1×/min por idioma. */
export async function checkInbox(code: string, force = false) {
  const d = L(code)
  if (!d?.loaded || (!force && Date.now() - (inboxAt[code] || 0) < 60e3)) return
  inboxAt[code] = Date.now()
  try {
    const docs = await db.list<InboxDoc>(lp(code, 'inbox'))
    const done = processInbox(code, docs, {
      ctx: c => ({ lang: c, level: L(c).prof.level, now: Date.now(), cards: L(c).cards }),
      addCards: (cs, domain, source) => {
        const before = new Set(L(code).cards.map(c => c.id)); addCards(cs, domain, source, code)
        const made = L(code).cards.filter(c => !before.has(c.id))
        made.forEach(c => { c.needsReview = true; saveCard(c, code) })   // D-35: conteúdo de agente nasce para revisão
        return made.map(c => c.id)
      },
      saveReviewed: (cs, rs) => {
        const x = L(code), byId = new Map(cs.map(c => [c.id, c])), wasNew = x.cards.filter(c => byId.has(c.id) && (!c.state || c.state === 'new')).length
        // W01: cada revisão conversada vira evento de revisão (id derivado do rid: reprocessar não duplica)
        const cur = new Map(x.cards.map(c => [c.id, c])), ret = x.prof.retention
        for (const r of [...rs].sort((p, q) => p.at - q.at)) { const c0 = cur.get(r.card); if (!c0) continue; const c1 = schedule(c0, r.grade, r.at, { ret, w: effectiveW(L(code).prof, app.global) }); logEvent(reviewEvent(c0, c1, r.grade, r.at, ret, { id: agentEventId(r.rid), src: 'agente', meta: { via: 'inbox' } }), code); cur.set(r.card, c1) }
        x.cards = x.cards.map(c => byId.get(c.id) || c); cs.forEach(c => saveCard(c, code))
        const dy = day(code); dy.reviews += rs.length; dy.newCards += wasNew; dy.again += rs.filter(r => r.grade === 1).length; saveDay(code)
      },
      saveParams: p => { L(code).prof.fsrsParams = p; saveProf(code) },
      saveText: (id, t) => db.put(lp(code, 'library/' + id), { id, ...t, full: true, date: today(), needsReview: true }),
      saveScenario: (id, m) => db.put(lp(code, 'scn/drafts/' + id), { id, mission: m, needsReview: true, created: Date.now() }),
      write: doc => db.put(lp(code, 'inbox/' + doc.id), doc),
      notify: toast,
    }, { ret: d.prof.retention, w: effectiveW(d.prof, app.global) })
    if (done.length) bump()
    const days = Object.values(d.days).sort((a, b) => (a.id < b.id ? -1 : 1)).map(x => ({ id: x.id, reviews: x.reviews, again: x.again, minutes: Math.round(Object.values(x.sec || {}).reduce((s, n) => s + n, 0) / 60) }))
    db.put(lp(code, 'agent/summary'), buildSummary({
      lang: code, level: d.prof.level, now: Date.now(), cards: d.cards, due: queueFor(code).filter(c => c.state && c.state !== 'new').length,
      newLeft: Math.max(0, d.prof.newPerDay - day(code).newCards), gaps: d.prof.gaps, gapEx: d.prof.gapEx, interf: d.prof.interf, focus: d.prof.analysis?.focus, lexSize: d.lex.size, days,
      graph: grammarGraph(code), node: nodeOf(code),
    }), 2000)
  } catch (e) { console.warn('caixa de entrada', e) }
}
