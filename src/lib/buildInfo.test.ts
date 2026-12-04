import { describe, expect, it } from 'vitest'
import { brasilia, versionLabel, BUILD } from './buildInfo'

describe('buildInfo', () => {
  it('converte o instante UTC para o horário de Brasília', () => {
    expect(brasilia('2026-12-04T17:32:00Z')).toBe('04/12/2026 14:32')
    // virada do dia em UTC ainda é o dia anterior em Brasília
    expect(brasilia('2026-01-01T02:05:00Z')).toBe('31/12/2025 23:05')
  })
  it('monta o texto com hash e data', () => {
    expect(versionLabel({ commit: 'a1b2c3d', time: '2026-12-04T17:32:00Z' })).toBe('versão a1b2c3d · 04/12/2026 14:32 (Brasília)')
  })
  it('sem git nem data mostra só dev', () => {
    expect(versionLabel({ commit: '', time: '' })).toBe('versão dev')
    expect(versionLabel({ commit: 'dev', time: 'lixo' })).toBe('versão dev')
  })
  it('fora do vite build as constantes caem em dev', () => {
    expect(BUILD.commit).toBe('dev')
  })
})
