// Registro de interiores. Cada receita se liga ao lote pelo ID estável.
import { connectInterior } from '../../doors'
import type { RegionDef, RegionLot } from '../../region'
import type { RegionAssets } from '../../regionValidation'
import { antiquariat, leseraum, werkstatt, weinstube, STORY_ASSETS } from './story'
import { archives, bibliotheque, boulangerie } from './saint-claire'
import { apotheke } from './apotheke'

export const INTERIOR_ASSETS: RegionAssets = {
  ...STORY_ASSETS,
  'ground/interior': { bytes: 0, offline: true },
  'interior/sign': { bytes: 0, offline: true },
  'resident/woman': { bytes: 0, offline: true, dependencies: ['woman'] },
}

interface Registration {
  parent: string
  lotId: string
  make(lot: RegionLot): RegionDef
}
const registrations: readonly Registration[] = [
  { parent: 'de-altstadt', lotId: 'apotheke', make: apotheke },
  { parent: 'de-altstadt', lotId: 'werkstatt', make: werkstatt },
  { parent: 'de-altstadt', lotId: 'antiquariat', make: antiquariat },
  { parent: 'de-altstadt', lotId: 'antiquariat-archiv', make: leseraum },
  { parent: 'de-altstadt', lotId: 'gasthaus', make: weinstube },
  { parent: 'fr-saint-claire', lotId: 'archives', make: archives },
  { parent: 'fr-saint-claire', lotId: 'bibliotheque', make: bibliotheque },
  { parent: 'fr-saint-claire', lotId: 'boulangerie', make: boulangerie },
]

export function withInteriors(outdoors: readonly RegionDef[]): RegionDef[] {
  for (const spec of registrations) if (!outdoors.some(region => region.id === spec.parent))
    throw new Error(`Região pai de interior ausente: ${spec.parent}`)
  const rooms: RegionDef[] = []
  const parents = outdoors.map(original => {
    let parent = original
    for (const spec of registrations.filter(item => item.parent === original.id)) {
      const lot = parent.lots.find(l => l.id === spec.lotId)
      if (!lot) throw new Error(`${parent.id}: lote de interior ausente: ${spec.lotId}`)
      const room = spec.make(lot)
      if (room.parentLot !== spec.lotId) throw new Error(`${room.id}: fábrica não corresponde ao lote ${spec.lotId}`)
      parent = connectInterior(parent, room)
      rooms.push(room)
    }
    return parent
  })
  return [...parents, ...rooms]
}
