// Contrato local do conteúdo autoral (#391). O motor e o save continuam os mesmos.
import type { ItemDef } from '../../items'
import type { PilotLine } from '../../pilotLines'
import type { Edge, QNode, QuestDef } from '../../quest'
import type { Fala, Npc } from '../../stories'

export interface FalhaMissao {
  aconteceu: string
  reparo: string
}

export interface MissaoMeta {
  id: string
  nome: string
  tipo: string
  grupo: 'Afazeres e ofícios' | 'Gente e conversa'
  lingua: PilotLine['lingua']
  regiao: string
  caminhos: string[]
  recompensas: string
  /** O nó final registra a escolha no Run já persistido (sem outro formato de save). */
  finais: Record<string, string>
  /** Nó de contratempo → explicação em português e reparo jogável. */
  falhas: Record<string, FalhaMissao>
}

export interface MissaoDef extends Omit<MissaoMeta, 'caminhos'> {
  def: QuestDef
  items: ItemDef[]
  npcs: Record<string, Npc>
  lines: PilotLine[]
  fatos: Record<string, string>
  memoria: Record<string, Record<string, Fala>>
  fim: string
}

/** Gêmea assistida: mesma ação e efeitos, inclusive a chave de operação. A fala é compartilhada. */
export function comAjuda(e: Omit<Edge, 'id' | 'npc' | 'desafio' | 'assistida'>, line: PilotLine, alvo: string): Edge[] {
  const base: Edge = {
    ...e, id: line.id, npc: line.npc, op: e.op || line.id,
    desafio: { lingua: line.lingua, modalidade: line.modalidade, alvo },
  }
  return [base, { ...base, id: line.id + '-ajuda', assistida: true }]
}

/** Cada nó jogável tem cinco degraus de ajuda, escritos para a situação. */
export const H = (...textos: NonNullable<QNode['ajuda']>): NonNullable<QNode['ajuda']> => textos

export const FREIBURG = { lingua: 'de', regiao: 'de-altstadt' } as const

// IDs do elenco compartilhado da #424; as missões não definem horários nem fichas de moradores.
export const SAINT_CLAIRE = { lingua: 'fr', regiao: 'fr-saint-claire' } as const
export const LUGARES_SAINT_CLAIRE: Record<string, string> = {
  'fr-archives': 'Archives', 'fr-bibliotheque': 'Bibliothèque', 'fr-boulangerie': 'Boulangerie',
  'fr-cafe': 'Café des Tilleuls', 'fr-place': 'Place du Marché', 'fr-gare': 'Gare',
  'fr-bistrot': 'Bistrot', 'fr-radio': 'Radio', 'fr-gymnase': 'Gymnase', 'fr-kiosque': 'Kiosque à journaux',
}
