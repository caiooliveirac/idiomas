// W19 · Fonte única do progresso (D-75). O Postgres do magalu guarda todos os documentos do app pelo mesmo
// caminho relativo do db do Artifact; cada porta guarda uma cópia local (db do Artifact ou localStorage do site)
// e troca com o servidor em rodadas: manda o que mudou aqui, recebe o que mudou lá.
//
// Transporte: no Artifact, a capacidade `mcp` chama o conector personalizado "idiomas" (ferramenta idiomas_sync,
// em https://idiomas.mnrs.com.br/mcp/<token>). No site, POST /api/sync com o token guardado neste navegador.
// A fusão por tipo de documento fica no servidor (server/syncMerge.mjs); a rodada é idempotente, então repetir
// depois de uma falha ambígua não estraga nada.
//
// Ordem numa rodada: (1) se nunca sincronizou, puxa tudo antes de mandar qualquer coisa, para que os perfis
// padrão de um aparelho novo não passem por cima do progresso de verdade; (2) semeia uma vez todos os documentos
// locais com t=0 (perdem para o servidor, exceto onde a fusão soma: cards, dias, eventos); (3) manda o que está
// sujo; (4) puxa até acabar.
//
// A parte de cima é pura (SyncEngine recebe tudo por injeção); o runtime fica em startSync.

import * as db from './store'
import { flushEvents } from './events'
import { LANGS } from './languages'

export interface Change { path: string; data: any; deleted: boolean; rev: number }
export interface SyncResp { rev: number; head: number; more: boolean; written: number; changes: Change[] }
export interface PushItem { path: string; data?: unknown; deleted?: boolean; t: number }
export interface SyncBody { device: string; since: number; push: PushItem[]; maxBytes: number }
export interface SyncState { v: 1; rev: number; dirty: Record<string, number>; seeded: boolean; last: number }

export interface SyncDeps {
  get(n: string): Promise<any | null>
  list(n: string): Promise<any[]>
  rawSet(n: string, d: unknown): Promise<unknown>
  rawDel(n: string): Promise<unknown>
  idle(): Promise<void>
  send(body: SyncBody): Promise<SyncResp>
  device: string
  /** semeia também os documentos que não se fundem (padrão: só o Artifact) */
  seedAll?: boolean
  /** teto de bytes por rodada (o MCP fica menor que o HTTP) */
  maxBytes: number
  langs?: string[]
  applied?(paths: string[]): void | Promise<void>
  saveState?(st: SyncState): void
}

export const STATE_PATH = 'sync/state'
const MAX_ITEMS = 150
/** Documentos que o servidor funde em vez de escolher um lado (server/syncMerge.mjs). */
const MERGEABLE = /^l-[a-z]{2}\/(cards|days|events)\/[^/]+$/
/** Voz escolhida (D-79) e aventura jogada têm data própria e sobem mesmo que a sync tenha sido ligada depois. */
const CHOICE = /^(?:l-[a-z]{2}\/voice|rpg\/aventura)$/

/** Coleções de cada idioma que a semeadura percorre. `meta`, `game`, `scn` e `agent` trazem os documentos soltos. */
export const LANG_COLS = ['cards', 'days', 'texts', 'listen', 'library', 'library-req', 'inbox', 'events', 'xs', 'game', 'meta', 'clips', 'frames',
  'palace', 'occl', 'scenes', 'mnemo', 'exp', 'stats', 'scn', 'scn/runs', 'scn/chars', 'scn/drafts', 'cefr/assess', 'agent']
export const GLOBAL_DOCS = ['global', 'rpg/aventura']
export const GLOBAL_COLS = ['visual/scenes']

/** O que nunca viaja: o estado da própria sincronização. */
export const skipPath = (n: string) => n === STATE_PATH || n.startsWith('sync/') || n.startsWith('local/')

export const emptyState = (): SyncState => ({ v: 1, rev: 0, dirty: {}, seeded: false, last: 0 })

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

export class SyncEngine {
  st: SyncState
  private running: Promise<void> | null = null
  /** caminhos que o servidor já mandou nesta sessão: a semeadura não os reenvia */
  private pulled = new Set<string>()
  constructor(private d: SyncDeps, st?: SyncState | null) {
    this.st = st && st.v === 1 ? { ...emptyState(), ...st, dirty: { ...(st.dirty || {}) } } : emptyState()
  }

  get pending() { return Object.keys(this.st.dirty).length }

  mark(n: string, t: number) {
    if (skipPath(n)) return
    this.st.dirty[n] = Math.max(t, this.st.dirty[n] || 0)
    this.d.saveState?.(this.st)
  }

  /** Uma rodada completa. Chamadas sobrepostas esperam a mesma rodada. */
  round(opts: { pullOnly?: boolean } = {}): Promise<void> {
    if (this.running) return this.running
    this.running = this.run(opts).finally(() => { this.running = null })
    return this.running
  }

  private async run({ pullOnly = false }) {
    await this.d.idle()
    if (!this.st.seeded) {
      // Antes do primeiro puxão, o que se soma (cards, dias, eventos) fica marcado com a versão local: o puxão
      // pula caminho marcado, e o envio funde no servidor em vez de o servidor apagar o estudo deste aparelho.
      // O resto (perfil, global…) entra com t=0 e perde para o servidor, o que protege de perfil padrão.
      const all = await this.seedPaths()
      for (const p of all) if (MERGEABLE.test(p) && !(p in this.st.dirty)) this.st.dirty[p] = 0
      for (const p of all) if (CHOICE.test(p) && !(p in this.st.dirty)) {
        const d = await this.d.get(p).catch(() => null) as { t?: unknown } | null
        this.st.dirty[p] = typeof d?.t === 'number' && Number.isFinite(d.t) ? d.t : 0
      }
      this.d.saveState?.(this.st)
      await this.pull()
      if (pullOnly) return
      // Perfil, global e o resto só são semeados pelo Artifact, que foi a autoridade até a D-75. Um navegador
      // ligado antes dele mandaria os padrões (A0, idioma atual) e eles passariam por cima do perfil real
      // quando o Artifact puxasse pela primeira vez. Mudança feita de verdade no site sobe normalmente.
      if (this.d.seedAll ?? this.d.device === 'artifact') for (const p of all) if (!(p in this.st.dirty) && !(this.pulled.has(p))) this.st.dirty[p] = 0
      this.st.seeded = true
      this.d.saveState?.(this.st)
    } else if (pullOnly) {
      await this.pull()
      return
    }
    await this.push()
    await this.pull()
  }

  private async seedPaths(): Promise<string[]> {
    const out: string[] = []
    const lists = async (col: string) => { try { for (const x of await this.d.list(col)) if (x?.id) out.push(`${col}/${x.id}`) } catch { /* coleção ausente */ } }
    for (const n of GLOBAL_DOCS) if (await this.d.get(n).catch(() => null)) out.push(n)
    for (const c of GLOBAL_COLS) await lists(c)
    for (const code of this.d.langs || LANGS.map(l => l.code)) {
      const base = `l-${code}`
      if (!(await this.d.get(base).catch(() => null))) continue   // idioma nunca aberto aqui
      out.push(base)
      if (await this.d.get(`${base}/voice`).catch(() => null)) out.push(`${base}/voice`)
      for (const c of LANG_COLS) await lists(`${base}/${c}`)
    }
    return [...new Set(out)].filter(p => !skipPath(p))
  }

  private async push() {
    for (;;) {
      await this.d.idle()
      const entries = Object.entries(this.st.dirty).sort((a, b) => a[1] - b[1])
      if (!entries.length) return
      const push: PushItem[] = []
      const sent: Record<string, number> = {}
      let size = 0
      for (const [path, t] of entries) {
        if (push.length >= MAX_ITEMS) break
        const data = await this.d.get(path)
        // O dia jogado e a saudação podem tocar o save sem uma decisão do jogador.
        // A versão vencedora da carteira usa a data da última ação explícita.
        const at = path === 'rpg/aventura' && Number.isFinite(data?.t) ? data.t : t
        const item: PushItem = data == null ? { path, deleted: true, t } : { path, data, t: at }
        const n = JSON.stringify(item).length
        if (push.length && size + n > this.d.maxBytes * 0.8) break
        push.push(item); sent[path] = t; size += n
      }
      const r = await this.d.send({ device: this.d.device, since: this.st.rev, push, maxBytes: this.d.maxBytes })
      for (const [p, t] of Object.entries(sent)) if (this.st.dirty[p] === t) delete this.st.dirty[p]
      await this.apply(r)
    }
  }

  private async pull() {
    for (let i = 0; i < 500; i++) {
      const r = await this.d.send({ device: this.d.device, since: this.st.rev, push: [], maxBytes: this.d.maxBytes })
      await this.apply(r)
      if (!r.more || r.rev <= 0) return
    }
  }

  private async apply(r: SyncResp) {
    const touched: string[] = []
    for (const c of r.changes || []) {
      if (skipPath(c.path) || c.path in this.st.dirty) continue   // mudou aqui de novo: a próxima rodada manda
      this.pulled.add(c.path)
      const cur = await this.d.get(c.path)
      if (c.deleted) { if (cur != null) { await this.d.rawDel(c.path); touched.push(c.path) } continue }
      if (sameJson(cur, c.data)) continue
      await this.d.rawSet(c.path, c.data); touched.push(c.path)
    }
    if (typeof r.rev === 'number' && r.rev > this.st.rev) this.st.rev = r.rev
    this.st.last = Date.now()
    this.d.saveState?.(this.st)
    if (touched.length) { await this.d.idle(); await this.d.applied?.(touched) }
  }
}

// ---------- runtime ----------

const C: any = (globalThis as any).claude
export const CONNECTOR = 'idiomas'
const TOKEN_KEY = 'idiomas:sync-token'
const DEV_KEY = 'idiomas:device'

export type SyncMode = 'off' | 'artifact' | 'web'
export const syncStatus: { mode: SyncMode; why: string; busy: boolean; last: number; pending: number; err: string; code: string; rev: number } =
  { mode: 'off', why: '', busy: false, last: 0, pending: 0, err: '', code: '', rev: 0 }
const subs = new Set<() => void>()
export const onSyncStatus = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const emit = () => subs.forEach(f => f())

let engine: SyncEngine | null = null
let timer: ReturnType<typeof setTimeout> | null = null
let saveTimer: ReturnType<typeof setTimeout> | null = null
let watching = false
let suspended = false

export async function persistSyncState() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = null
  if (engine) await db.setNow(STATE_PATH, engine.st).catch(() => {})
}

function watchConnection() {
  if (watching || typeof window === 'undefined') return
  watching = true
  suspended = document.visibilityState === 'hidden'
  const resume = async () => {
    suspended = document.visibilityState === 'hidden'
    await flushEvents().catch(() => {})
    later(500)
  }
  window.addEventListener('online', resume)
  window.addEventListener('pageshow', event => { if (event.persisted) void resume() })
  const suspend = () => {
    suspended = true
    void persistSyncState()
  }
  window.addEventListener('pagehide', suspend)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') suspend()
    else if (document.visibilityState === 'visible') void resume()
  })
  setInterval(() => { if (document.visibilityState === 'visible') void go() }, 90_000)
}

export const getToken = () => { try { return localStorage.getItem(TOKEN_KEY) || '' } catch { return '' } }
export function setToken(t: string) { try { if (t) localStorage.setItem(TOKEN_KEY, t.trim()); else localStorage.removeItem(TOKEN_KEY) } catch { /* sem storage */ } }

function webDevice() {
  try {
    let d = localStorage.getItem(DEV_KEY)
    if (!d) { d = 'web-' + Math.random().toString(36).slice(2, 10); localStorage.setItem(DEV_KEY, d) }
    return d
  } catch { return 'web' }
}

const payloadOf = (r: any) => {
  if (r?.payload && typeof r.payload === 'object') return r.payload
  const txt = typeof r?.payload === 'string' ? r.payload : (r?.content || []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
  return JSON.parse(txt)
}

async function transport(): Promise<{ mode: SyncMode; why: string; send?: (b: SyncBody) => Promise<SyncResp>; device: string; maxBytes: number }> {
  if (db.S.mode === 'db') {
    // oxlint-disable-next-line react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React
    const m = C?.use ? await C.use('mcp').catch(() => null) : null
    if (!m) return { mode: 'off', why: 'Este Artifact não tem a capacidade mcp ou você não permitiu.', device: 'artifact', maxBytes: 0 }
    return {
      mode: 'artifact', why: '', device: 'artifact', maxBytes: 256 * 1024,
      send: async b => payloadOf(await m.callTool(CONNECTOR, 'idiomas_sync', b)),
    }
  }
  const token = getToken()
  if (!token) return { mode: 'off', why: 'Cole o token deste aparelho para sincronizar.', device: webDevice(), maxBytes: 0 }
  return {
    mode: 'web', why: '', device: webDevice(), maxBytes: 1024 * 1024,
    send: async b => {
      const r = await fetch('/api/sync', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: JSON.stringify(b) }).catch(error => {
        if (error instanceof TypeError && navigator.onLine === true) throw { code: 'login' }
        throw error
      })
      if (r.redirected || (r.ok && r.headers.get('content-type')?.startsWith('text/html'))) throw { code: 'login' }
      if (!r.ok) throw { code: r.status === 401 ? 'token' : r.status === 503 ? 'sync_off' : 'http_' + r.status }
      return r.json()
    },
  }
}

const errText = (e: any) => {
  const c = e?.code || ''
  if (c === 'server_not_connected') return `Falta o conector "${CONNECTOR}" no claude.ai (Configurações › Conectores).`
  if (c === 'needs_reauth') return `Reconecte o conector "${CONNECTOR}" no claude.ai.`
  if (c === 'not_granted' || c === 'approval_required') return 'O acesso ao conector não foi permitido nesta página.'
  if (c === 'login') return 'Sessão do site expirou: toque para entrar.'
  if (c === 'token') return 'Token recusado pelo servidor.'
  if (c === 'sync_off') return 'A sincronização está desligada no servidor.'
  if (c === 'tool_error') return 'O servidor recusou: ' + (e?.message || '')
  return 'Sem conexão com o servidor agora; tento de novo depois.'
}

async function go(opts: { pullOnly?: boolean } = {}) {
  const current = engine
  if (!current) return
  syncStatus.busy = true; emit()
  try { await current.round(opts); syncStatus.err = ''; syncStatus.code = '' }
  catch (e) { syncStatus.err = errText(e); syncStatus.code = e?.code || ''; console.warn('sync', e) }
  finally {
    syncStatus.busy = false; syncStatus.last = current.st.last; syncStatus.pending = current.pending; syncStatus.rev = current.st.rev; emit()
  }
}

export const syncNow = () => go()

function later(ms = 4000) {
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => { timer = null; go() }, ms)
}

/**
 * Liga a sincronização. Chame depois de initStore e antes de carregar os idiomas: a primeira rodada só puxa
 * (com teto de tempo), e o resto corre em segundo plano. `onApplied` recebe os caminhos que vieram do servidor.
 */
export async function startSync(onApplied: (paths: string[]) => void | Promise<void>, bootMs = 10000) {
  watchConnection()
  await persistSyncState()
  const t = await transport()
  syncStatus.mode = t.mode; syncStatus.why = t.why; emit()
  if (!t.send) { engine = null; return }
  const st = await db.get<SyncState>(STATE_PATH).catch(() => null)
  let ready = false
  engine = new SyncEngine({
    get: n => db.get(n), list: n => db.list(n), rawSet: db.rawSet, rawDel: db.rawDel, idle: db.idle,
    send: t.send, device: t.device, maxBytes: t.maxBytes,
    applied: p => (ready ? onApplied(p) : undefined),
    saveState: s => {
      syncStatus.pending = Object.keys(s.dirty).length
      if (suspended) {
        void persistSyncState()
        return
      }
      if (saveTimer) clearTimeout(saveTimer)
      saveTimer = setTimeout(persistSyncState, 800)
    },
  }, st)
  db.setWriteHook(n => { if (!skipPath(n)) { engine?.mark(n, Date.now()); later() } })
  await db.withTimeout(go({ pullOnly: true }), bootMs).catch(() => { /* segue com a cópia local */ })
  ready = true
  later(1500)
}

/** Troca o token do site e religa. */
export async function connectWeb(token: string, onApplied: (paths: string[]) => void | Promise<void>) {
  setToken(token)
  db.setWriteHook(null)
  await startSync(onApplied)
  await syncNow()
}
