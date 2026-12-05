// Profissão como universo (direção criativa §6): uma madrugada de aprendiz na padaria da Frau Hug.
// Desde 05/12/2026 o conteúdo mora em DADO: src/data/rpg/historias/padaria.json (formato "historia/1",
// src/lib/rpg/conteudo/formato.ts). Este arquivo só reexporta o pacote compilado com os nomes antigos,
// para quem já importava daqui. Para mudar fala, passo ou item, edite o JSON (skill criar-historia).
import { pacoteJson } from '../conteudo/registro'
import type { QuestDef } from '../quest'
import type { PilotLine } from '../pilotLines'

export const PADARIA_ID = 'pad-madrugada'
export const PADARIA_PACK = pacoteJson('padaria')
const story = PADARIA_PACK.story(PADARIA_ID, 'A0')!

export const PADARIA_NPCS = PADARIA_PACK.npcs
export const PADARIA_ITEMS = PADARIA_PACK.items
export const PADARIA_FATOS = PADARIA_PACK.fatos!
export const PADARIA_MEMORIA = PADARIA_PACK.memoria!
export const padariaQuest = (): QuestDef => structuredClone(story.def)
export const padariaLineFor = (edgeId: string): PilotLine | undefined => story.lineFor(edgeId)
export const PADARIA_LINES: PilotLine[] = [...new Set(story.def.nos.flatMap(n => n.saidas).map(e => story.lineFor(e.id)).filter(Boolean))]
