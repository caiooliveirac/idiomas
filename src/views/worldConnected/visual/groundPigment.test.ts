import { describe, expect, it } from 'vitest'
import { ALTSTADT, LANDSTRASSE } from '../../../lib/world/regions/de-altstadt'
import { groundPigment } from './groundPigment'

describe('pigmento pré-calculado do terreno', () => {
  it('repete a receita sem repetição em blocos e distingue pedra, estrada e campo', () => {
    const image = groundPigment(ALTSTADT, 76, 62, 152, 124)
    const pixel = (x: number, z: number) => {
      const i = ((Math.floor((31 - z) * 2) * 152) + Math.floor((x + 38) * 2)) * 4
      return [...image.subarray(i, i + 4)]
    }
    expect(image).toEqual(groundPigment(ALTSTADT, 76, 62, 152, 124))
    const gravel = pixel(-33, -1.5), meadow = pixel(33, 0), stone = pixel(0, 1)
    expect(gravel[0] - gravel[2]).toBeGreaterThan(stone[0] - stone[2])
    expect(meadow[1]).toBeGreaterThan(meadow[0])
    expect(new Set(Array.from({ length: 20 }, (_, i) => pixel(i / 2, 2).join(','))).size).toBeGreaterThan(12)
    expect([gravel[3], meadow[3], stone[3]]).toEqual([255, 255, 255])
  })

  it('pinta a estrada provisória com a mesma receita de cascalho', () => {
    const data = groundPigment(LANDSTRASSE, 30, 18, 31, 19)
    const middle = (9 * 31 + 15) * 4
    expect(data[middle]).toBeGreaterThan(data[middle + 1])
    expect(data[1]).toBeGreaterThan(data[0])
  })
})
