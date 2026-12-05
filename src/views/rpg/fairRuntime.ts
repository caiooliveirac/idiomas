// Ações da janela da Feira. O motor calcula a passagem; a confirmação precede o W01.
import { logEvent } from '../../lib/events'
import { FAIR_FOLLOWUP, FAIR_QUEST, fairReadingAssisted } from '../../lib/rpg/fair'
import type { Inventory } from '../../lib/rpg/items'
import { ASSISTED_FROM, opIdOf, step, type Edge, type QuestDef, type Run } from '../../lib/rpg/quest'
import type { AdventureSnapshot } from '../../lib/rpg/save'
import { WORLD_CATALOG } from '../../lib/rpg/stories'

export type CommitFair = (inv: Inventory, run: Run, edgeId?: string) => Promise<boolean>
export type BrandtHint = 'vidro' | 'foto'
export type BrandtTopic = 'abertura' | 'vidro' | 'marca' | 'foto' | 'venda' | 'despedida' | 'reparo' | 'outro'
// Produção é uma categoria diferente, reservada para fala capturada e validada.
export type FairEvidenceCategory = 'reconhecimento' | 'producao' | 'ajuda' | 'fallback'
type RecordedCategory = Exclude<FairEvidenceCategory, 'producao'>
export type FallbackReason = 'texto' | 'sem-microfone' | 'sem-voz' | 'sem-sessao' | '401' | '429' | 'timeout' | 'transcricao'
export interface FairObservation { topic?: BrandtTopic; fallback?: FallbackReason }
type FallbackOp = 'texto' | 'voz-indisponivel'

// Metadados da conversa, não flags do grafo. Não guardam áudio nem transcrições.
// A Feira tem um único run por quest/versão/personagem, inclusive depois do checkpoint.
type FairRun = Run & { conversaBrandt?: { topic?: BrandtTopic; fallbacks?: FallbackOp[] } }
export const fairConversation = (run: Run) => (run as FairRun).conversaBrandt
const facts: BrandtTopic[] = ['vidro', 'marca', 'foto', 'reparo', 'venda']
const hintSeen = (run: Run | undefined, topic: BrandtHint) => {
  const key = 'brandt-' + topic
  // Compatibilidade: os saves do #254 guardavam estas duas marcas como flags.
  return !!run && (run.flags.includes(key) || (run.ajuda[key] || 0) >= ASSISTED_FROM)
}

export async function confirmFairAction(def: QuestDef, { inv, run, runs }: AdventureSnapshot, edge: Edge, commit: CommitFair) {
  const photo = def.id === FAIR_FOLLOWUP.id
  const hint = photo ? 'foto' : 'vidro'
  const consulted = hintSeen(run, hint) || (photo && hintSeen(runs[FAIR_QUEST.id], hint))
  const selected = edge.desafio && !edge.assistida && (fairReadingAssisted(run) || consulted) ? edge.id + '-ajuda' : edge.id
  const r = step(def, WORLD_CATALOG, run, inv, selected)
  if (!r.ok) return false
  const op = opIdOf(def, edge)
  const already = inv.ops.includes(op) || run.evidencias.some(e => e.edge.replace(/-ajuda$/, '') === edge.id.replace(/-ajuda$/, ''))
  // A repetição de uma operação não é uma nova observação, nem no diário nem no W01.
  if (already && r.evidencia) r.run.evidencias = run.evidencias
  if (!await commit(r.inv, r.run, selected)) return false
  if (r.evidencia && !already) {
    const assisted = r.evidencia.tipo === 'assistida'
    const categoria: RecordedCategory = assisted ? 'ajuda' : 'reconhecimento'
    logEvent({ id: 'rpg:' + op, kind: 'roleplay_turn', result: 'done', src: 'rpg', modality: 'read',
      item: def.id + '/' + edge.id.replace(/-ajuda$/, ''), hints: assisted ? 1 : 0,
      meta: { rpg: def.id, categoria, tipo: r.evidencia.tipo, formato: 'selecao', alvo: r.evidencia.alvo },
    }, r.evidencia.lingua)
  }
  return true
}

// A conversa só registra assistência e contexto. Regex/STT não validam produção no idioma;
// nem uma transcrição bem-sucedida tem crédito de produção neste runtime.
export async function confirmFairConversation(def: QuestDef, { inv, run, runs }: AdventureSnapshot, observation: FairObservation, commit: CommitFair) {
  const { topic, fallback } = observation
  const prior = fairConversation(run)
  const nextTopic = topic && facts.includes(topic) ? topic : prior?.topic
  const fallbackOp = fallback && (fallback === 'texto' ? 'texto' : 'voz-indisponivel')
  const fallbacks = prior?.fallbacks || []
  const newFallback = !!fallbackOp && !fallbacks.includes(fallbackOp)
  const hint = topic === 'vidro' || topic === 'foto' ? topic : undefined
  const newHint = hint && !hintSeen(run, hint) && !(def.id === FAIR_FOLLOWUP.id && hintSeen(runs[FAIR_QUEST.id], hint))
  if (!newHint && !newFallback && nextTopic === prior?.topic) return true
  const next: FairRun = {
    ...run,
    ajuda: newHint ? { ...run.ajuda, ['brandt-' + hint]: ASSISTED_FROM } : run.ajuda,
    conversaBrandt: { topic: nextTopic, fallbacks: newFallback ? [...fallbacks, fallbackOp] : fallbacks },
  }
  if (!await commit(inv, next)) return false
  if (newFallback) {
    // As categorias W01 da Feira são reconhecimento/ajuda/fallback; produção fica reservada
    // a uma fala capturada E validada, capacidade que esta conversa ainda não oferece.
    const categoria: RecordedCategory = 'fallback'
    logEvent({ id: 'rpg:quest:' + def.id + '@' + run.version + ':conversa:' + fallbackOp,
      kind: 'roleplay_turn', result: 'done', src: 'rpg', modality: 'read', item: def.id + '/conversa-brandt',
      meta: { rpg: def.id, categoria, tipo: 'fallback', formato: 'texto', motivo: fallback! },
    }, 'de')
  }
  return true
}
