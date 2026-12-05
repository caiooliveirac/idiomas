// Relógio determinístico do jogo (RPG-03 / #385): avança em horas ou até o próximo período
// (manhã, tarde, noite) e volta à hora real. Persistido por idioma via store.ts.
import * as db from '../../store'
import type { GameClockState, Periodo } from './types'

export const clockPath = (lang: string) => `l-${lang}/rpg/npc-clock`
export const CLOCK_EVENT = 'idiomas:rpg-relogio'

/** Hora-alvo de cada período ao usar "Esperar até…". */
export const PERIODO_ALVO_MIN: Record<Periodo, number> = {
  manha: 9 * 60, // 09:00 — feira e comércio abertos
  tarde: 14 * 60 + 30, // 14:30 — movimento da tarde na praça e lojas
  noite: 20 * 60, // 20:00 — guarda-noturno, Weinstube e praça noturna
}

export const PERIODO_PT: Record<Periodo, string> = {
  manha: 'manhã',
  tarde: 'tarde',
  noite: 'noite',
}

export const defaultClock = (): GameClockState => ({ offsetMin: 0 })

export function cleanClock(raw: unknown): GameClockState {
  const v = raw as GameClockState | null
  if (!v || typeof v !== 'object' || typeof v.offsetMin !== 'number' || !Number.isFinite(v.offsetMin)) return defaultClock()
  // limita deslocamento a ±365 dias para evitar timestamps absurdos em dados corrompidos
  const lim = 365 * 24 * 60
  return { offsetMin: Math.max(-lim, Math.min(lim, Math.round(v.offsetMin))) }
}

/** Data/hora atual do jogo dada a hora real de referência. */
export function gameNow(clock: GameClockState, realNow: Date = new Date()): Date {
  return new Date(realNow.getTime() + clock.offsetMin * 60_000)
}

export function isRealTime(clock: GameClockState): boolean {
  return clock.offsetMin === 0
}

export function periodoDe(d: Date): Periodo {
  const h = d.getHours()
  return h >= 6 && h < 12 ? 'manha' : h >= 12 && h < 18 ? 'tarde' : 'noite'
}

/** Avança o relógio do jogo em `hours` horas (positivo). */
export function waitHours(clock: GameClockState, hours: number): GameClockState {
  const delta = Math.round(hours * 60)
  return { offsetMin: clock.offsetMin + delta }
}

/** Avança estritamente para a próxima ocorrência do horário-alvo do período (manhã 9h, tarde 14h30, noite 20h). */
export function waitUntilPeriod(clock: GameClockState, target: Periodo, realNow: Date = new Date()): GameClockState {
  const cur = gameNow(clock, realNow)
  const curMin = cur.getHours() * 60 + cur.getMinutes()
  const goalMin = PERIODO_ALVO_MIN[target]
  let diff = goalMin - curMin
  if (diff <= 0) diff += 24 * 60
  return { offsetMin: clock.offsetMin + diff }
}

export function resetToRealTime(): GameClockState {
  return defaultClock()
}

export function formatGameTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}h${String(d.getMinutes()).padStart(2, '0')}`
}

export function formatGameStamp(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export async function loadClock(lang: string): Promise<GameClockState> {
  await db.idle()
  return cleanClock(await db.get(clockPath(lang)))
}

export function saveClock(lang: string, clock: GameClockState): Promise<boolean> {
  const clean = cleanClock(clock)
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLOCK_EVENT, { detail: { lang, clock: clean } }))
  }
  return db.put(clockPath(lang), clean, 0)
}
