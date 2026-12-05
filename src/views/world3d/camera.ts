// Câmera em terceira pessoa do mundo 3D (thread "Melhorar a câmera que segue o jogador", 2026-12-05).
// Funções puras, testadas em camera.test.ts; o motor (engine.ts) só as chama a cada quadro.
// Referência: o que MMORPGs e jogos de ação em terceira pessoa para celular fazem — câmera que volta sozinha
// para trás do personagem quando ele anda para a frente, zoom suave, braço que encolhe na parede e volta devagar,
// enquadramento por cima do ombro na conversa e campo de visão mais aberto no celular em pé.

/** Limites do zoom (metros do braço) e da inclinação (radianos acima do horizonte). */
export const CAM = { minDist: 3.2, maxDist: 16, minPitch: 0.12, maxPitch: 1.2 } as const

/** Diferença de ângulo mais curta, em -π..π. */
export const angleDiff = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

/** Aproximação exponencial independente do FPS: `rate` = 1/segundos para fechar ~63% da distância. */
export const damp = (cur: number, want: number, rate: number, dt: number) => cur + (want - cur) * (1 - Math.exp(-rate * dt))

/** Igual a `damp`, pelo caminho angular mais curto. */
export const dampAngle = (cur: number, want: number, rate: number, dt: number) => cur + angleDiff(cur, want) * (1 - Math.exp(-rate * dt))

export const clampDist = (d: number) => Math.max(CAM.minDist, Math.min(CAM.maxDist, d))
export const clampPitch = (p: number) => Math.max(CAM.minPitch, Math.min(CAM.maxPitch, p))

/**
 * Campo de visão vertical (graus). Na paisagem fica em 50°; no celular em pé (aspecto ~0,46) os 50° verticais davam só
 * ~25° na horizontal, e o jogador não via nada dos lados. Abre até manter ~55° horizontais, com teto de 68° para não
 * distorcer as fachadas.
 */
export function fovFor(aspect: number, base = 50, minHorizontal = 55, cap = 68) {
  if (!(aspect > 0)) return base
  const rad = Math.PI / 180
  const need = 2 * Math.atan(Math.tan((minHorizontal * rad) / 2) / aspect) / rad
  return Math.max(base, Math.min(cap, need))
}

/** Yaw da câmera que a põe exatamente atrás de quem olha para `faceYaw` (frente = (sin, cos)). */
export const behind = (faceYaw: number) => faceYaw + Math.PI

export interface FollowInput {
  /** Quanto da entrada aponta para a frente da câmera (-1..1); null quando anda sozinho (toque no chão, mapa). */
  forward: number | null
  /** Velocidade atual do jogador (m/s). */
  speed: number
  /** Segundos desde o último giro manual (arrastar, Q/E). */
  sinceManual: number
}

/** Velocidade de corrida usada como referência (m/s). */
export const RUN_SPEED = 5.2

/**
 * Quão rápido (1/s) a câmera volta para trás do jogador. Zero parado, logo depois de girar à mão, ou andando de
 * costas para a câmera (senão ela ficaria rodando atrás de quem foge dela). Andar de lado gira devagar, e é isso que
 * faz o jogador descrever uma curva natural com o joystick, como nos jogos de celular.
 */
export function followRate(i: FollowInput) {
  if (i.speed < 1 || i.sinceManual < 1.2) return 0
  const ease = Math.min(1, (i.sinceManual - 1.2) / 0.8) // volta aos poucos depois do giro manual
  const pace = Math.min(1, i.speed / RUN_SPEED)
  if (i.forward === null) return 2.2 * pace * ease
  const f = Math.max(0, Math.min(1, (i.forward + 0.25) / 1.1))
  return 2.4 * f * pace * ease
}

export interface Box { x0: number; x1: number; z0: number; z1: number; h: number }

/**
 * Fração do braço (0,2..1) que cabe antes de bater num prédio, andando do jogador para trás.
 * `r`/`h` = alcance horizontal/vertical do braço inteiro; `y0` = altura do pivô.
 */
export function armClear(tx: number, tz: number, yaw: number, r: number, h: number, boxes: readonly Box[], y0 = 1.4, pad = 0.4) {
  const sx = Math.sin(yaw), sz = Math.cos(yaw)
  for (let s = 0.1; s <= 1.0001; s += 0.03) {
    const x = tx + sx * r * s, z = tz + sz * r * s, y = y0 + h * s
    for (const b of boxes) {
      if (x > b.x0 - pad && x < b.x1 + pad && z > b.z0 - pad && z < b.z1 + pad && y < b.h + 0.5) return Math.max(0.2, s - 0.04)
    }
  }
  return 1
}

/**
 * Braço da câmera: encolhe na hora (nunca mostra o miolo da parede), volta devagar (sem "pulo" quando o prédio sai
 * do caminho). Devolve o novo valor de `arm`.
 */
export function stepArm(arm: number, clear: number, dt: number) {
  return clear < arm ? clear : damp(arm, clear, 2.5, dt)
}

/** Inclinação efetiva: perto do jogador a câmera desce um pouco, para ver o horizonte (como no zoom de MMORPG). */
export function pitchAt(pitch: number, dist: number) {
  const z = (dist - CAM.minDist) / (CAM.maxDist - CAM.minDist)
  return pitch * (0.7 + 0.3 * Math.max(0, Math.min(1, z)))
}

export interface Shot { tx: number; tz: number; yaw: number; dist: number; pitch: number }

/**
 * Enquadramento da conversa: por cima do ombro do jogador, com o morador à frente e um pouco de lado.
 * Escolhe o ombro mais perto da câmera atual, para girar pouco.
 */
export function talkShot(px: number, pz: number, nx: number, nz: number, camYaw: number): Shot {
  const d = Math.hypot(nx - px, nz - pz) || 1
  const toNpc = Math.atan2(nx - px, nz - pz)
  const back = behind(toNpc)
  const side = angleDiff(back, camYaw) >= 0 ? 1 : -1
  const yaw = back + side * 0.6
  const k = Math.min(0.45, 0.35 + 0.05 * d)
  return {
    tx: px + (nx - px) * k,
    tz: pz + (nz - pz) * k,
    yaw,
    dist: Math.max(3.2, Math.min(4.8, 2.2 + d * 0.8)),
    pitch: 0.2,
  }
}

/** Ponto que a câmera olha: um pouco à frente de quem corre, para ver para onde vai. */
export function lookAhead(vx: number, vz: number, lead = 0.35, max = 1.8) {
  const lx = vx * lead, lz = vz * lead, l = Math.hypot(lx, lz)
  return l > max ? { x: (lx / l) * max, z: (lz / l) * max } : { x: lx, z: lz }
}
