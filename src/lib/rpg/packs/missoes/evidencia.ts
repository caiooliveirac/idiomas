// O Diário usa o mesmo log W01. D-99: escolha de fala/modelo não é produção oral/escrita.
import { logEvent, type Modality } from '../../../events'
import type { Evidence } from '../../quest'

export interface TentativaMissao {
  tentativas: number
  unidades: string[]
  formato?: 'digitada' | 'escolha'
}

const MOD: Record<string, Modality> = { ouvir: 'listen', ler: 'read', falar: 'read', escrever: 'write' }

export function registrarEvidenciaLocal(quest: string, e: Evidence, tentativa?: TentativaMissao) {
  const tentativas = tentativa?.tentativas ?? 1
  const formato = tentativa?.formato || 'escolha'
  const independente = e.tipo === 'independente' && tentativas === 1 && !(e.modalidade === 'escrever' && formato === 'escolha')
  return logEvent({
    kind: 'roleplay_turn', result: 'done', src: 'rpg',
    modality: e.modalidade === 'escrever' && formato !== 'digitada' ? 'read' : MOD[e.modalidade] || 'read',
    item: quest + '/' + e.edge.replace(/-ajuda$/, ''), hints: independente ? 0 : 1,
    meta: {
      rpg: quest, tipo: independente ? 'independente' : 'assistida', tentativas,
      unidades: (tentativa?.unidades || []).join(','), atividade: e.modalidade, formato,
    },
  }, e.lingua)
}

// Lacunas controladas: tolera caixa, espaço e pontuação final; preserva acentos.
export const respostaIgual = (a: string, b: string) => {
  const normalizar = (t: string) => t.normalize('NFC').toLocaleLowerCase('fr').replace(/[’‘]/g, "'").replace(/[.!?,;:]+$/, '').trim().replace(/\s+/g, ' ')
  return normalizar(a.trim()) === normalizar(b.trim())
}
