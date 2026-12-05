import { describe, expect, it } from 'vitest'
import { selectedArteId } from '../../render'
import { estimateTextureBytes } from './manifest'
import {
  directionRowFromRelativeYaw,
  frameColForMotion,
  spriteIdForResident,
  spriteIdForTownsfolk,
} from './sprites'

describe('Protótipo B · HD-2D (direção, quadros e roteamento)', () => {
  it('mapeia os 8 ângulos relativos à câmera nas linhas 0..7 sem inversão', () => {
    const step = Math.PI / 4
    expect(directionRowFromRelativeYaw(0, 0)).toBe(0) // S (frente para a câmera)
    expect(directionRowFromRelativeYaw(step, 0)).toBe(1) // SW (frente-dir)
    expect(directionRowFromRelativeYaw(2 * step, 0)).toBe(2) // W (dir)
    expect(directionRowFromRelativeYaw(3 * step, 0)).toBe(3) // NW (costas-dir)
    expect(directionRowFromRelativeYaw(Math.PI, 0)).toBe(4) // N (costas)
    expect(directionRowFromRelativeYaw(5 * step, 0)).toBe(5) // NE (costas-esq)
    expect(directionRowFromRelativeYaw(-2 * step, 0)).toBe(6) // E (esq)
    expect(directionRowFromRelativeYaw(-step, 0)).toBe(7) // SE (frente-esq)

    // Órbita de 90° na câmera compensa exatamente o mesmo ângulo no avatar
    expect(directionRowFromRelativeYaw(Math.PI / 2, Math.PI / 2)).toBe(0)
    expect(directionRowFromRelativeYaw(-Math.PI / 2, Math.PI / 2)).toBe(4)
  })

  it('alterna corretamente entre quadros de parado (0..3) e caminhada (4..7)', () => {
    expect(frameColForMotion(0, 0, 0)).toBe(0)
    expect(frameColForMotion(0, 0, 1)).toBe(1)
    expect(frameColForMotion(0, 0, 6)).toBe(2) // piscada
    expect(frameColForMotion(4.5, 0, 0)).toBe(4)
    expect(frameColForMotion(4.5, 1, 0)).toBe(5)
    expect(frameColForMotion(4.5, 2, 0)).toBe(6)
    expect(frameColForMotion(4.5, 3, 0)).toBe(7)
    expect(frameColForMotion(4.5, 4, 0)).toBe(4)
  })

  it('atribui folhas de sprites dedicadas ao elenco principal de Freiburg', () => {
    expect(spriteIdForResident('hug', undefined, 'Frau Hug · Bäckerei').id).toBe('frau_hug')
    expect(spriteIdForResident('mercado', undefined, 'Frau Yilmaz · Marktstand').id).toBe('frau_yilmaz')
    expect(spriteIdForResident('consulta', undefined, 'Dr. Weber · Notaufnahme').id).toBe('dr_weber')
    expect(spriteIdForResident('pitch', undefined, 'Lena · Gründerzentrum').id).toBe('lena')
    expect(spriteIdForResident('keller', undefined, 'Frau Keller · Nachbarin').id).toBe('frau_keller')
    expect(spriteIdForResident('morador-1', 'Bibliotecária', 'Frau Lindner · Bibliothek').id).toBe('frau_lindner')
    expect(spriteIdForResident('morador-2', 'Radialista', 'Jonas · Radio Altstadt').id).toBe('jonas')
  })

  it('seleciona sprites determinísticos para moradores de rotina', () => {
    const a = spriteIdForTownsfolk('cidade-res-ruf', 'Herr Ruf')
    const b = spriteIdForTownsfolk('cidade-res-ruf', 'Herr Ruf')
    expect(a).toEqual(b)
    expect(spriteIdForTownsfolk('frau-hug', 'Frau Hug').id).toBe('frau_hug')
  })

  it('lê ?arte=<id> tanto da query string quanto do hash', () => {
    expect(selectedArteId({ search: '?arte=b', hash: '#campanha' })).toBe('b')
    expect(selectedArteId({ search: '', hash: '#campanha?arte=B' })).toBe('b')
    expect(selectedArteId({ search: '?arte=../x', hash: '' })).toBeNull()
    expect(selectedArteId({ search: '', hash: '#campanha' })).toBeNull()
  })

  it('estima memória de textura RGBA8 com e sem mipmaps', () => {
    expect(estimateTextureBytes(1024, 1024, false)).toBe(4_194_304)
    expect(estimateTextureBytes(1024, 1024, true)).toBe(5_592_405)
  })
})
