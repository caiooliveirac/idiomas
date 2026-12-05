import type { StoryPack } from '../../stories'
import { ENTREGA } from './entrega'
import { INVESTIGACAO } from './investigacao'
import { ENCOMENDA } from './encomenda'
import { TROCA } from './troca'
import { EMPREGO } from './emprego'
import { VIZINHO } from './vizinho'
import { MALENTENDIDO } from './malentendido'
import { PERDIDO } from './perdido'
import { FESTA } from './festa'
import { SEGREDO } from './segredo'
import { ENTREGA_FR } from './fr/entrega'
import { INVESTIGACAO_FR } from './fr/investigacao'
import { TROCA_FR } from './fr/troca'
import { RADIO_FR } from './fr/radio'
import { PERDIDO_FR } from './fr/perdido'
import { ESQUECIDO_NPCS } from '../relogio-esquecido'
import type { MissaoDef, MissaoMeta } from './tipos'

// Missões autorais fixas por região: Freiburg e Saint-Claire. Diário, catálogo e testes leem a lista.
const CONTEUDO: readonly MissaoDef[] = [
  ENTREGA,
  INVESTIGACAO,
  ENCOMENDA,
  TROCA,
  EMPREGO,
  VIZINHO,
  MALENTENDIDO,
  PERDIDO,
  FESTA,
  SEGREDO,
  ENTREGA_FR, INVESTIGACAO_FR, TROCA_FR, RADIO_FR, PERDIDO_FR,
]

export const MISSOES: readonly MissaoMeta[] = CONTEUDO.map(m => ({
  id: m.id, nome: m.nome, tipo: m.tipo, grupo: m.grupo, lingua: m.lingua, regiao: m.regiao,
  caminhos: Object.values(m.finais), recompensas: m.recompensas, finais: m.finais, falhas: m.falhas,
}))

export const MISSOES_PACK: StoryPack = {
  id: 'missoes',
  items: CONTEUDO.flatMap(m => m.items),
  // Nadia, Inès e Lucie têm identidade canônica no relógio; aqui apenas referenciamos
  // as mesmas pessoas, sem redeclarar IDs no catálogo de StoryPacks.
  npcs: Object.fromEntries(Object.entries(Object.assign({}, ...CONTEUDO.map(m => m.npcs))).filter(([npc]) => !Object.hasOwn(ESQUECIDO_NPCS, npc))) as StoryPack['npcs'],
  diario: MISSOES.map(({ id, nome }) => ({ id, nome })),
  fatos: Object.assign({}, ...CONTEUDO.map(m => m.fatos)),
  memoria: CONTEUDO.reduce((acc, m) => {
    for (const [npc, fatos] of Object.entries(m.memoria)) acc[npc] = { ...acc[npc], ...fatos }
    return acc
  }, {} as NonNullable<StoryPack['memoria']>),
  story: id => {
    const m = CONTEUDO.find(m => m.id === id)
    if (!m) return null
    return { id, def: m.def, fim: m.fim, lineFor: edgeId => m.lines.find(l => l.id === edgeId.replace(/-ajuda$/, '')) }
  },
}
