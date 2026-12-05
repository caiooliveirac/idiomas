// W23: o morador diz uma frase real, gravada por uma pessoa (Caio, 2026-12-04: "quero NPCs falando frases reais").
// Duas fontes, as duas com licença por gravação: o Tatoeba já publicado no repositório (D-77, /audio/<l>/human/) e,
// no site, o Corpus Engine do magalu (W20: FLEURS, Lingua Libre, Tatoeba) por /api/corpus. Sem nenhuma, nada aparece.
import { loadHuman, humanUrl, humanCredit } from '../../../data/lang/human'
import { loadPack, type PackIx } from '../../../data/lang/pack'
import { searchCorpus } from '../../../lib/corpus/client'
import { voicedSentences } from '../../HumanVoices'
import { inScene, sceneWords } from '../../../lib/world/scenes'

export interface RealLine { key: string; text: string; tr?: string; src: string; credit: string; url?: string; lemmas: string[] }

const low = (s: string) => s.normalize('NFC').toLocaleLowerCase()
/** Frase para um morador: prefere a que tem uma palavra que você está revisando; senão, uma fixa por morador e dia. */
export function pickLine(list: RealLine[], seed: string, prefer: string[]): RealLine | null {
  if (!list.length) return null
  const want = prefer.map(low).filter(w => w.length > 2)
  const has = (l: RealLine) => want.some(w => l.lemmas.includes(w) || low(l.text).includes(w))
  const pool = want.length && list.some(has) ? list.filter(has) : list
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}

/** Só as frases da cena do morador; vazio quando nenhuma combina (aí ele não toca gravação). */
export function pickScene(list: RealLine[], code: string, scene: string, seed: string, prefer: string[]): RealLine | null {
  const words = sceneWords(code, scene)
  return pickLine(list.filter(l => inScene(l.text, l.lemmas, words)), seed, prefer)
}

const sceneCache = new Map<string, Promise<RealLine[]>>()
/** No site, busca no corpus frases com gravação que tenham as palavras da cena (uma vez por morador). */
export function sceneLinesFor(code: string, scene: string): Promise<RealLine[]> {
  const words = sceneWords(code, scene)
  if (!words.length) return Promise.resolve([])
  const k = `${code}:${scene}`
  if (!sceneCache.has(k)) sceneCache.set(k, searchCorpus({ lang: code, audio: true, lemma: words.slice(0, 20), maxWords: 14, limit: 24 }).then(found => found.flatMap(s => {
    const r = s.recordings[0]
    if (!r) return []
    const tr = s.translations.find(t => t.lang === 'pt') || s.translations.find(t => t.lang === 'en')
    return [{ key: s.id, text: s.text, tr: tr?.text, src: r.src, credit: `${r.source}${r.author ? ' · voz: ' + r.author : ''} (${r.license})`, url: r.url, lemmas: s.lemmas.map(low) }]
  })).catch(() => []))
  return sceneCache.get(k)!
}

export async function realLinesFor(code: string, lemmas: string[], ix?: PackIx | null): Promise<RealLine[]> {
  const out: RealLine[] = []
  const [map, pack] = await Promise.all([loadHuman(code), ix ? Promise.resolve(ix) : loadPack(code).catch(() => null)])
  if (pack && map.size) for (const r of voicedSentences(pack, map)) {
    const c = map.get(r.id)!, src = humanUrl(code, c)
    if (src) out.push({ key: 't' + r.id, text: r.text, tr: r.tr, src, credit: `Tatoeba #${r.id} · ${humanCredit(c)}`, url: r.url, lemmas: [] })
  }
  const found = await searchCorpus({ lang: code, audio: true, lemma: lemmas.slice(0, 8), maxWords: 14, limit: 24 })
  const more = found.length ? found : await searchCorpus({ lang: code, audio: true, maxWords: 12, limit: 24 })
  for (const s of more) {
    const r = s.recordings[0]
    if (!r) continue
    const tr = s.translations.find(t => t.lang === 'pt') || s.translations.find(t => t.lang === 'en')
    out.push({ key: s.id, text: s.text, tr: tr?.text, src: r.src, credit: `${r.source}${r.author ? ' · voz: ' + r.author : ''} (${r.license})`, url: r.url, lemmas: s.lemmas.map(low) })
  }
  return out
}

let cur: HTMLAudioElement | null = null
/** Toca a gravação; devolve quando termina (ou false se não tocou). */
export function playLine(l: RealLine, rate = 1): Promise<boolean> {
  if (typeof Audio === 'undefined') return Promise.resolve(false)
  cur?.pause()
  const a = new Audio(l.src); cur = a; a.playbackRate = rate
  return new Promise(res => {
    a.onended = () => res(true); a.onerror = () => res(false)
    a.play().catch(() => res(false))
  })
}
export const stopLine = () => { cur?.pause(); cur = null }
