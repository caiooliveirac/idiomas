// Persistência por idioma do núcleo de vida dos moradores (relógio do jogo e memória por NPC).
// Caminhos isolados por idioma (CLAUDE.md):
//   l-<lang>/rpg/npc/relogio  -> RelogioEstado (avanço em minutos)
//   l-<lang>/rpg/npc/memoria  -> MemoriaMundo (nome, favores, presentes, última conversa, encontros)
// Saneamento garantido na leitura e na gravação.
import * as db from '../../store'
import { cleanMemoriaMundo } from './memoria'
import { cleanRelogio } from './relogio'
import type { MemoriaMundo, RelogioEstado } from './types'

export const relogioPath = (lang: string) => `l-${lang}/rpg/npc/relogio`
export const memoriaPath = (lang: string) => `l-${lang}/rpg/npc/memoria`

export async function loadRelogio(lang: string): Promise<RelogioEstado> {
  return cleanRelogio(await db.get(relogioPath(lang)).catch(() => null))
}

export function saveRelogio(lang: string, estado: RelogioEstado, debounceMs = 300): Promise<boolean> {
  return db.put(relogioPath(lang), cleanRelogio(estado), debounceMs)
}

export async function loadMemoria(lang: string): Promise<MemoriaMundo> {
  return cleanMemoriaMundo(await db.get(memoriaPath(lang)).catch(() => null))
}

export function saveMemoria(lang: string, mundo: MemoriaMundo, debounceMs = 300): Promise<boolean> {
  return db.put(memoriaPath(lang), cleanMemoriaMundo(mundo), debounceMs)
}

/** Carrega relógio e memórias do idioma em paralelo, já saneados. */
export async function loadEstadoNpc(
  lang: string,
): Promise<{ relogio: RelogioEstado; memoria: MemoriaMundo }> {
  const [relogio, memoria] = await Promise.all([loadRelogio(lang), loadMemoria(lang)])
  return { relogio, memoria }
}
