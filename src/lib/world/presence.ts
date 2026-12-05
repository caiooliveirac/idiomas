// Presença determinística de moradores no Mundo (beta) conectado (#390 / missão #385).
// Puro (sem three.js): mapeia LUGARES (routines.ts) para vagas livres de obstáculos por região,
// escolhe quem aparece na hora do jogo (com posição estável por NPC + vaga) e gera aparência
// variada e determinística via variants.ts. Regiões sem tabela devolvem lista vazia.
import { LUGARES } from '../rpg/routines'
import { ondeEstao, ondeEstaMorador } from '../rpg/npc/presenca'
import { moradorPorId } from '../rpg/npc/elenco'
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
      // #317: o palco de «O relógio que ninguém buscou» encena Sommer e Brandt pela mesma rotina
      // (oficina, antiquário, feira, Stammtisch); a calçada não ganha um segundo corpo deles.
      'frau-sommer': ['werkstatt', 'muensterplatz', 'weinstube'],
      'herr-brandt': ['antiquariat', 'muensterplatz', 'weinstube'],
      // Herr Meier já tem corpo na própria banca (Meiers Hof) quando a feira o traz à praça.
      'herr-meier': ['muensterplatz'],
    },
    spots: {
      // Planta da Münsterplatz da #328: adro a oeste do portal, fileira norte e sul do Münstermarkt.
      muensterplatz: [
        { id: 'mp-norte-oeste', at: { x: -10, z: -4.6 }, yaw: 0.45 },
        { id: 'mp-norte-leste', at: { x: -5.2, z: -5.3 }, yaw: -0.35 },
        { id: 'mp-centro-oeste', at: { x: -9.5, z: -1.6 }, yaw: 1.30 },
        { id: 'mp-centro-leste', at: { x: -7.5, z: 3.8 }, yaw: 1.90 },
        { id: 'mp-passeio-norte', at: { x: -15, z: -4.4 }, yaw: 0.80 },
        { id: 'mp-feira-oeste', at: { x: 0, z: -5.6 }, yaw: 3.00 },
        { id: 'mp-feira-ervas', at: { x: 9, z: -5.6 }, yaw: -2.90 },
        { id: 'mp-feira-sul', at: { x: 4, z: 6 }, yaw: 0.30 },
      ],
      // Calçada da Bäckerei Schmidt, lado norte.
      cafe: [
        { id: 'cafe-mesa-o', at: { x: 4.6, z: -11 }, yaw: 0.55 },
        { id: 'cafe-mesa-c', at: { x: 6, z: -9.8 }, yaw: -0.35 },
        { id: 'cafe-mesa-l', at: { x: 11, z: -10.8 }, yaw: -0.50 },
        { id: 'cafe-baeckerei', at: { x: 12.6, z: -11.6 }, yaw: -0.90 },
      ],
      // Frente da Weinstube am Bächle, lado sul (a porta e a mesa ficam livres).
      weinstube: [
        { id: 'ws-esquina-n', at: { x: -6, z: 12.6 }, yaw: 2.60 },
        { id: 'ws-entrada', at: { x: -6.4, z: 10.9 }, yaw: -2.40 },
        { id: 'ws-calcada', at: { x: -4.2, z: 13.2 }, yaw: -2.80 },
        { id: 'ws-passeio', at: { x: -14.6, z: 12.1 }, yaw: 2.90 },
      ],
      gerberau: [
        { id: 'gb-passeio-o', at: { x: -15.5, z: 9.6 }, yaw: 2.50 },
        { id: 'gb-palco-n', at: { x: -20.8, z: -2.9 }, yaw: -1.90 },
        { id: 'gb-palco-s', at: { x: -20.6, z: -9.4 }, yaw: -1.20 },
      ],
      archiv: [
        { id: 'ar-porta', at: { x: -14.4, z: -11.2 }, yaw: 0.20 },
        { id: 'ar-banco', at: { x: -14.6, z: -9.6 }, yaw: 0.60 },
      ],
      antiquariat: [
        { id: 'aq-calcada', at: { x: -27.6, z: 11.2 }, yaw: 2.80 },
        { id: 'aq-esquina', at: { x: -31.4, z: 11 }, yaw: -2.70 },
      ],
      werkstatt: [
        { id: 'wk-calcada', at: { x: -26.2, z: -9.6 }, yaw: 0.30 },
        { id: 'wk-esquina', at: { x: -30.3, z: -9.4 }, yaw: -0.30 },
      ],
      // Sem Rathausplatz nesta planta: quem está lá aparece na calçada do Kaufhaus, ao sul.
      rathausplatz: [
        { id: 'rp-sul', at: { x: -1.6, z: 12 }, yaw: 2.90 },
        { id: 'rp-oeste', at: { x: 10.6, z: 12.6 }, yaw: -2.80 },
      ],
    },
  },
}

/** A mesma projeção da Cidade; não há um elenco ou agenda exclusivo do 3D. */
export function defaultFreiburgSource(dataDoJogo: Date): NpcPresenceEntry[] {
  return ondeEstao('de', dataDoJogo, 'de-altstadt')
    .filter(p => p.naCidade)
    .map(p => ({ id: p.npc, name: p.morador.nome, rolePt: p.morador.profissao, placeId: p.lugar.id, activityPt: p.faz }))
}

// As entradas de missões continuam no local antigo (DC-20), mas seus corpos só
// aparecem quando a ficha canônica indica que o morador está ali. A etiqueta é de lugar/rota.
const ANCORAS_FIXAS: Readonly<Record<string, { npc: string; lugar: string; label: string }>> = {
  mercado: { npc: 'frau-yilmaz', lugar: 'muensterplatz', label: 'Banca de frutas · missão' },
  keller: { npc: 'frau-keller', lugar: 'casa', label: 'Casa da Frau Keller' },
}
export function ancoraFixa(regionId: string, residentId: string) {
  return regionId === 'de-altstadt' && Object.hasOwn(ANCORAS_FIXAS, residentId) ? ANCORAS_FIXAS[residentId] : undefined
}
export function corpoFixoPresente(regionId: string, residentId: string, d: Date) {
  const a = ancoraFixa(regionId, residentId)
  if (!a) return true
  const m = moradorPorId(a.npc, 'de')
  return !!m && ondeEstaMorador(m, d).lugar.id === a.lugar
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
  const table = Object.hasOwn(PRESENCE_TABLES, regionId) ? PRESENCE_TABLES[regionId] : undefined
  const cap = Number.isFinite(limite) ? Math.max(0, Math.floor(limite)) : 0
  if (!table || cap === 0) return []

  const resolver = source || (regionId === 'de-altstadt' ? defaultFreiburgSource : null)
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
  const table = Object.hasOwn(PRESENCE_TABLES, regionId) ? PRESENCE_TABLES[regionId] : undefined
  if (!table) return []
  return Object.entries(table.spots).flatMap(([placeId, spots]) => spots.map(spot => ({ placeId, spot })))
}
