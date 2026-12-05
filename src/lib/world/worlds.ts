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
  /** Modelo do pacote HD do site que substitui o volume desenhado e mantém a placa. */
  hd?: { id: string; scale?: number; fitLot?: boolean; rotation?: number }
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

export interface Prop { kind: PropKind; x: number; z: number; rot?: number; scale?: number; text?: string[]; station?: string; mission?: string; /** Art Bible (D-105): versão pintada em painted.ts */ painted?: boolean }

/** Morador fixo de uma missão (W06). A fala é no idioma-alvo; o botão fica em português. */
export interface MissionNpc { mission: string; name: string; x: number; z: number; look: Look; line: string }

/** Aparência: modelo do kit + cores por nome de material. */
/** `baker` e as `base_*` são do Meshy (só no pacote HD do site; sem ele caem num modelo do kit). */
export interface Look { model: 'worker' | 'adventurer' | 'hooded' | 'man' | 'suit' | 'shirt' | 'woman' | 'dress' | 'alt' | 'baker' | 'base_m' | 'base_old' | 'base_young' | 'kid_girl' | 'kid_boy' | 'dog' | 'keller' | 'player_m' | 'player_f' | 'weber' | 'lena' | 'frau_hug'; colors?: Record<string, string>; scale?: number
  /** Semente do sorteio de peças (issue #138): o motor põe o idioma e o id do morador; a mesma semente dá a mesma pessoa. */
  seed?: string }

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
  /** Kinds de prop que o site pode trocar pelo modelo HD de HD_FOR; sem o campo, vale tudo. O ES_WORLD exclui o chafariz (o obelisco do pacote não é espanhol). */
  hdProps?: PropKind[]
  /** Art Bible (D-105): kinds desenhados em painted.ts (árvore em cachos, banco pintado); não trocam por HD. */
  paintedProps?: PropKind[]
  /** Objetos fotoescaneados (Poly Haven, CC0) que só o site serve, de /world/hd (D-85, adendo 3). Sem eles a cena fica igual. */
  decor?: Decor[]
  /** O Bächle (D-105): canal de água no chão da praça, sem colisão; pontos do caminho em metros. */
  baechle?: { x: number; z: number }[]
  spawn: { x: number; z: number }
  /** Nome do papel (city.ts) no idioma-alvo, para a placa sobre a cabeça. */
  roleName: Record<string, string>
  /** Aparência por papel. */
  roleLook: Record<string, Look>
  /** Fala do morador no idioma-alvo. */
  say: (n: Npc, ctx: SayCtx) => string
}

/** Modelo do pacote HD em escala real (metros). pick fica só com a metade esquerda/direita de um arquivo com duas variantes. r > 0 vira obstáculo. */
export interface Decor {
  id: string; x: number; z: number; y?: number; rot?: number; scale?: number; pick?: 'left' | 'right'; r?: number
  /** Casa de fundo (hd/buildings): largura da fachada em metros e, se ficar dentro do mapa, a caixa de colisão [x0, z0, x1, z1]. */
  house?: { w: number; box?: [number, number, number, number] }
  /** Lugar do RPG (id de LUGARES em src/lib/rpg/routines.ts) que esta casa de fundo abriga, com a placa na fachada. */
  place?: string; sign?: Sign
}

/** Objeto da planta → modelo HD que o substitui quando o site serve /world/hd. */
export const HD_FOR: Partial<Record<Prop['kind'], { id: string; scale: number; tree?: boolean; house?: boolean }>> = {
  lamp: { id: 'street_lamp_01', scale: 1 },
  /** fonte de arenito do kit pintado (D-105, scripts/world/kit_pintado.py): scale = largura com os vasos, em metros */
  fountain: { id: 'pintado-fonte', scale: 6.4, house: true },
  /** banca de feira do kit pintado: toldo listrado verde e creme, caixotes e girassóis (largura em metros) */
  stall: { id: 'pintado-banca', scale: 3.6, house: true },
  tree: { id: 'island_tree_01_lite', scale: 1.55, tree: true },
  pine: { id: 'tree_small_02_lite', scale: 1.5, tree: true },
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
const DOCTOR: Look = { model: 'weber', colors: { Shirt: '#eef2f4', Pants: '#3f6f93', Details: '#7fa7c6', Skin: '#d9a57c', Hair: '#5b4636' } }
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

/** Porta da Frau Keller (RPG-23): a Luna espera aqui quando não está com o jogador. */
export const KELLER_HOME = { x: 24.5, z: 3.5 }
/** Moradores do RPG (Aventura) que ficam na lista de missionNpcs só para aparecer e conversar: não são missão do W06.
 *  O balão oferece a janela Aventura em vez de "Começar a missão"; a voz vem do roteiro do RPG. */
export const RPG_RESIDENTS = new Set(['keller', 'hug'])

export const DE_WORLD: World = {
  code: 'de', title: 'Altstadt am Markt', full: true,
  W: 56, D: 46,
  sky: '#bcd3e6', fog: '#d9e2ea', ground: '#7d8b5a', plaza: '#a39b8e',
  paintedProps: ['tree', 'pine', 'bench'],
  buildings: [
    // Nordseite: Fachwerkzeile
    { id: 'arquivo', hd: { id: 'pintado-arquivo' }, style: 'fachwerk', x: -19, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'arquivo', plaster: '#efe6d2', roof: '#8e3b2a', sign: { text: 'Stadtarchiv', sub: 'Karteikarten', bg: '#2f3a46', fg: '#f3ead7' } },
    { id: 'biblioteca', hd: { id: 'pintado-biblioteca' }, style: 'fachwerk', x: -9, z: -15.5, w: 9, d: 8, floors: 3, face: 0, station: 'biblioteca', plaster: '#f2dcc0', roof: '#7a3324', sign: { text: 'Stadtbibliothek', sub: 'Lesen', bg: '#5b2333', fg: '#fbefe0' } },
    { id: 'apotheke', hd: { id: 'pintado-apotheke' }, style: 'fachwerk', x: 0, z: -15, w: 6, d: 7, floors: 3, face: 0, plaster: '#f4eee2', roof: '#6d2f22', sign: { text: 'Apotheke', bg: '#c8102e', fg: '#ffffff' } },
    { id: 'baeckerei', hd: { id: 'pintado-baeckerei' }, style: 'fachwerk', x: 7.5, z: -15, w: 6, d: 7, floors: 2, face: 0, plaster: '#f6e7b9', roof: '#8a3a26', sign: { text: 'Bäckerei Schmidt', sub: 'seit 1898', bg: '#6b4423', fg: '#fff3d6' } },
    { id: 'radio', hd: { id: 'funkhaus-recortado', fitLot: true, rotation: 2 * Math.PI / 3 }, style: 'funk', x: 17, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'radio', plaster: '#dfe3e6', sign: { text: 'Funkhaus', sub: 'Radio Altstadt', bg: '#1f4e79', fg: '#ffffff' } },
    // Südseite
    { id: 'klinikum', style: 'klinik', x: -16, z: 15.5, w: 13, d: 8, floors: 3, face: 2, mission: 'consulta', hd: { id: 'klinikum', scale: 0.89 }, sign: { text: 'Klinikum · Notaufnahme', bg: '#c8102e', fg: '#ffffff' } },
    { id: 'gruender', hd: { id: 'gruenderzentrum', fitLot: true }, style: 'glass', x: -2, z: 15.5, w: 8, d: 7, floors: 4, face: 2, mission: 'pitch', sign: { text: 'Gründerzentrum', sub: 'Start-ups', bg: '#111827', fg: '#a7f3d0' } },
    { id: 'ginasio', style: 'brick', x: 9.5, z: 15.5, w: 10, d: 7, floors: 2, face: 2, station: 'ginasio', hd: { id: 'turnhalle' }, sign: { text: 'Turnhalle', sub: 'Training', bg: '#7c2d12', fg: '#ffedd5' } },
  ],
  // o Bächle sai da fileira sul na frente da câmera, passa à direita da fonte e da banca e sobe para a fileira norte (conceito A)
  baechle: [{ x: 8.6, z: 11.4 }, { x: 9.2, z: 9.2 }, { x: 11.2, z: 8.2 }, { x: 13.2, z: 6.2 }, { x: 13.6, z: 1 }, { x: 13.8, z: -5 }, { x: 15.6, z: -10.6 }],
  props: [
    { kind: 'fountain', x: 0, z: 0, scale: 4.2 },
    { kind: 'litfass', x: 6.5, z: -4.5, text: ['Heute Abend: Konzert im Dom', 'Wohnung frei · 2 Zimmer · Altbau', 'Erste Hilfe – Kurs am Samstag'] },
    { kind: 'stage', x: -9, z: 2, station: 'praca', text: ['Bühne'] },
    { kind: 'stall', x: 9, z: 3.5, rot: -0.3, mission: 'mercado', text: ['Wochenmarkt'] },
    { kind: 'arena', x: 21, z: 13, station: 'arena', text: ['Arena'] },
    { kind: 'ubahn', x: -24, z: -2, text: ['U', 'Marktplatz'] },
    { kind: 'ambulance', x: -20, z: 9.5, rot: Math.PI / 2 },
    // sem carro na praça de Freiburg: destoava da Art Bible (D-105)

    LINDEN(-24, -8), LINDEN(-14, -8), LINDEN(12, -8), LINDEN(24, -8, 1.4), LINDEN(-25, 8), LINDEN(-6, 10.5, 1.1), LINDEN(15, 9.5),
    { kind: 'pine', x: 26, z: 3, scale: 1.3 }, { kind: 'pine', x: -26, z: 14, scale: 1.4 }, { kind: 'pine', x: 26, z: -18, scale: 1.2 },
    { kind: 'bench', x: -4, z: 5.5, rot: 0 }, { kind: 'bench', x: 4, z: -5.5, rot: Math.PI }, { kind: 'bench', x: 16, z: -7.5, rot: 0 },
    { kind: 'lamp', x: -6, z: -7 }, { kind: 'lamp', x: 6, z: 7 }, { kind: 'lamp', x: -15, z: 6 }, { kind: 'lamp', x: 15, z: 4 }, { kind: 'lamp', x: -22, z: -10 },
    { kind: 'bush', x: -12, z: 9, scale: 2 }, { kind: 'bush', x: 3, z: 10, scale: 2 }, { kind: 'flower', x: -11, z: 9.5, scale: 2.5 }, { kind: 'flower', x: 2, z: 10.5, scale: 2.5 },
  ],
  missionNpcs: [
    { mission: 'consulta', name: 'Dr. Weber · Notaufnahme', x: -14, z: 10.4, look: DOCTOR, line: 'Notaufnahme, Dr. Weber. Wir sind heute unterbesetzt. Kannst du den Patienten in Kabine drei übernehmen? Danach brauche ich eine kurze Übergabe.' },
    { mission: 'pitch', name: 'Lena · Gründerzentrum', x: 0.5, z: 10.8, look: { model: 'lena' }, line: 'Morgen ist Demo Day, und uns fehlt noch ein Pitch. Hast du zwei Minuten, um mir deine Idee zu verkaufen?' },
    { mission: 'mercado', name: 'Frau Yilmaz · Marktstand', x: 11, z: 5.6, look: { ...DRESS('#b45309', '#c99366', '#1f1410'), model: 'baker' }, line: 'Frisches Obst, frisches Gemüse! Was darf’s denn sein? Heute gibt es Erdbeeren aus der Pfalz.' },
    // RPG-23 (PR #239): a vizinha Frau Keller, dona da Luna, na porta de casa (a casa de fundo da Ostseite).
    // Modelo `keller` do Meshy quando o pacote tiver; sem ele, o vestido do kit.
    // Frau Hug, da padaria (pacote padaria do RPG), na porta da Bäckerei; corpo do Meshy no estilo da Art Bible §7
    { mission: 'hug', name: 'Frau Hug · Bäckerei', x: 7.5, z: -10.4, look: { model: 'frau_hug' }, line: 'Guten Morgen! Die Brezeln sind noch warm. Möchten Sie eine?' },
    { mission: 'keller', name: 'Frau Keller · Nachbarin', x: KELLER_HOME.x, z: KELLER_HOME.z, look: { model: 'keller' }, line: 'Hallo! Ich bin Frau Keller, Ihre Nachbarin. Und das hier ist Luna.' },
  ],
  decor: [
    // casas de fundo fechando a praça (fotos de Troyes, CC-BY Lost_Gecko); fora do mapa, sem colisão
    { id: 'troyes-house-2', x: -32.5, z: -14, rot: Math.PI / 2, house: { w: 8 } }, { id: 'troyes-house-3', x: -32.5, z: -5.5, rot: Math.PI / 2, house: { w: 8 } },
    { id: 'troyes-shop-2', x: -32.5, z: 3, rot: Math.PI / 2, house: { w: 8.2 } }, { id: 'troyes-corner-1', x: -32.5, z: 11.5, rot: Math.PI / 2, house: { w: 7.5 } },
    { id: 'troyes-shop-3', x: 32.5, z: -14, rot: -Math.PI / 2, house: { w: 8.2 } }, { id: 'troyes-shop-8', x: 32.5, z: -2, rot: -Math.PI / 2, house: { w: 14.4 } },
    { id: 'troyes-shop-6', x: 32.5, z: 9, rot: -Math.PI / 2, house: { w: 7 } },
    { id: 'troyes-house-1', x: -27, z: -27.5, house: { w: 8.4 } },
    // casas de fundo dentro do mapa que abrigam lugares do RPG (porta alcançável, placa na fachada)
    { id: 'troyes-filler-1', x: 25.5, z: -11.6, house: { w: 4.2, box: [23.4, -18.5, 27.6, -11.6] }, place: 'weinstube', sign: { text: 'Weinstube', sub: 'am Bächle', bg: '#4a1d2b', fg: '#f7e7c6' } },
    { id: 'troyes-shop-6', x: 19.5, z: 16.5, rot: Math.PI, house: { w: 7, box: [16, 16.5, 23, 22.9] }, place: 'antiquariat', sign: { text: 'Antiquariat Brandt', sub: 'Bücher · Karten', bg: '#2b3a2e', fg: '#efe3c4' } },
    { id: 'troyes-filler-1', x: 25.4, z: 16.5, rot: Math.PI, house: { w: 4.2, box: [23.3, 16.5, 27.5, 22.9] }, place: 'werkstatt', sign: { text: 'Uhrmacherin', sub: 'Sommer', bg: '#3b2f22', fg: '#f3dfb0' } },
    // café da Bäckerei
    { id: 'outdoor_table_chair_set_01', x: 5.4, z: -9.6, rot: 0.4, r: 0.6 }, { id: 'outdoor_table_chair_set_01', x: 9.8, z: -9.7, rot: -0.3, r: 0.6 },
    { id: 'planter_box_01', x: 4.3, z: -11.2, r: 0.4 }, { id: 'planter_box_01', x: 10.6, z: -11.2, r: 0.4 },
    { id: 'potted_plant_01', x: 3.4, z: -11.1, r: 0.3 },
    // Apotheke
    { id: 'planter_pot_clay', x: -1.9, z: -11.2, scale: 2.2 }, { id: 'planter_pot_clay', x: 1.9, z: -11.2, scale: 2.2 },
    // Stadtarchiv: barril e caixotes
    { id: 'wine_barrel_01', x: -22.6, z: -10.9, r: 0.45 }, { id: 'wooden_crate_01', x: -21.6, z: -10.8, rot: 0.3, r: 0.45 }, { id: 'wooden_crate_01', x: -21.6, z: -10.8, y: 0.34, rot: -0.2 },
    // Wochenmarkt
    { id: 'wooden_crate_01', x: 7.1, z: 4.9, rot: -0.3, r: 0.45 }, { id: 'wicker_basket_01', x: 7.1, z: 4.9, y: 0.34, rot: 0.4 },
    { id: 'wooden_crate_01', x: 11.2, z: 2.6, rot: -0.5, r: 0.45 }, { id: 'wine_barrel_01', x: 12.2, z: 3.4, r: 0.45 },
    // praça: lixeiras, hidrante, tampas de bueiro
    { id: 'metal_trash_can', x: -6.2, z: 5.4, scale: 0.9, r: 0.9 }, { id: 'metal_trash_can', x: 6.6, z: -5.5, rot: Math.PI, scale: 0.9, r: 0.9 },
    { id: 'fire_hydrant', x: -9.2, z: 11.2, pick: 'left', r: 0.3 },
    { id: 'water_manhole_cover', x: 2.5, z: -3 }, { id: 'water_manhole_cover', x: -12, z: 3.2 }, { id: 'water_manhole_cover', x: 14, z: -2 },
    // Klinikum e Gründerzentrum
    { id: 'potted_plant_01', x: -19.4, z: 11.2, r: 0.3 }, { id: 'potted_plant_01', x: -12.6, z: 11.2, r: 0.3 },
    { id: 'modular_street_seating', x: -3.6, z: 11.4, r: 0 },
    { id: 'planter_box_01', x: 6, z: 11.6, r: 0.4 }, { id: 'planter_box_01', x: 13, z: 11.6, r: 0.4 },
  ],
  spawn: { x: 0, z: 7.5 },
  roleName: DE_NAME,
  roleLook: DE_LOOK,
  say: sayDe,
}

// ---------------------------------------------------------------- Plaza Mayor espanhola (primeira cidade fora do alemão, issue #115)

const TRACK_ES: Record<Track, string> = { vocab: 'Vocabulario', ouvir: 'Escuchar', ler: 'Leer', falar: 'Hablar', escrever: 'Escribir' }

/** Papel do city.ts (português) → papel do morador espanhol. */
const ES_ROLE: Record<string, string> = {
  Arquivista: 'Archivista', 'Bibliotecária': 'Bibliotecaria', Radialista: 'Locutor', Pregoeiro: 'Pregonero', 'Escrivã': 'Escribana',
  'Mestre de Combos': 'Entrenador', Domadora: 'Domadora', 'Guarda da Arena': 'Vigilante', Viajante: 'Viajero',
}
const esRole = (r: string) => ES_ROLE[r] || 'Viajero'

const ES_NAME: Record<string, string> = {
  Arquivista: 'Sra. Alfonso · Archivo', 'Bibliotecária': 'Sra. Vega · Biblioteca', Radialista: 'Marcos · Radio Plaza', Pregoeiro: 'El Pregonero',
  'Escrivã': 'Sra. Marín · Secretaría', 'Mestre de Combos': 'Entrenador Sanz', Domadora: 'La Domadora', 'Guarda da Arena': 'Vigilante de la plaza', Viajante: 'Viajero',
}

function sayEs(n: Npc, c: SayCtx): string {
  if (n.done) {
    return ({
      Archivista: 'Todo archivado. Hace tiempo que el Archivo no estaba tan ordenado.',
      Bibliotecaria: 'Ya terminaste el texto. Mañana te dejo el siguiente.',
      Locutor: '¡Gracias por escuchar! El próximo programa mañana por la mañana.',
      Pregonero: '¡Bien hablado! Toda la plaza ha escuchado.',
      Escribana: 'Tu texto está en mis manos. Las correcciones las tienes en el Archivo.',
      Vigilante: `${c.beast || 'La bestia'} ha caído. El lunes llega la siguiente.`,
    } as Record<string, string>)[esRole(n.role)] || 'Hecho. Buen trabajo.'
  }
  switch (esRole(n.role)) {
    case 'Archivista': return n.id === 'q-resgate'
      ? 'Algunas fichas se te escaparon el otro día. ¿Las recuperamos mientras casi las recuerdas?'
      : '¡Buenos días! En el Archivo se acumulan las fichas. ¿Las revisamos juntos antes de que se llenen de polvo?'
    case 'Bibliotecaria': return c.text
      ? `Bienvenido a la Biblioteca Municipal. Te he apartado «${c.text}». Va justo a tu nivel.`
      : 'Bienvenido a la Biblioteca Municipal. Para hoy te he apartado un texto justo a tu nivel.'
    case 'Locutor': return '¡Aquí está Radio Plaza! Escucha el programa y cuéntame después qué has entendido.'
    case 'Pregonero': return '¡Escuchen, escuchen! En la Plaza Mayor hoy se habla, no solo se escucha. ¡Atrévete!'
    case 'Escribana': return 'Necesito unas líneas de ti. Escríbelas y te enseño cómo lo diría un nativo.'
    case 'Entrenador': return 'Tres cosas en una semana y la combinación sale. Empieza por la más fácil.'
    case 'Domadora': return c.lemma
      ? `La palabra «${c.lemma}» se te resiste. La domamos: en siete días la repites sin mirar.`
      : 'Una palabra se te resiste. La domamos juntos.'
    case 'Vigilante': return c.beast
      ? `¡Alto! En la arena espera ${c.beast}${c.left != null ? ` con ${Math.round(c.left)} puntos` : ''}. Es débil contra ${c.weak ? TRACK_ES[c.weak] : 'una buena preparación'}.`
      : '¡Alto! La arena está vacía esta semana.'
    default: return '¡Hola! Yo también soy nuevo en la ciudad. ¿Sabes dónde está la continuación?'
  }
}

export const ES_WORLD: World = {
  code: 'es', title: 'Plaza Mayor', full: true,
  W: 56, D: 46,
  sky: '#b7d3e6', fog: '#e2d9c8', ground: '#8a8a5a', plaza: '#b8a88e',
  // Sem fachada espanhola CC0/CC-BY viável, o HD de prédios fica de fora (issue #115, revisão):
  // só árvores e postes trocam; o chafariz continua procedural (hdProps exclui 'fountain').
  hdProps: ['lamp', 'tree', 'pine'],
  buildings: [
    // Lado norte: fila de piedra con soportales (cena leve: plain com telhado de terracota)
    { id: 'archivo', style: 'plain', x: -19, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'arquivo', plaster: '#e6d5b0', roof: '#8e3b2a', sign: { text: 'Archivo', sub: 'Fichas', bg: '#2f3a46', fg: '#f3ead7' } },
    { id: 'biblioteca', style: 'plain', x: -9, z: -15.5, w: 9, d: 8, floors: 3, face: 0, station: 'biblioteca', plaster: '#ecd8a8', roof: '#7a3324', sign: { text: 'Biblioteca', sub: 'Leer', bg: '#5b2333', fg: '#fbefe0' } },
    { id: 'farmacia', style: 'plain', x: 0, z: -15, w: 6, d: 7, floors: 3, face: 0, plaster: '#f4eee2', roof: '#6d2f22', sign: { text: 'Farmacia', bg: '#00703c', fg: '#ffffff' } },
    { id: 'panaderia', style: 'plain', x: 7.5, z: -15, w: 6, d: 7, floors: 2, face: 0, plaster: '#e9cfa0', roof: '#8a3a26', sign: { text: 'Panadería', sub: 'desde 1898', bg: '#6b4423', fg: '#fff3d6' } },
    { id: 'radio', style: 'funk', x: 17, z: -15, w: 8, d: 7, floors: 3, face: 0, station: 'radio', plaster: '#d9d5c5', sign: { text: 'Radio', sub: 'Radio Plaza', bg: '#1f4e79', fg: '#ffffff' } },
    // Lado sur
    { id: 'hospital', style: 'klinik', x: -16, z: 15.5, w: 13, d: 8, floors: 3, face: 2, mission: 'consulta', sign: { text: 'Hospital · Urgencias', bg: '#c8102e', fg: '#ffffff' } },
    { id: 'centro', style: 'glass', x: -2, z: 15.5, w: 8, d: 7, floors: 4, face: 2, mission: 'pitch', sign: { text: 'Centro de Innovación', sub: 'Start-ups', bg: '#111827', fg: '#a7f3d0' } },
    { id: 'gimnasio', style: 'brick', x: 9.5, z: 15.5, w: 10, d: 7, floors: 2, face: 2, station: 'ginasio', sign: { text: 'Gimnasio', sub: 'Entrena', bg: '#7c2d12', fg: '#ffedd5' } },
  ],
  props: [
    { kind: 'fountain', x: 0, z: 0, scale: 4.2 },
    { kind: 'litfass', x: 6.5, z: -4.5, text: ['Hoy: concierto en la plaza', 'Piso en alquiler · 2 habitaciones', 'Primeros auxilios – curso el sábado'] },
    { kind: 'stage', x: -9, z: 2, station: 'praca', text: ['Escenario'] },
    { kind: 'stall', x: 9, z: 3.5, rot: -0.3, mission: 'mercado', text: ['Mercado'] },
    { kind: 'arena', x: 21, z: 13, station: 'arena', text: ['Arena'] },
    { kind: 'ubahn', x: -24, z: -2, text: ['M', 'Plaza Mayor'] },
    { kind: 'ambulance', x: -20, z: 9.5, rot: Math.PI / 2 },
    { kind: 'car', x: 25, z: -6, rot: 0 },
    LINDEN(-24, -8), LINDEN(-14, -8), LINDEN(12, -8), LINDEN(24, -8, 1.4), LINDEN(-25, 8), LINDEN(-6, 10.5, 1.1), LINDEN(15, 9.5),
    { kind: 'pine', x: 26, z: 3, scale: 1.3 }, { kind: 'pine', x: -26, z: 14, scale: 1.4 }, { kind: 'pine', x: 26, z: -18, scale: 1.2 },
    { kind: 'bench', x: -4, z: 5.5, rot: 0 }, { kind: 'bench', x: 4, z: -5.5, rot: Math.PI }, { kind: 'bench', x: 16, z: -7.5, rot: 0 },
    { kind: 'lamp', x: -6, z: -7 }, { kind: 'lamp', x: 6, z: 7 }, { kind: 'lamp', x: -15, z: 6 }, { kind: 'lamp', x: 15, z: 4 }, { kind: 'lamp', x: -22, z: -10 },
    { kind: 'bush', x: -12, z: 9, scale: 2 }, { kind: 'bush', x: 3, z: 10, scale: 2 }, { kind: 'flower', x: -11, z: 9.5, scale: 2.5 }, { kind: 'flower', x: 2, z: 10.5, scale: 2.5 },
  ],
  missionNpcs: [
    { mission: 'consulta', name: 'Dr. Ruiz · Urgencias', x: -14, z: 10.4, look: DOCTOR, line: 'Urgencias, soy el Dr. Ruiz. Hoy vamos cortos de personal. ¿Puedes atender al paciente de la cabina tres? Después necesito un parte breve.' },
    { mission: 'pitch', name: 'Lucía · Centro de Innovación', x: 0.5, z: 10.8, look: { model: 'alt' }, line: 'Mañana es el día de demostración y nos falta un pitch. ¿Tienes dos minutos para venderme tu idea?' },
    { mission: 'mercado', name: 'Sra. García · Puesto del mercado', x: 11, z: 5.6, look: DRESS('#b45309', '#c99366', '#1f1410'), line: '¡Fruta fresca, verdura fresca! ¿Qué va a ser? Hoy hay fresas de la vega.' },
  ],
  decor: [
    // café da Panadería
    { id: 'outdoor_table_chair_set_01', x: 5.4, z: -9.6, rot: 0.4, r: 0.6 }, { id: 'outdoor_table_chair_set_01', x: 9.8, z: -9.7, rot: -0.3, r: 0.6 },
    { id: 'planter_box_01', x: 4.3, z: -11.2, r: 0.4 }, { id: 'planter_box_01', x: 10.6, z: -11.2, r: 0.4 },
    { id: 'potted_plant_01', x: 3.4, z: -11.1, r: 0.3 },
    // Farmacia
    { id: 'planter_pot_clay', x: -1.9, z: -11.2, scale: 2.2 }, { id: 'planter_pot_clay', x: 1.9, z: -11.2, scale: 2.2 },
    // Archivo: barril e caixotes
    { id: 'wine_barrel_01', x: -22.6, z: -10.9, r: 0.45 }, { id: 'wooden_crate_01', x: -21.6, z: -10.8, rot: 0.3, r: 0.45 }, { id: 'wooden_crate_01', x: -21.6, z: -10.8, y: 0.34, rot: -0.2 },
    // Mercado
    { id: 'wooden_crate_01', x: 7.1, z: 4.9, rot: -0.3, r: 0.45 }, { id: 'wicker_basket_01', x: 7.1, z: 4.9, y: 0.34, rot: 0.4 },
    { id: 'wooden_crate_01', x: 11.2, z: 2.6, rot: -0.5, r: 0.45 }, { id: 'wine_barrel_01', x: 12.2, z: 3.4, r: 0.45 },
    // praça: lixeiras, hidrante, tampas de bueiro
    { id: 'metal_trash_can', x: -6.2, z: 5.4, scale: 0.9, r: 0.9 }, { id: 'metal_trash_can', x: 6.6, z: -5.5, rot: Math.PI, scale: 0.9, r: 0.9 },
    { id: 'fire_hydrant', x: -9.2, z: 11.2, pick: 'left', r: 0.3 },
    { id: 'water_manhole_cover', x: 2.5, z: -3 }, { id: 'water_manhole_cover', x: -12, z: 3.2 }, { id: 'water_manhole_cover', x: 14, z: -2 },
    // Hospital e Centro
    { id: 'potted_plant_01', x: -19.4, z: 11.2, r: 0.3 }, { id: 'potted_plant_01', x: -12.6, z: 11.2, r: 0.3 },
    { id: 'modular_street_seating', x: -3.6, z: 11.4, r: 0 },
    { id: 'planter_box_01', x: 6, z: 11.6, r: 0.4 }, { id: 'planter_box_01', x: 13, z: 11.6, r: 0.4 },
  ],
  spawn: { x: 0, z: 7.5 },
  roleName: ES_NAME,
  roleLook: DE_LOOK,
  say: sayEs,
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
    missionNpcs: DE_WORLD.missionNpcs.filter(m => !RPG_RESIDENTS.has(m.mission)).map(m => ({ ...m, name: PICTO[m.mission] || m.mission, line: hi })),   // a vizinha é de Freiburg
    roleName: Object.fromEntries(Object.keys(DE_NAME).map(k => [k, k])),
    roleLook: GENERIC_LOOK,
    say: (n) => `${hi} ${n.line.replace(/^\S+\s/, '')}`,
  }
}

const PICTO: Record<string, string> = {
  arquivo: '🗂', biblioteca: '📖', radio: '📻', ginasio: '🏋', praca: '💬', arena: '⚔', consulta: '🏥', pitch: '🚀', mercado: '🧺',
}

export function worldFor(code: string, hi: string, accent: string): World {
  if (code === 'de') return DE_WORLD
  if (code === 'es') return ES_WORLD
  return genericWorld(code, hi, accent)
}

// ---------------------------------------------------------------- portas, colisão e onde cada NPC fica

const FACE_V: Record<number, [number, number]> = { 0: [0, 1], 1: [1, 0], 2: [0, -1], 3: [-1, 0] }

/** Ponto em frente à porta (1,4 m para fora da fachada). */
export function doorOf(b: Building): { x: number; z: number } {
  const [fx, fz] = FACE_V[b.face]
  const half = b.face % 2 === 0 ? b.d / 2 : b.w / 2
  return { x: b.x + fx * (half + 1.4), z: b.z + fz * (half + 1.4) }
}

/** Porta de uma casa de fundo: 1,4 m à frente da fachada (a frente do modelo encaixado olha para +z antes do rot). */
export function decorDoor(d: Decor): { x: number; z: number } {
  const r = d.rot || 0
  return { x: d.x + Math.sin(r) * 1.4, z: d.z + Math.cos(r) * 1.4 }
}

/** Porta de um lugar: prédio da planta pelo id ou casa de fundo pelo `place`. Só existe no site (a casa de fundo é do pacote HD). */
export function placeDoor(w: World, id: string): { x: number; z: number; name: string; hdOnly: boolean } | null {
  const b = w.buildings.find(x => x.id === id)
  if (b) return { ...doorOf(b), name: b.sign?.text || id, hdOnly: false }
  const d = (w.decor || []).find(x => x.place === id)
  return d ? { ...decorDoor(d), name: d.sign ? [d.sign.text, d.sign.sub].filter(Boolean).join(' ') : id, hdOnly: true } : null
}

export interface Box { x0: number; z0: number; x1: number; z1: number }
export interface Circle { x: number; z: number; r: number }

const R_PROP: Partial<Record<PropKind, number>> = { fountain: 2.3, litfass: 0.75, tree: 0.45, pine: 0.4, lamp: 0.15, ubahn: 0.3, stage: 2.2, stall: 1.3, arena: 0, ambulance: 1.6, car: 1.4, bench: 0.8 }

/** Blocos do anel visível da arena leve, em relação ao centro da prop. */
export function arenaWalls() {
  return Array.from({ length: 20 }, (_, i) => {
    const angle = (i / 20) * Math.PI * 2
    return {
      x: Math.cos(angle) * 5.3, z: Math.sin(angle) * 5.3, yaw: -angle + Math.PI / 2,
      width: 1.5, depth: 0.6, height: 1.6 + (i % 2) * 0.5,
      open: Math.abs(Math.atan2(Math.sin(angle - Math.PI), Math.cos(angle - Math.PI))) < 0.45,
    }
  }).filter(wall => !wall.open)
}

/** Obstáculos de um enfeite HD. Só entram quando o modelo carregou (o Artifact e a falta do pacote não deixam obstáculo invisível). */
export function decorColliders(d: Decor): { boxes: Box[]; circles: Circle[] } {
  const boxes: Box[] = [], circles: Circle[] = []
  if (d.r) circles.push({ x: d.x, z: d.z, r: d.r })
  if (d.house?.box) { const [x0, z0, x1, z1] = d.house.box; boxes.push({ x0, z0, x1, z1 }) }
  return { boxes, circles }
}

/** Obstáculos: caixas dos prédios e círculos dos objetos. A arena é um anel aberto (só a borda bloqueia).
 *  `decor` são os enfeites HD já colocados (padrão: nenhum, a cena leve). */
export function colliders(w: World, decor: Decor[] = []): { boxes: Box[]; circles: Circle[] } {
  const boxes = w.buildings.map(b => {
    const hw = (b.face % 2 === 0 ? b.w : b.d) / 2, hd = (b.face % 2 === 0 ? b.d : b.w) / 2
    return { x0: b.x - hw, z0: b.z - hd, x1: b.x + hw, z1: b.z + hd }
  })
  const circles: Circle[] = [], extra: Box[] = []
  for (const p of w.props) {
    const r = (R_PROP[p.kind] ?? 0.3) * (p.kind === 'fountain' ? (p.scale || 1) / 4.2 : 1)
    if (r > 0) circles.push({ x: p.x, z: p.z, r })
  }
  for (const d of decor) { const c = decorColliders(d); circles.push(...c.circles); extra.push(...c.boxes) }
  // as caixas das casas de fundo vêm depois das dos prédios (o índice i de boxes continua sendo o do prédio i)
  return { boxes: [...boxes, ...extra], circles }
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
  const col = colliders(w, w.decor), used: [number, number][] = []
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
