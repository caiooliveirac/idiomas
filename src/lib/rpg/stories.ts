// Histórias jogáveis na janela Aventura. Cada frente do sandbox entrega um StoryPack (itens, pessoas,
// vínculos, histórias, fatos e memórias) e o registra com UMA linha em PACKS, abaixo. O resto do mundo
// (catálogo único do inventário, D-91; elenco; diário; Vizinhos) sai da soma dos pacotes, então ninguém
// precisa editar a Aventura para pôr uma história nova no jogo.
import { catalog, type ItemDef } from './items'
import type { CollectionDef } from './collections'
import type { ComponentType } from 'react'
import type { Ctx, Edge, QuestDef, Run } from './quest'
import { MAP_COLLECTION, PILOT_ITEMS, PILOT_NPCS, pilotQuest, type PilotLevel } from './pilot'
import { lineFor as pilotLineFor, type PilotLine } from './pilotLines'
import { LUNA_BOND, LUNA_GREETINGS, LUNA_ITEMS, LUNA_NPCS, lunaLineFor, lunaQuest } from './luna'
import { FATOS, MEMORIA_FALAS, RELOGIO_ITEMS, RELOGIO_NPCS, VISITANTES, relogioLineFor, relogioQuest } from './relogio'
import type { BondDef, Greeting } from './bonds'
import { ASTRO_PACK } from './packs/astronomo'
import { PADARIA_PACK } from './packs/padaria'
import { SOLAR_PACK } from './packs/solar'
import { GUIA_PACK } from './packs/guia'
import { lootPack } from './packs/loot'
import { MINKA_PACK } from './packs/cidade-minka'
import { FESTIVAL_FASNET } from './packs/festival-fasnet'
import { FESTIVAL_WICHTELN } from './packs/festival-wichteln'
import { OBJETOS_FREIBURG } from './packs/objetos-freiburg'
import { FESTIVAL_NIKOLAUS } from './packs/festival-nikolaus'
import { skillsBancada } from './packs/skills-bancada'
import type { ArcDef } from './arcos'
import { MISTERIO_PAO } from './packs/misterio-pao'
import { HISTORIA_TREM } from './packs/historia-trem'
import { FAMILIA_PACK } from './packs/familia-hoffmann'
import { CARTAS_PACK } from './packs/familia-cartas'
import { NICO_PACK } from './packs/vizinhos-nico'
import { TANGO_PACK } from './packs/vizinhos-tango'
import { casaPack } from './packs/casa-wohnung'
import { untermietePack } from './packs/casa-untermiete'
import { bancaPack } from './banca'
import { gartenPack } from './packs/casa-kleingarten'
import { LANTERNA_PACK } from './packs/lanterna'
import { ladenPack } from './packs/casa-laden'
import { melhoriasPack } from './melhorias'
import { HISTORIA_1845_PACK } from './packs/historia-1845'
import { dominoPack } from './domino'
import { HISTORIA_1845_OFICIO_PACK } from './packs/historia-1845-oficio'
import { MISSOES_PACK } from './packs/missoes'
import { diretorPack } from './diretor/registry'
import { pacotesJsonNovos } from './conteudo/registro'

export interface Npc { nome: string; papel: string; lingua: string }
export type Fala = { de: string; pt: string }

/** Uma fala/inscrição situada, sem desafio nem evidência de avaliação. A ação continua na QuestDef. */
export interface StoryScene {
  lingua: 'de' | 'fr'
  npc?: string
  contexto: string // direção cênica em português
  fala: string
  glosa: string
}

export interface StoryVisitProps {
  story: Story
  level: PilotLevel
  skills: NonNullable<Ctx['skills']>
  onLeave: () => void
  onProgress: (terminada: boolean) => void
  onLembrar?: (npc: string, fato: string) => void
  onPraticar?: (edge: Edge) => string[] | void
}

export interface Story {
  id: string // id da quest
  def: QuestDef
  lineFor: (edgeId: string) => PilotLine | undefined
  sceneFor?: (nodeId: string) => StoryScene | undefined
  colecao?: CollectionDef
  fim: string // o que a conclusão desbloqueia, em português
  vinculo?: { bond: BondDef; capitulo: string }
  arco?: { arc: ArcDef; capitulo: string } // capítulo de um mistério ou história em capítulos (arcos.ts)
  /** Visita com save próprio. O Diário mantém a história contemporânea selecionada em segundo plano. */
  visita?: { View: ComponentType<StoryVisitProps>; loadRun: () => Promise<Run | null> }
}

export interface StoryPack {
  id: string
  items: readonly ItemDef[]
  npcs: Record<string, Npc>
  /** histórias que aparecem como botão no Diário (capítulos de vínculo entram por Pessoas) */
  diario?: { id: string; nome: string }[]
  bonds?: BondDef[]
  /** histórias em capítulos com gancho: o diário mostra o capítulo jogável e o gancho do próximo (arcos.ts) */
  arcos?: ArcDef[]
  /** saudação de cada vínculo pelo que o NPC lembra (bonds.saudacao) */
  saudacoes?: Record<string, Record<Greeting, Fala>>
  /** flag de quest → frase em português para o motivo de uma ação bloqueada */
  fatos?: Record<string, string>
  /** npc → fato lembrado → fala (aba Pessoas, "Quem lembra de você") */
  memoria?: Record<string, Record<string, Fala>>
  /** visitante → evento do calendário em que ele está na cidade */
  visitantes?: Record<string, string>
  /** monta a história pelo id da quest, ou null se o id não é deste pacote */
  story: (id: string, level: PilotLevel) => Story | null
}

export const PILOT_ID = 'piloto-mapa'
export const RELOGIO_ID = 'feira-relogio'

const piloto: StoryPack = {
  id: 'piloto', items: PILOT_ITEMS, npcs: PILOT_NPCS,
  diario: [{ id: PILOT_ID, nome: 'O mapa da feirante' }],
  story: (id, level) => id === PILOT_ID ? { id, def: pilotQuest(level), lineFor: pilotLineFor, colecao: MAP_COLLECTION, fim: 'Desbloqueado: exposição do mapa na sua casa e uma pista para a próxima rota.' } : null,
}

const relogio: StoryPack = {
  id: 'relogio', items: RELOGIO_ITEMS, npcs: RELOGIO_NPCS,
  diario: [{ id: RELOGIO_ID, nome: 'O relógio cuco' }],
  fatos: FATOS, memoria: MEMORIA_FALAS, visitantes: VISITANTES,
  story: id => id === RELOGIO_ID ? { id, def: relogioQuest(), lineFor: relogioLineFor, fim: 'O objeto, a plaqueta ou o dinheiro ficam com você, com a procedência na aba Casa. Volte outro dia: as pessoas lembram.' } : null,
}

const luna: StoryPack = {
  id: 'luna', items: LUNA_ITEMS, npcs: LUNA_NPCS, bonds: [LUNA_BOND], saudacoes: { [LUNA_BOND.id]: LUNA_GREETINGS },
  story: id => {
    const ch = LUNA_BOND.capitulos.find(c => c.quest === id)
    const def = ch && lunaQuest(ch.quest)
    return ch && def ? { id, def, lineFor: lunaLineFor, fim: ch.companheiro ? 'A Luna agora pode passear com você pelo mundo (ligue em Vizinhos).' : 'A Frau Keller vai lembrar disso.', vinculo: { bond: LUNA_BOND, capitulo: ch.id } } : null
  },
}

// Registro: uma linha por pacote. Frentes novas acrescentam a sua no fim (ver docs/rpg-mapa-execucao.md).
export const PACKS: StoryPack[] = [
  piloto,
  relogio,
  LANTERNA_PACK,
  luna,
  ASTRO_PACK,
  lootPack,
  MINKA_PACK,
  skillsBancada,
  MISTERIO_PAO,
  FAMILIA_PACK,
  casaPack,
  FESTIVAL_FASNET,
  untermietePack,
  CARTAS_PACK,
  bancaPack,
  gartenPack,
  PADARIA_PACK,
  SOLAR_PACK,
  GUIA_PACK,
  HISTORIA_TREM,
  FESTIVAL_WICHTELN,
  OBJETOS_FREIBURG,
  FESTIVAL_NIKOLAUS,
  ladenPack,
  NICO_PACK,
  TANGO_PACK,
  melhoriasPack,
  HISTORIA_1845_PACK,
  dominoPack,
  HISTORIA_1845_OFICIO_PACK,
  MISSOES_PACK,
  diretorPack,
]
// Histórias em dado (src/data/rpg/historias/*.json) que não estão fixadas acima entram sozinhas no fim.
const NOVOS = pacotesJsonNovos(PACKS)
PACKS.push(...NOVOS)
/** Histórias de pacotes em dado que entraram sozinhas no fim: o Diário as mostra primeiro, com "Novo". */
export const HISTORIAS_NOVAS: ReadonlySet<string> = new Set(NOVOS.flatMap(p => (p.diario || []).map(h => h.id)))

const merge = <T,>(f: (p: StoryPack) => Record<string, T> | undefined): Record<string, T> => Object.assign({}, ...PACKS.map(p => f(p) || {}))

export const WORLD_CATALOG = catalog(PACKS.flatMap(p => p.items))
export const WORLD_NPCS: Record<string, Npc> = merge(p => p.npcs)
export const BONDS: BondDef[] = PACKS.flatMap(p => p.bonds || [])
export const ARCOS: ArcDef[] = PACKS.flatMap(p => p.arcos || [])
export const HISTORIAS = PACKS.flatMap(p => p.diario || [])
export const SAUDACOES: Record<string, Record<Greeting, Fala>> = merge(p => p.saudacoes)
export const FATOS_MUNDO: Record<string, string> = merge(p => p.fatos)
export const VISITANTES_MUNDO: Record<string, string> = merge(p => p.visitantes)
/** memórias por NPC somadas entre pacotes (o mesmo NPC pode lembrar de histórias diferentes) */
export const MEMORIA_MUNDO: Record<string, Record<string, Fala>> = PACKS.reduce((acc, p) => {
  for (const [npc, f] of Object.entries(p.memoria || {})) acc[npc] = { ...acc[npc], ...f }
  return acc
}, {} as Record<string, Record<string, Fala>>)

export function storyOf(id: string, level: PilotLevel): Story | null {
  for (const p of PACKS) { const s = p.story(id, level); if (s) return s }
  return null
}
