// D-91. Cada ação confirmada grava a carteira e os diários juntos num único documento por personagem.
import * as db from '../store'
import { BONDS } from './stories'
import { count, emptyInventory, type Inventory } from './items'
import { nodeOf, start, type QuestDef, type Run } from './quest'
import { pilotQuest } from './pilot'
import { cleanBondWorld, concluir, tick, type BondWorld } from './bonds'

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

export interface ItemProvenance {
  at: number
  quest: string
  region: string
  place: string
  npc?: string
}

interface AdventureSave {
  v: 1
  revision: string
  t: number
  inv: Inventory
  runs: Record<string, Run>
  provenance?: Record<string, ItemProvenance>
}

export interface AdventureSnapshot {
  inv: Inventory
  run: Run
  nova: boolean
  provenance: Record<string, ItemProvenance>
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
    return data
  }

  // Importa os diários de TODAS as quests ao migrar a bolsa global, inclusive se a primeira
  // atividade aberta depois da atualização for uma quest nova. Os documentos antigos ficam intactos.
  const docs = await db.list('rpg', { strict: true })
  const runs: Record<string, Run> = {}
  let inv = emptyInventory()
  for (const { id, ...value } of docs) {
    if (id === 'inv') inv = cleanInventory(value)
    else if (typeof value.quest === 'string' && id === 'quest-' + value.quest) runs[value.quest] = value as Run
  }
  // Até a primeira escrita, uma sync de um cliente antigo ainda pode alterar esses documentos.
  const revision = JSON.stringify([inv, Object.entries(runs).sort(([a], [b]) => a.localeCompare(b))])
  return { v: 1, revision, t: 0, inv, runs }
}

function snapshot(def: QuestDef, data: AdventureSave): AdventureSnapshot {
  const run = data.runs[def.id]
  if (run && run.version > def.version) throw new Error('Atualize o jogo para abrir esta versão da missão.')
  return { inv: data.inv, run: cleanRun(def, run), nova: !run, revision: data.revision, provenance: data.provenance ?? {} }
}

export async function loadAdventure(def: QuestDef): Promise<AdventureSnapshot> {
  return snapshot(def, await readSave())
}

// O seletor de histórias também pode buscar apenas o diário de uma quest (#239).
export async function loadRun(def: QuestDef): Promise<Run> {
  return (await loadAdventure(def)).run
}

function recordAcquisitions(data: AdventureSave, def: QuestDef, inv: Inventory, run: Run, edgeId: string | undefined, at: number) {
  const provenance = { ...data.provenance }
  if (!edgeId) return provenance
  const from = nodeOf(def, cleanRun(def, data.runs[def.id]).no)
  const edge = from.saidas.find(e => e.id === edgeId && e.para === run.no)
  if (!edge) return provenance
  for (const id of Object.keys(inv.items)) {
    if (count(data.inv, id) === 0 && count(inv, id) > 0 && !provenance[id]) {
      provenance[id] = { at, quest: def.id, region: from.regiao, place: from.lugar, ...(edge.npc && { npc: edge.npc }) }
    }
  }
  return provenance
}

// Uma ação obsoleta não pode sobrescrever um item recém-adquirido em outra quest. Web Locks
// estende a seção crítica às abas da mesma origem. A fila cobre hosts sem essa capacidade.
let pending: Promise<unknown> = Promise.resolve()

export function saveAdventure(def: QuestDef, inv: Inventory, run: Run, expectedRevision?: string, edgeId?: string): Promise<AdventureSnapshot> {
  const write = async () => {
    const data = await readSave()
    const current = snapshot(def, data)
    if (expectedRevision !== undefined && expectedRevision !== current.revision) throw new AdventureConflict(current)
    if (run.quest !== def.id || run.version !== def.version || !def.nos.some(n => n.id === run.no)) {
      throw new Error('Este passo não pertence à missão aberta.')
    }
    const at = Date.now()
    const next: AdventureSave = {
      v: 1, t: at, revision: crypto.getRandomValues(new Uint32Array(4)).join('-'),
      inv, runs: { ...data.runs, [def.id]: cleanRun(def, run) },
      provenance: recordAcquisitions(data, def, inv, run, edgeId, at),
    }
    await db.setNow(ADVENTURE_PATH, next)
    return snapshot(def, next)
  }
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

// Vínculos (RPG-23): um registro só para o personagem, em todas as línguas.
export const BONDS_PATH = 'rpg/bonds'
export async function loadBonds(): Promise<BondWorld> {
  const [raw, data] = await Promise.all([db.get(BONDS_PATH, { strict: true }), readSave()])
  let world = cleanBondWorld(raw)
  // Se a janela fechou entre o fim da quest e a gravação do vínculo, o marco vem do diário confirmado.
  for (const bond of BONDS) for (const chapter of bond.capitulos) {
    if (data.runs[chapter.quest]?.terminada) world = concluir(world, bond, chapter.id)
  }
  return world
}
export const saveBonds = (w: BondWorld) => db.setNow(BONDS_PATH, w)

// Conta o dia jogado ao entrar no mundo, mesmo sem abrir a Aventura (o HUD chama activeQuest ao carregar).
export async function touchBonds(hoje: string): Promise<void> {
  const w = await loadBonds()
  const w2 = tick(w, hoje)
  if (w2 !== w) await saveBonds(w2)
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
