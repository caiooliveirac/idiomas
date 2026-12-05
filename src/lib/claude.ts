// Capacidades do Artifact: Claude (sample), voz (tts) e ditado (dictation). Todas opcionais.
import { speakEleven, stopEleven, ttsStatus } from './speech/eleven'
const C: any = (globalThis as any).claude

export const caps: { ai: any; tts: any; dict: any } = { ai: null, tts: null, dict: null }
const listeners = new Set<() => void>()
export const onCaps = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }
const emit = () => listeners.forEach(f => f())

export function initCaps() {
  if (!C?.use) return
  /* oxlint-disable react-hooks/rules-of-hooks -- C.use é a API de capacidades do Artifact, não o hook use() do React */
  C.use('sample').then((s: any) => { caps.ai = s; emit() }).catch(() => {})
  C.use('tts').then((t: any) => { caps.tts = t; emit() }).catch(() => {})
  C.use('dictation').then((d: any) => { caps.dict = d; emit() }).catch(() => {})
  /* oxlint-enable react-hooks/rules-of-hooks */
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

// ---------- Áudio ----------
// 1) Voz do Claude (capacidade tts). No Safari, Firefox e apps de celular a plataforma desenha um botão de som
//    próprio (soundButton) e só fala depois que você o liga.
// 2) Sem a voz do Claude (ex.: app do Claude no celular), usa a voz do sistema (speechSynthesis) no idioma certo.
// Erros não são mais engolidos: viram uma mensagem clara.
const BCP: Record<string, string> = { de: 'de-DE', en: 'en-US', es: 'es-ES', fr: 'fr-FR', it: 'it-IT', zh: 'zh-CN', ja: 'ja-JP', ko: 'ko-KR', ar: 'ar-SA', ru: 'ru-RU', nl: 'nl-NL', sv: 'sv-SE', no: 'nb-NO', da: 'da-DK', fi: 'fi-FI', sr: 'sr-RS', hu: 'hu-HU', cs: 'cs-CZ', pl: 'pl-PL', tr: 'tr-TR', el: 'el-GR', he: 'he-IL', id: 'id-ID', vi: 'vi-VN', th: 'th-TH' }
const SS: SpeechSynthesis | null = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null
export const audio = { engine: '' as '' | 'claude' | 'sistema' | 'eleven', soundDrawn: false, soundOn: true, denied: false, msg: '' }
let notify: (m: string) => void = () => {}
export const setAudioNotifier = (f: (m: string) => void) => { notify = f }

/** Chamar uma vez com um espaço livre de 40px no topo: lá a plataforma põe o botão de som quando é ela quem controla. */
export async function mountSoundButton(el: Element | null) {
  const t = caps.tts; if (!t?.soundButton || !el) return
  try {
    audio.soundDrawn = !!(await t.soundButton(el))
    t.onSound?.(({ drawn, on }: any) => { audio.soundDrawn = drawn; audio.soundOn = on; emit() })
    emit()
  } catch { /* sem botão: seguimos com o nosso */ }
}
export const canSpeak = () => ttsStatus.on || (!audio.denied && (!!caps.tts || !!SS))
export const engineName = () => !caps.tts && ttsStatus.on ? 'voz ElevenLabs' : caps.tts && !audio.denied ? 'voz do Claude' : SS ? 'voz do sistema' : ''

function sysVoices(lang: string) {
  const all = SS?.getVoices() || [], tag = (BCP[lang] || lang).toLowerCase(), base = tag.split('-')[0]
  const alt = lang === 'sr' ? ['hr', 'bs'] : lang === 'no' ? ['nb', 'no', 'nn'] : []
  return [...all.filter(v => v.lang.toLowerCase().replace('_', '-') === tag), ...all.filter(v => v.lang.toLowerCase().startsWith(base) && v.lang.toLowerCase().replace('_', '-') !== tag), ...all.filter(v => alt.some(a => v.lang.toLowerCase().startsWith(a)))]
}
let sysRun = 0
function sysSpeak(lines: Line[], lang: string, rate: number, onLine?: (id: string, i: number) => void) {
  return new Promise<void>((res, rej) => {
    if (!SS) return rej({ code: 'unavailable' })
    SS.cancel(); const run = ++sysRun
    const vs = sysVoices(lang), names = [...new Set(lines.map(l => l.voice || ''))]
    if (!vs.length && SS.getVoices().length) notify(`Seu aparelho não tem voz instalada para ${BCP[lang] || lang}. Instale nas configurações de acessibilidade (Conteúdo falado › Vozes).`)
    lines.forEach((l, i) => {
      const u = new SpeechSynthesisUtterance(l.text)
      u.lang = BCP[l.language || lang] || lang
      const k = names.indexOf(l.voice || ''), v = vs[k % Math.max(1, vs.length)]
      if (v) u.voice = v
      u.pitch = vs.length > 1 ? 1 : 1 + (k % 2) * 0.15
      u.rate = Math.max(0.5, Math.min(2, rate))
      u.onstart = () => { if (run === sysRun) onLine?.(l.id || String(i), i) }
      if (i === lines.length - 1) { u.onend = () => res(); u.onerror = (e: any) => (e.error === 'interrupted' || e.error === 'canceled') ? res() : rej({ code: 'upstream_error', message: e.error }) }
      SS.speak(u)
    })
  })
}

const MSG: Record<string, string> = {
  no_gesture: 'Toque de novo no botão de ouvir: o áudio só começa a partir de um toque seu.',
  busy: 'O microfone está em uso. Termine o ditado e tente de novo.',
  rate_limited: 'Limite de voz do Claude por agora. Tente em alguns minutos.',
  not_granted: 'A leitura em voz alta está desligada para esta página. Ligue em Permissões do artefato.',
  invalid_argument: 'Trecho grande demais para a voz.',
}

/** Fala as linhas em ordem. onLine recebe o id de cada linha quando ela começa a soar (para sincronizar o texto). */
export async function speak(lines: Line[], lang: string, rate = 1, onLine?: (id: string, i: number) => void, opts: { hostOnly?: boolean } = {}) {
  lines = lines.filter(l => l.text?.trim()).flatMap(l => l.text.length <= 1900 ? [l] : (l.text.match(/[\s\S]{1,1900}(\s|$)/g) || [l.text]).map(t => ({ ...l, text: t })))
  if (!lines.length) return
  // 0) No site, a voz ElevenLabs do servidor (D-90), com cache por frase. Falhou ou desligada: segue abaixo.
  if (!opts.hostOnly && !caps.tts && await speakEleven(lines, lang, rate, onLine).catch(() => false)) { audio.engine = 'eleven'; emit(); return }
  const t = caps.tts
  if (t && !audio.denied) {
    audio.engine = 'claude'
    const un = onLine ? t.onLine?.(({ id, line }: any) => onLine(id ?? String(line), line)) : null
    try {
      for (let i = 0; i < lines.length; i += 100) {
        const chunk = lines.slice(i, i + 100).map(l => ({ ...l, language: l.language || BCP[lang] || lang }))
        await (i === 0 ? t.speak(chunk, { rate, language: BCP[lang] || lang }) : t.add(chunk, { rate, language: BCP[lang] || lang }))
      }
      return
    } catch (e: any) {
      const r = e?.reason
      if (e?.code === 'stopped') {
        if (audio.soundDrawn && !audio.soundOn) notify('Ligue o som no botão 🔊 no topo da página e toque de novo.')
        if (!r || ['stopped', 'replaced', 'viewer_stopped', 'hidden', 'interrupted'].includes(r) || (audio.soundDrawn && !audio.soundOn)) return
      }
      if (e?.code === 'not_granted') { audio.denied = true; emit(); notify(MSG.not_granted); return }
      if (!(['unavailable', 'upstream_error'].includes(e?.code) || r === 'unavailable' || r === 'upstream_error') || !SS) { notify(MSG[e?.code] || `A voz falhou (${e?.code || r || 'erro'}).`); return }
      // voz do Claude indisponível agora: cai para a voz do sistema
    } finally { un?.() }
  }
  if (!SS) { notify('Este aparelho não tem voz disponível para a página.'); return }
  audio.engine = 'sistema'
  try { await sysSpeak(lines, lang, rate, onLine) } catch (e: any) { notify('A voz do sistema falhou' + (e?.message ? ` (${e.message})` : '') + '.') }
}
export const stopSpeaking = () => { stopEleven(); sysRun++; SS?.cancel(); return caps.tts?.stop?.().catch(() => {}) }
