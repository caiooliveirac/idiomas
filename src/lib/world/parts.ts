// W21 (issue #138): sorteio determinístico das peças de um NPC. Puro: recebe o manifest do pacote HD
// (`/world/hd/people/parts/manifest.json`, gerado por scripts/world/hd_parts.mjs) e uma semente.
// A mesma semente dá sempre a mesma pessoa; sementes vizinhas dão pessoas diferentes.

export type Sex = 'f' | 'm'
export type Slot = 'hair' | 'top' | 'bottom' | 'shoes'
export interface PartFile { file: string; bytes: number; sha256: string }
export interface Part extends PartFile { id: string; slot: Slot; sex: Sex; title: string; tris: number; maskBit: number | null; plaid?: boolean; author: string; license: string; source: string }
export interface Skin extends PartFile { id: string; sex: Sex; tone: string; normal: string; author: string; license: string; source: string }
export interface Body extends PartFile { title: string; h: number; tris: number; faces: string[]; author: string; license: string }
export interface PartsManifest {
  version: number
  bodies: Record<Sex, Body>
  parts: Part[]
  skins: Skin[]
  faces: { id: string; title: string }[]
  palettes: Record<Slot, string[]>
}
export interface Outfit {
  sex: Sex
  skin: string
  parts: Record<Slot, string>
  tint: Record<Slot, string>
  /** Peso de cada preset de rosto (morph), na ordem de `faces` do manifest. */
  face: number[]
  /** Saia xadrez: o motor cruza a cor sorteada com listras. */
  plaid: boolean
  /** Bits da máscara do corpo que as roupas escolhidas escondem. */
  mask: number
  /** Altura relativa (0,96 a 1,04). */
  scale: number
}

/** FNV-1a de 32 bits. */
export function seedOf(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

function mulberry(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const SLOTS: Slot[] = ['hair', 'top', 'bottom', 'shoes']

/** Semente → combinação de peças. `sex` fixa o corpo (a fala e o nome do morador já têm gênero). null se faltar peça de algum tipo. */
export function drawOutfit(m: PartsManifest, seed: string, sex?: Sex): Outfit | null {
  const rnd = mulberry(seedOf(seed))
  const pick = <T,>(list: T[]): T => list[Math.min(list.length - 1, Math.floor(rnd() * list.length))]
  const sx: Sex = sex || (rnd() < 0.5 ? 'f' : 'm')
  if (!m.bodies?.[sx]) return null
  const skins = m.skins.filter(s => s.sex === sx)
  if (!skins.length) return null
  const skin = pick(skins).id
  const parts = {} as Record<Slot, string>, tint = {} as Record<Slot, string>
  let mask = 0, plaid = false
  for (const slot of SLOTS) {
    const list = m.parts.filter(p => p.sex === sx && p.slot === slot)
    if (!list.length) return null
    const p = pick(list)
    parts[slot] = p.id
    tint[slot] = pick(m.palettes[slot] || ['#888888'])
    if (p.maskBit != null) mask |= 1 << p.maskBit
    if (p.plaid) plaid = rnd() < 0.5
  }
  // um preset dominante e um toque de outro: rostos diferentes sem sair do plausível
  const face = m.faces.map(() => 0)
  if (face.length) {
    face[Math.floor(rnd() * face.length)] = 0.55 + rnd() * 0.45
    const j = Math.floor(rnd() * face.length)
    if (!face[j]) face[j] = rnd() * 0.5
  }
  const scale = 0.96 + rnd() * 0.08
  return { sex: sx, skin, parts, tint, face, plaid, mask, scale }
}

/** Soma do que o navegador baixa para montar esta pessoa (corpo, pele, relevo e as quatro peças), em bytes, e dos triângulos antes da máscara. */
export function outfitCost(m: PartsManifest, o: Outfit): { bytes: number; tris: number } {
  const skin = m.skins.find(s => s.id === o.skin) as (Skin & { normalBytes?: number }) | undefined
  let bytes = m.bodies[o.sex].bytes + (skin?.bytes || 0) + (skin?.normalBytes || 0), tris = m.bodies[o.sex].tris
  for (const slot of SLOTS) {
    const p = m.parts.find(x => x.sex === o.sex && x.id === o.parts[slot])
    if (p) { bytes += p.bytes; tris += p.tris }
  }
  return { bytes, tris }
}
