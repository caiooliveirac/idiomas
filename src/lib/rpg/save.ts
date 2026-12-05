// D-91. Cada ação confirmada grava a carteira e os diários juntos num único documento por personagem.
import * as db from '../store'
import { BONDS, WORLD_CATALOG } from './stories'
import { concluirCapitulo, type ArcLog, type OpenThread } from './arcos'
import { arcThreads, isArcChapter, legacyArcLog } from './arcosSave'
import { emptyInventory, type Inventory } from './items'
import { nodeOf, start, type QuestDef, type Run } from './quest'
import { pilotQuest } from './pilot'
import { cleanBondWorld, concluir, lembrar, tick, type BondWorld } from './bonds'

import { cleanSkillLog, praticar, type SkillLog } from './skills'
import { cleanProvenance, registrar, type Provenance } from './provenance'
import { dkey } from '../text'

export const ADVENTURE_PATH = 'rpg/aventura'
// Caminhos dos primeiros saves (#205). Continuam legíveis até a primeira ação confirmada.
export const INV_PATH = 'rpg/inv'
export const questPath = (id: string) => `rpg/quest-${id}`

export function cleanInventory(x: unknown): Inventory {
  const v = x as Inventory | null
  if (!v || typeof v !== 'object' || !v.items || typeof v.items !== 'object' || Array.isArray(v.items) || !Array.isArray(v.ops)) return emptyInventory()
  const items: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.items)) if (typeof n === 'number' && Number.isFinite(n) && n >= 1) items[k] = Math.floor(n)
  return { items, ops: v.ops.filter(o => typeof o === 'string') }
}

export function cleanRun(def: QuestDef, x: unknown): Run {
  const r = x as Run | null
  if (!r || r.quest !== def.id || r.version !== def.version || !def.nos.some(n => n.id === r.no)) return start(def)
  return {
    ...start(def),
    ...r,
    terminada: def.fins.includes(r.no),
    flags: Array.isArray(r.flags) ? r.flags : [],
    evidencias: Array.isArray(r.evidencias) ? r.evidencias.slice(-200) : [],
    ajuda: r.ajuda && typeof r.ajuda === 'object' ? r.ajuda : {},
    checkpoint: def.nos.some(n => n.id === r.checkpoint) ? r.checkpoint : def.inicio,
  }
}

interface AdventureSave {
  v: 1
  revision: string
  t: number
  inv: Inventory
  runs: Record<string, Run>
  arcLog: ArcLog
  provenance: Provenance
  skills: SkillLog
  bonds: BondWorld
}

export interface AdventureSnapshot {
  inv: Inventory
  run: Run
  fios: OpenThread[]
  nova: boolean
  provenance: Provenance
  skills: SkillLog
  bonds: BondWorld
  revision: string
}

export class AdventureConflict extends Error {
  constructor(readonly current: AdventureSnapshot) {
    super('O diário mudou em outra janela. Confira o novo passo e tente de novo.')
  }
}

async function readSave(): Promise<AdventureSave> {
  const data = await db.get<AdventureSave>(ADVENTURE_PATH, { strict: true })
  if (data !== null) {
    if (data.v !== 1 || typeof data.revision !== 'string' || !data.inv?.items ||
        typeof data.inv.items !== 'object' || Array.isArray(data.inv.items) || !Array.isArray(data.inv.ops) ||
        !data.runs || typeof data.runs !== 'object' || Array.isArray(data.runs)) {
      throw new Error('Esta versão do jogo não conseguiu ler o diário salvo.')
    }
    if (data.skills && data.bonds && data.provenance) {
      return data.arcLog ? data : { ...data, arcLog: await legacyArcLog(data.runs) }
    }
  }

  // Importa os diários de TODAS as quests ao migrar a bolsa global, inclusive se a primeira
  // atividade aberta depois da atualização for uma quest nova. Os documentos antigos ficam intactos.
  const docs = await db.list('rpg', { strict: true })
  const runs: Record<string, Run> = {}
  let inv = emptyInventory()
  let provenance: Provenance = {}
  let skills: SkillLog = {}
  let bonds = cleanBondWorld(null)
  for (const { id, ...value } of docs) {
    if (id === 'inv') inv = cleanInventory(value)
    else if (id === 'prov') provenance = cleanProvenance(value)
    else if (id === 'skills') skills = cleanSkillLog(value)
    else if (id === 'bonds') bonds = cleanBondWorld(value)
    else if (typeof value.quest === 'string' && id === 'quest-' + value.quest) runs[value.quest] = value as Run
  }
  // Até a primeira escrita, uma sync de um cliente antigo ainda pode alterar esses documentos.
  if (data) {
    inv = data.inv
    Object.assign(runs, data.runs)
    // Compatibilidade com o primeiro protótipo de rpg/aventura, anterior à estante e às habilidades.
    provenance = { ...provenance, ...cleanProvenance(data.provenance) }
    for (const [id, raw] of Object.entries(data.provenance || {})) {
      const old = raw as unknown as { at: number; place: string; region: string; quest: string; npc?: string }
      if (!provenance[id] && Number.isFinite(old.at) && old.quest && old.place && old.region) {
        provenance = { ...provenance, [id]: { quando: dkey(new Date(old.at)), lugar: old.place,
          regiao: old.region, quest: old.quest, titulo: old.quest, com: old.npc } }
      }
    }
  }
  const arcLog = data?.arcLog ?? await legacyArcLog(runs)
  const revision = data?.revision ?? JSON.stringify([inv, skills, provenance, arcLog, Object.entries(runs).sort(([a], [b]) => a.localeCompare(b))])
  for (const bond of BONDS) for (const chapter of bond.capitulos) {
    if (runs[chapter.quest]?.terminada) bonds = concluir(bonds, bond, chapter.id)
  }
  return { v: 1, revision, t: 0, inv, runs, arcLog, provenance, skills, bonds }
}

function snapshot(def: QuestDef, data: AdventureSave): AdventureSnapshot {
  const run = data.runs[def.id]
  if (run && run.version > def.version) throw new Error('Atualize o jogo para abrir esta versão da missão.')
  const fios = arcThreads(data.runs, data.arcLog, data.bonds.dia)
  return { inv: data.inv, run: cleanRun(def, run), fios, nova: !run, revision: data.revision, provenance: data.provenance, skills: data.skills, bonds: data.bonds }
}

export async function loadAdventure(def: QuestDef): Promise<AdventureSnapshot> {
  return snapshot(def, await readSave())
}

// O seletor de histórias também pode buscar apenas o diário de uma quest (#239).
export async function loadRun(def: QuestDef): Promise<Run> {
  return (await loadAdventure(def)).run
}

// Uma ação obsoleta não pode sobrescrever um item recém-adquirido em outra quest. Web Locks
// estende a seção crítica às abas da mesma origem. A fila cobre hosts sem essa capacidade.
let pending: Promise<unknown> = Promise.resolve()

function withSaveLock<T>(write: () => Promise<T>): Promise<T> {
  const result = pending.then(async () => {
    let acquired = false
    try {
      const manager = globalThis.navigator?.locks
      if (manager) return await manager.request('idiomas-rpg-save', () => { acquired = true; return write() })
    } catch (e) {
      // Um iframe de origem opaca pode negar a API de locks mesmo com o banco privado disponível.
      if (acquired || !(e instanceof DOMException && e.name === 'SecurityError')) throw e
    }
    return write()
  })
  pending = result.catch(() => {})
  return result
}

export function saveAdventure(def: QuestDef, inv: Inventory, run: Run, expectedRevision?: string, edgeId?: string): Promise<AdventureSnapshot> {
  return withSaveLock(async () => {
    const data = await readSave()
    const current = snapshot(def, data)
    if (expectedRevision !== undefined && expectedRevision !== current.revision) throw new AdventureConflict(current)
    if (run.quest !== def.id || run.version !== def.version || !def.nos.some(n => n.id === run.no)) {
      throw new Error('Este passo não pertence à missão aberta.')
    }
    const at = Date.now()
    const node = nodeOf(def, current.run.no)
    const edge = node.saidas.find(e => e.id === edgeId && e.para === run.no)
    const skills = edge ? praticar(data.skills, def.id, edge) : data.skills
    const provenance = edge ? registrar(data.provenance, data.inv, inv, WORLD_CATALOG, {
      quando: dkey(new Date(at)), titulo: def.titulo, quest: def.id,
      lugar: node.lugar, regiao: node.regiao, evento: edge.evento || def.evento, com: edge.npc,
    }) : data.provenance
    let bonds = edge?.lembra ? lembrar(data.bonds, edge.lembra.npc, edge.lembra.fato) : data.bonds
    if (run.terminada) for (const bond of BONDS) {
      const chapter = bond.capitulos.find(ch => ch.quest === def.id)
      if (chapter) bonds = concluir(bonds, bond, chapter.id)
    }
    const next: AdventureSave = {
      v: 1, t: at, revision: crypto.getRandomValues(new Uint32Array(4)).join('-'),
      inv, runs: { ...data.runs, [def.id]: cleanRun(def, run) },
      arcLog: run.terminada && isArcChapter(def.id) ? concluirCapitulo(data.arcLog, def.id, bonds.dia) : data.arcLog,
      provenance, skills, bonds,
    }
    await db.setNow(ADVENTURE_PATH, next)
    return snapshot(def, next)
  })
}

// Vínculos (RPG-23): um registro só para o personagem, em todas as línguas.
export async function updateBonds(change: (w: BondWorld) => BondWorld, passive = false): Promise<BondWorld> {
  return withSaveLock(async () => {
    const data = await readSave()
    const bonds = change(data.bonds)
    if (bonds === data.bonds) return bonds
    // Um aparelho onde só se entrou na praça não deve criar uma carteira vazia nem pôr sua
    // cópia antiga à frente de uma decisão efetiva que o jogador tomou em outro aparelho.
    if (passive && data.t === 0) await db.setNow('rpg/bonds', bonds)
    else await db.setNow(ADVENTURE_PATH, { ...data, t: passive ? data.t : Date.now(), bonds })
    return bonds
  })
}

export const loadBonds = async (): Promise<BondWorld> => (await readSave()).bonds

export async function touchBonds(hoje: string): Promise<void> {
  await updateBonds(w => tick(w, hoje), true)
}
const todayLocal = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

// Línguas em que a missão-piloto aparece no mundo (as das regiões que ela visita).
export const PILOT_LANGS = ['de', 'fr']

export interface QuestView {
  id: string
  title: string
  estado: 'nova' | 'ativa' | 'feita'
  step: string
  lugar: string
  regiao: string
  npc?: string // primeiro NPC com quem dá para avançar agora (marcador no mapa)
}

export function questView(def: QuestDef, run: Run | null): QuestView {
  const r = run || start(def)
  const n = nodeOf(def, r.no)
  const npc = n.saidas.map(e => e.npc).find(Boolean)
  return { id: def.id, title: def.titulo, estado: !run ? 'nova' : r.terminada ? 'feita' : 'ativa', step: n.objetivo, lugar: n.lugar, regiao: n.regiao, npc }
}

// Para o HUD (marcador no mapa e no minimapa): não lê o estado direto, pergunta aqui.
export async function activeQuest(lang: string): Promise<QuestView | null> {
  void touchBonds(todayLocal()).catch(() => {})
  if (!PILOT_LANGS.includes(lang)) return null
  const def = pilotQuest('B1')
  const current = await loadAdventure(def)
  const v = questView(def, current.nova ? null : current.run)
  // a quest só se mostra na região onde está o próximo passo
  return v.regiao.startsWith(`${lang}-`) ? v : null
}
