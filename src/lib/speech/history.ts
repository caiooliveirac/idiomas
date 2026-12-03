// Persistência do ciclo de fala por idioma em l-<lang>/meta/speech (um documento pequeno, até 300 itens).
import * as db from '../store'
import { emptyMeta, type SpeechMeta } from './cycle'

const cache: Record<string, SpeechMeta> = {}
const path = (code: string) => `l-${code}/meta/speech`

export async function loadSpeech(code: string): Promise<SpeechMeta> {
  if (cache[code]) return cache[code]
  let m: SpeechMeta | null = null
  try { m = await db.get<SpeechMeta>(path(code)) } catch { /* offline: começa vazio */ }
  return (cache[code] = m?.items ? { v: 1, items: m.items } : emptyMeta())
}
export const saveSpeech = (code: string) => { if (cache[code]) db.put(path(code), cache[code], 1200) }
