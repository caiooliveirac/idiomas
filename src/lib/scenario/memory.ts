// Memória narrativa dos personagens (separada da pedagógica: aqui nunca entra correção nem erro do aluno).
// Recuperação inspirada em Generative Agents (Park et al., 2023, retrieve.py): recência × importância × relevância,
// com pesos [0.5, 3, 2] como no código deles. Teto e despejo como no memory_service do FreeLingo.
import type { CharacterState, MemoryEntry } from './types'
import { RAPPORT_MAX, RAPPORT_MIN } from './engine'

export const MEM_CAP = 40
const DAY = 864e5
const W = { rec: 0.5, imp: 3, rel: 2 }

export function newCharacter(id: string, lang: string, name: string, traits: string, now = Date.now()): CharacterState {
  return { id, lang, name: name.trim() || id, traits: traits.trim(), rapport: 0, met: 0, lastSeen: 0, missions: [], memory: [] }
}

/** Pontuação de uma lembrança: recência decai 0.97 por dia, importância 1–5, relevância = tags em comum com a missão. */
export function score(e: MemoryEntry, now: number, tags: string[]): number {
  const rec = Math.pow(0.97, Math.max(0, (now - e.t) / DAY))
  const imp = (e.importance - 1) / 4
  const rel = tags.length ? e.tags.filter(t => tags.includes(t)).length / tags.length : 0
  return W.rec * rec + W.imp * imp + W.rel * rel
}

export function recall(c: CharacterState, now: number, tags: string[], k = 5): MemoryEntry[] {
  return [...c.memory].sort((a, b) => score(b, now, tags) - score(a, now, tags) || b.t - a.t).slice(0, k)
}

/** Acrescenta lembranças (sem duplicar texto) e despeja as de menor pontuação acima do teto. */
export function remember(c: CharacterState, items: { text: string; importance: number }[], mission: string, tags: string[], now: number): CharacterState {
  const have = new Set(c.memory.map(m => m.text.toLowerCase()))
  const add = items.filter(i => i.text && !have.has(i.text.toLowerCase())).map(i => ({ t: now, text: i.text.slice(0, 160), importance: Math.min(5, Math.max(1, Math.round(i.importance))), mission, tags }))
  let memory = [...c.memory, ...add]
  if (memory.length > MEM_CAP) memory = memory.sort((a, b) => score(b, now, []) - score(a, now, [])).slice(0, MEM_CAP).sort((a, b) => a.t - b.t)
  return { ...c, memory }
}

/** Fecha um encontro: conta, data, missão e relação acumulada (−3..3). */
export function meet(c: CharacterState, mission: string, rapportDelta: number, now: number): CharacterState {
  return {
    ...c, met: c.met + 1, lastSeen: now,
    missions: [...c.missions.filter(m => m !== mission), mission].slice(-12),
    rapport: Math.min(RAPPORT_MAX, Math.max(RAPPORT_MIN, c.rapport + Math.max(-2, Math.min(2, Math.round(rapportDelta))))),
  }
}

/** "há 3 dias", para o prompt e a UI. */
export function ago(t: number, now: number): string {
  const d = Math.floor((now - t) / DAY)
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`
}

/** O aluno controla a memória (como no FreeLingo): esquecer uma lembrança é definitivo. */
export function forget(c: CharacterState, t: number, text: string): CharacterState {
  return { ...c, memory: c.memory.filter(m => !(m.t === t && m.text === text)) }
}
