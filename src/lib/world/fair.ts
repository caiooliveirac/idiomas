// Overlay permanente da feira ficcional na praça de Freiburg. As bancas usam o raio de
// colisão do mercado; sem asset HD, o terreno e os pontos de interação continuam idênticos.
import type { Npc } from '../game/city'
import type { Look, Placed, Prop, World } from './worlds'

export const BRANDT_STALL = 'antiquariat-brandt'
export const MEIER_STALL = 'ersatzteile-meier'
const stalls: Prop[] = [
  { kind: 'stall', station: BRANDT_STALL, x: -4.8, z: -0.9, text: ['Antiquariat Brandt'] },
  { kind: 'stall', station: MEIER_STALL, x: 5.0, z: 0.4, text: ['Ersatzteile · Meier'] },
]
export const hasFair = (world: World) => world.code === 'de' && world.props.some(p => p.station === BRANDT_STALL)

const people: { id: string; role: string; name: string; x: number; z: number; line: string; look: Look }[] = [
  { id: 'herr-brandt', role: 'Antiquário', name: 'Herr Brandt', x: -3.65, z: 0.8,
    line: 'Sehen Sie den Abdruck im Samt? Da sollte mein Kompass liegen.', look: { model: 'base_old', colors: { Shirt: '#455c50', Pants: '#504032', Hair: '#918473' } } },
  { id: 'herr-meier', role: 'Comerciante de peças', name: 'Herr Meier', x: 4.75, z: 2.45,
    line: 'Ein Glas ausmessen kann jeder. Das richtige im Schubfach finden, das ist was anderes.', look: { model: 'worker', colors: { Shirt: '#526c82', Pants: '#3c3430', Hair: '#372a22' } } },
]

export function withFair(world: World): World {
  if (world.code !== 'de' || hasFair(world)) return world
  return { ...world, title: 'Freiburg · Münsterplatz', props: [...world.props, ...stalls],
    say: (npc, ctx) => people.find(p => p.id === npc.id)?.line ?? world.say(npc, ctx) }
}

export function withFairResidents(world: World, placed: Placed[]): Placed[] {
  if (!hasFair(world)) return placed
  const residents = people.filter(p => !placed.some(other => other.npc.id === p.id)).map(p => {
    const npc: Npc = { id: p.id, role: p.role, line: p.line, go: '#feira', done: false, tint: 30, x: p.x, y: p.z }
    return { npc, x: p.x, z: p.z, look: p.look, name: p.name }
  })
  return [...placed, ...residents]
}
