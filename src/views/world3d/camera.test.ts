import { describe, expect, it } from 'vitest'
import { CAM, CLOSE_DIST, DIORAMA, feetAim, angleDiff, armClear, behind, clampDist, damp, dampAngle, dioramaDist, followRate, fovFor, lens, inForeground, cutAtBottom, lookAhead, segmentHitsBox, stepArm, talkShot } from './camera'

describe('câmera do mundo 3D', () => {
  it('abre o campo de visão no celular em pé e mantém 50° na paisagem', () => {
    expect(fovFor(16 / 9)).toBe(50)
    const portrait = fovFor(390 / 844)
    expect(portrait).toBeGreaterThan(60)
    expect(portrait).toBeLessThanOrEqual(68)
    expect(fovFor(0)).toBe(50)
  })

  it('suaviza do mesmo jeito em 30 e 60 fps', () => {
    let a = 0, b = 0
    for (let i = 0; i < 30; i++) a = damp(a, 10, 4, 1 / 30)
    for (let i = 0; i < 60; i++) b = damp(b, 10, 4, 1 / 60)
    expect(Math.abs(a - b)).toBeLessThan(1e-9)
  })

  it('gira pelo lado mais curto', () => {
    expect(angleDiff(3, -3)).toBeCloseTo(2 * Math.PI - 6)
    const y = dampAngle(Math.PI - 0.1, -Math.PI + 0.1, 100, 1)
    expect(Math.abs(angleDiff(y, Math.PI))).toBeLessThan(0.11)
  })

  it('volta para trás do jogador só quando ele anda para a frente ou para os lados, e respeita o giro manual', () => {
    const run = { speed: 5.2, sinceManual: 5 }
    expect(followRate({ ...run, forward: 1 })).toBeGreaterThan(2)
    expect(followRate({ ...run, forward: 0 })).toBeGreaterThan(0)
    expect(followRate({ ...run, forward: 0 })).toBeLessThan(followRate({ ...run, forward: 1 }))
    expect(followRate({ ...run, forward: -1 })).toBe(0)
    expect(followRate({ ...run, forward: null })).toBeGreaterThan(0)
    expect(followRate({ speed: 0.5, sinceManual: 5, forward: 1 })).toBe(0)
    expect(followRate({ speed: 5.2, sinceManual: 0.5, forward: 1 })).toBe(0)
    expect(followRate({ speed: 5.2, sinceManual: 1.6, forward: 1 })).toBeLessThan(followRate({ ...run, forward: 1 }))
  })

  it('a câmera atrás de quem olha para +z fica em -z', () => {
    const y = behind(0)
    expect(Math.sin(y)).toBeCloseTo(0)
    expect(Math.cos(y)).toBeCloseTo(-1)
  })

  it('encolhe o braço antes do prédio e devolve devagar', () => {
    const wall = [{ x0: -5, x1: 5, z0: 4, z1: 6, h: 10 }]
    const t = armClear(0, 0, 0, 8, 3, wall)
    expect(t).toBeLessThan(0.5)
    expect(t).toBeGreaterThanOrEqual(0.2)
    expect(armClear(0, 0, Math.PI, 8, 3, wall)).toBe(1)
    // prédio baixo: o braço passa por cima
    expect(armClear(0, 0, 0, 8, 6, [{ ...wall[0], h: 1 }])).toBe(1)
    expect(stepArm(1, 0.4, 1 / 60)).toBe(0.4)
    const back = stepArm(0.4, 1, 1 / 60)
    expect(back).toBeGreaterThan(0.4)
    expect(back).toBeLessThan(0.45)
  })

  it('limita o zoom', () => {
    expect(clampDist(1)).toBe(CAM.minDist)
    expect(clampDist(99)).toBe(CAM.maxDist)
  })

  it('abre no enquadramento do conceito A: 20° (26° em pé), lente 38–40°, jogador ~17% no terço de baixo (Art Bible §9)', () => {
    const wide = 1440 / 900
    const d = dioramaDist(wide)
    expect(d).toBeLessThan(CAM.maxDist)
    const L = lens(d, wide)
    expect(L.s).toBeCloseTo(1)
    expect(L.pitch * 180 / Math.PI).toBeCloseTo(20)
    expect(L.fov).toBeGreaterThanOrEqual(35)
    expect(L.fov).toBeLessThanOrEqual(40)
    const frac = DIORAMA.body / (2 * d * Math.tan(L.fov * Math.PI / 360))
    expect(frac).toBeGreaterThanOrEqual(0.16)
    expect(frac).toBeLessThanOrEqual(0.18)
    expect(L.feet).toBeLessThan(-0.6) // pés logo acima da barra do HUD
    // o dedo ajusta ±3°, dentro dos 20–26°
    for (const t of [-1, 1]) {
      const p = lens(d, wide, t).pitch * 180 / Math.PI
      expect(p).toBeGreaterThanOrEqual(20 - 1e-9)
      expect(p).toBeLessThanOrEqual(26 + 1e-9)
    }
    const tall = 390 / 844
    const T = lens(dioramaDist(tall), tall)
    expect(T.fov).toBe(DIORAMA.fovPortrait)
    expect(T.pitch * 180 / Math.PI).toBeLessThanOrEqual(30 + 1e-9)
    expect(dioramaDist(tall)).toBeLessThan(CAM.maxDist)
  })

  it('põe os pés do jogador acima da barra do HUD, com o resto do quadro para fachadas e céu', () => {
    // câmera a 6,2 m de altura e 13,2 m do jogador, lente de 40°: o centro do quadro mira ~10° abaixo do horizonte
    const dep = feetAim(6.2, 13.2, 40, -0.72)
    const feetDep = Math.atan2(6.2, 13.2)
    const ndc = -Math.tan(feetDep - dep) / Math.tan(20 * Math.PI / 180)
    expect(ndc).toBeCloseTo(-0.72)
    expect(dep * 180 / Math.PI).toBeGreaterThan(8)
    expect(dep * 180 / Math.PI).toBeLessThan(13)
    // braço encurtado (câmera mais perto): mira mais íngreme, e os pés continuam no mesmo lugar da tela
    expect(feetAim(3, 4, 40, -0.72)).toBeGreaterThan(dep)
  })

  it('some o prédio do primeiro plano, não o do fundo nem o de fora do quadro', () => {
    // câmera ao sul (z=20) olhando para o norte (yaw 0), jogador em z=7,5
    const cam = { x: 0, z: 20 }, depth = 12.5
    const turnhalle = { x0: 4.5, x1: 14.5, z0: 12, z1: 19, h: 9 }
    expect(inForeground(cam.x, cam.z, 0, 60, turnhalle, depth)).toBe(true)
    const north = { x0: -5, x1: 5, z0: -14, z1: -8, h: 12 }
    expect(inForeground(cam.x, cam.z, 0, 60, north, depth)).toBe(false)
    const farSide = { x0: 40, x1: 48, z0: 12, z1: 18, h: 9 }
    expect(inForeground(cam.x, cam.z, 0, 60, farSide, depth)).toBe(false)
    const behindCam = { x0: -3, x1: 3, z0: 24, z1: 30, h: 9 }
    expect(inForeground(cam.x, cam.z, 0, 60, behindCam, depth)).toBe(false)
  })

  it('aproximar leva à câmera de ombro, que volta para trás do jogador', () => {
    const L = lens(CLOSE_DIST - 1, 16 / 9)
    expect(L.s).toBe(0)
    expect(L.pitch).toBeCloseTo(0.3)
    expect(L.fov).toBe(fovFor(16 / 9))
    expect(L.lookY).toBeGreaterThan(1.5)
    const mid = lens((CLOSE_DIST + dioramaDist(16 / 9)) / 2, 16 / 9)
    expect(mid.s).toBeGreaterThan(0.3)
    expect(mid.s).toBeLessThan(0.7)
  })

  it('acha o prédio entre a câmera alta e o jogador', () => {
    const house = { x0: -3, x1: 3, z0: 2, z1: 6, h: 9 }
    expect(segmentHitsBox(0, 14, 16, 0, 1, 0, house)).toBe(true)
    // câmera do outro lado
    expect(segmentHitsBox(0, 14, -16, 0, 1, 0, house)).toBe(false)
    // prédio baixo: a linha passa por cima
    expect(segmentHitsBox(0, 14, 16, 0, 1, 0, { ...house, h: 2 })).toBe(false)
    // de lado
    expect(segmentHitsBox(10, 14, 16, 10, 1, 0, house)).toBe(false)
  })

  it('na conversa enquadra por cima do ombro, com o morador à frente', () => {
    const s = talkShot(0, 0, 0, 2, 0.3)
    // câmera atrás do jogador (lado -z), de lado o bastante para ver os dois rostos
    expect(Math.cos(s.yaw)).toBeLessThan(-0.7)
    expect(Math.abs(Math.sin(s.yaw))).toBeGreaterThan(0.4)
    expect(s.tz).toBeGreaterThan(0)
    expect(s.tz).toBeLessThan(1)
    expect(s.dist).toBeGreaterThanOrEqual(4)
    expect(s.dist).toBeLessThanOrEqual(5.6)
    // escolhe o ombro do lado em que a câmera já está
    const other = talkShot(0, 0, 0, 2, -0.3)
    expect(Math.sign(Math.sin(other.yaw))).toBe(-Math.sign(Math.sin(s.yaw)))
  })

  it('olha à frente de quem corre, com teto', () => {
    expect(lookAhead(0, 0)).toEqual({ x: 0, z: 0 })
    const l = lookAhead(0, 5.2)
    expect(l.z).toBeCloseTo(1.82, 1)
    expect(Math.hypot(lookAhead(20, 0).x, 0)).toBeCloseTo(1.8)
  })
})

describe('pessoa cortada pela borda de baixo', () => {
  it('some quem fica entre a câmera e o jogador com o corpo atravessando a borda', () => {
    expect(cutAtBottom(10, 14, -1.3, -0.85)).toBe(true)
  })
  it('fica quem está inteiro no quadro, atrás do jogador ou ao lado dele', () => {
    expect(cutAtBottom(10, 14, -0.9, -0.5)).toBe(false)
    expect(cutAtBottom(16, 14, -1.3, -0.85)).toBe(false)
    expect(cutAtBottom(13.5, 14, -1.3, -0.85)).toBe(false)
  })
  it('não mexe em quem já está todo fora do quadro', () => {
    expect(cutAtBottom(5, 14, -2, -1.4)).toBe(false)
  })
})
