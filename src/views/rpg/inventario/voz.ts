// Reutiliza o TTS da aplicação; um navegador sem voz no idioma não tenta
// sintetizar com outra língua, nem bloqueia a inspeção.
import { audio, caps, canSpeak, speak } from '../../../lib/claude'
import { ttsStatus } from '../../../lib/speech/eleven'

export async function ouvirObjeto(texto: string, lang: string, rate = 1, voice?: string): Promise<boolean> {
  if (!canSpeak()) return false
  if (!ttsStatus.on && (!caps.tts || audio.denied)) {
    const ss = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null
    const codigos = lang === 'no' ? ['no', 'nb', 'nn'] : lang === 'sr' ? ['sr', 'hr', 'bs'] : [lang]
    if (!ss?.getVoices().some(v => codigos.includes(v.lang.toLowerCase().split(/[-_]/)[0]))) return false
  }
  try { await speak([{ text: texto, language: lang, voice }], lang, rate); return true }
  catch { return false }
}
