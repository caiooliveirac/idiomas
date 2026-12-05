// Checkpoint de custódia #427. A intenção vive no MESMO documento do Run,
// não no checkpoint de posição nem num save 3D. Recuperação repete step
// com a chave de operação original, depois confirma memória e Run.
import * as db from '../../store'
import { logEvent } from '../../events'
import { ASSISTED_FROM, ajuda, nodeOf, step, type Run, type StepResult } from '../../rpg/quest'
import { cleanInventory, cleanRun, INV_PATH, PROV_PATH, questPath } from '../../rpg/save'
import { cleanProvenance, registrar } from '../../rpg/provenance'
import { WORLD_CATALOG } from '../../rpg/stories'
import { TRAVESSIA_ID, TRAVESSIA_FLAGS, travessiaLineFor } from '../../rpg/packs/travessia-saint-claire'
import { loadMemoria, memoriaDe, registrarFavor, saveMemoria, type MemoriaMundo } from '../../rpg/npc'
import { iso } from '../../rpg/calendar'
import { TRAVESSIA_DEF } from './travessia-saint-claire'

const path = questPath(TRAVESSIA_ID)
type Pending = { edge: string; dia: string; t: number; tentativas: number; unidades: string[] }
type Journal = Run & { entregaPendente?: Pending }
export type TravessiaMemories = Partial<Record<'fr' | 'de', MemoriaMundo>>
let queue: Promise<unknown> = Promise.resolve()
function serial<T>(f: () => Promise<T>): Promise<T> {
  const work = queue.then(f)
  queue = work.catch(() => {})
  return work
}

async function readRun() {
  db.flushDelayed()
  await db.idle()
  const raw = await db.get<Journal>(path)
  const run = cleanRun(TRAVESSIA_DEF, raw)
  // cleanRun preserva campos extensíveis, mas o Run devolvido ao palco não
  // carrega a intenção (só o documento em trânsito a possui).
  const { entregaPendente, ...clean } = run as Journal
  const p = entregaPendente
  const pending = p && typeof p === 'object' && typeof p.edge === 'string' &&
    nodeOf(TRAVESSIA_DEF, clean.no).saidas.some(e => e.id === p.edge) &&
    typeof p.dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.dia) &&
    Number.isFinite(p.t) && Number.isFinite(p.tentativas) && Array.isArray(p.unidades) &&
    p.unidades.every(u => typeof u === 'string') ? p : undefined
  return { run: clean, pending }
}

function favorsFor(edge: string): { lang: 'de' | 'fr'; npc: string; descricao: string }[] {
  switch (edge.replace(/-ajuda$/, '')) {
    case 'tsc-corrigir': return [{ lang: 'fr', npc: 'lucie', descricao: 'avisou do endereço antigo e ajudou a evitar uma entrega na padaria errada' }]
    case 'tsc-odile': return [{ lang: 'fr', npc: 'sc-odile', descricao: 'trouxe o caixote de etiquetas de cerâmica de Freiburg' }]
    case 'tsc-marcel': return [
      { lang: 'fr', npc: 'sc-odile', descricao: 'trouxe o caixote de etiquetas de Freiburg pelo café de Marcel' },
      { lang: 'fr', npc: 'sc-marcel', descricao: 'confiou o caixote de Odile ao armário de entregas e levou o pote de volta' },
    ]
    case 'tsc-fechar': return [{ lang: 'de', npc: 'frau-yilmaz', descricao: 'levou as etiquetas a Odile e trouxe o pote de mirabelas' }]
    default: return []
  }
}

async function remember(p: Pending) {
  for (const { lang, npc, descricao } of favorsFor(p.edge)) {
    const memory = await loadMemoria(lang)
    // registrarFavor limita a lista e conta encontros. O favor desta quest
    // é único, mesmo após reload no dia seguinte durante a entrega.
    if (!memoriaDe(memory, npc).favores.some(f => f.id === TRAVESSIA_ID))
      await saveMemoria(lang, registrarFavor(memory, npc, { id: TRAVESSIA_ID, descricao }, p.dia))
  }
}

async function finish(run: Run, p: Pending): Promise<Extract<StepResult, { ok: true }>> {
  const edge = nodeOf(TRAVESSIA_DEF, run.no).saidas.find(e => e.id === p.edge)
  if (!edge || !/^\d{4}-\d{2}-\d{2}$/.test(p.dia) || !Number.isFinite(p.t)) throw Error('Intenção de entrega inválida.')
  const inv = cleanInventory(await db.get(INV_PATH))
  const r = step(TRAVESSIA_DEF, WORLD_CATALOG, run, inv, edge.id)
  if (r.ok === false) throw Error(r.motivo)
  if (r.inv !== inv) {
    const previous = cleanProvenance(await db.get(PROV_PATH))
    const node = nodeOf(TRAVESSIA_DEF, run.no)
    const next = registrar(previous, inv, r.inv, WORLD_CATALOG, {
      quando: iso(new Date(p.t)), lugar: node.lugar, regiao: node.regiao, quest: TRAVESSIA_ID,
      titulo: TRAVESSIA_DEF.titulo, com: travessiaLineFor(edge.id)?.npc,
    })
    if (next !== previous) await db.setNow(PROV_PATH, next, true)
    await db.setNow(INV_PATH, r.inv, true)
  }
  await remember(p)
  if (r.evidencia && !run.evidencias.some(e => e.edge.replace(/-ajuda$/, '') === edge.id.replace(/-ajuda$/, ''))) {
    const assisted = r.evidencia.tipo === 'assistida' || p.tentativas > 1
    const base = edge.id.replace(/-ajuda$/, '')
    // A fila W01 e a fusão de eventos deduplicam pelo ID. O instante
    // original também é preservado se a última escrita do Run falhar.
    const event = logEvent({ id: `rpg-${TRAVESSIA_ID}-${base}-v1`, t: p.t, kind: 'roleplay_turn', result: 'done',
      modality: 'read', src: 'rpg', item: `${TRAVESSIA_ID}/${base}`, hints: assisted ? 1 : 0,
      meta: { rpg: TRAVESSIA_ID, where: 'mundo', tipo: assisted ? 'assistida' : 'independente', tentativas: p.tentativas, unidades: p.unidades.join(',') },
    }, r.evidencia.lingua)
    if (event === null) throw Error('Não foi possível registrar a fala. Tente novamente.')
  }
  await db.setNow(path, r.run, true)
  return r
}

async function recover(): Promise<Run> {
  const { run, pending } = await readRun()
  return pending ? (await finish(run, pending)).run : run
}
export const loadTravessiaRun = () => serial(recover)

export function commitTravessia(run: Run, edge: string, now: Date, tentativas = 1, unidades: string[] = []) {
  return serial(async () => {
    const atual = await recover()
    if (atual.no !== run.no || atual.terminada) throw Error('A entrega já mudou de etapa.')
    const base = edge.replace(/-ajuda$/, '')
    const errors = atual.ajuda['err:' + base] || 0
    tentativas = Math.max(Number.isFinite(tentativas) ? Math.min(100, Math.floor(tentativas)) : 1, errors + 1)
    if (tentativas > 1 || (atual.ajuda['edge:' + base] || 0) >= ASSISTED_FROM) edge = base + '-ajuda'
    const inv = cleanInventory(await db.get(INV_PATH))
    const result = step(TRAVESSIA_DEF, WORLD_CATALOG, atual, inv, edge)
    if (result.ok === false) throw Error(result.motivo)
    const line = travessiaLineFor(edge)
    const allowed = new Set(Object.values(line?.nivel || {}).flatMap(v => v.ensina))
    const p: Pending = {
      edge, dia: iso(now), t: Date.now(), tentativas: Math.max(1, Math.floor(tentativas)),
      unidades: unidades.filter(u => allowed.has(u)),
    }
    await db.setNow(path, { ...atual, entregaPendente: p }, true)
    return finish(atual, p)
  })
}

export function helpTravessia(toTranslation = false) {
  return serial(async () => {
    let run = await recover()
    if (run.terminada) return { run, nivel: 0, texto: '' }
    const nivel = run.ajuda[run.no] || 0
    if (toTranslation && nivel >= ASSISTED_FROM) return { run, nivel, texto: nodeOf(TRAVESSIA_DEF, run.no).ajuda[nivel - 1] }
    let help = ajuda(TRAVESSIA_DEF, run)
    if (toTranslation) while (help.nivel < ASSISTED_FROM) { run = help.run; help = ajuda(TRAVESSIA_DEF, run) }
    await db.setNow(path, help.run, true)
    return help
  })
}

// Mesmo contrato de tentativas da #391, no Run que o palco já carrega.
export function markTravessiaSupport(edge: string, kind: 'assistida' | 'erro') {
  return serial(async () => {
    const run = await recover()
    if (run.terminada || !nodeOf(TRAVESSIA_DEF, run.no).saidas.some(e => e.id === edge)) return run
    const key = (kind === 'assistida' ? 'edge:' : 'err:') + edge
    const value = kind === 'assistida' ? ASSISTED_FROM : (run.ajuda[key] || 0) + 1
    if (run.ajuda[key] === value) return run
    const next = { ...run, ajuda: { ...run.ajuda, [key]: value } }
    await db.setNow(path, next, true)
    return next
  })
}

export async function loadTravessiaMemories(run: Run): Promise<TravessiaMemories> {
  // Nunca abrir/escrever o caderno francês só por ter passado a fronteira.
  const out: TravessiaMemories = {}
  if (run.flags.includes(TRAVESSIA_FLAGS.odile) || run.flags.includes(TRAVESSIA_FLAGS.corrigido)) out.fr = await loadMemoria('fr')
  if (run.flags.includes(TRAVESSIA_FLAGS.yilmaz)) out.de = await loadMemoria('de')
  return out
}
