// RPG-23 (PR #239): a cachorra Luna no mundo 3D. Puro (sem three.js): o motor chama `followStep` a cada quadro.
// Com a Luna na lista de companheiros (evento `idiomas:rpg-companheiros`), ela segue o jogador a ~1,5 m; sem ela,
// volta para a porta da Frau Keller. Carinho (Interact) quando o jogador para ao lado dela.

export type CompanionMode = 'idle' | 'walk' | 'run' | 'interact'

export interface CompanionState {
  x: number
  z: number
  yaw: number
  mode: CompanionMode
  /** Segundos que o jogador está parado perto dela. */
  still: number
  /** Segundos até poder pedir carinho de novo (e quanto falta do carinho em curso). */
  pet: number
}

export interface FollowInput {
  /** Para onde ela vai: o jogador (seguindo) ou a porta da vizinha (em casa). */
  target: { x: number; z: number }
  following: boolean
  /** O jogador está andando? */
  playerMoving: boolean
  dt: number
  /** Empurra o ponto para fora de obstáculos (worlds.resolve com o raio dela). */
  resolve?: (x: number, z: number) => [number, number]
}

/** Distância que ela mantém do jogador; em casa, fica junto da porta. */
export const FOLLOW_M = 1.5
export const HOME_M = 0.8
export const WALK_MS = 1.5
export const RUN_MS = 3.6
/** Acima disto ela corre; muito longe (troca de cidade, recarga), aparece atrás do alvo. */
export const RUN_FROM_M = 4.5
export const JUMP_FROM_M = 28
/** Carinho: jogador parado este tempo a até PET_M dela; dura PET_S e só repete depois de PET_COOLDOWN_S. */
export const PET_M = 2.1
export const STILL_S = 0.8
export const PET_S = 3
export const PET_COOLDOWN_S = 10

export function startCompanion(x: number, z: number): CompanionState {
  return { x, z, yaw: 0, mode: 'idle', still: 0, pet: 0 }
}

/** Um passo da Luna. Não muta o estado recebido. */
export function followStep(s: CompanionState, i: FollowInput): CompanionState {
  const keep = i.following ? FOLLOW_M : HOME_M
  const dx = i.target.x - s.x, dz = i.target.z - s.z, d = Math.hypot(dx, dz)
  let { x, z, yaw, still, pet } = s
  pet = Math.max(0, pet - i.dt)

  // longe demais (entrou na cidade, recarregou): aparece atrás do alvo, já na distância
  if (d > JUMP_FROM_M) {
    const k = keep / (d || 1)
    const [rx, rz] = i.resolve ? i.resolve(i.target.x - dx * k, i.target.z - dz * k) : [i.target.x - dx * k, i.target.z - dz * k]
    return { x: rx, z: rz, yaw: Math.atan2(dx, dz), mode: 'idle', still: 0, pet }
  }

  // carinho em curso: não sai do lugar até acabar
  if (s.mode === 'interact' && pet > PET_COOLDOWN_S - PET_S) return { ...s, pet, mode: 'interact' }

  let mode: CompanionMode = 'idle'
  if (d > keep + 0.25) {
    const speed = d > RUN_FROM_M ? RUN_MS : WALK_MS
    const step = Math.min(speed * i.dt, d - keep)
    let nx = x + (dx / d) * step, nz = z + (dz / d) * step
    if (i.resolve) [nx, nz] = i.resolve(nx, nz)
    x = nx; z = nz
    yaw = Math.atan2(dx, dz)
    mode = speed === RUN_MS ? 'run' : 'walk'
  } else if (d > 0.05) {
    yaw = Math.atan2(dx, dz)   // parada, olhando para o jogador (ou para a porta)
  }

  // carinho: só seguindo o jogador, com ele parado ao lado
  const near = Math.hypot(i.target.x - x, i.target.z - z) <= PET_M
  still = i.following && near && !i.playerMoving ? still + i.dt : 0
  if (mode === 'idle' && still >= STILL_S && pet <= 0) { mode = 'interact'; pet = PET_COOLDOWN_S; still = 0 }
  return { x, z, yaw, mode, still, pet }
}

/** Lista do evento `idiomas:rpg-companheiros` → a Luna acompanha? */
export const lunaFollows = (detail: unknown): boolean => Array.isArray(detail) && detail.includes('luna')
