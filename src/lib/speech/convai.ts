// D-93: conversa por voz (ou texto) com um NPC âncora pelos agentes da ElevenLabs. Só no site:
// o servidor guarda a chave e entrega uma URL assinada; o Artifact não alcança o servidor e fica com a fala pronta.
// O NPC conversa; o jogo continua mandando em item, euro e XP (D-84, D-91).
import { speakHere } from '../corpus/client'

export type TalkRole = 'npc' | 'me'
export interface TalkLine { id: number; role: TalkRole; text: string; pt?: string; help?: boolean }
export type TalkPhase = 'connecting' | 'listening' | 'speaking' | 'ended' | 'error'
export interface TalkStatus { on: boolean; why?: string; left?: number; sessionSec?: number; npcs?: Record<string, string[]> }
export interface TalkHandlers {
  line: (l: TalkLine) => void
  /** Legenda em português da última fala do NPC (até A2, quando o agente manda). */
  pt: (text: string) => void
  phase: (p: TalkPhase, why?: string) => void
}
export interface Talk {
  text: boolean
  maxSec: number
  npcName: string
  /** Fala do jogador por texto (no modo voz também vale: é o "digitar" do fallback). */
  say: (text: string, help?: boolean) => void
  /** Corta o NPC no meio da fala (a voz já corta sozinha quando o jogador fala). */
  hush: () => void
  mute: (on: boolean) => void
  end: () => Promise<void>
}

let status: Promise<TalkStatus> | null = null
/** Pergunta uma vez se a conversa está ligada e com quais NPCs. */
export function talkStatus(force = false): Promise<TalkStatus> {
  if (!speakHere()) return Promise.resolve({ on: false, why: 'só no site' })
  if (force) status = null
  status ||= fetch('/api/convai/status', { credentials: 'same-origin' })
    .then(r => (r.ok ? r.json() : { on: false, why: `servidor ${r.status}` }))
    .catch(() => ({ on: false, why: 'sem rede' }))
  return status
}
export const canTalk = (s: TalkStatus | null, lang: string, npc: string) => !!s?.on && !!s.npcs?.[lang]?.includes(npc)

/** Frases que o jogador toca para dizer quando trava (contam como ajuda). */
export const HELP_PHRASES: Record<string, { de: string; pt: string }[]> = {
  de: [
    { de: 'Wie bitte? Langsamer, bitte.', pt: 'Como? Mais devagar, por favor.' },
    { de: 'Das verstehe ich nicht. Einfacher, bitte.', pt: 'Não entendi. Mais simples, por favor.' },
    { de: 'Was heißt das?', pt: 'O que significa isso?' },
    { de: 'Können Sie das zeigen?', pt: 'Pode me mostrar?' },
  ],
  fr: [
    { de: "Pardon ? Plus lentement, s'il vous plaît.", pt: 'Como? Mais devagar, por favor.' },
    { de: 'Je ne comprends pas. Plus simple, svp.', pt: 'Não entendi. Mais simples, por favor.' },
    { de: 'Ça veut dire quoi ?', pt: 'O que significa isso?' },
    { de: 'Vous pouvez me montrer ?', pt: 'Pode me mostrar?' },
  ],
}

const TAGS = /\[[^\]]{1,24}\]\s*/g
export const plain = (t: string) => t.replace(TAGS, '').replace(/\s+/g, ' ').trim()

export async function startTalk(o: { lang: string; npc: string; level?: string; ctx?: { cena?: string; missao?: string }; text: boolean }, on: TalkHandlers): Promise<Talk> {
  on.phase('connecting')
  const r = await fetch('/api/convai/start', {
    method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ lang: o.lang, npc: o.npc, level: o.level, ctx: o.ctx, text: o.text }),
  })
  const s = await r.json().catch(() => ({}))
  if (!r.ok) { status = null; throw new Error(s.error || `servidor ${r.status}`) }

  // o SDK vem do site (scripts/vendor.mjs), fora do bundle: só quem conversa baixa
  const sdk = '/vendor/elevenlabs.js'
  const { Conversation } = await import(/* @vite-ignore */ sdk) as typeof import('@elevenlabs/client')
  let n = 0, ended = false
  let sent: { text: string; at: number } | null = null
  const close = async () => {
    if (ended) return
    ended = true
    await fetch('/api/convai/end', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sid: s.sid, conversationId: conv?.getId?.() }), keepalive: true }).catch(() => { /* o servidor acerta sozinho */ })
    status = null
  }
  let conv: any = null
  conv = await Conversation.startSession({
    signedUrl: s.signedUrl,
    connectionType: 'websocket',
    textOnly: o.text,
    overrides: s.overrides,
    dynamicVariables: s.dynamicVariables,
    clientTools: { legenda: ({ pt }: { pt?: string }) => { if (pt) on.pt(String(pt)) } },
    onMessage: ({ message, role }: { message: string; role: 'user' | 'agent' }) => {
      const text = plain(message)
      // o que o jogador digitou já está na tela; se o servidor ecoar, não repete
      if (role === 'user' && sent && sent.text === text && Date.now() - sent.at < 8000) { sent = null; return }
      if (text) on.line({ id: ++n, role: role === 'agent' ? 'npc' : 'me', text })
    },
    onModeChange: ({ mode }: { mode: 'speaking' | 'listening' }) => {
      if (mode === 'listening') void conv?.setVolume?.({ volume: 1 })
      on.phase(mode)
    },
    onDisconnect: () => { on.phase('ended'); void close() },
    onError: (m: string) => on.phase('error', m),
  } as any)
  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { void close() }, { once: true })

  return {
    text: o.text, maxSec: s.maxSec, npcName: s.npc?.nome ?? '',
    say: (text, help) => {
      const t = text.trim()
      if (!t || ended) return
      on.line({ id: ++n, role: 'me', text: t, help })
      sent = { text: t, at: Date.now() }
      conv?.sendUserMessage(t)
    },
    hush: () => { void conv?.setVolume?.({ volume: 0 }); conv?.sendUserActivity?.() },
    mute: (m) => conv?.setMicMuted?.(m),
    end: async () => { try { await conv?.endSession() } catch { /* já caiu */ } await close() },
  }
}
