// Presença determinística de moradores no Mundo (beta) conectado (#390 / missão #385).
// Puro (sem three.js): mapeia LUGARES (routines.ts) para vagas livres de obstáculos por região,
// escolhe quem aparece na hora do jogo (com posição estável por NPC + vaga) e gera aparência
// variada e determinística via variants.ts. Regiões sem tabela devolvem lista vazia.
import { eventById, inWindow } from '../rpg/calendar'
import { RESIDENTES } from '../rpg/residentes'
import { LUGARES, ROTINAS, paradeiro, type Rotina } from '../rpg/routines'
import { VISITANTES_MUNDO, WORLD_NPCS } from '../rpg/stories'
import type { Point } from './region'
import { HAIR, REGION, hashSeed, variantFor, type Rgb, type Variant } from './variants'

export interface PlaceSpot {
  id: string
  at: Point
  yaw: number
}

export interface RegionPresenceTable {
  lang: string
  /** Ordem de prioridade dos lugares ao aplicar o limite (os mais visíveis na praça primeiro). */
  priority: readonly string[]
  /** Vagas livres de obstáculo por id de LUGARES (routines.ts). Primeiras vagas ficam na zona central. */
  spots: Readonly<Record<string, readonly PlaceSpot[]>>
  /** Quantas vagas iniciais de cada lugar formam o núcleo central (priorizado quando há poucos presentes). */
  primeCount?: Readonly<Record<string, number>>
  /** Moradores já representados como residentes fixos na planta (para não duplicar corpos). */
  staticEquivalents?: Readonly<Record<string, readonly string[]>>
}

export interface TownsfolkColors {
  Shirt: string
  Pants: string
  Skin: string
  Hair: string
  Socks: string
}

export interface PresentTownsfolk {
  id: string
  name: string
  rolePt: string
  placeId: string
  placeName: string
  activityPt: string
  at: Point
  yaw: number
  slotId: string
  variant: Variant
  colors: TownsfolkColors
  scale: number
}

export interface NpcPresenceEntry {
  id: string
  name: string
  rolePt: string
  placeId: string
  activityPt: string
}

export type NpcPresenceSource = (dataDoJogo: Date) => readonly NpcPresenceEntry[]

// Tabela de vagas de de-altstadt: todas dentro dos limites da região (76×62), livres dos
// obstáculos de regionObstacles(ALTSTADT) e com folga ≥ 1,8 m de residentes fixos e do spawn.
export const PRESENCE_TABLES: Readonly<Record<string, RegionPresenceTable>> = {
  'de-altstadt': {
    lang: 'de',
    priority: ['muensterplatz', 'cafe', 'weinstube', 'gerberau', 'archiv', 'antiquariat', 'werkstatt', 'rathausplatz'],
    primeCount: { muensterplatz: 5, cafe: 2, weinstube: 2, gerberau: 1 },
    // Frau Yilmaz já tem banca fixa (missionId: 'mercado') e Frau Keller fica na porta de casa ('keller').
    staticEquivalents: {
      'frau-yilmaz': ['muensterplatz'],
      'frau-keller': ['casa'],
    },
    spots: {
      muensterplatz: [
        { id: 'mp-norte-oeste', at: { x: -3.2, z: -5.4 }, yaw: 0.45 },
        { id: 'mp-norte-leste', at: { x: 1.5, z: -6.0 }, yaw: -0.35 },
        { id: 'mp-centro-oeste', at: { x: -2.6, z: -2.0 }, yaw: 0.90 },
        { id: 'mp-centro-leste', at: { x: 2.5, z: -2.5 }, yaw: -0.80 },
        { id: 'mp-passeio-norte', at: { x: -1.4, z: -8.6 }, yaw: 0.15 },
        { id: 'mp-feira-oeste', at: { x: 4.8, z: -1.8 }, yaw: -0.70 },
        { id: 'mp-feira-ervas', at: { x: 11.4, z: -0.6 }, yaw: -1.20 },
        { id: 'mp-feira-sul', at: { x: 6.2, z: 2.2 }, yaw: -2.20 },
      ],
      cafe: [
        { id: 'cafe-mesa-o', at: { x: 3.1, z: -9.5 }, yaw: 0.55 },
        { id: 'cafe-mesa-c', at: { x: 4.4, z: -7.8 }, yaw: -0.35 },
        { id: 'cafe-mesa-l', at: { x: 8.6, z: -9.0 }, yaw: -0.50 },
        { id: 'cafe-baeckerei', at: { x: 11.4, z: -9.5 }, yaw: -0.90 },
      ],
      weinstube: [
        { id: 'ws-esquina-n', at: { x: 14.2, z: -8.6 }, yaw: -0.60 },
        { id: 'ws-entrada', at: { x: 14.5, z: -6.2 }, yaw: -1.20 },
        { id: 'ws-calcada', at: { x: 17.8, z: -5.4 }, yaw: -1.50 },
        { id: 'ws-passeio', at: { x: 16.5, z: -2.8 }, yaw: -2.00 },
      ],
      gerberau: [
        { id: 'gb-passeio-o', at: { x: -4.8, z: -8.6 }, yaw: 0.40 },
        { id: 'gb-palco-n', at: { x: -11.5, z: -1.8 }, yaw: 0.90 },
        { id: 'gb-palco-s', at: { x: -11.8, z: 5.5 }, yaw: 1.40 },
      ],
      archiv: [
        { id: 'ar-porta', at: { x: -19.2, z: -8.8 }, yaw: 0.20 },
        { id: 'ar-banco', at: { x: -13.2, z: -10.2 }, yaw: 0.10 },
      ],
      antiquariat: [
        { id: 'aq-calcada', at: { x: 12.6, z: 8.2 }, yaw: -2.40 },
        { id: 'aq-esquina', at: { x: 16.4, z: 6.8 }, yaw: -2.10 },
      ],
      werkstatt: [
        { id: 'wk-calcada', at: { x: 18.8, z: 2.2 }, yaw: -1.60 },
        { id: 'wk-esquina', at: { x: 20.4, z: -1.6 }, yaw: -1.40 },
      ],
      rathausplatz: [
        { id: 'rp-sul', at: { x: -1.4, z: 7.4 }, yaw: 2.90 },
        { id: 'rp-oeste', at: { x: -8.8, z: 7.6 }, yaw: 2.10 },
      ],
    },
  },
}

// Rotinas complementares de moradores já existentes em WORLD_NPCS (src/lib/rpg/packs/*),
// mantendo a praça viva de manhã, à tarde e à noite enquanto a API de t1 (src/lib/rpg/npc/) é integrada.
const TODOS = [0, 1, 2, 3, 4, 5, 6]
const UTEIS = [1, 2, 3, 4, 5]
const SEG_SAB = [1, 2, 3, 4, 5, 6]

const EXTRA_FREIBURG_ROTINAS: readonly Rotina[] = [
  {
    npc: 'frau-hug', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa, preparando o fermento de amanhã' },
    blocos: [
      { dias: SEG_SAB, de: '06:30', ate: '13:30', lugar: 'muensterplatz', faz: 'vendendo pão artesanal na banca da feira', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'herr-gruber', folga: { lugar: 'casa', faz: 'em casa, descansando' },
    blocos: [
      { dias: SEG_SAB, de: '08:00', ate: '11:30', lugar: 'muensterplatz', faz: 'fazendo compras de manhã na feira', evento: 'muenstermarkt' },
      { dias: [0], de: '09:30', ate: '11:30', lugar: 'cafe', faz: 'tomando café de domingo' },
    ],
  },
  {
    npc: 'herr-albiez', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa, organizando os registros da feira' },
    blocos: [
      { dias: SEG_SAB, de: '06:00', ate: '14:00', lugar: 'muensterplatz', faz: 'conferindo as bancas da praça como Marktmeister', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'jonas-kern', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa, testando receitas de pão' },
    blocos: [
      { dias: SEG_SAB, de: '07:00', ate: '13:30', lugar: 'muensterplatz', faz: 'na banca nova de pão de fermentação natural', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'loot-frau-pfaff', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa' },
    blocos: [
      { dias: SEG_SAB, de: '07:00', ate: '13:00', lugar: 'muensterplatz', faz: 'servindo pães quentes na Münsterplatz', evento: 'muenstermarkt' },
    ],
  },
  {
    npc: 'loot-frau-woessner', trabalho: 'muensterplatz', folga: { lugar: 'casa', faz: 'em casa, catalogando achados' },
    blocos: [
      { dias: SEG_SAB, de: '13:30', ate: '18:00', lugar: 'muensterplatz', faz: 'arrumando a mesa de achados antigos da tarde' },
    ],
  },
  {
    npc: 'loot-herr-faller', folga: { lugar: 'casa', faz: 'em casa, organizando postais' },
    blocos: [
      { dias: SEG_SAB, de: '13:30', ate: '17:30', lugar: 'muensterplatz', faz: 'procurando postais antigos na praça' },
    ],
  },
  {
    npc: 'sol-hartmann', folga: { lugar: 'casa', faz: 'em casa, lendo artigos' },
    blocos: [
      { dias: UTEIS, de: '14:00', ate: '17:30', lugar: 'cafe', faz: 'anotando medições solares com um espresso' },
    ],
  },
  {
    npc: 'pad-ziegler', folga: { lugar: 'casa', faz: 'em casa' },
    blocos: [
      { dias: UTEIS, de: '15:00', ate: '17:30', lugar: 'gerberau', faz: 'caminhando junto ao Bächle depois do expediente' },
    ],
  },
  {
    npc: 'astro-albrecht', folga: { lugar: 'casa', faz: 'em casa, preparando mapas celestes' },
    blocos: [
      { dias: TODOS, de: '19:00', ate: '23:00', lugar: 'muensterplatz', faz: 'observando as estrelas da praça antes de subir ao observatório' },
    ],
  },
  {
    npc: 'gui-burkart', folga: { lugar: 'casa', faz: 'em casa, poupando a voz' },
    blocos: [
      { dias: TODOS, de: '19:00', ate: '22:00', lugar: 'muensterplatz', faz: 'revisando o roteiro do passeio noturno na praça' },
      { dias: SEG_SAB, de: '14:00', ate: '17:00', lugar: 'gerberau', faz: 'guiando visitantes pelas ruelas da Gerberau' },
    ],
  },
  {
    npc: 'astro-vogt', trabalho: 'archiv', folga: { lugar: 'casa', faz: 'em casa, lendo' },
    blocos: [
      { dias: UTEIS, de: '10:00', ate: '16:00', lugar: 'archiv', faz: 'consultando catálogos antigos no arquivo' },
      { dias: TODOS, de: '19:00', ate: '21:30', lugar: 'muensterplatz', faz: 'dando sua volta noturna pela Münsterplatz' },
    ],
  },
  {
    npc: 'rom-valentina', folga: { lugar: 'casa', faz: 'em casa, ouvindo discos' },
    blocos: [
      { dias: TODOS, de: '19:00', ate: '23:00', lugar: 'weinstube', faz: 'conversando depois da aula de tango' },
      { dias: [6, 0], de: '15:00', ate: '18:00', lugar: 'cafe', faz: 'tomando café da tarde na praça' },
    ],
  },
  {
    npc: 'casa-paula', folga: { lugar: 'casa', faz: 'estudando em casa' },
    blocos: [
      { dias: TODOS, de: '19:00', ate: '22:30', lugar: 'cafe', faz: 'revisando anotações de medicina com um chá quente' },
    ],
  },
  {
    npc: 'casa-timo', folga: { lugar: 'casa', faz: 'em casa, preparando faixas' },
    blocos: [
      { dias: TODOS, de: '19:30', ate: '23:30', lugar: 'weinstube', faz: 'encontrando amigos no Stammtisch antes do turno' },
    ],
  },
]

const customSources = new Map<string, NpcPresenceSource>()

/** Ponto de integração para a API de t1 (src/lib/rpg/npc/) substituir a fonte de presença por região. */
export function registerPresenceSource(regionId: string, source: NpcPresenceSource | null) {
  if (source) customSources.set(regionId, source)
  else customSources.delete(regionId)
}

function visitorPresent(npcId: string, d: Date): boolean {
  const evId = VISITANTES_MUNDO[npcId]
  if (!evId) return true
  const ev = eventById(evId)
  return !!ev && inWindow(ev, d)
}

export function defaultFreiburgSource(dataDoJogo: Date): NpcPresenceEntry[] {
  const out: NpcPresenceEntry[] = []
  const seen = new Set<string>()
  const push = (entry: NpcPresenceEntry) => {
    if (seen.has(entry.id)) return
    seen.add(entry.id)
    out.push(entry)
  }

  for (const res of RESIDENTES) {
    const p = paradeiro(res.rotina, dataDoJogo)
    if (!p.trabalhando) continue
    push({ id: res.id, name: res.nome, rolePt: res.papel, placeId: p.lugar.id, activityPt: p.faz })
  }

  for (const rot of ROTINAS) {
    const npc = WORLD_NPCS[rot.npc]
    if (!npc || !visitorPresent(rot.npc, dataDoJogo)) continue
    const p = paradeiro(rot, dataDoJogo)
    push({ id: rot.npc, name: npc.nome, rolePt: npc.papel, placeId: p.lugar.id, activityPt: p.faz })
  }

  for (const rot of EXTRA_FREIBURG_ROTINAS) {
    const npc = WORLD_NPCS[rot.npc]
    if (!npc) continue
    const p = paradeiro(rot, dataDoJogo)
    if (!p.trabalhando) continue
    push({ id: rot.npc, name: npc.nome, rolePt: npc.papel, placeId: p.lugar.id, activityPt: p.faz })
  }

  return out
}

const toByte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)))
const rgbToHex = ([r, g, b]: Rgb) =>
  '#' + [r, g, b].map(c => toByte(c).toString(16).padStart(2, '0')).join('')

const FALLBACK_GRAY_HAIR: Rgb = [0.46, 0.45, 0.43]
const FALLBACK_SKIN: Rgb = [0.84, 0.63, 0.50]
const FALLBACK_SHIRT: Rgb = [0.62, 0.72, 0.84]
const FALLBACK_PANTS: Rgb = [0.22, 0.30, 0.46]
const FALLBACK_SHOES: Rgb = [0.20, 0.20, 0.22]

/** Converte a variante determinística (variants.ts) na paleta do boneco worker do Mundo conectado. */
export function colorsFromVariant(variant: Variant): TownsfolkColors {
  const shirt = variant.colors[REGION.cima] || variant.colors[REGION.camisa] || FALLBACK_SHIRT
  const pants = variant.colors[REGION.calca] || FALLBACK_PANTS
  const skin = variant.colors[REGION.pele] || FALLBACK_SKIN
  const hair = variant.colors[REGION.cabelo] || (variant.hair ? HAIR[variant.hair] : null) || FALLBACK_GRAY_HAIR
  const socks = variant.colors[REGION.sapatos] || FALLBACK_SHOES
  return {
    Shirt: rgbToHex(shirt),
    Pants: rgbToHex(pants),
    Skin: rgbToHex(skin),
    Hair: rgbToHex(hair),
    Socks: rgbToHex(socks),
  }
}

/**
 * Devolve os moradores presentes nos lugares mapeados da região na hora do jogo,
 * com vaga determinística, aparência estável por id e respeito ao limite de corpos.
 */
export function presentes(
  regionId: string,
  dataDoJogo: Date,
  limite = 8,
  source?: NpcPresenceSource,
): PresentTownsfolk[] {
  const table = PRESENCE_TABLES[regionId]
  const cap = Math.max(0, Math.floor(limite))
  if (!table || cap === 0) return []

  const resolver = source || customSources.get(regionId) || (regionId === 'de-altstadt' ? defaultFreiburgSource : null)
  if (!resolver) return []

  const byPlace = new Map<string, NpcPresenceEntry[]>()
  for (const entry of resolver(dataDoJogo)) {
    if (!table.spots[entry.placeId]?.length) continue
    if (table.staticEquivalents?.[entry.id]?.includes(entry.placeId)) continue
    let bucket = byPlace.get(entry.placeId)
    if (!bucket) { bucket = []; byPlace.set(entry.placeId, bucket) }
    bucket.push(entry)
  }

  // Em limites compactos (ex.: modo Leve = 6), reserva espaço para outros lugares visíveis (como o café)
  // antes de preencher vagas extras da praça; numa 2ª passada completa até o limite caso sobre vaga.
  const usedByPlace = new Map<string, Set<number>>()
  const pickedIds = new Set<string>()
  const out: PresentTownsfolk[] = []

  const fillPass = (perPlaceSoftCap: number | null) => {
    for (const placeId of table.priority) {
      if (out.length >= cap) break
      const people = byPlace.get(placeId)
      const spots = table.spots[placeId]
      if (!people?.length || !spots?.length) continue

      const sorted = [...people].sort((a, b) => {
        const ha = hashSeed(`${regionId}:${placeId}:${a.id}`)
        const hb = hashSeed(`${regionId}:${placeId}:${b.id}`)
        return ha !== hb ? ha - hb : a.id.localeCompare(b.id)
      })

      let used = usedByPlace.get(placeId)
      if (!used) { used = new Set<number>(); usedByPlace.set(placeId, used) }

      const prime = Math.min(spots.length, table.primeCount?.[placeId] ?? spots.length)
      const targetMax = perPlaceSoftCap === null
        ? Math.min(spots.length, used.size + (cap - out.length))
        : Math.min(spots.length, perPlaceSoftCap, used.size + (cap - out.length))
      const poolSize = targetMax <= prime ? prime : spots.length

      for (const person of sorted) {
        if (used.size >= targetMax || out.length >= cap) break
        if (pickedIds.has(person.id)) continue
        const activeSpan = used.size < prime ? prime : poolSize
        const preferred = hashSeed(`${regionId}:${placeId}:${person.id}:vaga`) % activeSpan
        let chosen = -1
        for (let step = 0; step < poolSize; step++) {
          const idx = (preferred + step) % poolSize
          if (!used.has(idx)) { chosen = idx; break }
        }
        if (chosen < 0) break
        used.add(chosen)
        pickedIds.add(person.id)

        const spot = spots[chosen]
        const variant = variantFor(table.lang, person.id)
        out.push({
          id: person.id,
          name: person.name,
          rolePt: person.rolePt,
          placeId,
          placeName: LUGARES[placeId]?.de || placeId,
          activityPt: person.activityPt,
          at: spot.at,
          yaw: spot.yaw,
          slotId: spot.id,
          variant,
          colors: colorsFromVariant(variant),
          scale: variant.height,
        })
      }
    }
  }

  fillPass(cap >= 5 ? Math.min(4, cap - 2) : cap)
  if (out.length < cap) fillPass(null)

  return out
}

/** Todos os pontos cadastrados para uma região (útil para validação contra obstáculos). */
export function regionSpots(regionId: string): { placeId: string; spot: PlaceSpot }[] {
  const table = PRESENCE_TABLES[regionId]
  if (!table) return []
  return Object.entries(table.spots).flatMap(([placeId, spots]) => spots.map(spot => ({ placeId, spot })))
}
