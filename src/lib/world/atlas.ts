import type { AtlasNode, RegionDef } from './region'

export type AtlasLink = readonly [from: string, to: string]

export const atlasNodes: readonly AtlasNode[] = [
  { id: 'de-altstadt', lang: 'de', name: 'Freiburg · Münsterplatz', place: 'Alemanha',
    description: 'Münster de arenito, Kaufhaus, mercado e Bächle: uma Münsterplatz compacta e estilizada.', map: { u: 0.49, v: 0.27 }, status: 'available' },
  { id: 'fr-saint-claire', lang: 'fr', name: 'Quartier Saint-Claire', place: 'França',
    description: 'Praça de calcário, padaria e cafés. A Route des Champs cruza um riacho entre campos de lavanda e trigo.',
    map: { u: 0.44, v: 0.34 }, status: 'available' },
  { id: 'es-plaza-mayor', lang: 'es', name: 'Plaza Mayor', place: 'Espanha',
    description: 'Uma praça cercada de arcadas, com caminho planejado para a França.',
    map: { u: 0.40, v: 0.40 }, status: 'planned' },
  { id: 'ja-machiya', lang: 'ja', name: '町家の街並み', place: 'Japão',
    description: 'Um bairro de casas machiya e ruas comerciais históricas.',
    map: { u: 0.88, v: 0.42 }, status: 'planned' },
  { id: 'zh-siheyuan', lang: 'zh', name: '四合院', place: 'China antiga',
    description: 'Ruas e pátios inspirados na arquitetura tradicional chinesa.',
    map: { u: 0.75, v: 0.48 }, status: 'planned' },
]

// Rotas por atlas. Os caminhos a pé entre regiões disponíveis vêm da planta.
export const atlasLinks: readonly AtlasLink[] = [
  ['fr-saint-claire', 'es-plaza-mayor'],
  ['es-plaza-mayor', 'ja-machiya'],
  ['ja-machiya', 'zh-siheyuan'],
]

export function walkingLinks(regions: ReadonlyMap<string, RegionDef>): AtlasLink[] {
  const paths: AtlasLink[] = []
  for (const region of regions.values()) {
    const destinations = new Set(region.exits.map(exit => exit.toRegion))
    for (const to of destinations) if (region.id < to) paths.push([region.id, to])
  }
  return paths
}

export function validateAtlas(nodes: readonly AtlasNode[], links: readonly AtlasLink[], regions: readonly RegionDef[]) {
  const index = new Map(nodes.map(node => [node.id, node]))
  const errors: string[] = []
  for (const region of regions) {
    if (index.get(region.id)?.status !== 'available') errors.push(`${region.id}: região sem nó disponível no atlas`)
  }
  const seen = new Set<string>()
  for (const [from, to] of links) {
    const id = [from, to].sort().join(':')
    if (from === to || !index.has(from) || !index.has(to) || seen.has(id)) errors.push(`Ligação inválida no atlas: ${from} ↔ ${to}`)
    seen.add(id)
  }
  return errors
}

export function reachableOnAtlas(from: string, nodes: readonly AtlasNode[], links: readonly AtlasLink[]) {
  const active = new Set(nodes.filter(node => node.status === 'available').map(node => node.id))
  const reachable = new Set<string>()
  if (!active.has(from)) return reachable
  const frontier = [from]
  reachable.add(from)
  for (const current of frontier) {
    for (const [a, b] of links) {
      const next = a === current ? b : b === current ? a : null
      if (!next || !active.has(next) || reachable.has(next)) continue
      reachable.add(next)
      frontier.push(next)
    }
  }
  reachable.delete(from)
  return reachable
}
