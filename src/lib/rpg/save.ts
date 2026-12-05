// D-91. Cada ação confirmada grava a carteira e os diários juntos num único documento por personagem.
import * as db from '../store'
import { BONDS, WORLD_CATALOG } from './stories'
import { concluirCapitulo, type ArcLog, type OpenThread } from './arcos'
import { arcThreads, isArcChapter, legacyArcLog } from './arcosSave'
import type { Bancada } from './bancada'
import type { Classe } from './classes'
import { loadBancada, loadClasse, type BancadaChange } from './bancadaSave'
import { emptyInventory, type Inventory } from './items'
import { nodeOf, start, type QuestDef, type Run } from './quest'
import { pilotQuest } from './pilot'
import { cleanBondWorld, concluir, lembrar, tick, type BondWorld } from './bonds'

import { cleanSkillLog, praticar, type SkillLog } from './skills'
import { cleanProvenance, registrar, type Origin, type Provenance } from './provenance'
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
  bancada: Bancada
  classe: Classe
  bonds: BondWorld
}

export interface AdventureSnapshot {
  inv: Inventory
  run: Run
  /** Diários da mesma revisão: pistas de um capítulo não podem vir de uma cópia antiga. */
  runs: Readonly<Record<string, Run>>
  fios: OpenThread[]
  nova: boolean
  provenance: Provenance
  skills: SkillLog
  bancada: Bancada
  classe: Classe
  bonds: BondWorld
  revision: string
}

export class AdventureConflict extends Error {
  constructor(readonly current: AdventureSnapshot) {
    super('O diário mudou em outra janela. Confira o novo passo e tente de novo.')
  }
}

const invalidSave = () => new Error('Esta versão do jogo não conseguiu ler o diário salvo.')
const record = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const validInventory = (v: unknown): v is Inventory => record(v) && record(v.items) &&
  Object.values(v.items).every(n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) &&
  Array.isArray(v.ops) && v.ops.every(o => typeof o === 'string')
const validEvidence = (e: unknown) => record(e) && typeof e.edge === 'string' &&
  typeof e.lingua === 'string' && typeof e.alvo === 'string' && typeof e.modalidade === 'string' &&
  ['ler', 'ouvir', 'falar', 'escrever'].includes(e.modalidade) && (e.tipo === 'independente' || e.tipo === 'assistida')
const validRun = (id: string, r: unknown): r is Run => record(r) && r.quest === id &&
  typeof r.version === 'number' && Number.isSafeInteger(r.version) && typeof r.no === 'string' &&
  typeof r.checkpoint === 'string' && typeof r.terminada === 'boolean' &&
  Array.isArray(r.flags) && r.flags.every(f => typeof f === 'string') &&
  Array.isArray(r.evidencias) && r.evidencias.every(validEvidence) && record(r.ajuda) &&
  Object.values(r.ajuda).every(n => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 5)

const validSkills = (v: unknown): v is SkillLog => record(v) &&
  Object.values(v).every(a => Array.isArray(a) && a.every(s => typeof s === 'string'))
const validBonds = (v: unknown): v is BondWorld => record(v) &&
  typeof v.dia === 'number' && Number.isSafeInteger(v.dia) && v.dia >= 0 &&
  (v.ultimaData === null || v.ultimaData === undefined || typeof v.ultimaData === 'string') &&
  record(v.bonds) && Object.values(v.bonds).every(b =>
    record(b) && record(b.capitulos) && record(b.feitoEm) && Array.isArray(b.memoria))
const isOrigin = (v: unknown): v is Origin => record(v) &&
  typeof v.quando === 'string' && typeof v.lugar === 'string' &&
  typeof v.regiao === 'string' && typeof v.quest === 'string' && typeof v.titulo === 'string'
const isLegacyOrigin = (v: unknown): v is { at: number; place: string; region: string; quest: string; npc?: string } => record(v) &&
  typeof v.at === 'number' && Number.isFinite(v.at) &&
  typeof v.place === 'string' && typeof v.region === 'string' && typeof v.quest === 'string'
const validProvenance = (v: unknown) => record(v) && Object.values(v).every(e => isOrigin(e) || isLegacyOrigin(e))
function normalizeProvenance(raw: unknown): Provenance {
  if (!record(raw)) return {}
  const out: Record<string, Origin> = {}
  for (const [id, entry] of Object.entries(raw)) {
    if (isOrigin(entry)) out[id] = entry
    else if (isLegacyOrigin(entry)) out[id] = {
      quando: dkey(new Date(entry.at)), lugar: entry.place, regiao: entry.region,
      quest: entry.quest, titulo: entry.quest, com: typeof entry.npc === 'string' ? entry.npc : undefined,
    }
  }
  return out
}

async function readSave(retry = true): Promise<AdventureSave> {
  const data = await db.get<AdventureSave>(ADVENTURE_PATH, { strict: true })
  if (data !== null) {
    if (data.v !== 1 || typeof data.revision !== 'string' || !validInventory(data.inv) ||
        !record(data.runs) || !Object.entries(data.runs).every(([id, r]) => validRun(id, r)) ||
        (data.skills !== undefined && !validSkills(data.skills)) ||
        (data.bonds !== undefined && !validBonds(data.bonds)) ||
        (data.provenance !== undefined && !validProvenance(data.provenance))) {
      throw invalidSave()
    }
    if (data.skills && data.bonds && data.provenance) {
      const [arcLog, bancada, classe] = await Promise.all([
        data.arcLog ?? legacyArcLog(data.runs), data.bancada ?? loadBancada(), data.classe ?? loadClasse(),
      ])
      return { ...data, provenance: normalizeProvenance(data.provenance), arcLog, bancada, classe }
    }
  }

  // Importa os diários de TODAS as quests ao migrar a bolsa global, inclusive se a primeira
  // atividade aberta depois da atualização for uma quest nova. Os documentos antigos ficam intactos.
  const docs = await db.list('rpg', { strict: true })
  if (data === null && docs.some(d => d.id === 'aventura')) {
    // null armazenado não equivale a documento ausente. Se outra aba acabou de
    // criar a aventura entre get e list, relê uma vez em vez de iniciar outra.
    if (retry) return readSave(false)
    throw invalidSave()
  }
  const runs: Record<string, Run> = {}
  let inv = emptyInventory()
  let provenance: Provenance = {}
  let skills: SkillLog = {}
  let bonds = cleanBondWorld(null)
  for (const { id, ...value } of docs) {
    if (id === 'inv') {
      if (!validInventory(value)) throw invalidSave()
      inv = value
    }
    else if (id === 'prov') provenance = cleanProvenance(value)
    else if (id === 'skills') skills = cleanSkillLog(value)
    else if (id === 'bonds') bonds = cleanBondWorld(value)
    else if (id.startsWith('quest-')) {
      const q = id.slice('quest-'.length)
      if (!validRun(q, value)) throw invalidSave()
      runs[q] = value
    }
  }
  // Até a primeira escrita, uma sync de um cliente antigo ainda pode alterar esses documentos.
  if (data) {
    inv = data.inv
    Object.assign(runs, data.runs)
    // Os campos já migrados têm precedência sobre os seus documentos legados.
    if (data.skills) skills = cleanSkillLog(data.skills)
    if (data.bonds) bonds = cleanBondWorld(data.bonds)
    // Compatibilidade com o primeiro protótipo de rpg/aventura, anterior à estante e às habilidades.
    provenance = { ...provenance, ...normalizeProvenance(data.provenance) }
  }
  const [arcLog, bancada, classe] = await Promise.all([
    data?.arcLog ?? legacyArcLog(runs), data?.bancada ?? loadBancada(), data?.classe ?? loadClasse(),
  ])
  const revision = data?.revision ?? JSON.stringify([inv, skills, provenance, arcLog, bancada, classe, Object.entries(runs).sort(([a], [b]) => a.localeCompare(b))])
  for (const bond of BONDS) for (const chapter of bond.capitulos) {
    if (runs[chapter.quest]?.terminada) bonds = concluir(bonds, bond, chapter.id)
  }
  return { v: 1, revision, t: data?.t ?? 0, inv, runs, arcLog, bancada, classe, provenance, skills, bonds }
}

function snapshot(def: QuestDef, data: AdventureSave): AdventureSnapshot {
  const run = data.runs[def.id]
  if (run && run.version > def.version) throw new Error('Atualize o jogo para abrir esta versão da missão.')
  if (run && run.version === def.version &&
      (!def.nos.some(n => n.id === run.no) || !def.nos.some(n => n.id === run.checkpoint))) throw invalidSave()
  const fios = arcThreads(data.runs, data.arcLog, data.bonds.dia)
  return { inv: data.inv, run: cleanRun(def, run), runs: data.runs, fios, nova: !run, revision: data.revision, provenance: data.provenance, skills: data.skills, bonds: data.bonds, bancada: data.bancada, classe: data.classe }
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

function commitAdventure(def: QuestDef, expectedRevision: string | undefined, apply: (data: AdventureSave, current: AdventureSnapshot, at: number) => Partial<AdventureSave>): Promise<AdventureSnapshot> {
  return withSaveLock(async () => {
    const data = await readSave()
    const current = snapshot(def, data)
    if (expectedRevision !== undefined && expectedRevision !== current.revision) throw new AdventureConflict(current)
    const at = Date.now()
    const next = { ...data, ...apply(data, current, at), t: at, revision: crypto.getRandomValues(new Uint32Array(4)).join('-') }
    await db.setNow(ADVENTURE_PATH, next)
    return snapshot(def, next)
  })
}

export function saveBancadaChange(def: QuestDef, revision: string, change: BancadaChange): Promise<AdventureSnapshot> {
  const { bancada, classe, inv, provenance, skills } = change
  return commitAdventure(def, revision, () => ({ bancada, classe, inv, provenance, skills }))
}

export function saveAdventure(def: QuestDef, inv: Inventory, run: Run, expectedRevision?: string, edgeId?: string): Promise<AdventureSnapshot> {
  return commitAdventure(def, expectedRevision, (data, current, at) => {
    if (run.quest !== def.id || run.version !== def.version || !def.nos.some(n => n.id === run.no)) {
      throw new Error('Este passo não pertence à missão aberta.')
    }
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
    return {
      inv, runs: { ...data.runs, [def.id]: cleanRun(def, run) },
      arcLog: run.terminada && isArcChapter(def.id) ? concluirCapitulo(data.arcLog, def.id, bonds.dia) : data.arcLog,
      provenance, skills, bonds,
    }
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
