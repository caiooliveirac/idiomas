// Histórias jogáveis na janela Aventura: a missão-piloto do mapa e os capítulos dos vínculos (RPG-23).
// Um só catálogo e um só elenco para o mundo: o inventário do personagem é único (D-91), então todo item
// de qualquer história precisa estar aqui.
import { FAIR_ITEMS } from './fair'
import { catalog } from './items'
import type { CollectionDef } from './collections'
import type { QuestDef } from './quest'
import { MAP_COLLECTION, PILOT_ITEMS, PILOT_NPCS, pilotQuest, type PilotLevel } from './pilot'
import { lineFor as pilotLineFor, type PilotLine } from './pilotLines'
import { LUNA_BOND, LUNA_ITEMS, LUNA_NPCS, lunaLineFor, lunaQuest } from './luna'
import { RELOGIO_ITEMS, RELOGIO_NPCS, relogioLineFor, relogioQuest } from './relogio'
import type { BondDef } from './bonds'

export const WORLD_CATALOG = catalog([...PILOT_ITEMS, ...LUNA_ITEMS, ...RELOGIO_ITEMS, ...FAIR_ITEMS])
export const WORLD_NPCS: Record<string, { nome: string; papel: string; lingua: string }> = { ...PILOT_NPCS, ...LUNA_NPCS, ...RELOGIO_NPCS }
export const BONDS: BondDef[] = [LUNA_BOND]

export interface Story {
  id: string // id da quest
  def: QuestDef
  lineFor: (edgeId: string) => PilotLine | undefined
  colecao?: CollectionDef
  fim: string // o que a conclusão desbloqueia, em português
  vinculo?: { bond: BondDef; capitulo: string }
}

export const PILOT_ID = 'piloto-mapa'
export const RELOGIO_ID = 'feira-relogio'

export function storyOf(id: string, level: PilotLevel): Story | null {
  if (id === PILOT_ID) return { id, def: pilotQuest(level), lineFor: pilotLineFor, colecao: MAP_COLLECTION, fim: 'Desbloqueado: exposição do mapa na sua casa e uma pista para a próxima rota.' }
  if (id === RELOGIO_ID) return { id, def: relogioQuest(), lineFor: relogioLineFor, fim: 'O objeto, a plaqueta ou o dinheiro ficam com você, com a procedência na aba Casa. Volte outro dia: as pessoas lembram.' }
  for (const bond of BONDS) {
    const ch = bond.capitulos.find(c => c.quest === id)
    const def = ch && lunaQuest(ch.quest)
    if (ch && def) return { id, def, lineFor: lunaLineFor, fim: ch.companheiro ? 'A Luna agora pode passear com você pelo mundo (ligue em Vizinhos).' : 'A Frau Keller vai lembrar disso.', vinculo: { bond, capitulo: ch.id } }
  }
  return null
}
