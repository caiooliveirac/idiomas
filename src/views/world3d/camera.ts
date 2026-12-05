// Câmera em terceira pessoa do mundo 3D (thread "Melhorar a câmera que segue o jogador", 2026-12-05).
// Funções puras, testadas em camera.test.ts; o motor (engine.ts) só as chama a cada quadro.
// Referência: o que MMORPGs e jogos de ação em terceira pessoa para celular fazem — câmera que volta sozinha
// para trás do personagem quando ele anda para a frente, zoom suave, braço que encolhe na parede e volta devagar,
// enquadramento por cima do ombro na conversa e campo de visão mais aberto no celular em pé.

/** Limites do zoom (metros do braço) e da inclinação (radianos acima do horizonte). */
export const CAM = { minDist: 3.2, maxDist: 30, minPitch: 0.12, maxPitch: 1.2 } as const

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

/**
 * Diorama do conceito A (Art Bible §9, revisada em 05/12 depois da vitrine 1): câmera baixa, quase na altura de um
 * segundo andar, inclinação 20° (26° no celular em pé, para caber a largura; vitrines 2 e 4: telhados e céu no quadro, jogador inteiro), lente de 40°, jogador com
 * ~17% da altura da tela no terço de baixo, de costas, e a fileira de fachadas, telhados e céu no quadro.
 */
export const DIORAMA = { pitch: (20 * Math.PI) / 180, pitchPortrait: (26 * Math.PI) / 180, tiltMax: (3 * Math.PI) / 180, fov: 40, fovPortrait: 40, frac: 0.16, fracPortrait: 0.16, body: 1.75, feet: -0.8, feetPortrait: -0.66 } as const
/** Ponto em que a câmera ainda é a de ombro (perto); daí até a distância do diorama ela muda aos poucos. */
export const CLOSE_DIST = 5

const DEG = Math.PI / 180
const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

export const dioramaFov = (aspect: number) => (aspect < 1 ? DIORAMA.fovPortrait : DIORAMA.fov)

/** Distância do diorama: a que deixa o jogador (1,75 m) com a fração pedida da altura da tela. */
export function dioramaDist(aspect: number) {
  const fov = (dioramaFov(aspect) * Math.PI) / 180
  const frac = aspect < 1 ? DIORAMA.fracPortrait : DIORAMA.frac
  return DIORAMA.body / (frac * 2 * Math.tan(fov / 2))
}

/** `feet` = onde ficam os pés do jogador na tela, em NDC (-1 = borda de baixo; 0 = sem enquadramento de diorama). */
export interface Lens { s: number; pitch: number; fov: number; lookY: number; feet: number }

/**
 * Lente contínua pelo zoom: longe = diorama (padrão), perto = câmera de ombro. `s` = 1 no diorama, 0 no ombro;
 * `tilt` = ajuste do dedo (±3° no diorama, sempre dentro de 20–26°, ou até 30° em pé, da Art Bible).
 */
export function lens(dist: number, aspect: number, tilt = 0): Lens {
  const s = smooth((dist - CLOSE_DIST) / (dioramaDist(aspect) - CLOSE_DIST))
  const t = Math.max(-DIORAMA.tiltMax, Math.min(DIORAMA.tiltMax, tilt))
  return {
    s,
    pitch: lerp(0.3 + tilt, Math.max(DEG * 20, Math.min(DEG * (aspect < 1 ? 30 : 26), (aspect < 1 ? DIORAMA.pitchPortrait : DIORAMA.pitch) + t)), s),
    fov: lerp(fovFor(aspect), dioramaFov(aspect), s),
    lookY: lerp(1.65, 0.9, s),
    feet: (aspect < 1 ? DIORAMA.feetPortrait : DIORAMA.feet) * s,
  }
}

/** Caixa de prédio (AABB do chão até `h`) entre a câmera e o jogador: o segmento 3D a atravessa? */
export function segmentHitsBox(ax: number, ay: number, az: number, bx: number, by: number, bz: number, box: Box, pad = 0.1) {
  let t0 = 0, t1 = 1
  const axes: [number, number, number, number][] = [[ax, bx, box.x0 - pad, box.x1 + pad], [ay, by, 0, box.h], [az, bz, box.z0 - pad, box.z1 + pad]]
  for (const [a, b, lo, hi] of axes) {
    const d = b - a
    if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) return false; continue }
    let u0 = (lo - a) / d, u1 = (hi - a) / d
    if (u0 > u1) [u0, u1] = [u1, u0]
    t0 = Math.max(t0, u0); t1 = Math.min(t1, u1)
    if (t0 > t1) return false
  }
  return true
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
  // um pouco mais alta e afastada que a câmera de ombro, para a volta ao diorama não ser um salto de estilo
  return {
    tx: px + (nx - px) * k,
    tz: pz + (nz - pz) * k,
    yaw,
    dist: Math.max(4, Math.min(5.6, 2.8 + d * 0.9)),
    pitch: 0.32,
  }
}

/** Ponto que a câmera olha: um pouco à frente de quem corre, para ver para onde vai. */
export function lookAhead(vx: number, vz: number, lead = 0.35, max = 1.8) {
  const lx = vx * lead, lz = vz * lead, l = Math.hypot(lx, lz)
  return l > max ? { x: (lx / l) * max, z: (lz / l) * max } : { x: lx, z: lz }
}

/**
 * Inclinação do olhar (abaixo do horizonte) que põe os pés do jogador em `feetNdc` (ex.: -0,72, logo acima da barra do
 * HUD): ele fica inteiro no terço de baixo, e todo o resto do quadro vai para fachadas, telhados e céu. Parte da posição
 * real da câmera (altura e distância no chão até o jogador), então vale também com o braço encurtado por colisão.
 */
export function feetAim(camY: number, ground: number, fovDeg: number, feetNdc: number) {
  const feetDep = Math.atan2(camY, Math.max(0.1, ground))
  return feetDep - Math.atan(-feetNdc * Math.tan((fovDeg * Math.PI) / 360))
}

/**
 * Pessoa no primeiro plano do diorama: está entre a câmera e o jogador e a borda de baixo do quadro corta o corpo dela
 * (pés abaixo da borda, cabeça ainda dentro). Essa some, como o prédio da frente, para a cabeça solta na borda não ser
 * lida como o jogador (vitrine 5: a Lena atrás do ponto de partida). `feetNdc` e `headNdc` são o y projetado na tela.
 */
export function cutAtBottom(depth: number, playerDepth: number, feetNdc: number, headNdc: number, gap = 0.8) {
  return depth < playerDepth - gap && feetNdc < -1 && headNdc > -1
}

/**
 * Prédio no primeiro plano do diorama: alguma parte dele fica entre a câmera e o jogador (mais perto da câmera que o
 * jogador) e dentro do campo de visão. Esse some, em vez de virar uma parede na frente do quadro (vitrine 1, Turnhalle).
 */
export function inForeground(cx: number, cz: number, yaw: number, hfovDeg: number, box: Box, playerDepth: number, margin = 0.6) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx
  const tanH = Math.tan((hfovDeg * Math.PI) / 360)
  let minD = Infinity, maxD = -Infinity, minL = Infinity, maxL = -Infinity
  for (const x of [box.x0, box.x1]) for (const z of [box.z0, box.z1]) {
    const dx = x - cx, dz = z - cz, d = dx * fx + dz * fz, l = dx * rx + dz * rz
    minD = Math.min(minD, d); maxD = Math.max(maxD, d); minL = Math.min(minL, l); maxL = Math.max(maxL, l)
  }
  if (maxD < -0.5 || minD > playerDepth - margin) return false // atrás da câmera, ou atrás do jogador
  const near = Math.max(0.5, Math.min(maxD, playerDepth)), half = near * tanH + 1
  return maxL > -half && minL < half
}
