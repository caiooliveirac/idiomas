// W23 (HUD do mundo 3D): o que o minimapa, o mapa grande e o balão de fala precisam saber do mundo. Puro e testado.
// Coordenadas do mundo: x para leste, z para o sul (fachada 0 olha para +z). No mapa, o norte fica em cima.
import { doorOf, RPG_RESIDENTS, type World, type Placed } from '../../../lib/world/worlds'
import type { Station } from '../../../lib/game/city'

export type MarkKind = 'station' | 'npc' | 'mission'
export interface Mark {
  kind: MarkKind; id: string; x: number; z: number
  /** Nome na placa ou do morador (idioma-alvo). */
  name: string
  /** O que é, em português (prédio da Campanha, desafio, missão). */
  label: string
  /** todo = tem algo para fazer agora; done = feito hoje; idle = sempre aberto. */
  state: 'todo' | 'done' | 'idle'
  /** Altura do balão sobre o ponto, em metros. */
  h: number
  go?: string
  /** Próximo passo da aventura ativa (RPG-18) está com este morador. */
  quest?: boolean
  /** Ícone próprio (lugares da Aventura). */
  icon?: string
}
export interface Rect { x0: number; z0: number; x1: number; z1: number }
export interface Lot extends Rect { station?: string; style: string }

/** Lotes dos prédios, para o desenho do mapa. */
export function lots(w: World): Lot[] {
  return w.buildings.map(b => ({ x0: b.x - b.w / 2, x1: b.x + b.w / 2, z0: b.z - b.d / 2, z1: b.z + b.d / 2, station: b.station, style: b.style }))
}

/** Área do mapa: prédios, objetos e moradores, com folga de 4 m. */
export function bounds(w: World, marks: Mark[] = []): Rect {
  const xs: number[] = [w.spawn.x], zs: number[] = [w.spawn.z]
  for (const l of lots(w)) { xs.push(l.x0, l.x1); zs.push(l.z0, l.z1) }
  for (const p of w.props) { xs.push(p.x); zs.push(p.z) }
  for (const m of marks) { xs.push(m.x); zs.push(m.z) }
  const pad = 4
  return { x0: Math.min(...xs) - pad, x1: Math.max(...xs) + pad, z0: Math.min(...zs) - pad, z1: Math.max(...zs) + pad }
}

/** Mundo → pixels de um mapa `wpx`×`hpx` com a mesma escala nos dois eixos (centralizado). */
export function fit(r: Rect, wpx: number, hpx: number) {
  const s = Math.min(wpx / (r.x1 - r.x0), hpx / (r.z1 - r.z0))
  const ox = (wpx - (r.x1 - r.x0) * s) / 2, oz = (hpx - (r.z1 - r.z0) * s) / 2
  return {
    s,
    to: (x: number, z: number): [number, number] => [ox + (x - r.x0) * s, oz + (z - r.z0) * s],
    from: (px: number, py: number): [number, number] => [r.x0 + (px - ox) / s, r.z0 + (py - oz) / s],
  }
}

/** Tudo com que dá para falar ou entrar, já com estado. */
export function mapMarks(w: World, placed: Placed[], stations: Station[], missionTitle: (id: string) => string | null): Mark[] {
  const out: Mark[] = []
  for (const s of stations) {
    const b = w.buildings.find(x => x.station === s.id)
    const p = b ? null : w.props.find(x => x.station === s.id)
    if (!b && !p) continue
    const at = b ? doorOf(b) : { x: p!.x, z: p!.z }
    const name = b?.sign?.text || p?.text?.[0] || s.label
    out.push({ kind: 'station', id: s.id, x: at.x, z: at.z, name, label: `${s.label} · ${s.sub}`, state: s.badge ? 'todo' : 'idle', h: b ? 3.2 : 2.6, go: s.go })
  }
  for (const pl of placed) out.push({ kind: 'npc', id: pl.npc.id, x: pl.x, z: pl.z, name: pl.name, label: pl.npc.role, state: pl.npc.done ? 'done' : 'todo', h: 2.35, go: pl.npc.go })
  for (const m of w.missionNpcs) {
    const t = missionTitle(m.mission)
    if (t) out.push({ kind: 'mission', id: m.mission, x: m.x, z: m.z, name: m.name, label: `Missão: ${t}`, state: 'todo', h: 2.35 })
    // moradores do RPG (Frau Keller, Frau Hug) não são missão do W06: entram para conversar e abrir a Aventura
    else if (RPG_RESIDENTS.has(m.mission)) out.push({ kind: 'mission', id: m.mission, x: m.x, z: m.z, name: m.name, label: 'Morador · Aventura', state: 'idle', h: 2.35 })
  }
  return out
}

/** Ângulo de tela (radianos, 0 = para cima, horário) de uma direção (sin yaw, cos yaw) no chão. */
export const screenAngle = (yaw: number) => Math.atan2(Math.sin(yaw), -Math.cos(yaw))

/** Marca mais próxima de um ponto do mapa (toque no mapa grande), dentro de `r` metros. */
export function pickMark(marks: Mark[], x: number, z: number, r = 3): Mark | null {
  let best: Mark | null = null, bd = r
  for (const m of marks) { const d = Math.hypot(m.x - x, m.z - z); if (d < bd) { bd = d; best = m } }
  return best
}

/** Moradores da aventura (src/lib/rpg) que já têm corpo no mundo: id da quest → id da marca. */
export const QUEST_MARK: Record<string, string> = { 'frau-yilmaz': 'mercado', 'herr-meier': 'mercado', 'frau-keller': 'keller', 'frau-hug': 'hug' }

/** Marca quem tem o próximo passo de uma aventura ou um convite pendente; o resto fica igual. */
export function withQuest(marks: Mark[], npc: string | readonly (string | undefined)[] | undefined): Mark[] {
  const ids = new Set((Array.isArray(npc) ? npc : [npc]).map(n => (n ? QUEST_MARK[n] : undefined)).filter(Boolean))
  if (!ids.size) return marks
  return marks.map(m => (m.kind !== 'station' && ids.has(m.id) ? { ...m, quest: true, state: 'todo' } : m))
}
