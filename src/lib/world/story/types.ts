// Contrato de palco (missão #317, t3 → t4/t5). Dados serializáveis, sem dependência de React/Three,
// sem gravação e sem segundo motor de quest. A verdade de cada passagem continua em quest.options/step.
import type { PilotLine } from '../../rpg/pilotLines'
import type { RegionDef } from '../region'

export interface StageText {
  lingua: PilotLine['lingua']
  texto: string
  glosa: string
}

export interface StagePlace {
  regiao: RegionDef['id']
  lugar: string // chave de LUGARES (routines.ts), independentemente da geometria
  ancora: { tipo: 'lote' | 'prop' | 'area'; id: string } // RegionLot/RegionProp ou área nomeada
  interior?: string // id lógico do interior, no contrato de lugares de #327
  // existente na planta base; contrato = âncora/interior a encenar em t4/t5, ou a conciliar com #327/#328
  planta: 'existente' | 'contrato'
}

export interface StagePresence {
  npc: string
  localTrabalho: string // chave em locais deste roteiro
  resolve: 'ondeEsta' // não fixar horário nem teletransportar à força; seguir rotinaDe/ondeEsta
}

export interface StageInteraction {
  id: string // id do hotspots/ação a instalar no 3D; não é uma nova quest
  local: string
  alvo: string // id do prop/NPC/porta/painel/interação de inventário (dentro do local)
  tipo: 'fala' | 'objeto' | 'porta' | 'viagem' | 'escolha'
  arestas: readonly string[] // ids de Edge no nó atual, incluindo o -ajuda com os mesmos efeitos
  // Quando definido, mostrar a variante A0/B1 de story.lineFor(fala) e usar o fluxo de ajuda da quest.
  fala?: string
  // Texto ou reação para interações sem desafio (ou depois de um diálogo).
  texto?: StageText
  resposta?: StageText
  // Ao procurar um NPC noutro lugar, usar ondeEsta; se indisponível, indicar as alternativas da cena.
  porRotina?: string
  // "Recomeçar" preserva o inventário/ops. O objeto recolhível pode já não existir no chão;
  // usar este alvo visível para retomar a mesma aresta (step idempotente), sem respawn do item.
  retomada?: { op: string; alvo: string; texto: StageText }
}

export interface StageBeat {
  no: string // QNode.id — só ativar estas arestas se este for o Run.no da quest da cena
  local: string
  interacoes: readonly StageInteraction[]
}

export interface StageScene {
  id: string
  quest: string
  titulo: string
  direcao: string // encenação em português, não é texto para pôr em placa
  presencas: readonly StagePresence[]
  momentos: readonly StageBeat[]
}

export interface StageDoor {
  id: string
  local: string
  interiorDestino: string
  // Disjunção: worldNow contém pelo menos uma destas chaves. Não usar activeEvents (dia inteiro).
  algumEvento: readonly string[]
  aberta: StageText
  fechada: StageText
  arestasEntrada: readonly string[]
  saidaSempreLivre: true // não trancar o visitante nem condicionar a leitura ao fim do evento
  alternativas: readonly string[] // hotspots fora do cômodo (sem condição temporal)
}

export interface StageTravel {
  arestas: readonly string[] // a viagem ocorre APÓS step ok, a variante assistida também viaja
  de: string // StagePlace
  para: string // StagePlace, chegada da viagem, não necessariamente o lugar do próximo nó
  chegadaSpawn: string // contrato do spawn seguro de #327/t5
  painel: StageText
  embarque: StageText
  aBordo: StageText
  chegada: StageText
}

// Avaliar nos saves existentes (Run, Inventory, BondWorld). Nunca gravar um flag só para arte.
export interface StageCondition {
  quest?: string
  flags?: readonly string[] // todas presentes no Run correspondente
  semFlags?: readonly string[] // nenhuma presente
  terminada?: boolean
  ops?: readonly string[] // todas presentes em Inventory.ops (independe de manter o item na Bolsa)
  // Usar o mesmo contador de dias jogados que bonds.disponiveis/convites, nunca horas reais.
  capituloFeitoHa?: { bond: string; capitulo: string; dias: number }
}

export interface StageChange {
  id: string
  quando: StageCondition
  local: string
  alvo: string
  efeito:
    | { tipo: 'visibilidade'; mostrar: boolean }
    | { tipo: 'prop'; estado: string; descricao: string; legenda?: StageText }
    | { tipo: 'saudacao'; fala: StageText }
}

export interface StageAmbient {
  id: string
  local: string
  alvo: string
  tipo: 'placa' | 'aviso' | 'anuncio' | 'bilhete' | 'objeto' | 'conversa' | 'vida'
  direcao: string
  textos: readonly StageText[]
  // Opcional: só tocar o murmúrio se TODOS estão no lugar pela rotina; nenhum efeito de quest.
  pessoas?: readonly string[]
  quando?: StageCondition
}

export interface StageRevisit {
  id: string
  local: string
  quando: StageCondition
  npc?: string
  fala: StageText
  direcao: string
  // Sem quest nova para interação social repetível. Quando há quest, iniciar pelo vínculo normal.
  quest?: string
}

export interface StoryStagePlan {
  quest: string
  locais: Readonly<Record<string, StagePlace>>
  cenas: readonly StageScene[]
  coda: StageScene
  portas: readonly StageDoor[]
  viagens: readonly StageTravel[]
  mudancas: readonly StageChange[]
  textos: readonly StageAmbient[] // placas, documentos e avisos da aventura
  vida: readonly StageAmbient[] // detalhes independentes do enredo
  revisitas: readonly StageRevisit[]
}
