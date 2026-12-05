import { describe, it, expect } from 'vitest'
import { startCompanion, followStep, lunaFollows, FOLLOW_M, HOME_M, PET_COOLDOWN_S, RUN_MS, WALK_MS, type CompanionState } from './companion'
import { DE_WORLD, KELLER_HOME, colliders, resolve } from './worlds'

const run = (s: CompanionState, n: number, f: (i: number, s: CompanionState) => Parameters<typeof followStep>[1]) => {
  const out: CompanionState[] = []
  for (let i = 0; i < n; i++) { s = followStep(s, f(i, s)); out.push(s) }
  return out
}

describe('Luna segue o jogador', () => {
  it('chega a ~1,5 m do jogador parado e para ali, sem encostar', () => {
    const steps = run(startCompanion(0, 0), 400, () => ({ target: { x: 6, z: 0 }, following: true, playerMoving: true, dt: 1 / 30 }))
    const last = steps[steps.length - 1]
    const d = Math.hypot(6 - last.x, 0 - last.z)
    expect(d).toBeGreaterThanOrEqual(FOLLOW_M - 1e-6)
    expect(d).toBeLessThanOrEqual(FOLLOW_M + 0.26)
    expect(steps.every(s => Math.hypot(6 - s.x, s.z) >= FOLLOW_M - 1e-6)).toBe(true)
    expect(last.mode).toBe('idle')
  })
  it('anda perto e corre longe (velocidade do clipe)', () => {
    const far = followStep(startCompanion(0, 0), { target: { x: 10, z: 0 }, following: true, playerMoving: true, dt: 0.1 })
    expect(far.mode).toBe('run'); expect(far.x).toBeCloseTo(RUN_MS * 0.1, 6)
    const near = followStep(startCompanion(0, 0), { target: { x: 3, z: 0 }, following: true, playerMoving: true, dt: 0.1 })
    expect(near.mode).toBe('walk'); expect(near.x).toBeCloseTo(WALK_MS * 0.1, 6)
  })
  it('acompanha um jogador andando sem ficar para trás mais que alguns metros', () => {
    let p = { x: 0, z: 0 }
    const steps = run(startCompanion(-2, 0), 900, i => { p = { x: (i / 30) * 1.2, z: Math.sin(i / 60) * 3 }; return { target: p, following: true, playerMoving: true, dt: 1 / 30 } })
    const last = steps[steps.length - 1]
    expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThan(4)
  })
  it('longe demais (troca de cidade), aparece atrás do jogador na distância', () => {
    const s = followStep(startCompanion(-100, 0), { target: { x: 5, z: 5 }, following: true, playerMoving: false, dt: 1 / 30 })
    expect(Math.hypot(5 - s.x, 5 - s.z)).toBeCloseTo(FOLLOW_M, 6)
  })
  it('não atravessa obstáculo da Altstadt (resolve)', () => {
    const col = colliders(DE_WORLD, DE_WORLD.decor)
    const rs = (x: number, z: number) => resolve(DE_WORLD, col, x, z, 0.4) as [number, number]
    // do outro lado do chafariz (0,0, raio ~2,3): ela contorna ou fica fora, nunca dentro
    const steps = run(startCompanion(-5, 0), 300, () => ({ target: { x: 5, z: 0.3 }, following: true, playerMoving: true, dt: 1 / 30, resolve: rs }))
    for (const s of steps) { const [rx, rz] = rs(s.x, s.z); expect(Math.hypot(rx - s.x, rz - s.z)).toBeLessThan(1e-6) }
  })
  it('carinho quando o jogador para ao lado; não repete antes do tempo', () => {
    const steps = run(startCompanion(1.4, 0), 30 * 6, () => ({ target: { x: 0, z: 0 }, following: true, playerMoving: false, dt: 1 / 30 }))
    const first = steps.findIndex(s => s.mode === 'interact')
    expect(first).toBeGreaterThan(0)
    expect(first / 30).toBeGreaterThanOrEqual(0.79)
    // dura um pouco, depois volta a idle e só pede de novo depois do cooldown
    const after = steps.slice(first).findIndex(s => s.mode === 'idle')
    expect(after).toBeGreaterThan(0)
    const again = steps.slice(first + after).findIndex(s => s.mode === 'interact')
    expect(again === -1 || (first + after + again - first) / 30 >= PET_COOLDOWN_S - 0.05).toBe(true)
    // andando, não pede carinho
    const moving = run(startCompanion(1.4, 0), 60, () => ({ target: { x: 0, z: 0 }, following: true, playerMoving: true, dt: 1 / 30 }))
    expect(moving.some(s => s.mode === 'interact')).toBe(false)
  })
  it('sem a Luna na lista, volta para a porta da Frau Keller e não pede carinho', () => {
    const steps = run(startCompanion(-10, -5), 30 * 30, () => ({ target: KELLER_HOME, following: false, playerMoving: false, dt: 1 / 30 }))
    const last = steps[steps.length - 1]
    expect(Math.hypot(KELLER_HOME.x - last.x, KELLER_HOME.z - last.z)).toBeLessThanOrEqual(HOME_M + 0.26)
    expect(steps.some(s => s.mode === 'interact')).toBe(false)
  })
  it('lê o evento idiomas:rpg-companheiros', () => {
    expect(lunaFollows(['luna'])).toBe(true)
    expect(lunaFollows([])).toBe(false)
    expect(lunaFollows(['outro'])).toBe(false)
    expect(lunaFollows(undefined)).toBe(false)
  })
  it('a porta da Frau Keller fica em chão livre, e ela está no mundo alemão', () => {
    const col = colliders(DE_WORLD, DE_WORLD.decor)
    const [rx, rz] = resolve(DE_WORLD, col, KELLER_HOME.x, KELLER_HOME.z, 0.5)
    expect(Math.hypot(rx - KELLER_HOME.x, rz - KELLER_HOME.z)).toBeLessThan(1e-6)
    expect(DE_WORLD.missionNpcs.some(m => m.mission === 'keller' && m.look.model === 'keller')).toBe(true)
  })
})
