// Formato "historia/1": uma história do RPG como DADO (JSON em src/data/rpg/historias/), não como código.
// Política do Caio (05/12/2026, docs/conteudo/DECISOES.md): conteúdo vive em dados com esquema validado;
// o compilador (compilar.ts) transforma o JSON no StoryPack que o jogo já entende, e o validador
// (validar.ts) reprova antes de entrar no jogo. Este arquivo é o contrato: tipos + vocabulário fechado.
//
// Açúcares (só existem no JSON; o compilador expande para o QuestDef do motor, quest.ts):
// - "feito": "flag"        → marca: [flag] e sem: [flag] (a ação revela o fato e não se repete)
// - "comAjuda": "texto"    → a mesma passagem duplicada com id "<id>-ajuda", esse texto e assistida: true
// - desafio sem "lingua"   → usa a "lingua" da história
import type { Edge, QNode } from '../quest'
import type { ItemDef } from '../items'
import type { LineVariant } from '../pilotLines'
import type { Fala, Npc } from '../stories'

export const FORMATO = 'historia/1'

export const VOCAB = {
  acao: ['perguntar', 'ouvir', 'ler', 'examinar', 'pegar', 'trocar', 'comprar', 'entregar', 'combinar', 'viajar', 'anotar', 'trabalhar'],
  modalidade: ['ouvir', 'ler', 'falar', 'escrever'],
  lingua: ['de', 'fr'],
  kind: ['objeto', 'fragmento', 'documento', 'receita', 'materia', 'lembranca'],
  raridade: ['comum', 'incomum', 'raro'],
  nivel: ['A0', 'B1'],
  tipoArco: ['misterio', 'historia'],
} as const

export type DesafioJson = { lingua?: string; modalidade: Edge['desafio']['modalidade']; alvo: string }
export type SaidaJson = Omit<Edge, 'desafio' | 'assistida'> & {
  desafio?: DesafioJson
  feito?: string
  comAjuda?: string
  assistida?: boolean
}
export type NoJson = Omit<QNode, 'saidas'> & { saidas: SaidaJson[] }

export interface FalaJson {
  id: string // id da passagem (sem -ajuda) que esta fala resolve
  npc?: string
  lingua?: 'de' | 'fr' // padrão: a da história
  modalidade: 'ouvir' | 'ler' | 'falar' | 'escrever'
  cena?: string // direção de voz; o mp3 da ElevenLabs é achado pelo TEXTO EXATO da fala: não reescreva à toa
  nivel: { A0: LineVariant; B1: LineVariant }
}

export interface HistoriaJson {
  id: string // id da quest
  diario?: string // nome do botão no Diário; ausente só em capítulo de arco (o Diário mostra o arco)
  fim: string // o que a conclusão desbloqueia, em português
  quest: { version: number; titulo: string; casa: string; inicio: string; fins: string[]; nos: NoJson[] }
  falas: FalaJson[]
}

/** História em capítulos com gancho (arcos.ts): cada capítulo é uma história deste pacote. */
export interface ArcoJson {
  id: string
  titulo: string
  tipo: 'misterio' | 'historia'
  lugar: string // onde começa, em português
  capitulos: { quest: string; titulo: string; gancho?: string; depoisDe?: number }[] // em ordem; depoisDe = dias jogados
}

export interface PacoteJson {
  formato: typeof FORMATO
  pack: string // id do StoryPack
  lingua: 'de' | 'fr'
  notas?: { fatosReais?: string[]; ficcao?: string; fontes?: string[] } // o que é real e o que é inventado
  npcs: Record<string, Npc> // só os NOVOS; quem já existe no elenco é citado pelo id (elenco único)
  itens: ItemDef[]
  fatos?: Record<string, string> // flag → frase em português ("falta descobrir: …")
  memoria?: Record<string, Record<string, Fala>> // npc → fato lembrado → fala
  arcos?: ArcoJson[]
  historias: HistoriaJson[]
}
