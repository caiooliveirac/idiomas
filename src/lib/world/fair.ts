// Overlay permanente da feira ficcional na praça de Freiburg. As bancas usam o raio de
// colisão do mercado; sem asset HD, o terreno e os pontos de interação continuam idênticos.
import { GRID_W, GRID_H, type Npc } from '../game/city'
import type { Look, Placed, Prop, World } from './worlds'

// Identidade e posição em metros, independentemente de renderizador, rotina ou retorno.
export const FAIR_ANCHORS = {
  brandt: { id: 'herr-brandt', x: -3.65, z: 0.8 },
  meier: { id: 'herr-meier', x: 4.75, z: 2.45 },
  brandtStall: { id: 'antiquariat-brandt', x: -4.8, z: -0.9 },
  meierStall: { id: 'ersatzteile-meier', x: 5.0, z: 0.4 },
  exhibit: { id: 'vitrine-b17', x: -4.2, y: 1.13, z: -0.9 },
} as const
export const BRANDT_STALL = FAIR_ANCHORS.brandtStall.id
export const MEIER_STALL = FAIR_ANCHORS.meierStall.id
const stalls: Prop[] = [
  { kind: 'stall', station: BRANDT_STALL, x: FAIR_ANCHORS.brandtStall.x, z: FAIR_ANCHORS.brandtStall.z, text: ['Antiquariat Brandt'] },
  { kind: 'stall', station: MEIER_STALL, x: FAIR_ANCHORS.meierStall.x, z: FAIR_ANCHORS.meierStall.z, text: ['Ersatzteile · Meier'] },
]
export const hasFair = (world: World) => world.code === 'de' && world.props.some(p => p.station === BRANDT_STALL)

const people: { id: string; role: string; name: string; x: number; z: number; line: string; look: Look }[] = [
  { ...FAIR_ANCHORS.brandt, role: 'Antiquário', name: 'Herr Brandt',
    line: 'Sehen Sie den Abdruck im Samt? Da sollte mein Kompass liegen.', look: { model: 'base_old', colors: { Shirt: '#455c50', Pants: '#504032', Hair: '#918473' } } },
  { ...FAIR_ANCHORS.meier, role: 'Comerciante de peças', name: 'Herr Meier',
    line: 'Ein Glas ausmessen kann jeder. Das richtige im Schubfach finden, das ist was anderes.', look: { model: 'worker', colors: { Shirt: '#526c82', Pants: '#3c3430', Hair: '#372a22' } } },
]
export const fairResidentName = (id: string) => people.find(p => p.id === id)?.name
export const fairResident = (id: string) => people.some(p => p.id === id)
function fairNpc(p: typeof people[number], x: number, y: number): Npc {
  return { id: p.id, role: p.role, line: p.line, go: '#feira', done: false, tint: 30, x, y }
}

export function withFair(world: World): World {
  if (world.code !== 'de' || hasFair(world)) return world
  return { ...world, title: 'Freiburg · Münsterplatz', props: [...world.props, ...stalls],
    say: (npc, ctx) => people.find(p => p.id === npc.id)?.line ?? world.say(npc, ctx) }
}

export function withFairResidents(world: World, placed: Placed[]): Placed[] {
  if (!hasFair(world)) return placed
  const residents = people.map(p => ({ npc: fairNpc(p, p.x, p.z), x: p.x, z: p.z, look: p.look, name: p.name }))
  return [...placed.filter(p => !fairResident(p.npc.id)), ...residents]
}

// A cidade 2.5D usa tiles, não metros. Uma transformação única conserva os pontos da praça.
export const FAIR_TILE_PER_METER = 0.25
export const fairTile = (point: { x: number; z: number }) => ({
  x: GRID_W / 2 + point.x * FAIR_TILE_PER_METER,
  y: GRID_H / 2 + point.z * FAIR_TILE_PER_METER,
})
export function fairMapAnchors(code: string, npcs: Npc[], brandtMemory?: string) {
  if (code !== 'de') return { npcs, stalls: [], exhibit: null }
  const residents = people.map(p => {
    const { x, y } = fairTile(p)
    const npc = fairNpc(p, x, y)
    return p.id === FAIR_ANCHORS.brandt.id && brandtMemory ? { ...npc, line: brandtMemory } : npc
  })
  return {
    npcs: [...residents, ...npcs.filter(n => !fairResident(n.id))],
    stalls: stalls.map(p => ({ id: p.station!, name: p.text![0], ...fairTile(p) })),
    exhibit: { id: FAIR_ANCHORS.exhibit.id, ...fairTile(FAIR_ANCHORS.exhibit), h: FAIR_ANCHORS.exhibit.y * FAIR_TILE_PER_METER },
  }
}
