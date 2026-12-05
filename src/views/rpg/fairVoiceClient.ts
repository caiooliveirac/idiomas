import type { FallbackReason } from './fairRuntime'

export const VOICE_PATH = '/api/feira/voz'
export const RECORD_MS = 12000
export type VoiceStatus = { on: true } | { on: false; reason: Exclude<FallbackReason, 'texto'>; message: string }
type Capabilities = { site: boolean; microphone: boolean; decoder: boolean; token: string | null }

const messages: Record<Exclude<FallbackReason, 'texto'>, string> = {
  'sem-microfone': 'Microfone indisponível. Você pode escrever.',
  'sem-voz': 'Transcrição indisponível. Converse por texto.',
  'sem-sessao': 'Para usar o microfone, conecte este aparelho à sincronização. A conversa por texto já está disponível.',
  '401': 'A voz está indisponível para esta sessão. Converse por texto.',
  '429': 'O limite de voz foi atingido. Você pode escrever.',
  timeout: 'A voz demorou demais. Você pode escrever.',
  transcricao: 'Não consegui transcrever a fala. Você pode escrever.',
}

export class FairVoiceUnavailable extends Error {
  constructor(readonly reason: Exclude<FallbackReason, 'texto'>) { super(messages[reason]) }
}

const reasonForHttp = (status: number) => status === 401 ? '401' : status === 429 ? '429' : 'sem-voz'
const unavailable = (reason: Exclude<FallbackReason, 'texto'>): VoiceStatus => ({ on: false, reason, message: messages[reason] })

export async function fairVoiceStatus(c: Capabilities, signal: AbortSignal, fetchImpl = fetch): Promise<VoiceStatus> {
  if (!c.microphone) return unavailable('sem-microfone')
  if (!c.site || !c.decoder) return unavailable('sem-voz')
  if (!c.token) return unavailable('sem-sessao')
  const ac = new AbortController()
  const abort = () => ac.abort()
  signal.addEventListener('abort', abort, { once: true })
  if (signal.aborted) abort()
  const timeout = setTimeout(abort, 5000)
  try {
    const r = await fetchImpl(VOICE_PATH + '/status', { headers: { authorization: 'Bearer ' + c.token }, credentials: 'same-origin', signal: ac.signal, redirect: 'error' })
    if (!r.ok) return unavailable(reasonForHttp(r.status))
    const v = await r.json()
    return v?.on === true ? { on: true } : unavailable('sem-voz')
  } catch {
    return unavailable(ac.signal.aborted ? 'timeout' : 'sem-voz')
  } finally {
    clearTimeout(timeout)
    signal.removeEventListener('abort', abort)
  }
}

// Retorna apenas transcrição. O servidor não comprova avaliação linguística da fala.
export async function fairTranscript(pcm: ArrayBuffer, token: string, signal: AbortSignal, fetchImpl = fetch): Promise<string> {
  try {
    const r = await fetchImpl(VOICE_PATH, { method: 'POST', credentials: 'same-origin', redirect: 'error', signal,
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/octet-stream' }, body: pcm })
    if (!r.ok) throw new FairVoiceUnavailable(reasonForHttp(r.status))
    const { text } = await r.json()
    if (typeof text !== 'string' || !text.trim()) throw new FairVoiceUnavailable('transcricao')
    return text
  } catch (e) {
    if (e instanceof FairVoiceUnavailable) throw e
    throw new FairVoiceUnavailable(signal.aborted ? 'timeout' : 'sem-voz')
  }
}
