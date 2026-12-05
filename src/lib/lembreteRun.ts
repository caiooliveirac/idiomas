// W22 (D-88) · Lembrete de estudo, lado da página: preferência no aparelho, agenda para o service worker,
// timer com o app aberto e registro do periodicsync. A permissão só é pedida em `ativar()`, que o painel chama no toque.
import { app } from '../state'
import { byCode } from './languages'
import {
  AGENDA_PATH, PREFS_KEY, PREFS_PATH, PREFS_PADRAO, RECONFERIR_MS, SYNC_TAG, adotarUltimoSw, atrasado, deveNotificar, diaLocal, fundirPrefs, horaValida, lerPrefs, montarAgenda,
  msAteProximo, notificacao, vencidos, type Agenda, type Prefs, type Vencidos,
} from './lembrete'
import { META_CACHE } from '../sw/policy'

export interface Suporte {
  /** dá para mostrar notificação neste contexto (site com service worker) */
  notif: boolean
  ios: boolean
  instalado: boolean
  /** o navegador tem periodicsync (Chromium) */
  periodic: boolean
  artifact: boolean
}

export const lembrete: { prefs: Prefs; permissao: string; fundo: boolean; suporte: Suporte } = {
  prefs: { ...PREFS_PADRAO }, permissao: 'default', fundo: false,
  suporte: { notif: false, ios: false, instalado: false, periodic: false, artifact: false },
}
const subs = new Set<() => void>()
export const onLembrete = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
const emit = () => subs.forEach(f => f())

export const nomeIdioma = (code: string) => byCode(code).pt.toLowerCase()

function detectar(): Suporte {
  const nav: any = typeof navigator === 'undefined' ? {} : navigator
  const artifact = 'claude' in globalThis || (typeof window !== 'undefined' && '__IDIOMAS_KIT' in window)
  const ua = String(nav.userAgent || '')
  let instalado = false
  try { instalado = !!nav.standalone || matchMedia('(display-mode: standalone)').matches } catch { /* sem matchMedia */ }
  return {
    notif: !artifact && typeof Notification !== 'undefined' && 'serviceWorker' in nav && typeof caches !== 'undefined',
    ios: /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1),
    instalado, periodic: typeof window !== 'undefined' && 'PeriodicSyncManager' in window, artifact,
  }
}

const permissaoAgora = () => { try { return lembrete.suporte.notif ? Notification.permission : 'default' } catch { return 'default' } }
async function registro() {
  try { return lembrete.suporte.notif ? await navigator.serviceWorker.getRegistration() : undefined } catch { return undefined }
}
async function meta(path: string, json?: unknown): Promise<unknown> {
  try {
    if (typeof caches === 'undefined' || lembrete.suporte.artifact) return null
    const cache = await caches.open(META_CACHE)
    if (json !== undefined) { await cache.put(path, Response.json(json)); return json }
    const hit = await cache.match(path)
    return hit ? await hit.json() : null
  } catch { return null }
}

/** Traz o que outra aba gravou (ligar/desligar, hora, dia do aviso). Devolve se algo mudou. */
function adotar() {
  let raw: string | null = null
  try { raw = localStorage.getItem(PREFS_KEY) } catch { /* sem storage */ }
  if (!raw) return false
  let disco: Prefs
  try { disco = lerPrefs(JSON.parse(raw)) } catch { return false }
  const p = fundirPrefs(lembrete.prefs, disco), a = lembrete.prefs
  if (p.on === a.on && p.hora === a.hora && p.ultimo === a.ultimo) return false
  lembrete.prefs = p
  return true
}

function salvar(patch: Partial<Prefs>) {
  // parte do que está gravado: uma aba com estado velho não religa o lembrete que outra desligou
  adotar()
  lembrete.prefs = { ...lembrete.prefs, ...patch }
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(lembrete.prefs)) } catch { /* sem storage */ }
  void meta(PREFS_PATH, lembrete.prefs)
  emit()
}

/** Idiomas estudados (fora os "depois") já abertos na memória. */
export function agendaAgora(agora = Date.now()): Agenda {
  const cards: Record<string, { state?: string; due?: number }[]> = {}
  for (const [code, d] of Object.entries(app.data)) {
    if (app.global.langs[code]?.status !== 'later' && d?.loaded) cards[code] = d.cards
  }
  return montarAgenda(cards, agora)
}
export const vencidosAgora = (agora = Date.now()): Vencidos => vencidos(agendaAgora(agora), agora)

export async function gravarAgenda() {
  if (!lembrete.prefs.on || !app.ready) return
  await meta(AGENDA_PATH, agendaAgora())
}
let pend: ReturnType<typeof setTimeout> | null = null
/** Depois de cada revisão: grava a agenda com 5 s de atraso, sem empilhar. */
export function agendarGravacao() {
  if (!lembrete.prefs.on || pend) return
  pend = setTimeout(() => { pend = null; void gravarAgenda() }, 5000)
}

/** O SW pode ter notificado com o app fechado: o dia dele vale se for mais novo e para a mesma hora. */
async function trazerUltimo() {
  if (adotar()) emit()
  const sw = lerPrefs(await meta(PREFS_PATH))
  const ultimo = adotarUltimoSw(lembrete.prefs, sw)
  if (ultimo !== lembrete.prefs.ultimo) salvar({ ultimo })
}

let timer: ReturnType<typeof setTimeout> | null = null
let conferindo = false
/** Arma a próxima conferência. Se a hora de hoje já passou sem aviso (app aberto ou de volta à frente depois da hora),
 *  confere já; `depois` é a rearmação logo após uma conferência, que espera RECONFERIR_MS em vez de repetir na hora. */
function armar(depois = false) {
  if (timer) clearTimeout(timer)
  timer = null
  if (!lembrete.prefs.on || lembrete.permissao !== 'granted') return
  // uma conferência em curso rearma sozinha ao terminar: não empilhar outra
  if (conferindo) return
  const agora = Date.now()
  const ms = atrasado(lembrete.prefs, agora) ? (depois ? RECONFERIR_MS : 0) : msAteProximo(lembrete.prefs, agora) + 500
  timer = setTimeout(async () => {
    conferindo = true
    try { await conferir() } catch { /* tenta de novo na próxima */ } finally { conferindo = false }
    armar(true)
  }, Math.min(ms, 2 ** 31 - 1))
}

/** Hora marcada com a página aberta: notifica se houver revisão vencida e o dia ainda não teve aviso. */
export async function conferir(agora = Date.now()) {
  // o registro vem antes: entre ler a preferência (que outra aba pode ter mudado) e decidir não há espera
  const reg = await registro()
  await trazerUltimo()
  adotar()
  lembrete.permissao = permissaoAgora()
  const d = deveNotificar(lembrete.prefs, agendaAgora(agora), agora, lembrete.permissao)
  if (!d.notificar) return d.motivo
  if (!reg) return 'sem-sw' as const
  const n = notificacao(d.vencidos, nomeIdioma)
  await reg.showNotification(n.title, n.options)
  salvar({ ultimo: diaLocal(agora) })
  return d.motivo
}

async function fundo(on: boolean) {
  lembrete.fundo = false
  try {
    const ps = ((await registro()) as any)?.periodicSync
    if (!ps) return
    if (!on) { await ps.unregister(SYNC_TAG); return }
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' as PermissionName })
    if (st.state !== 'granted') return
    await ps.register(SYNC_TAG, { minInterval: 60 * 60_000 })
    lembrete.fundo = true
  } catch { /* o navegador decide: só o app instalado ganha periodicsync */ }
  finally { emit() }
}

/** Só pelo toque do aluno em "Ativar lembrete": é aqui que o navegador mostra o pedido de permissão. */
export async function ativar(): Promise<'ok' | 'negada' | 'indisponivel'> {
  if (!lembrete.suporte.notif || !(await registro())) return 'indisponivel'
  let p = permissaoAgora()
  if (p === 'default') { try { p = await Notification.requestPermission() } catch { p = 'denied' } }
  lembrete.permissao = p
  if (p !== 'granted') { emit(); return 'negada' }
  salvar({ on: true })
  await gravarAgenda()
  await fundo(true)
  armar()
  return 'ok'
}

export function desligar() {
  salvar({ on: false })
  armar()
  void fundo(false)
}

export function mudarHora(hora: string) {
  if (!horaValida(hora)) return
  // hora nova vale já hoje, mesmo que o dia tenha tido aviso na hora antiga
  salvar({ hora, ultimo: '' })
  armar()
}

/** Notificação de teste, pedida pelo aluno. Não conta como o aviso do dia. */
export async function testar() {
  const reg = await registro()
  if (!reg || permissaoAgora() !== 'granted') return false
  const v = vencidosAgora()
  const n = notificacao(v, nomeIdioma)
  await reg.showNotification(n.title, { ...n.options, body: v.total ? n.options.body : 'Teste do lembrete. Sem revisão vencida agora: neste caso eu fico calado.' })
  return true
}

let started = false
/** Chamado uma vez pelo App. `abrir` leva o aluno para "Estudar agora" quando ele toca na notificação com o app aberto. */
export function iniciarLembrete(abrir: () => void) {
  if (started || typeof window === 'undefined') return
  started = true
  lembrete.suporte = detectar()
  try { lembrete.prefs = lerPrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || 'null')) } catch { /* sem storage */ }
  lembrete.permissao = permissaoAgora()
  emit()
  if (!lembrete.suporte.notif) return
  try {
    navigator.serviceWorker.addEventListener('message', event => { if (event.data?.type === 'lembrete-abrir') abrir() })
    // outra aba ligou, desligou ou mudou a hora: esta aba acompanha na hora, sem esperar o próximo timer
    window.addEventListener('storage', event => {
      if (event.key !== null && event.key !== PREFS_KEY) return
      if (!adotar()) return
      if (!lembrete.prefs.on) lembrete.fundo = false
      armar()
      emit()
    })
    const sair = () => { void gravarAgenda() }
    window.addEventListener('pagehide', sair)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { sair(); return }
      lembrete.permissao = permissaoAgora()
      void trazerUltimo().then(() => armar())
      emit()
    })
  } catch { /* sem service worker neste contexto */ }
  if (!lembrete.prefs.on) return
  void trazerUltimo().then(() => { armar(); return fundo(lembrete.permissao === 'granted') })
}
