import { adaptLegacyRegion, legacyBudget, LEGACY_ASSETS } from '../regionLegacy'
import type { Obstacle, Point, RegionDef, RegionExit, RegionLot, RegionProp } from '../region'
import type { RegionAssets } from '../regionValidation'
import { storyProp } from './interiors/story'
import { storyResident } from '../story/sites'
import { RE_ITEM } from '../../rpg/packs/relogio-esquecido'
import { arenaWalls, DE_WORLD } from '../worlds'

// IDs e chegada preservados para a ligação W22. A praça do beta tem planta própria;
// somente o elenco e os vínculos de estudo são reaproveitados do W21.
const germanyRoad: RegionExit = {
  id: 'estrada', kind: 'road', at: { x: -33, z: -1.5 }, radius: 1.55, preloadRadius: 14,
  toRegion: 'de-landstrasse', toSpawn: 'home', labelPt: 'Estrada', sign: 'Nach Frankreich',
}
export const ALTSTADT_FRANCE_EXIT: RegionExit = {
  ...germanyRoad, toRegion: 'fr-saint-claire', toSpawn: 'allemagne', labelPt: 'Estrada para a França',
}
const legacy = adaptLegacyRegion(DE_WORLD, {
  id: 'de-altstadt', culture: '', arrivals: { estrada: { x: -20.5, z: 2.8 } }, exits: [germanyRoad],
})

const size = { width: 76, depth: 62 }
const columns = 39, rows = 32
const meters = Array.from({ length: columns * rows }, (_, i) => {
  const x = (i % columns) * 2 - size.width / 2
  const z = Math.floor(i / columns) * 2 - size.depth / 2
  // Núcleo plano: portas, mercado e Bächle não dependem de ajuste vertical da arte.
  const edge = Math.max(0, (Math.abs(x) - 31) / 7, (Math.abs(z) - 25) / 6)
  const road = Math.min(1, Math.abs(z - 2.8 + Math.max(0, -x - 23) * 0.43) / 8)
  return Math.round(edge * edge * (0.55 + 1.8 * road * (0.6 + 0.4 * Math.cos(z * 0.19 + x * 0.14))) * 100) / 100
})

type Finish = NonNullable<RegionLot['finish']>
function house(id: string, x: number, z: number, width: number, depth: number, yaw: number,
  floors: number, recipe: string, sign: string, finish: Finish, station?: RegionLot['station']): RegionLot {
  const front = depth / 2 + 1.15
  return {
    id, bounds: { center: { x, z }, width, depth, yaw }, floors,
    appearance: { light: `lot/${recipe}` }, sign, finish, station,
    door: { x: Math.round((x + Math.sin(yaw) * front) * 100) / 100, z: Math.round((z + Math.cos(yaw) * front) * 100) / 100 },
  }
}

// Norte: fachadas de alvenaria e reboco. Kornhaus inspira a empena da biblioteca fictícia.
// As estações da Campanha conservam seus IDs, assim como os futuros lotes/portas da missão #317.
const lots: RegionLot[] = [
  house('arquivo', -19, -16, 8, 7, 0, 3, 'stone-civic', 'Stadtarchiv',
    { walls: '#e0c9ad', roof: '#855447', trim: '#b28d70', storefront: '#40534b' }, 'arquivo'),
  house('biblioteca', -9, -16.5, 9, 8, 0, 3, 'stepped-gable', 'Stadtbibliothek',
    { walls: '#e6d8b8', roof: '#a05d46', trim: '#a89c84', storefront: '#634139' }, 'biblioteca'),
  house('apotheke', 0, -16, 6, 7, 0, 3, 'apothecary', 'Apotheke',
    { walls: '#e4dec4', roof: '#8d5b4a', trim: '#b3a78d', storefront: '#7d3336', awning: '#5d7965' }),
  house('baeckerei', 7.5, -16, 6, 7, 0, 2, 'bakery', 'Bäckerei Schmidt',
    { walls: '#ecc38a', roof: '#aa6043', trim: '#b78052', storefront: '#69462d', awning: '#ae6842' }),
  house('radio', 17, -16, 8, 7, 0, 3, 'stone-civic', 'Funkhaus',
    { walls: '#c2c5b6', roof: '#56696e', trim: '#8b9a90', storefront: '#365765' }, 'radio'),
  house('werkstatt', -28.5, -16, 8, 7, 0, 2, 'watchmaker', 'Uhrenwerkstatt Sommer',
    { walls: '#e0d4ac', roof: '#795344', trim: '#b6976d', storefront: '#355d58' }),
  // Sala de leitura: anexo estreito, com acesso próprio, não a biblioteca municipal.
  house('antiquariat', -29.5, 17.5, 6.5, 7, Math.PI, 2, 'bookseller', 'Antiquariat Brandt',
    { walls: '#c9b78e', roof: '#785040', trim: '#ac886a', storefront: '#6e4936' }),
  house('antiquariat-archiv', -35.05, 17.5, 4.4, 7, Math.PI, 1, 'reading-room', 'Leseraum',
    { walls: '#c9b78e', roof: '#785040', trim: '#ac886a', storefront: '#6e4936' }),
  // Münster: eixo oeste–leste, com portal e torre a oeste, no centro do conjunto.
  house('muenster', 5, 0, 8.8, 21, -Math.PI / 2, 3, 'gothic-minster', 'Freiburger Münster',
    { walls: '#af624b', roof: '#784538', trim: '#c18b69', storefront: '#593c30' }),
  // Sul: Kaufhaus e Weinstube (fictícia, inspirada nas casas de vinho de Baden).
  house('kaufhaus', 4.5, 18, 13, 7.2, Math.PI, 3, 'arcaded-hall', 'Historisches Kaufhaus',
    { walls: '#a33932', roof: '#8b5240', trim: '#e2b48b', storefront: '#653831' }),
  house('gasthaus', -9.2, 17.5, 8, 7, Math.PI, 2, 'inn', 'Weinstube am Bächle',
    { walls: '#e1bc7d', roof: '#a36048', trim: '#b88e62', storefront: '#4b533e' }),
  house('ginasio', -21, 18, 10, 7, Math.PI, 2, 'stepped-gable', 'Turnhalle',
    { walls: '#b98468', roof: '#845342', trim: '#d7b08a', storefront: '#4c5b52' }, 'ginasio'),
  // A passagem a leste reúne as atividades modernas fictícias, não imitações de monumentos.
  house('klinikum', 26, -10, 11, 7, -Math.PI / 2, 3, 'stone-civic', 'Klinikum · Notaufnahme',
    { walls: '#ded4c3', roof: '#6a6c67', trim: '#b0a18c', storefront: '#874a4c' }),
  house('gruender', 26, 2, 9, 7, -Math.PI / 2, 3, 'stone-civic', 'Gründerzentrum',
    { walls: '#c1c3a2', roof: '#675b50', trim: '#9b967a', storefront: '#476355' }),
]

function market(id: string, x: number, z: number, yaw: number, recipe: string, sign: string): RegionProp {
  const scale = .87
  return {
    id: `markt-${id}`, at: { x, z }, yaw, scale, sign, appearance: { light: `prop/markt-${recipe}` },
    obstacle: { shape: 'box', bounds: { center: { x, z }, width: 3.74 * scale, depth: 2.06 * scale, yaw } },
    access: { x: x + Math.sin(yaw) * 1.75, z: z + Math.cos(yaw) * 1.75 },
  }
}

const arena: RegionProp = {
  id: 'arena', at: { x: 23, z: 19 }, appearance: { light: 'prop/arena' },
  station: 'arena', access: { x: 17.3, z: 19 }, sign: 'Arena',
}
const props: RegionProp[] = [
  { id: 'fischbrunnen', at: { x: -17.4, z: -7.8 }, scale: 3.6,
    appearance: { light: 'prop/fischbrunnen' }, obstacle: { shape: 'circle', center: { x: -17.4, z: -7.8 }, radius: 1.78 } },
  { id: 'buehne', at: { x: -24, z: -6 }, appearance: { light: 'prop/stage' }, sign: 'Marktbühne',
    station: 'praca', access: { x: -20.9, z: -6 }, obstacle: { shape: 'circle', center: { x: -24, z: -6 }, radius: 2.3 } },
  // Nordseite: produtores e Imbiss; lado sul: artesanato e banca da Frau Yilmaz (rotina do RPG).
  market('blumen', -12.5, -7.9, 0, 'flowers', 'Blumen'),
  market('brot', -7.5, -7.9, 0, 'bread', 'Bauernbrot'),
  market('kaese', -2.5, -7.9, 0, 'cheese', 'Käse'),
  market('wurst', 2.5, -7.9, 0, 'imbiss', 'Lange Rote'),
  market('kraeuter', 7.5, -7.9, 0, 'herbs', 'Kräuter'),
  market('gemuese', 12.5, -7.9, 0, 'produce', 'Gemüse'),
  market('yilmaz', 1.5, 8.3, 0, 'produce', 'Obst · Frau Yilmaz'),
  storyProp('tsc-encomenda-banca', 'notice', 1.5, 9.38, 1.5, 10.55, 'Paket für Odile', 1.0),
  market('meier', 6.5, 8.3, 0, 'cheese', 'Meiers Hof'),
  market('keramik', 11.5, 8.3, 0, 'craft', 'Keramik'),
  // Canaleta rasa, rente à calçada: atravessável como um Bächle, sem degrau no navmesh.
  { id: 'baechle', at: { x: -10.3, z: 11.9 }, yaw: Math.PI / 2, appearance: { light: 'prop/baechle' } },
  { id: 'haltestelle', at: { x: -26, z: 6.1 }, appearance: { light: 'prop/haltestelle' },
    sign: 'Bertoldsbrunnen', access: { x: -26, z: 8.2 },
    obstacle: { shape: 'box', bounds: { center: { x: -26, z: 6.1 }, width: 4.2, depth: 1.6, yaw: 0 } } },
  // Achado e anúncio junto ao banco físico da Haltestelle.
  storyProp(RE_ITEM.canhoto, 'paper', -26.7, 6.04, -26.7, 8.55, 'Abholschein · Nr. 47', .58),
  storyProp('alto-falante-chegada', 'speaker', -24.25, 7, -24.25, 8.2, 'Durchsage', 2.0),
  storyProp('banco-parada', 'paper', -25.35, 6.04, -25.35, 8.5, 'Bank', .58),
  storyProp('painel-partidas', 'notice', -28.7, 7.3, -28.7, 8.5, 'Abfahrten'),
  // Vitrine e campainha na fachada da oficina.
  storyProp('vitrine-sommer', 'showcase', -30.74, -12.28, -30.74, -10.85, 'Schaufenster', .72),
  storyProp('placa-sommer', 'notice', -30.8, -12.2, -31.4, -10.6, 'Reparaturen · Bitte klingeln', 2.0),
  storyProp('campainha', 'bell', -26.9, -12.28, -26.6, -11.15, 'Sommer · Klingel', 1.24),
  storyProp('caixa-recados', 'letterbox', -25.8, -12.24, -25.65, -10.95, 'Briefkasten', 1.0),
  storyProp('minka-vitrine', 'cat', -30.78, -12.18, -30.74, -10.85, 'Minka', .89),
  // Anexo, cartaz e caixa de consulta sempre alcançáveis da rua.
  storyProp('placa-brandt', 'notice', -27.4, 13.88, -27.4, 12.6, 'Bücher und alte Dinge', 2.1, Math.PI),
  storyProp('advent-zettel', 'advent', -28.7, 13.84, -28.7, 12.6, 'Adventsgruß', 1.28, Math.PI),
  storyProp('brandt-campainha', 'bell', -30.8, 13.78, -30.9, 12.35, 'Brandt · Klingel', 1.24, Math.PI),
  storyProp('cartaz-ausstellung', 'notice', -33.65, 13.77, -33.65, 12.55, 'Alte Reparaturbücher', 1.15, Math.PI),
  storyProp('consulta-47', 'letterbox', -32.1, 13.75, -32.1, 12.3, 'Nr. 47 · Kopien', 1.0, Math.PI),
  storyProp('mural-coro', 'notice', -15.8, -12.18, -15.8, -10.65, 'Chorprobe', 1.0),
  storyProp('barquinho-papel', 'boat', -7.9, 11.9, -7.9, 11.1, 'Schiffchen'),
  storyProp('kreidetafel', 'notice', -13.3, 12.8, -13.3, 11.5, 'Heute: Apfelkuchen!'),
  arena,
  { id: 'weinstube-tisch', at: { x: -12, z: 12.8 }, yaw: 0.4, appearance: { light: 'prop/cafe' },
    obstacle: { shape: 'circle', center: { x: -12, z: 12.8 }, radius: 1 } },
  { id: 'rastplatz', at: { x: -21.5, z: 6.8 }, yaw: Math.PI / 2, appearance: { light: 'prop/bench' },
    obstacle: { shape: 'circle', center: { x: -21.5, z: 6.8 }, radius: .96 } },
  ...[[-34, -21], [-33, 23], [20.5, -24], [31, -22], [32, 10], [32, 23], [-13, 25], [12, 25]].map(([x, z], i): RegionProp => ({
    id: `linde-${i + 1}`, at: { x, z }, scale: .85 + i % 3 * .12, appearance: { light: 'prop/tree' },
    obstacle: { shape: 'circle', center: { x, z }, radius: .45 },
  })),
]

const obstacles: Obstacle[] = [
  ...[-1.34, 1.34].map(dz => ({ shape: 'circle' as const, center: { x: arena.at.x - 5.25, z: arena.at.z + dz }, radius: .10 })),
  ...arenaWalls().map(wall => ({
    shape: 'box' as const, bounds: { center: { x: arena.at.x + wall.x, z: arena.at.z + wall.z },
      width: wall.width, depth: wall.depth, yaw: wall.yaw },
  })),
  ...[-2.28, 2.28].map(dz => ({
    shape: 'circle' as const, center: { x: germanyRoad.at.x, z: germanyRoad.at.z + dz }, radius: 0.4,
  })),
]

const byRole: Record<string, Point> = {
  Arquivista: { x: -17.3, z: -11.35 }, 'Bibliotecária': { x: -7.3, z: -11.35 },
  Radialista: { x: 18.7, z: -11.35 }, Pregoeiro: { x: -20.7, z: -4.5 },
  'Escrivã': { x: -20.7, z: -11.35 }, 'Mestre de Combos': { x: -18.9, z: 13.1 },
  Domadora: { x: 17, z: 16.7 }, 'Guarda da Arena': { x: 17, z: 21.4 },
  Viajante: { x: -27.6, z: 8.3 },
}
const byMission: Record<string, Point> = {
  consulta: { x: 21.2, z: -8.4 }, pitch: { x: 21.2, z: 3.6 },
  mercado: { x: 2.65, z: 10.3 }, keller: { x: 21, z: 7.6 },
}
const residents: RegionDef['residents'] = [
  ...legacy.residents.map(resident => ({
    ...resident, at: (resident.role ? byRole[resident.role] : byMission[resident.id]) || resident.at,
  })),
  storyResident('frau-sommer', 3.9, -5.85),
  storyResident('herr-brandt', -6.5, 2.5),
  { id: 'herr-meier', at: { x: 7.65, z: 10.3 }, name: 'Herr Meier', greeting: 'Guten Tag!', appearance: { light: 'resident/worker' } },
  // Balcões públicos sem XP/estação fictícia; os lugares e interiores ganham ações nas outras partes.
  { id: 'baeckerei-verkauf', at: { x: 9.0, z: -11.4 }, name: 'Bäckerei · Verkauf',
    greeting: 'Guten Morgen! Ein Brot oder eine Brezel?', appearance: { light: 'resident/worker' } },
  { id: 'kaufhaus-empfang', at: { x: 2.3, z: 13.25 }, name: 'Kaufhaus · Empfang',
    greeting: 'Willkommen! Hier ist die Ausstellung.', appearance: { light: 'resident/worker' } },
]

const localRecipes = ['ground/painted-plaza', 'ground/road', 'ground/schlossberg', ...lots.map(lot => lot.appearance.light),
  ...props.map(prop => prop.appearance.light)]
const lightRecipes = [...new Set(['adventurer', 'resident/worker', 'worker', 'resident/woman', 'woman', ...localRecipes])]

export const ALTSTADT: RegionDef = {
  id: 'de-altstadt', lang: 'de', name: 'Freiburg · Münsterplatz',
  culture: 'Münsterplatz de Freiburg im Breisgau, estilizada: Münster de arenito, Kaufhaus, Münstermarkt e Bächle. Estabelecimentos e distâncias adaptados ao jogo.',
  size,
  palette: { sky: '#a9cad6', fog: '#c8d5c6', sun: '#ffedc8', vegetation: '#78874a' },
  view: { yaw: -1.34, pitch: 0.4, distance: 24, targetHeight: 3 },
  spawns: { home: { x: -12, z: 1.2 }, estrada: legacy.spawns.estrada, haltestelle: { x: -26, z: 9.5 } },
  terrain: {
    ground: { light: 'ground/painted-plaza', hd: 'altstadt/plaster-normal' },
    splat: { light: 'ground/schlossberg', hd: 'altstadt/plaster-grain' },
    heights: { columns, rows, meters },
    paint: { plaza: { at: { x: 0, z: 0 }, width: 58, depth: 48, stone: '#ad9e8c', inlay: '#70665c' } },
    paths: [{
      points: [{ x: -14, z: 2.8 }, { x: -24, z: 2.8 }, { x: -29, z: 1.3 }, germanyRoad.at, { x: -38, z: -3.9 }],
      width: 4.25, surface: { light: 'ground/road' },
    }],
    obstacles,
  },
  lots, props, residents, exits: [germanyRoad],
  assets: {
    light: lightRecipes,
    hd: ['altstadt/plaster-grain', 'altstadt/plaster-normal', 'altstadt/linden', 'altstadt/basis-js', 'altstadt/basis-wasm', 'altstadt/basis-license'],
  },
  budget: { siteLightBytes: 2_100_000, siteHighBytes: 2_600_000, artifactAddedBytes: 0 },
}

export const ALTSTADT_ASSETS: RegionAssets = {
  ...LEGACY_ASSETS,
  // Também usado pela praça francesa; não depende de aparecer na planta alemã.
  'resident/woman': { bytes: 0, offline: true, dependencies: ['woman'] },
  'prop/planter': { bytes: 0, offline: true },
  'prop/fountain': { bytes: 0, offline: true },
  ...Object.fromEntries(localRecipes.map(id => [id, { bytes: 0, offline: true }])),
  'altstadt/plaster-grain': { bytes: 40_000, dependencies: ['altstadt/basis-js', 'altstadt/basis-wasm'] },
  'altstadt/plaster-normal': { bytes: 300_000, dependencies: ['altstadt/basis-js', 'altstadt/basis-wasm'] },
  'altstadt/linden': { bytes: 100_000 },
  'altstadt/basis-js': { bytes: 100_000, dependencies: ['altstadt/basis-license'] },
  'altstadt/basis-wasm': { bytes: 650_000, dependencies: ['altstadt/basis-license'] },
  'altstadt/basis-license': { bytes: 12_000 },
}

const light = ['ground/meadow', 'ground/road', 'adventurer']

export const LANDSTRASSE: RegionDef = {
  id: 'de-landstrasse', lang: 'de', culture: 'Trecho de estrada que liga a praça ao campo.', name: 'Landstraße',
  size: { width: 30, depth: 18 },
  palette: { sky: '#a9cad6', fog: '#c3d8ce', sun: '#ffedc8', vegetation: '#78874a' },
  terrain: {
    ground: { light: 'ground/meadow' }, obstacles: [],
    paths: [{ points: [{ x: -15, z: 0 }, { x: 15, z: 0 }], width: 4, surface: { light: 'ground/road' } }],
  },
  spawns: { home: { x: 6.5, z: 0 } },
  lots: [], props: [], residents: [],
  exits: [{ id: 'altstadt', kind: 'road', at: { x: 12.5, z: 0 }, radius: 1.55, preloadRadius: 14,
    toRegion: ALTSTADT.id, toSpawn: 'estrada', labelPt: 'Voltar à Münsterplatz' }],
  assets: { light, hd: [] }, budget: legacyBudget(light),
}
