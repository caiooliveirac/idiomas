// Persistência do RPG (D-91): o personagem tem um inventário só, para todas as regiões, em `rpg/inv`;
// cada quest guarda o progresso em `rpg/quest-<id>`. A evidência linguística não fica aqui: vai para
// `l-<lingua>/events` pelo log W01. Uma versão nova da quest recomeça o progresso sem tocar no inventário,
// e as recompensas já pagas continuam pagas (as chaves de operação levam a versão).
import * as db from '../store'
import { emptyInventory, type Inventory } from './items'
import { nodeOf, start, type QuestDef, type Run } from './quest'
import { pilotQuest } from './pilot'
import { cleanBondWorld, tick, type BondWorld } from './bonds'
import { cleanSkillLog, type SkillLog } from './skills'
import { cleanProvenance, type Provenance } from './provenance'

export const INV_PATH = 'rpg/inv'
export const questPath = (id: string) => `rpg/quest-${id}`

export function cleanInventory(x: unknown): Inventory {
  const v = x as Inventory | null
  if (!v || typeof v !== 'object' || typeof v.items !== 'object' || !Array.isArray(v.ops)) return emptyInventory()
  const items: Record<string, number> = {}
  for (const [k, n] of Object.entries(v.items)) if (typeof n === 'number' && n > 0) items[k] = Math.floor(n)
  return { items, ops: v.ops.filter(o => typeof o === 'string') }
}

export function cleanRun(def: QuestDef, x: unknown): Run {
  const r = x as Run | null
  if (!r || r.quest !== def.id || r.version !== def.version || !def.nos.some(n => n.id === r.no)) return start(def)
  return {
    ...start(def),
    ...r,
    flags: Array.isArray(r.flags) ? r.flags : [],
    evidencias: Array.isArray(r.evidencias) ? r.evidencias.slice(-200) : [],
    ajuda: r.ajuda && typeof r.ajuda === 'object' ? r.ajuda : {},
    checkpoint: def.nos.some(n => n.id === r.checkpoint) ? r.checkpoint : def.inicio,
  }
}

export async function loadAdventure(def: QuestDef): Promise<{ inv: Inventory; run: Run; nova: boolean }> {
  const [inv, run] = await Promise.all([db.get(INV_PATH).catch(() => null), db.get(questPath(def.id)).catch(() => null)])
  return { inv: cleanInventory(inv), run: cleanRun(def, run), nova: !run }
}

export async function saveAdventure(def: QuestDef, inv: Inventory, run: Run): Promise<boolean> {
  const ok = await Promise.all([db.put(INV_PATH, inv, 300), db.put(questPath(def.id), run, 300)])
  return ok.every(Boolean)
}

export async function loadRun(def: QuestDef): Promise<Run> {
  return cleanRun(def, await db.get(questPath(def.id)).catch(() => null))
}

// Vínculos (RPG-23): um registro só para o personagem, em todas as línguas.
export const BONDS_PATH = 'rpg/bonds'
export const loadBonds = async (): Promise<BondWorld> => cleanBondWorld(await db.get(BONDS_PATH).catch(() => null))
export const saveBonds = (w: BondWorld) => db.put(BONDS_PATH, w, 300)

// Conta o dia jogado ao entrar no mundo, mesmo sem abrir a Aventura (o HUD chama activeQuest ao carregar).
export async function touchBonds(hoje: string): Promise<void> {
  const w = await loadBonds()
  const w2 = tick(w, hoje)
  if (w2 !== w) saveBonds(w2)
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
  const raw = await db.get(questPath(def.id)).catch(() => null)
  const v = questView(def, raw ? cleanRun(def, raw) : null)
  // a quest só se mostra na região onde está o próximo passo
  return v.regiao.startsWith(`${lang}-`) ? v : null
}

// Skills nascidas das ações e procedência dos objetos: um registro por personagem, como o inventário.
export const SKILLS_PATH = 'rpg/skills'
export const PROV_PATH = 'rpg/prov'
export const loadSkills = async (): Promise<SkillLog> => cleanSkillLog(await db.get(SKILLS_PATH).catch(() => null))
export const saveSkills = (l: SkillLog) => db.put(SKILLS_PATH, l, 300)
export const loadProvenance = async (): Promise<Provenance> => cleanProvenance(await db.get(PROV_PATH).catch(() => null))
export const saveProvenance = (p: Provenance) => db.put(PROV_PATH, p, 300)
