// Persistência do RPG (D-91): o personagem tem um inventário só, para todas as regiões, em `rpg/inv`;
// histórias legadas guardam progresso em `rpg/quest-<id>`; missões locais com idioma no ID
// ficam em `l-<lang>/rpg/quests/<id>`. A evidência linguística vai para
// `l-<lingua>/events` pelo log W01. Uma versão nova da quest recomeça o progresso sem tocar no inventário,
// e as recompensas já pagas continuam pagas (as chaves de operação levam a versão).
import { estadoGravando } from './gravando'
import { emptyInventory, type Inventory } from './items'
import { nodeOf, start, type QuestDef, type Run } from './quest'
import { pilotQuest } from './pilot'
import { cleanBondWorld, tick, type BondWorld } from './bonds'
import { cleanSkillLog, type SkillLog } from './skills'
import { cleanProvenance, type Provenance } from './provenance'

export const INV_PATH = 'rpg/inv'
export const questPath = (id: string) => {
  const lang = /^ms-([a-z]{2})-/.exec(id)?.[1]
  return lang ? `l-${lang}/rpg/quests/${id}` : `rpg/quest-${id}`
}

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
    flags: Array.isArray(r.flags) ? r.flags : [],
    evidencias: Array.isArray(r.evidencias) ? r.evidencias.slice(-200) : [],
    ajuda: r.ajuda && typeof r.ajuda === 'object' ? r.ajuda : {},
    checkpoint: def.nos.some(n => n.id === r.checkpoint) ? r.checkpoint : def.inicio,
  }
}

// O Diário e o palco podem remontar imediatamente após uma ação. Reusar o
// cache pendente do RPG, não um save da view; quando termina, voltamos a ler do
// store (inclusive sincronização). Sem debounce para os checkpoints da aventura.
const inventorySlot = estadoGravando(INV_PATH, cleanInventory, 0)
const runSlots = new Map<string, ReturnType<typeof estadoGravando<Run | null>>>()
function runSlot(id: string) {
  if (!runSlots.has(id)) runSlots.set(id, estadoGravando<Run | null>(questPath(id), x => x as Run | null, 0))
  return runSlots.get(id)!
}

export async function loadAdventure(def: QuestDef): Promise<{ inv: Inventory; run: Run; nova: boolean }> {
  const [inv, run] = await Promise.all([inventorySlot.load(), runSlot(def.id).load()])
  return { inv, run: cleanRun(def, run), nova: !run }
}

export function saveAdventure(def: QuestDef, inv: Inventory, run: Run) {
  return Promise.all([inventorySlot.save(inv), runSlot(def.id).save(run)]).then(results => results.every(Boolean))
}

export async function loadRun(def: QuestDef): Promise<Run> {
  return cleanRun(def, await runSlot(def.id).load())
}

// Vínculos (RPG-23): um registro só para o personagem, em todas as línguas.
export const BONDS_PATH = 'rpg/bonds'
const bondSlot = estadoGravando(BONDS_PATH, cleanBondWorld, 0)
export const loadBonds = bondSlot.load
export const saveBonds = bondSlot.save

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
  const raw = await runSlot(def.id).load()
  const v = questView(def, raw ? cleanRun(def, raw) : null)
  // a quest só se mostra na região onde está o próximo passo
  return v.regiao.startsWith(`${lang}-`) ? v : null
}

// Skills nascidas das ações e procedência dos objetos: um registro por personagem, como o inventário.
export const SKILLS_PATH = 'rpg/skills'
export const PROV_PATH = 'rpg/prov'
const skillSlot = estadoGravando(SKILLS_PATH, cleanSkillLog, 0)
const provSlot = estadoGravando(PROV_PATH, cleanProvenance, 0)
export const loadSkills = skillSlot.load
export const saveSkills = skillSlot.save
export const loadProvenance = provSlot.load
export const saveProvenance = provSlot.save
