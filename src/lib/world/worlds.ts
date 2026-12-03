// W21 · Mundo 3D por idioma (D-85). Spec: docs/specs/W21-mundo-3d.md.
//
// Puro (sem three.js): a planta da cidade de cada idioma, as falas dos moradores no idioma-alvo e onde cada NPC da
// Campanha fica. O desenho mora em src/views/world3d/. Os desafios continuam vindo de src/lib/game/city.ts (D-84):
// aqui só se decide ONDE e COMO o morador fala. Nada aqui paga XP.
//
// Unidades em metros. O chão vai de -W/2 a W/2 em x e de -D/2 a D/2 em z; norte é -z. Um boneco tem ~1,8 m.

import type { Npc, Station } from '../game/city'
import type { Track } from '../game/economy'

/** Estilo de prédio que o desenho sabe construir. */
export type BuildingStyle = 'fachwerk' | 'klinik' | 'glass' | 'brick' | 'funk' | 'plain'

export interface Sign { text: string; bg: string; fg: string; sub?: string }

export interface Building {
  id: string
  style: BuildingStyle
  /** Centro da base. */
  x: number; z: number
  w: number; d: number
  floors: number
  /** Para onde a fachada olha: 0 = sul (+z), Math.PI = norte. */
  face: 0 | 1 | 2 | 3
  sign?: Sign
  /** Prédio da Campanha (city.ts) que esta porta abre. */
  station?: string
  /** Missão (src/data/missions) que o morador da porta oferece. */
  mission?: string
  plaster?: string; roof?: string
}

export type PropKind = 'fountain' | 'litfass' | 'tree' | 'pine' | 'bush' | 'flower' | 'bench' | 'lamp' | 'ubahn' | 'stall' | 'ambulance' | 'car' | 'stage' | 'arena'

export interface Prop { kind: PropKind; x: number; z: number; rot?: number; scale?: number; text?: string[]; station?: string; mission?: string }

/** Morador fixo de uma missão (W06). A fala é no idioma-alvo; o botão fica em português. */
export interface MissionNpc { mission: string; name: string; x: number; z: number; look: Look; line: string }

/** Aparência: modelo do kit + cores por nome de material. */
export interface Look { model: 'worker' | 'adventurer' | 'hooded' | 'man' | 'suit' | 'shirt' | 'woman' | 'dress' | 'alt'; colors?: Record<string, string>; scale?: number }

export interface World {
  code: string
  title: string
  /** "Fatia completa" (cenário próprio) ou cidade genérica com placas do idioma. */
  full: boolean
  W: number; D: number
  sky: string; fog: string; ground: string; plaza: string
  buildings: Building[]
  props: Prop[]
  missionNpcs: MissionNpc[]
  spawn: { x: number; z: number }
  /** Nome do papel (city.ts) no idioma-alvo, para a placa sobre a cabeça. */
  roleName: Record<string, string>
  /** Aparência por papel. */
  roleLook: Record<string, Look>
  /** Fala do morador no idioma-alvo. */
  say: (n: Npc, ctx: SayCtx) => string
}

export interface SayCtx { lemma?: string; beast?: string; weak?: Track; left?: number; text?: string }

// ---------------------------------------------------------------- alemão (fatia vertical)

const TRACK_DE: Record<Track, string> = { vocab: 'Wortschatz', ouvir: 'Hören', ler: 'Lesen', falar: 'Sprechen', escrever: 'Schreiben' }

const WORKER = (shirt: string, pants: string, skin = '#a8754f', hair = '#2a1d14'): Look => ({ model: 'worker', colors: { Shirt: shirt, Pants: pants, Skin: skin, Hair: hair } })
// humanos do Quaternius (Animated Men/Women): materiais Shirt, Pants, Skin, Hair, Dress
const MAN = (shirt: string, pants: string, skin: string, hair: string): Look => ({ model: 'man', colors: { Shirt: shirt, Pants: pants, Skin: skin, Hair: hair } })
const WOMAN = (shirt: string, pants: string, skin: string, hair: string): Look => ({ model: 'woman', colors: { Shirt: shirt, Pants: pants, Skin: skin, Hair: hair } })
const DRESS = (dress: string, skin: string, hair: string): Look => ({ model: 'dress', colors: { Dress: dress, Skin: skin, Hair: hair } })
/** Jaleco branco sobre roupa azul de plantão. */
const DOCTOR: Look = { model: 'suit', colors: { Shirt: '#eef2f4', Pants: '#3f6f93', Details: '#7fa7c6', Skin: '#d9a57c', Hair: '#5b4636' } }
const HOODED = (cloak: string, trim: string, skin = '#e0b48a'): Look => ({ model: 'hooded', colors: { Metal: cloak, Metal_Dark: trim, White: '#e9e4da', Skin: skin, Gold: trim } })

function sayDe(n: Npc, c: SayCtx): string {
  if (n.done) {
    return ({
      Arquivistin: 'Alles abgelegt. So ordentlich war das Archiv lange nicht!',
      Bibliothekarin: 'Du hast den Text geschafft. Morgen lege ich dir den nächsten zurück.',
      Moderator: 'Danke fürs Zuhören! Die nächste Sendung läuft morgen früh.',
      Ausrufer: 'Gut gesprochen! Der ganze Platz hat zugehört.',
      Schreiberin: 'Dein Text liegt bei mir. Die Korrekturen findest du im Archiv.',
      Wache: `${c.beast || 'Die Bestie'} ist gefallen. Ab Montag wartet die nächste.`,
    } as Record<string, string>)[deRole(n.role)] || 'Erledigt. Gute Arbeit!'
  }
  switch (deRole(n.role)) {
    case 'Arquivistin': return n.id === 'q-resgate'
      ? 'Ein paar Karten sind dir neulich entwischt. Holen wir sie zurück, solange du sie noch fast weißt?'
      : 'Guten Tag! Im Archiv stapeln sich die Karteikarten. Gehen wir sie zusammen durch, bevor sie verstauben?'
    case 'Bibliothekarin': return c.text
      ? `Willkommen in der Stadtbibliothek. Ich habe dir „${c.text}“ zurückgelegt. Er passt genau zu deinem Niveau.`
      : 'Willkommen in der Stadtbibliothek. Für heute habe ich einen Text zurückgelegt, der genau zu deinem Niveau passt.'
    case 'Moderator': return 'Hier ist Radio Altstadt! Hör dir die Sendung an und erzähl mir danach, was du verstanden hast.'
    case 'Ausrufer': return 'Hört, hört! Auf dem Marktplatz wird heute gesprochen, nicht nur zugehört. Trau dich!'
    case 'Schreiberin': return 'Ich brauche ein paar Zeilen von dir. Schreib sie, und ich zeige dir, wie ein Muttersprachler es sagen würde.'
    case 'Trainer': return 'Drei Sachen in einer Woche, und die Kombination sitzt. Fang mit der leichtesten an.'
    case 'Dompteurin': return c.lemma
      ? `Das Wort „${c.lemma}“ beißt sich bei dir fest. Wir zähmen es: in sieben Tagen fragst du es ab, ohne nachzusehen.`
      : 'Ein Wort beißt sich bei dir fest. Wir zähmen es gemeinsam.'
    case 'Wache': return c.beast
      ? `Halt! In der Arena wartet ${c.beast}${c.left != null ? ` mit ${Math.round(c.left)} Lebenspunkten` : ''}. Schwach ist sie gegen ${c.weak ? TRACK_DE[c.weak] : 'gute Vorbereitung'}.`
      : 'Halt! Die Arena ist diese Woche noch leer.'
    default: return 'Hallo! Ich bin auch neu in der Stadt. Weißt du, wo es hier weitergeht?'
  }
}

/** Papel do city.ts (português) → papel do morador alemão. */
const DE_ROLE: Record<string, string> = {
  Arquivista: 'Arquivistin', 'Bibliotecária': 'Bibliothekarin', Radialista: 'Moderator', Pregoeiro: 'Ausrufer', 'Escrivã': 'Schreiberin',
  'Mestre de Combos': 'Trainer', Domadora: 'Dompteurin', 'Guarda da Arena': 'Wache', Viajante: 'Reisende',
}
const deRole = (r: string) => DE_ROLE[r] || 'Reisende'

const DE_NAME: Record<string, string> = {
  Arquivista: 'Frau Albers · Archiv', 'Bibliotecária': 'Frau Lindner · Bibliothek', Radialista: 'Jonas · Radio Altstadt', Pregoeiro: 'Der Ausrufer',
  'Escrivã': 'Frau Kranz · Schreibstube', 'Mestre de Combos': 'Trainer Okafor', Domadora: 'Die Dompteurin', 'Guarda da Arena': 'Arenawache', Viajante: 'Reisende',
}

const DE_LOOK: Record<string, Look> = {
  Arquivista: WOMAN('#5a6b7d', '#2f3a46', '#e9bf9a', '#7a7a7a'),
  'Bibliotecária': DRESS('#7a2e3a', '#f0c9a4', '#3b2a1d'),
  Radialista: MAN('#d9a441', '#2c3440', '#c58b63', '#1d1d1d'),
  Pregoeiro: { model: 'shirt' },
  'Escrivã': WOMAN('#41506b', '#1e2736', '#8d5a3c', '#1a1a1a'),
  'Mestre de Combos': MAN('#c0392b', '#1d1d1d', '#6b4430', '#111111'),
  Domadora: HOODED('#6b4f2a', '#2e2412', '#d8a77c'),
  'Guarda da Arena': WORKER('#34495e', '#1b2631', '#b57e5a'),
  Viajante: { model: 'woman' },
}

const LINDEN = (x: number, z: number, s = 1.25): Prop => ({ kind: 'tree', x, z, scale: s })

export const DE_WORLD: World = {
  code: 'de', title: 'Altstadt am Markt', full: true,
  W: 56, D: 46,
  sky: '#bcd3e6', fog: '#d9e2ea', ground: '#7d8b5a', plaza: '#a39b8e',
  buildings: [
    // Nordseite: Fachwerkzeile
    { id: 'arquivo', style: 'fachwerk', x: -19, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'arquivo', plaster: '#efe6d2', roof: '#8e3b2a', sign: { text: 'Stadtarchiv', sub: 'Karteikarten', bg: '#2f3a46', fg: '#f3ead7' } },
    { id: 'biblioteca', style: 'fachwerk', x: -9, z: -15.5, w: 9, d: 8, floors: 3, face: 0, station: 'biblioteca', plaster: '#f2dcc0', roof: '#7a3324', sign: { text: 'Stadtbibliothek', sub: 'Lesen', bg: '#5b2333', fg: '#fbefe0' } },
    { id: 'apotheke', style: 'fachwerk', x: 0, z: -15, w: 6, d: 7, floors: 3, face: 0, plaster: '#f4eee2', roof: '#6d2f22', sign: { text: 'Apotheke', bg: '#c8102e', fg: '#ffffff' } },
    { id: 'baeckerei', style: 'fachwerk', x: 7.5, z: -15, w: 6, d: 7, floors: 2, face: 0, plaster: '#f6e7b9', roof: '#8a3a26', sign: { text: 'Bäckerei Schmidt', sub: 'seit 1898', bg: '#6b4423', fg: '#fff3d6' } },
    { id: 'radio', style: 'funk', x: 17, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'radio', plaster: '#dfe3e6', sign: { text: 'Funkhaus', sub: 'Radio Altstadt', bg: '#1f4e79', fg: '#ffffff' } },
    // Südseite
    { id: 'klinikum', style: 'klinik', x: -16, z: 15.5, w: 13, d: 8, floors: 3, face: 2, mission: 'consulta', sign: { text: 'Klinikum · Notaufnahme', bg: '#c8102e', fg: '#ffffff' } },
    { id: 'gruender', style: 'glass', x: -2, z: 15.5, w: 8, d: 7, floors: 4, face: 2, mission: 'pitch', sign: { text: 'Gründerzentrum', sub: 'Start-ups', bg: '#111827', fg: '#a7f3d0' } },
    { id: 'ginasio', style: 'brick', x: 9.5, z: 15.5, w: 10, d: 7, floors: 2, face: 2, station: 'ginasio', sign: { text: 'Turnhalle', sub: 'Training', bg: '#7c2d12', fg: '#ffedd5' } },
  ],
  props: [
    { kind: 'fountain', x: 0, z: 0, scale: 4.2 },
    { kind: 'litfass', x: 6.5, z: -4.5, text: ['Heute Abend: Konzert im Dom', 'Wohnung frei · 2 Zimmer · Altbau', 'Erste Hilfe – Kurs am Samstag'] },
    { kind: 'stage', x: -9, z: 2, station: 'praca', text: ['Bühne'] },
    { kind: 'stall', x: 9, z: 3.5, rot: -0.3, mission: 'mercado', text: ['Wochenmarkt'] },
    { kind: 'arena', x: 21, z: 13, station: 'arena', text: ['Arena'] },
    { kind: 'ubahn', x: -24, z: -2, text: ['U', 'Marktplatz'] },
    { kind: 'ambulance', x: -20, z: 9.5, rot: Math.PI / 2 },
    { kind: 'car', x: 25, z: -6, rot: 0 },
    LINDEN(-24, -8), LINDEN(-14, -8), LINDEN(12, -8), LINDEN(24, -8, 1.4), LINDEN(-25, 8), LINDEN(-6, 10.5, 1.1), LINDEN(15, 9.5),
    { kind: 'pine', x: 26, z: 3, scale: 1.3 }, { kind: 'pine', x: -26, z: 14, scale: 1.4 }, { kind: 'pine', x: 26, z: -18, scale: 1.2 },
    { kind: 'bench', x: -4, z: 5.5, rot: 0 }, { kind: 'bench', x: 4, z: -5.5, rot: Math.PI }, { kind: 'bench', x: 16, z: -7.5, rot: 0 },
    { kind: 'lamp', x: -6, z: -7 }, { kind: 'lamp', x: 6, z: 7 }, { kind: 'lamp', x: -15, z: 6 }, { kind: 'lamp', x: 15, z: 4 }, { kind: 'lamp', x: -22, z: -10 },
    { kind: 'bush', x: -12, z: 9, scale: 2 }, { kind: 'bush', x: 3, z: 10, scale: 2 }, { kind: 'flower', x: -11, z: 9.5, scale: 2.5 }, { kind: 'flower', x: 2, z: 10.5, scale: 2.5 },
  ],
  missionNpcs: [
    { mission: 'consulta', name: 'Dr. Weber · Notaufnahme', x: -14, z: 10.4, look: DOCTOR, line: 'Notaufnahme, Dr. Weber. Wir sind heute unterbesetzt. Kannst du den Patienten in Kabine drei übernehmen? Danach brauche ich eine kurze Übergabe.' },
    { mission: 'pitch', name: 'Lena · Gründerzentrum', x: 0.5, z: 10.8, look: { model: 'alt' }, line: 'Morgen ist Demo Day, und uns fehlt noch ein Pitch. Hast du zwei Minuten, um mir deine Idee zu verkaufen?' },
    { mission: 'mercado', name: 'Frau Yilmaz · Marktstand', x: 11, z: 5.6, look: DRESS('#b45309', '#c99366', '#1f1410'), line: 'Frisches Obst, frisches Gemüse! Was darf’s denn sein? Heute gibt es Erdbeeren aus der Pfalz.' },
  ],
  spawn: { x: 0, z: 7.5 },
  roleName: DE_NAME,
  roleLook: DE_LOOK,
  say: sayDe,
}

// ---------------------------------------------------------------- cidade genérica (os outros 24, até ganharem cenário)

const GENERIC_LOOK: Record<string, Look> = DE_LOOK

/** Cidade dos idiomas que ainda não têm cenário: mesma planta, casas lisas na cor do caderno, placas com o cumprimento. */
export function genericWorld(code: string, hi: string, accent: string): World {
  const plain = DE_WORLD.buildings.filter(b => b.station || b.mission).map(b => ({
    ...b, style: (b.style === 'fachwerk' ? 'plain' : b.style) as BuildingStyle, plaster: undefined, roof: accent,
    sign: b.sign ? { text: PICTO[b.station || b.mission || ''] || '•', bg: accent, fg: '#111' } : undefined,
  }))
  return {
    ...DE_WORLD, code, title: 'Cidade', full: false,
    buildings: plain,
    props: DE_WORLD.props.filter(p => p.kind !== 'litfass' && p.kind !== 'ubahn').map(p => (p.text ? { ...p, text: [PICTO[p.station || p.mission || ''] || hi] } : p)),
    missionNpcs: DE_WORLD.missionNpcs.map(m => ({ ...m, name: PICTO[m.mission] || m.mission, line: hi })),
    roleName: Object.fromEntries(Object.keys(DE_NAME).map(k => [k, k])),
    roleLook: GENERIC_LOOK,
    say: (n) => `${hi} ${n.line.replace(/^\S+\s/, '')}`,
  }
}

const PICTO: Record<string, string> = {
  arquivo: '🗂', biblioteca: '📖', radio: '📻', ginasio: '🏋', praca: '💬', arena: '⚔', consulta: '🏥', pitch: '🚀', mercado: '🧺',
}

export function worldFor(code: string, hi: string, accent: string): World {
  return code === 'de' ? DE_WORLD : genericWorld(code, hi, accent)
}

// ---------------------------------------------------------------- portas, colisão e onde cada NPC fica

const FACE_V: Record<number, [number, number]> = { 0: [0, 1], 1: [1, 0], 2: [0, -1], 3: [-1, 0] }

/** Ponto em frente à porta (1,4 m para fora da fachada). */
export function doorOf(b: Building): { x: number; z: number } {
  const [fx, fz] = FACE_V[b.face]
  const half = b.face % 2 === 0 ? b.d / 2 : b.w / 2
  return { x: b.x + fx * (half + 1.4), z: b.z + fz * (half + 1.4) }
}

export interface Box { x0: number; z0: number; x1: number; z1: number }
export interface Circle { x: number; z: number; r: number }

const R_PROP: Partial<Record<PropKind, number>> = { fountain: 2.3, litfass: 0.75, tree: 0.45, pine: 0.4, lamp: 0.15, ubahn: 0.3, stage: 2.2, stall: 1.3, arena: 0, ambulance: 1.6, car: 1.4, bench: 0.8 }

/** Obstáculos: caixas dos prédios e círculos dos objetos. A arena é um anel aberto (só a borda bloqueia). */
export function colliders(w: World): { boxes: Box[]; circles: Circle[] } {
  const boxes = w.buildings.map(b => {
    const hw = (b.face % 2 === 0 ? b.w : b.d) / 2, hd = (b.face % 2 === 0 ? b.d : b.w) / 2
    return { x0: b.x - hw, z0: b.z - hd, x1: b.x + hw, z1: b.z + hd }
  })
  const circles: Circle[] = []
  for (const p of w.props) {
    const r = (R_PROP[p.kind] ?? 0.3) * (p.kind === 'fountain' ? (p.scale || 1) / 4.2 : 1)
    if (r > 0) circles.push({ x: p.x, z: p.z, r })
  }
  return { boxes, circles }
}

/** Empurra (x, z) para fora dos obstáculos e para dentro do mapa. Raio do boneco 0,35 m. */
export function resolve(w: World, col: { boxes: Box[]; circles: Circle[] }, x: number, z: number, r = 0.35): [number, number] {
  for (const b of col.boxes) {
    const cx = Math.max(b.x0, Math.min(x, b.x1)), cz = Math.max(b.z0, Math.min(z, b.z1))
    const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz
    if (d2 < r * r) {
      if (d2 > 1e-9) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r }
      else { // dentro da caixa: sai pelo lado mais perto
        const opts: [number, number, number][] = [[b.x0 - r, z, x - b.x0], [b.x1 + r, z, b.x1 - x], [x, b.z0 - r, z - b.z0], [x, b.z1 + r, b.z1 - z]]
        opts.sort((a, c) => a[2] - c[2]); x = opts[0][0]; z = opts[0][1]
      }
    }
  }
  for (const c of col.circles) {
    const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz), m = c.r + r
    if (d < m) { if (d > 1e-6) { x = c.x + dx / d * m; z = c.z + dz / d * m } else { x = c.x + m } }
  }
  const hx = w.W / 2 - 1, hz = w.D / 2 - 1
  return [Math.max(-hx, Math.min(hx, x)), Math.max(-hz, Math.min(hz, z))]
}

/** Onde cada papel do city.ts espera: perto da porta do prédio da sua trilha. */
const ROLE_AT: Record<string, string> = {
  Arquivista: 'arquivo', Domadora: 'arquivo', 'Bibliotecária': 'biblioteca', Radialista: 'radio', Pregoeiro: 'praca', 'Escrivã': 'praca',
  'Mestre de Combos': 'fountain', 'Guarda da Arena': 'arena', Viajante: 'ubahn',
}

export interface Placed { npc: Npc; x: number; z: number; name: string; look: Look }

/** Posiciona os NPCs da Campanha no mundo: estável para o mesmo estado, sem dois no mesmo lugar, fora de obstáculo. */
export function placeNpcs(w: World, list: Npc[]): Placed[] {
  const col = colliders(w), used: [number, number][] = []
  const anchorOf = (role: string): [number, number] => {
    const key = ROLE_AT[role] || 'fountain'
    const b = w.buildings.find(x => x.station === key)
    if (b) { const d = doorOf(b); return [d.x + 1.6, d.z] }
    const p = w.props.find(x => x.station === key || x.kind === key)
    if (p) return [p.x + 2.6, p.z + 1.2]
    return [w.spawn.x + 2, w.spawn.z - 3]
  }
  return list.map(n => {
    let [x, z] = anchorOf(n.role), k = 0
    while (used.some(([ux, uz]) => Math.hypot(ux - x, uz - z) < 2) && k++ < 8) { x += 2.2 * (k % 2 ? 1 : -1) * Math.ceil(k / 2) }
    ;[x, z] = resolve(w, col, x, z, 0.5)
    used.push([x, z])
    return { npc: n, x, z, name: w.roleName[n.role] || n.role, look: w.roleLook[n.role] || WORKER('#7f8c8d', '#2c3e50') }
  })
}

/** O que fica perto do jogador para interagir (porta, morador da Campanha ou morador de missão). */
export type Near =
  | { kind: 'station'; id: string; d: number }
  | { kind: 'npc'; id: string; d: number }
  | { kind: 'mission'; id: string; d: number }

export function nearest(w: World, placed: Placed[], stations: Station[], x: number, z: number, reach = 2.6): Near | null {
  const c: Near[] = []
  for (const p of placed) c.push({ kind: 'npc', id: p.npc.id, d: Math.hypot(p.x - x, p.z - z) })
  for (const m of w.missionNpcs) c.push({ kind: 'mission', id: m.mission, d: Math.hypot(m.x - x, m.z - z) })
  const ids = new Set(stations.map(s => s.id))
  for (const b of w.buildings) if (b.station && ids.has(b.station)) { const d = doorOf(b); c.push({ kind: 'station', id: b.station, d: Math.hypot(d.x - x, d.z - z) }) }
  for (const p of w.props) if (p.station && ids.has(p.station)) c.push({ kind: 'station', id: p.station, d: Math.max(0, Math.hypot(p.x - x, p.z - z) - (p.kind === 'arena' ? 5 : 2.4)) })
  const best = c.filter(k => k.d <= reach).sort((a, b) => a.d - b.d)[0]
  return best || null
}
