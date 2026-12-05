// Cache de preparação e quota do narrador. A instância é a unidade de identidade,
// não a família nem um pool compartilhado de vocabulário de outros jogadores.
// O worker nunca grava o documento de gameplay (corrida com aceitar/jogar/sync).
import * as db from '../../store'
import { caps, onCaps } from '../../claude'
import { iso } from '../calendar'
import { dataValida } from './contexto'
import { cleanInstancia } from './clean'
import { aplicarNarrativa, entradaNarrador, narrar, type Narrativa } from './narrador'
import type { EstadoDiretor, Instancia } from './types'

export const MAX_CHAMADAS_DIA = 3
export const ORCAMENTO_NARRADOR = 'rpg/diretor/narrador-orcamento'
export const cachePath = (i: Instancia) => `rpg/diretor/narrativas/${i.id}`
const docPath = (i: Instancia) => `rpg/diretor/${i.momento.dia.slice(0, 7)}/${i.id}`

interface Cache { v: 1; chave: string; estado: 'tentado' | 'aprovado' | 'bolso'; narrativa?: Narrativa }
interface Orcamento { v: 1; dia: string; chamadas: number }

/** A primeira passagem/ajuda, recusa, abandono ou fim congela o texto de bolso.
 * Um rascunho tardio nunca muda uma cena já jogada, nem os recibos. */
export const podeNarrar = (i: Instancia) => i.texto !== 'narrador' &&
  (i.estado === 'oferecida' || i.estado === 'aceita') &&
  !i.historico.some(h => ['passo', 'ajuda', 'restaurar', 'abandonar', 'recusar', 'expiracao'].includes(h.marco)) &&
  !Object.values(i.run.ajuda || {}).some(n => n > 0)

/** Selo de todo o input (seed, versão, língua, CEFR, vocabulário, fontes e
 * roteiro). Não é uma autorização: a saída passa pelo gate novamente no load. */
function canonico(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(canonico)
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => [k, canonico(v)]))
  return x
}

export async function chaveNarrativa(i: Instancia): Promise<string | null> {
  try {
    const entrada = entradaNarrador(i)
    if (!entrada || !globalThis.crypto?.subtle) return null
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(canonico(entrada))))
    return [...new Uint8Array(bytes)].map(n => n.toString(16).padStart(2, '0')).join('')
  } catch { return null }
}

export async function aplicarCache(i: Instancia): Promise<Instancia> {
  if (!podeNarrar(i)) return i
  try {
    const cache = await db.get<Cache>(cachePath(i))
    if (cache?.v !== 1 || cache.estado !== 'aprovado' || !cache.chave || cache.chave !== await chaveNarrativa(i)) return i
    const narrada = aplicarNarrativa(i, cache.narrativa)
    return narrada.texto === 'narrador' ? narrada : i
  } catch { return i }
}

// Reserva serial local + Web Locks entre abas do mesmo aparelho (quando disponível).
// A mesma limitação LWW do RPG vale entre aparelhos offline simultâneos.
let reservas: Promise<unknown> = Promise.resolve()
function comReserva<T>(fn: () => Promise<T>): Promise<T> {
  const p = reservas.then(() => typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request('idiomas-diretor-narrador', fn) : fn())
  reservas = p.then(() => {}, () => {})
  return p
}

async function reservar(i: Instancia, chave: string): Promise<boolean> {
  return comReserva(async () => {
    if (!caps.ai) return false
    const cache = await db.get<Cache>(cachePath(i))
    // Inclusive tentativa interrompida: não gastar de novo em reload/retry.
    if (cache?.v === 1 && cache.chave === chave) return false
    const dia = iso(new Date()), o = await db.get<Orcamento>(ORCAMENTO_NARRADOR)
    if (o && (o.v !== 1 || !dataValida(o.dia) || !Number.isSafeInteger(o.chamadas) || o.chamadas < 0 || o.dia > dia)) return false
    const n = o?.dia === dia ? o.chamadas : 0
    if (n >= MAX_CHAMADAS_DIA) return false
    // Contabiliza antes de chamar, inclusive JSON inválido, timeout ou permissão negada.
    // Falha de escrita impede a chamada. setNow não engole quota/storage indisponível.
    await db.setNow(ORCAMENTO_NARRADOR, { v: 1, dia, chamadas: n + 1 } satisfies Orcamento)
    await db.setNow(cachePath(i), { v: 1, chave, estado: 'tentado' } satisfies Cache)
    return true
  })
}

/** Sob demanda e em lote usam a MESMA reserva. Não segura gravacoes nem o DOM.
 * Relê a instância, pois ela pode ter sido aceita, recusada ou avançada na espera. */
export async function enriquecerSobDemanda(i: Instancia): Promise<void> {
  try {
    if (!caps.ai || !podeNarrar(i)) return
    const atual = cleanInstancia(await db.get(docPath(i)))
    if (!atual || !podeNarrar(atual) || !atual.pedagogia ||
      (atual.estado === 'oferecida' && atual.venceOferta <= iso(new Date()))) return
    const chave = await chaveNarrativa(atual)
    if (!chave || !await reservar(atual, chave)) return
    const dono = db.S.uid
    const narrativa = await narrar(atual)
    if (dono !== db.S.uid) return
    const cache = await db.get<Cache>(cachePath(atual))
    if (cache?.chave !== chave || cache.estado !== 'tentado') return
    await db.setNow(cachePath(atual), narrativa
      ? { v: 1, chave, estado: 'aprovado', narrativa } satisfies Cache
      : { v: 1, chave, estado: 'bolso' } satisfies Cache)
  } catch { /* narrador opcional; não há erro de jogo */ }
}

export async function preGerarLote(w: EstadoDiretor): Promise<void> {
  if (!caps.ai) return
  // Apenas ofertas reais já decididas no dia + aceitas ainda não iniciadas.
  // Não adivinha a escolha de amanhã nem cria sete dias de ofertas ausentes.
  const lote = w.instancias.filter(podeNarrar).sort((a, b) => Number(b.estado === 'aceita') - Number(a.estado === 'aceita') || a.id.localeCompare(b.id))
  for (const i of lote) {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') break
    await enriquecerSobDemanda(i)
  }
}

// Gatilho do adaptador: aceitações têm prioridade, ofertas são preparadas no idle.
// Não há timer periódico ou chamada enquanto o app está fechado. onCaps cobre
// abertura em que o Artifact ainda estava negociando a permissão de sample.
let proximo: EstadoDiretor | null = null
let agendado = false
let rodando = false
let ligado = false
function agendarIdle() {
  if (!proximo || agendado || rodando || !caps.ai || document.visibilityState === 'hidden') return
  agendado = true
  const run = () => {
    agendado = false
    if (!proximo || !caps.ai || document.visibilityState === 'hidden') return
    const w = proximo
    proximo = null
    rodando = true
    void preGerarLote(w).finally(() => { rodando = false; agendarIdle() })
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(run)
  else setTimeout(run, 750)
}
export function agendarNarrador(w: EstadoDiretor, aceitasAgora: Instancia[] = []) {
  if (typeof document === 'undefined' || typeof window === 'undefined') return
  if (!ligado) {
    ligado = true
    onCaps(agendarIdle)
    document.addEventListener('visibilitychange', agendarIdle)
  }
  const candidatas = w.instancias.filter(podeNarrar)
  proximo = candidatas.length ? { ...w, instancias: candidatas } : null
  if (caps.ai && document.visibilityState !== 'hidden') {
    // Se o lote ainda não chegou nesta oferta, o aceite inicia a preparação já.
    // Reserva e chave evitam disputa/duplicação com a fila idle.
    for (const i of aceitasAgora) void enriquecerSobDemanda(i)
  }
  agendarIdle()
}
