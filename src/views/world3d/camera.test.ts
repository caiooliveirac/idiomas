import { describe, expect, it } from 'vitest'
import { CAM, angleDiff, armClear, behind, clampDist, damp, dampAngle, followRate, fovFor, lookAhead, pitchAt, stepArm, talkShot } from './camera'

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

  it('limita o zoom e desce a câmera de perto', () => {
    expect(clampDist(1)).toBe(CAM.minDist)
    expect(clampDist(99)).toBe(CAM.maxDist)
    expect(pitchAt(0.4, CAM.maxDist)).toBeCloseTo(0.4)
    expect(pitchAt(0.4, CAM.minDist)).toBeCloseTo(0.28)
  })

  it('na conversa enquadra por cima do ombro, com o morador à frente', () => {
    const s = talkShot(0, 0, 0, 2, 0.3)
    // câmera atrás do jogador (lado -z), de lado o bastante para ver os dois rostos
    expect(Math.cos(s.yaw)).toBeLessThan(-0.7)
    expect(Math.abs(Math.sin(s.yaw))).toBeGreaterThan(0.4)
    expect(s.tz).toBeGreaterThan(0)
    expect(s.tz).toBeLessThan(1)
    expect(s.dist).toBeGreaterThanOrEqual(3.2)
    expect(s.dist).toBeLessThanOrEqual(4.8)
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
