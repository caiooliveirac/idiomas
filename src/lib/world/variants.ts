// W21 (issue #156) · Figurantes variados a partir dos personagens-base do Meshy.
//
// Puro (sem three.js): a semente `idioma:id` escolhe a base, as cores por região da máscara (`<id>.regions.png`,
// scripts/world/npc_variants.py --mask-only) e as proporções. A mesma semente dá sempre a mesma pessoa.
// O desenho (shader e ossos) mora em src/views/world3d/variants.ts.

import { colliders, resolve, type Look, type World } from './worlds'

/** Cor sRGB 0..1. */
export type Rgb = [number, number, number]

/** Índice de cada região na máscara. 4 é a camada de cima (avental, cardigã ou jaqueta). */
export const REGION = { outro: 0, pele: 1, cabelo: 2, camisa: 3, cima: 4, calca: 5, sapatos: 6 } as const
export const REGIONS = 7

export const BASES = ['baker', 'base_m', 'base_old', 'base_young'] as const
export type BaseId = (typeof BASES)[number]
/** Crianças: só entram andando junto de um adulto da cidade (regra de contrato da W21: nunca sozinhas). */
export const KIDS = ['kid_girl', 'kid_boy'] as const
export type KidId = (typeof KIDS)[number]
/** Tudo que o pacote pode recolorir pela máscara. */
export type FigId = BaseId | KidId | 'dog'

/** Cabelo. Grisalho fica fora até haver textura de fios; o ruivo é um acaju (o do teste offline e o acobreado 0,5 0,26 0,14 saíram laranja no modelo real). */
export const HAIR: Record<string, Rgb> = {
  preto: [0.07, 0.06, 0.06], castanho: [0.25, 0.15, 0.09], ruivo: [0.42, 0.23, 0.15], loiro: [0.74, 0.6, 0.38],
}
/** Pele: 4 tons. */
export const SKIN: Record<string, Rgb> = {
  clara: [0.93, 0.76, 0.66], media_clara: [0.84, 0.63, 0.5], media: [0.7, 0.49, 0.36], escura: [0.42, 0.27, 0.19],
}

interface Wardrobe { camisa: Rgb[]; cima: Rgb[]; calca: Rgb[]; sapatos: Rgb[] }

const SHOES: Rgb[] = [[0.07, 0.06, 0.06], [0.3, 0.19, 0.11], [0.45, 0.31, 0.19], [0.2, 0.2, 0.22]]
/** Roupas por idioma (cidade). Sem o idioma na lista vale a paleta neutra. */
const WARDROBE: Record<string, Wardrobe> = {
  // Altstadt: tons sóbrios de cidade alemã (marinho, cinza, loden, bordô, mostarda, cru)
  de: {
    camisa: [[0.9, 0.9, 0.87], [0.62, 0.72, 0.84], [0.42, 0.1, 0.13], [0.3, 0.42, 0.3], [0.78, 0.62, 0.24], [0.55, 0.57, 0.6]],
    cima: [[0.13, 0.17, 0.3], [0.3, 0.36, 0.22], [0.42, 0.26, 0.15], [0.26, 0.27, 0.3], [0.5, 0.12, 0.13], [0.8, 0.74, 0.62]],
    calca: [[0.12, 0.14, 0.24], [0.3, 0.3, 0.32], [0.62, 0.55, 0.42], [0.22, 0.3, 0.46], [0.28, 0.2, 0.14]],
    sapatos: SHOES,
  },
  // Espanha: branco e cores quentes (terracota, ocre, vermelho, azul de azulejo)
  es: {
    camisa: [[0.94, 0.93, 0.9], [0.8, 0.36, 0.22], [0.86, 0.68, 0.3], [0.24, 0.42, 0.66], [0.72, 0.14, 0.14], [0.9, 0.78, 0.7]],
    cima: [[0.66, 0.16, 0.14], [0.2, 0.32, 0.5], [0.76, 0.56, 0.26], [0.2, 0.2, 0.22], [0.86, 0.82, 0.72], [0.36, 0.42, 0.24]],
    calca: [[0.74, 0.68, 0.56], [0.16, 0.2, 0.34], [0.24, 0.24, 0.26], [0.5, 0.36, 0.24], [0.9, 0.88, 0.84]],
    sapatos: SHOES,
  },
  '*': {
    camisa: [[0.92, 0.92, 0.9], [0.6, 0.7, 0.84], [0.72, 0.2, 0.2], [0.28, 0.46, 0.34], [0.82, 0.66, 0.28], [0.5, 0.5, 0.54]],
    cima: [[0.14, 0.18, 0.32], [0.34, 0.38, 0.24], [0.44, 0.27, 0.15], [0.25, 0.26, 0.28], [0.6, 0.14, 0.14], [0.82, 0.76, 0.64]],
    calca: [[0.12, 0.14, 0.24], [0.32, 0.32, 0.34], [0.66, 0.58, 0.44], [0.22, 0.3, 0.48], [0.3, 0.21, 0.14]],
    sapatos: SHOES,
  },
}

/** O que cada base aceita. `cima: false` = a malha não tem camada de cima; `keepHair` = peso de ficar com o cabelo da textura. */
const BASE: Record<BaseId | KidId, { cima: boolean; hair: string[]; keepHair?: number; shoes?: Rgb[] }> = {
  baker: { cima: true, hair: ['preto', 'castanho', 'ruivo', 'loiro'] },
  // homem: a barba e a sobrancelha ainda vazam do cabelo no modelo real (manchas no rosto com ruivo/loiro); só tons escuros
  base_m: { cima: false, hair: ['preto', 'castanho'] },
  // senhor idoso: o cabelo grisalho é o da própria textura (não é tint); escurecer é a exceção
  base_old: { cima: true, hair: ['castanho', 'preto'], keepHair: 0.6 },
  // tênis: claros também
  base_young: { cima: true, hair: ['preto', 'castanho', 'ruivo', 'loiro'], shoes: [[0.92, 0.92, 0.9], [0.1, 0.1, 0.11], [0.62, 0.16, 0.16], [0.3, 0.19, 0.11]] },
  // crianças: a jardineira da menina é a 'calça'; tênis claros ou escuros
  kid_girl: { cima: false, hair: ['preto', 'castanho', 'ruivo', 'loiro'], shoes: [[0.92, 0.92, 0.9], [0.86, 0.5, 0.6], [0.1, 0.1, 0.11]] },
  kid_boy: { cima: false, hair: ['preto', 'castanho', 'ruivo', 'loiro'], shoes: [[0.92, 0.92, 0.9], [0.1, 0.1, 0.11], [0.3, 0.19, 0.11]] },
}

export interface Variant {
  seed: string
  base: FigId
  hair: string | null
  skin: string
  /** Cor nova por índice de região; null = fica como na textura. */
  colors: (Rgb | null)[]
  /** Altura relativa (0,92–1,08). */
  height: number
  /** Largura de ombro e quadril (0,94–1,06), só nos ossos Hips/Spine2. */
  width: number
}

/** FNV-1a de 32 bits. */
export function hashSeed(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/** mulberry32: gerador pequeno e estável entre navegadores. */
export function rng(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const dist = (a: Rgb, b: Rgb) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])

/** A pessoa da semente `idioma:id`. `bases` restringe o sorteio (ex.: às bases que o pacote tem). */
export function variantFor(lang: string, id: string, bases: readonly (BaseId | KidId)[] = BASES): Variant {
  const seed = `${lang}:${id}`
  const r = rng(hashSeed(seed))
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]
  // cada sorteio consome o gerador na mesma ordem, com ou sem a peça: trocar de base não embaralha o resto
  const base = pick(bases.length ? bases : BASES)
  const spec = BASE[base], wr = WARDROBE[lang] || WARDROBE['*']
  const hairPick = pick(spec.hair), keep = r() < (spec.keepHair || 0)
  const hair = keep ? null : hairPick
  const skin = pick(Object.keys(SKIN))
  const camisa = pick(wr.camisa)
  let cima = pick(wr.cima)
  let calca = pick(wr.calca)
  const sapatos = pick(spec.shoes || wr.sapatos)
  const height = 0.92 + r() * 0.16
  const width = 0.94 + r() * 0.12
  // peças vizinhas não podem sair da mesma cor (a camada de cima sumiria sobre a camisa ou a calça)
  const far = (c: Rgb, others: Rgb[]) => others.every(o => dist(c, o) > 0.22)
  const farthest = (xs: Rgb[], others: Rgb[]) => xs.reduce((a, b) => (Math.min(...others.map(o => dist(b, o))) > Math.min(...others.map(o => dist(a, o))) ? b : a))
  if (spec.cima && !far(cima, [camisa])) cima = farthest(wr.cima, [camisa])
  const top = spec.cima ? [camisa, cima] : [camisa]
  if (!far(calca, top)) calca = farthest(wr.calca, top)
  const colors: (Rgb | null)[] = Array.from({ length: REGIONS }, () => null)
  colors[REGION.pele] = SKIN[skin]
  colors[REGION.cabelo] = hair ? HAIR[hair] : null
  colors[REGION.camisa] = camisa
  colors[REGION.cima] = spec.cima ? cima : null
  colors[REGION.calca] = calca
  colors[REGION.sapatos] = sapatos
  return { seed, base, hair, skin, colors, height: Math.round(height * 1000) / 1000, width: Math.round(width * 1000) / 1000 }
}

/** Criança da família: mesma pele do adulto e, na metade das vezes, o mesmo cabelo; roupa e altura próprias. */
export function kidVariantFor(lang: string, id: string, kid: KidId, parent: Variant): Variant {
  const v = variantFor(lang, id, [kid])
  const r = rng(hashSeed(`${lang}:${id}:familia`))
  const hair = parent.hair && r() < 0.5 ? parent.hair : v.hair
  const colors = [...v.colors]
  colors[REGION.pele] = parent.colors[REGION.pele]
  colors[REGION.cabelo] = hair ? HAIR[hair] : colors[REGION.cabelo]
  return { ...v, skin: parent.skin, hair, colors, height: Math.round((0.96 + r() * 0.08) * 1000) / 1000, width: 1 }
}

/** Pelagem do cachorro: 'camisa' é o pelo principal e 'cima' o pelo claro (peito, patas). null = caramelo da textura. */
export const FUR: Record<string, { pelo: Rgb | null; claro: Rgb | null }> = {
  caramelo: { pelo: null, claro: null },
  preto: { pelo: [0.05, 0.045, 0.045], claro: [0.88, 0.86, 0.82] },
  chocolate: { pelo: [0.3, 0.17, 0.1], claro: [0.55, 0.4, 0.28] },
  creme: { pelo: [0.86, 0.76, 0.6], claro: [0.92, 0.9, 0.86] },
}
export function dogVariantFor(lang: string, id: string): Variant {
  const seed = `${lang}:${id}`, r = rng(hashSeed(seed))
  const fur = Object.keys(FUR)[Math.floor(r() * Object.keys(FUR).length)]
  const colors: (Rgb | null)[] = Array.from({ length: REGIONS }, () => null)
  colors[REGION.camisa] = FUR[fur].pelo; colors[REGION.cima] = FUR[fur].claro
  return { seed, base: 'dog', hair: fur, skin: '', colors, height: Math.round((0.85 + r() * 0.3) * 1000) / 1000, width: 1 }
}

// ---------------------------------------------------------------- tint (as contas que o shader recebe prontas)

export const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const lum = (c: Rgb) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]

export interface Tint {
  /** rgb = cor nova em linear; a = expoente (0 = região sem troca). */
  color: [number, number, number, number]
  /** Pele: 1/original por canal. Resto: 1/luminância original nos três canais. */
  inv: Rgb
}

/**
 * Uniformes por região, a partir da mediana linear da textura (`regionMeans` do manifest).
 * Pele: razão por canal, `novo * (base/orig)^g`, com g > 1 só quando a pele escurece (a multiplicação pura achata o rosto).
 * Resto: `novo * (lum/lumOrig)^g`, com g < 1 quando a cor nova é muito mais clara que a original (não estoura o branco).
 */
export function tints(v: Variant, means: (number[] | null)[]): Tint[] {
  return Array.from({ length: REGIONS }, (_, i): Tint => {
    const c = v.colors[i], m = means[i]
    if (!c || !m || i === REGION.outro) return { color: [0, 0, 0, 0], inv: [1, 1, 1] }
    const t: Rgb = [toLinear(c[0]), toLinear(c[1]), toLinear(c[2])]
    const o: Rgb = [Math.max(m[0], 1e-3), Math.max(m[1], 1e-3), Math.max(m[2], 1e-3)]
    if (i === REGION.pele) {
      const darker = Math.max(0, 1 - lum(t) / lum(o))
      return { color: [t[0], t[1], t[2], 1 + 0.3 * darker], inv: [1 / o[0], 1 / o[1], 1 / o[2]] }
    }
    const lo = Math.max(lum(o), 1e-3), g = lum(t) > lo * 3 ? 0.75 : 1
    return { color: [t[0], t[1], t[2], g], inv: [1 / lo, 1 / lo, 1 / lo] }
  })
}

// ---------------------------------------------------------------- figurantes que andam pela cidade

export interface Extra {
  id: string
  variant: Variant
  /** Vai e volta por estes pontos (chão livre). */
  route: { x: number; z: number }[]
  /** m/s. */
  speed: number
  /** Onde começa no percurso (0..1). */
  phase: number
  /** Adulto, criança ou cachorro. Criança e cachorro sempre seguem um adulto. */
  kind?: 'adulto' | 'crianca' | 'cao'
  /** Acompanhante: mesmo relógio do líder, percurso paralelo a `side` metros dele. */
  follow?: { leader: string; side: number }
}

/** Opções de acompanhantes: até `families` adultos com uma criança e até `dogs` adultos com um cachorro. */
export interface Companions { kids?: readonly KidId[]; dog?: boolean; families?: number; dogs?: number }
/** Criança anda a esta distância lateral do adulto (regra: no máximo 1,5 m). */
export const KID_SIDE_M = 0.75
export const DOG_SIDE_M = 0.8

/** Percurso paralelo: cada ponto deslocado `side` metros para a direita do sentido de ida. */
export function offsetRoute(route: { x: number; z: number }[], side: number): { x: number; z: number }[] {
  const [a, b] = [route[0], route[route.length - 1]]
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
  const nx = (b.z - a.z) / len, nz = -(b.x - a.x) / len
  return route.map(p => ({ x: Math.round((p.x + nx * side) * 1000) / 1000, z: Math.round((p.z + nz * side) * 1000) / 1000 }))
}

/** Figurante com o rosto de um personagem com nome não chega a menos disto do original. */
export const SAME_FACE_M = 8

/** Distância de um ponto a um segmento. */
export function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz
  const u = l2 ? Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / l2)) : 0
  return Math.hypot(ax + vx * u - px, az + vz * u - pz)
}

/** Menor distância do percurso a um ponto. */
export function routeDist(route: { x: number; z: number }[], x: number, z: number): number {
  let d = Infinity
  for (let i = 1; i < route.length; i++) d = Math.min(d, segDist(x, z, route[i - 1].x, route[i - 1].z, route[i].x, route[i].z))
  return route.length === 1 ? Math.hypot(route[0].x - x, route[0].z - z) : d
}

/** Menor distância entre dois percursos (segmentos inteiros): 0 quando se cruzam. */
export function routesDist(p: { x: number; z: number }[], q: { x: number; z: number }[]): number {
  let d = Infinity
  for (let i = 1; i < p.length; i++) for (let j = 1; j < q.length; j++) {
    const [a, b, c, e] = [p[i - 1], p[i], q[j - 1], q[j]]
    const cr = (o: { x: number; z: number }, u: { x: number; z: number }, v: { x: number; z: number }) => (u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x)
    const d1 = cr(c, e, a), d2 = cr(c, e, b), d3 = cr(a, b, c), d4 = cr(a, b, e)
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0
    d = Math.min(d, segDist(a.x, a.z, c.x, c.z, e.x, e.z), segDist(b.x, b.z, c.x, c.z, e.x, e.z),
      segDist(c.x, c.z, a.x, a.z, b.x, b.z), segDist(e.x, e.z, a.x, a.z, b.x, b.z))
  }
  return p.length === 1 || q.length === 1 ? Math.min(...p.map(a => routeDist(q, a.x, a.z)), ...q.map(a => routeDist(p, a.x, a.z))) : d
}

/**
 * Figurantes sem nome da cidade: estáveis para o mesmo mundo, com percurso em chão livre, longe das conversas
 * (2,5 m de cada morador de missão) e, quando usam a base de um personagem com nome (a `baker` é a Frau Yilmaz),
 * a pelo menos SAME_FACE_M dele. `bases` são as bases que o pacote do site tem com máscara.
 */
export function extrasFor(w: World, n = 7, bases: readonly BaseId[] = BASES, avoid: readonly { x: number; z: number }[] = [], comp: Companions = {}): Extra[] {
  if (!bases.length) return []
  const col = colliders(w, w.decor)
  const free = (x: number, z: number) => { const [rx, rz] = resolve(w, col, x, z, 0.7); return Math.abs(rx - x) < 1e-6 && Math.abs(rz - z) < 1e-6 }
  const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z), steps = Math.ceil(d / 0.5)
    for (let i = 0; i <= steps; i++) if (!free(a.x + (b.x - a.x) * i / steps, a.z + (b.z - a.z) * i / steps)) return false
    return true
  }
  const named = w.missionNpcs
  // as bases se revezam numa ordem sorteada pela cidade: com 7 figurantes, as 4 aparecem
  const order = [...bases], rs = rng(hashSeed(`${w.code}:bases`))
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rs() * (i + 1)); [order[i], order[j]] = [order[j], order[i]] }
  const out: Extra[] = []
  for (let i = 0; i < n; i++) {
    const id = `figurante-${i + 1}`
    let variant = variantFor(w.code, id, [order[i % order.length]])
    const r = rng(hashSeed(`${w.code}:${id}:rota`))
    const point = () => ({ x: Math.round((r() - 0.5) * (w.W - 6) * 10) / 10, z: Math.round((r() - 0.5) * (w.D - 6) * 10) / 10 })
    const ok = (route: { x: number; z: number }[], base: BaseId) =>
      named.every(m => routeDist(route, m.x, m.z) >= (m.look.model === base ? SAME_FACE_M : 2.5))
      && routeDist(route, w.spawn.x, w.spawn.z) >= 2
      // moradores da Campanha (placeNpcs) também ficam fora do corredor
      && avoid.every(p => routeDist(route, p.x, p.z) >= 1.5)
      // dois figurantes não dividem o mesmo corredor
      // (o segmento inteiro, não só as pontas: senão dois percursos se cruzam e eles se atravessam)
      && out.every(e => routesDist(route, e.route) > 1.2)
    let route: { x: number; z: number }[] | null = null
    let spare: { route: { x: number; z: number }[]; base: BaseId } | null = null
    for (let k = 0; k < 400 && !route; k++) {
      const a = point(), b = point(), d = Math.hypot(b.x - a.x, b.z - a.z)
      if (d < 9 || d > 30 || !clear(a, b)) continue
      const cand = [a, b]
      if (ok(cand, variant.base as BaseId)) route = cand
      else if (!spare) { const other = bases.find(x => x !== variant.base && ok(cand, x)); if (other) spare = { route: cand, base: other } }
    }
    // nenhum percurso longe de quem tem o mesmo rosto: troca a base, não a regra
    if (!route && spare) { variant = variantFor(w.code, id, [spare.base]); route = spare.route }
    if (!route) continue
    out.push({ id, variant, route, speed: 1.05 + r() * 0.3, phase: r(), kind: 'adulto' })
  }
  // acompanhantes: percurso paralelo ao do adulto, com o mesmo relógio (andam lado a lado, param juntos)
  const kids = comp.kids || [], wantFam = kids.length ? Math.min(comp.families ?? 2, 2) : 0, wantDog = comp.dog ? Math.min(comp.dogs ?? 2, 2) : 0
  const adults = out.filter(e => e.variant.base !== 'baker')   // a Frau Yilmaz-figurante não leva ninguém (o rosto é de personagem)
  const busy = new Set<string>()
  const fits = (leader: Extra, side: number) => {
    const rt = offsetRoute(leader.route, side)
    if (!clear(rt[0], rt[rt.length - 1])) return null
    if (!named.every(m => routeDist(rt, m.x, m.z) >= 2.5) || !avoid.every(p => routeDist(rt, p.x, p.z) >= 1.5)) return null
    if (routeDist(rt, w.spawn.x, w.spawn.z) < 2) return null
    // longe dos outros (menos do próprio líder e de quem já anda com ele)
    if (!out.every(e => e.id === leader.id || e.follow?.leader === leader.id || routesDist(rt, e.route) > 1.2)) return null
    return rt
  }
  const attach = (kind: 'crianca' | 'cao', want: number, sideM: number) => {
    let made = 0
    for (const leader of adults) {
      if (made >= want || busy.has(leader.id)) continue
      const rs2 = rng(hashSeed(`${w.code}:${leader.id}:${kind}`))
      const first = rs2() < 0.5 ? 1 : -1
      const side = [first * sideM, -first * sideM].map(sd => ({ sd, rt: fits(leader, sd) })).find(x => x.rt)
      if (!side) continue
      const id = `${leader.id}-${kind === 'crianca' ? 'filho' : 'cao'}`
      const variant = kind === 'crianca'
        ? kidVariantFor(w.code, id, kids[Math.floor(rs2() * kids.length)], leader.variant)
        : dogVariantFor(w.code, id)
      out.push({ id, variant, route: side.rt!, speed: leader.speed, phase: leader.phase, kind, follow: { leader: leader.id, side: side.sd } })
      busy.add(leader.id); made++
    }
  }
  attach('crianca', wantFam, KID_SIDE_M)
  attach('cao', wantDog, DOG_SIDE_M)
  return out
}

/** De onde sai o corpo do figurante, na ordem do pedido do Caio (issue #156): base do Meshy recolorida, peças por semente (#148), kit/I-174. */
export type ExtraSource = 'meshy' | 'pecas' | 'kit'

/**
 * Ordem de escolha do figurante. As bases do Meshy com máscara vêm primeiro sempre que o manifest as tem; sem elas,
 * as peças por semente (#148); por último o boneco de um arquivo só (I-174 no pacote HD, ou o kit).
 * No celular (ponteiro grosso) e no Artifact só a primeira vale: sem as bases, a cidade fica sem figurantes, como antes.
 */
export function extraSource(o: { bases: number; parts: boolean; coarse: boolean; artifact: boolean }): ExtraSource | null {
  if (o.bases > 0) return 'meshy'
  if (o.coarse || o.artifact) return null
  return o.parts ? 'pecas' : 'kit'
}

const hex = (c: Rgb) => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('')
/** Corpo do kit de cada base. A `baker` fica com o vestido, que é o que a Frau Yilmaz usa sem o pacote HD: a regra dos 8 m continua valendo. */
const STAND_IN: Record<BaseId, Look['model'][]> = { baker: ['dress'], base_m: ['man', 'shirt'], base_old: ['suit'], base_young: ['woman', 'alt'] }

/**
 * Aparência do figurante sem a base do Meshy (peças do #148 ou kit): mesma semente, mesma altura e a mesma paleta do
 * sorteio. As peças usam só a semente e o sexo do modelo; o kit usa as cores por nome de material.
 */
export function standInLook(v: Variant): Look {
  const models = STAND_IN[v.base as BaseId] || STAND_IN.base_m
  const model = models[hashSeed(v.seed + ':corpo') % models.length]
  const c = (i: number, fallback: Rgb): string => hex(v.colors[i] || fallback)
  const top = c(REGION.cima, v.colors[REGION.camisa] || [0.5, 0.5, 0.5])
  return {
    model, seed: v.seed, scale: v.height,
    colors: { Shirt: c(REGION.camisa, [0.5, 0.5, 0.5]), Dress: top, Details: top, Pants: c(REGION.calca, [0.2, 0.22, 0.3]), Skin: c(REGION.pele, SKIN[v.skin]), Hair: c(REGION.cabelo, [0.6, 0.6, 0.58]) },
  }
}

/** Novo t que deixa o figurante no mesmo ponto, andando no sentido contrário (dá meia-volta). */
export function reverseT(e: Extra, t: number): number {
  const [a, b] = [e.route[0], e.route[e.route.length - 1]]
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
  const u = ((t * e.speed) / len + e.phase * 2) % 2
  return t + ((2 - 2 * u + 2) % 2) * len / e.speed
}

/** Posição e rumo no percurso de ida e volta, t em segundos. */
export function along(e: Extra, t: number): { x: number; z: number; yaw: number } {
  const [a, b] = [e.route[0], e.route[e.route.length - 1]]
  const len = Math.hypot(b.x - a.x, b.z - a.z) || 1
  const u = ((t * e.speed) / len + e.phase * 2) % 2
  const f = u < 1 ? u : 2 - u, s = u < 1 ? 1 : -1
  return { x: a.x + (b.x - a.x) * f, z: a.z + (b.z - a.z) * f, yaw: Math.atan2((b.x - a.x) * s, (b.z - a.z) * s) }
}
