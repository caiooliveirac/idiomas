import { describe, it, expect } from 'vitest'
import { DE_WORLD, ES_WORLD, placeNpcs, worldFor } from '../../../lib/world/worlds'
import { stations, npcs } from '../../../lib/game/city'
import { mapMarks, bounds, fit, screenAngle, pickMark, withQuest, type Mark } from './marks'

const city = { due: 3, newCards: 5, beast: null, quests: null, combos: [], leech: null } as unknown as Parameters<typeof stations>[0]
const st = stations(city), np = npcs('de', city)

describe('HUD · marcas do mapa', () => {
  for (const w of [DE_WORLD, ES_WORLD, worldFor('ja', 'こんにちは', '#c00')]) {
    it(`${w.code}: cada prédio da Campanha vira marca dentro do mapa`, () => {
      const m = mapMarks(w, placeNpcs(w, np), st, id => id)
      const ids = new Set(m.filter(x => x.kind === 'station').map(x => x.id))
      for (const s of st) if (w.buildings.some(b => b.station === s.id) || w.props.some(p => p.station === s.id)) expect(ids.has(s.id)).toBe(true)
      const r = bounds(w, m)
      for (const x of m) { expect(x.x).toBeGreaterThan(r.x0); expect(x.x).toBeLessThan(r.x1); expect(x.z).toBeGreaterThan(r.z0); expect(x.z).toBeLessThan(r.z1) }
    })
  }
  it('arquivo com cards vencidos fica "todo"; missão sem título some (menos morador do RPG)', () => {
    const m = mapMarks(DE_WORLD, [], st, () => null)
    expect(m.find(x => x.id === 'arquivo')?.state).toBe('todo')
    expect(m.filter(x => x.kind === 'mission').map(x => x.id).sort()).toEqual(['hug', 'keller']) // só os moradores do RPG ficam
  })
  it('fit mantém a proporção e volta ao mesmo ponto', () => {
    const f = fit({ x0: -10, x1: 10, z0: -5, z1: 5 }, 200, 200)
    expect(f.to(0, 0)).toEqual([100, 100])
    const [x, z] = f.from(...f.to(3, -2)); expect(x).toBeCloseTo(3); expect(z).toBeCloseTo(-2)
  })
  it('seta: yaw 0 (para +z, sul) aponta para baixo; π (norte) para cima', () => {
    expect(Math.abs(screenAngle(0))).toBeCloseTo(Math.PI)
    expect(screenAngle(Math.PI)).toBeCloseTo(0)
    expect(screenAngle(Math.PI / 2)).toBeCloseTo(Math.PI / 2) // leste → direita
  })
  it('toque no mapa pega a marca mais perto', () => {
    const m = mapMarks(DE_WORLD, [], st, id => id)
    const a = m[0]
    expect(pickMark(m, a.x + 0.5, a.z)?.id).toBe(a.id)
    expect(pickMark(m, 9999, 9999)).toBeNull()
  })
})

describe('withQuest', () => {
  const ms: Mark[] = [
    { kind: 'mission', id: 'mercado', x: 0, z: 0, name: 'Frau Yilmaz', label: 'feira', state: 'idle', h: 2 },
    { kind: 'station', id: 'mercado', x: 1, z: 1, name: 'Markt', label: 'prédio', state: 'idle', h: 3 },
  ]
  it('marca só o morador do próximo passo, não o prédio de mesmo id', () => {
    const r = withQuest(ms, 'frau-yilmaz')
    expect(r[0]).toMatchObject({ quest: true, state: 'todo' })
    expect(r[1].quest).toBeUndefined()
  })
  it('morador sem corpo no mundo ou sem aventura não muda nada', () => {
    expect(withQuest(ms, 'mme-laurent')).toBe(ms)
    expect(withQuest(ms, undefined)).toBe(ms)
  })
})

describe('withQuest com convites', () => {
  it('marca a aventura e quem convida ao mesmo tempo', () => {
    const ms: Mark[] = [
      { kind: 'mission', id: 'mercado', x: 0, z: 0, name: 'Frau Yilmaz', label: 'feira', state: 'idle', h: 2 },
      { kind: 'mission', id: 'keller', x: 5, z: 0, name: 'Frau Keller', label: 'vizinha', state: 'idle', h: 2 },
    ]
    const r = withQuest(ms, ['frau-yilmaz', 'frau-keller', undefined])
    expect(r.every(m => m.quest)).toBe(true)
  })
})

describe('moradores do RPG no mapa (Frau Keller, Frau Hug)', () => {
  it('entram como marca de conversa mesmo sem missão do W06', async () => {
    const { mapMarks } = await import('./marks')
    const { DE_WORLD } = await import('../../../lib/world/worlds')
    const ms = mapMarks(DE_WORLD, [], [], () => null)
    expect(ms.filter(m => m.kind === 'mission').map(m => m.id).sort()).toEqual(['hug', 'keller'])
  })
})
