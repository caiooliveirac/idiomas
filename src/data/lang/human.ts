// D-77: gravação humana já no git. O manifesto aponta o mp3; a página não baixa do Tatoeba.
export interface HumanClip {
  id: number
  file: string
  user: string
  lic: string
  audioId: number
  bytes?: number
  sha256?: string
}
export interface HumanManifest { v: 1; lang: string; source: string; built: string; clips: HumanClip[] }

const cache = new Map<string, Promise<Map<number, HumanClip>>>()

export function humanUrl(lang: string, c: Pick<HumanClip, 'file'>): string | null {
  if (!/^[a-z]{2}$/.test(lang) || !/^human\/[0-9]+\.mp3$/.test(c.file)) return null
  return `/audio/${lang}/${c.file}`
}

/** Crédito da gravação, separado do crédito do texto (CC BY 2.0 FR). */
export const humanCredit = (c: Pick<HumanClip, 'user' | 'lic'>) => `voz: ${c.user || 'anônimo'} (${c.lic})`

export function indexHuman(m: HumanManifest | null | undefined): Map<number, HumanClip> {
  const map = new Map<number, HumanClip>()
  if (!m || m.v !== 1 || m.source !== 'tatoeba' || !Array.isArray(m.clips)) return map
  for (const c of m.clips) {
    if (!c || typeof c.id !== 'number' || !c.lic || !humanUrl('de', c)) continue
    map.set(c.id, c)
  }
  return map
}

async function defaultGet(u: string) {
  if (typeof fetch !== 'function') return null
  const r = await fetch(u, { cache: 'force-cache' })
  return r.ok ? r.json() : null
}

export function loadHuman(lang: string, get: (u: string) => Promise<any> = defaultGet): Promise<Map<number, HumanClip>> {
  if (!cache.has(lang)) {
    cache.set(lang, get(`/audio/${lang}/human.json`).then(j => (j && j.lang === lang ? indexHuman(j) : new Map())).catch(() => new Map()))
  }
  return cache.get(lang)!
}
export const forgetHuman = () => cache.clear()

let playing: HTMLAudioElement | null = null
/** Para a gravação humana que estiver tocando (antes de outra fala entrar por cima). */
export function stopHuman() { playing?.pause(); playing = null }
/** Toca o mp3 publicado. false se o manifesto não aponta um caminho válido. */
export async function playHuman(lang: string, c: HumanClip, rate = 1): Promise<boolean> {
  const u = humanUrl(lang, c)
  if (!u || typeof Audio === 'undefined') return false
  playing?.pause()
  playing = new Audio(u)
  playing.playbackRate = rate
  try { await playing.play(); return true } catch { return false }
}
