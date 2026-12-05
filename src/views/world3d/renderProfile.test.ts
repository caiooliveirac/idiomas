import { describe, expect, it } from 'vitest'
import { renderProfile, startDynRes, stepDynRes, clampDynRes, SLOW_MS, FAST_MS } from './renderProfile'

const run = (s: ReturnType<typeof startDynRes>, ms: number, n: number, p = renderProfile('alta', true, 3)) => {
  for (let i = 0; i < n; i++) s = stepDynRes(s, ms, p)
  return s
}

describe('perfis de render', () => {
  it('celular de tela 3x no alto: 2,5x, sombra 2048 e pós como no desktop', () => {
    const p = renderProfile('alta', true, 3)
    expect(p.maxPr).toBe(2.5)
    expect(p.minPr).toBe(1.25)
    expect(p.shadow).toBe(true)
    expect(p.shadowSize).toBe(2048)
    expect(p.post).toBe(true)
  })
  it('nunca passa da tela do aparelho', () => {
    expect(renderProfile('alta', true, 1).maxPr).toBe(1)
    expect(renderProfile('alta', false, 1).minPr).toBe(1)
    expect(renderProfile('leve', false, 1).maxPr).toBe(1)
  })
  it('leve no celular fica sem pós, com sombra curta e ao menos 1x', () => {
    const p = renderProfile('leve', true, 3)
    expect(p.post).toBe(false)
    expect(p.shadow).toBe(true)
    expect(p.minPr).toBe(1)
  })
  it('monitor 1x no alto desenha a 1,5x (supersampling)', () => {
    expect(renderProfile('alta', false, 1).maxPr).toBe(1.5)
    expect(renderProfile('alta', false, 2).maxPr).toBe(2)
  })
  it('desktop alto liga o pós-processamento e a sombra 4096', () => {
    expect(renderProfile('alta', false, 2).post).toBe(true)
    expect(renderProfile('alta', false, 2).shadowSize).toBe(4096)
  })
})

describe('resolução dinâmica', () => {
  it('quadro lento baixa a resolução até o piso e só então conta janelas lentas', () => {
    const p = renderProfile('alta', true, 3)
    let s = run(startDynRes(p), SLOW_MS * 1.3, 900)
    expect(s.pr).toBe(p.minPr)
    s = run(s, SLOW_MS * 1.3, 100)
    expect(s.floorSlow).toBeGreaterThanOrEqual(2)
  })
  it('quadro rápido devolve a resolução até o teto', () => {
    const p = renderProfile('alta', true, 3)
    let s = { ...startDynRes(p), pr: p.minPr }
    s = run(s, FAST_MS / 2, 1000)
    expect(s.pr).toBe(p.maxPr)
  })
  it('na faixa boa não mexe', () => {
    const p = renderProfile('alta', true, 3)
    const s = run(startDynRes(p), (SLOW_MS + FAST_MS) / 2, 600)
    expect(s.pr).toBe(p.maxPr)
  })
  it('trocar de perfil cabe o pixel ratio no novo intervalo', () => {
    const s = clampDynRes({ ...startDynRes(renderProfile('alta', true, 3)), pr: 2 }, renderProfile('leve', true, 3))
    expect(s.pr).toBe(1.5)
  })
})
