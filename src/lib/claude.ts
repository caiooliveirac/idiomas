// Capacidades do Artifact: Claude (sample), voz (tts) e ditado (dictation). Todas opcionais.
const C: any = (globalThis as any).claude

export const caps: { ai: any; tts: any; dict: any } = { ai: null, tts: null, dict: null }
const listeners = new Set<() => void>()
export const onCaps = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const emit = () => listeners.forEach(f => f())

export function initCaps() {
  if (!C?.use) return
  C.use('sample').then((s: any) => { caps.ai = s; emit() }).catch(() => {})
  C.use('tts').then((t: any) => { caps.tts = t; emit() }).catch(() => {})
  C.use('dictation').then((d: any) => { caps.dict = d; emit() }).catch(() => {})
}

export const errMsg = (e: any) => ({
  not_granted: 'Você não permitiu que esta página use o Claude. Ative em Permissões da página.',
  rate_limited: 'Limite de uso do Claude atingido. Tente de novo em alguns minutos.',
  prompt_too_large: 'Texto grande demais para o Claude.',
  invalid_json: 'A resposta veio incompleta. Tente de novo.',
  refused: 'O Claude recusou esta tarefa.',
  unavailable_here: 'O Claude só funciona com a página aberta no claude.ai.',
} as Record<string, string>)[e?.code] || 'Falha ao chamar o Claude' + (e?.code ? ` (${e.code})` : '')

export async function askJSON<T = any>(prompt: string, opts: { tier?: 'quick' | 'default' | 'complex'; onProgress?: (n: number) => void } = {}): Promise<T> {
  if (!caps.ai) throw { code: 'unavailable_here' }
  return caps.ai.json(prompt, { modelTier: opts.tier || 'default', cache: false, onText: ({ text }: any) => opts.onProgress?.(text.length) })
}

export type Line = { text: string; voice?: string; id?: string; language?: string }
export async function speak(lines: Line[], lang: string, rate = 1) {
  if (!caps.tts) return
  try { await caps.tts.speak(lines.map(l => ({ ...l, text: l.text.slice(0, 2000), language: l.language || lang })), { rate, language: lang }) }
  catch (e: any) { if (e?.code && !['viewer_stopped', 'cancelled', 'interrupted', 'stopped'].includes(e.code)) throw e }
}
export const stopSpeaking = () => caps.tts?.stop?.().catch(() => {})
