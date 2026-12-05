// Contratos do núcleo de vida dos moradores (RPG-03 / #385): elenco por idioma, relógio do jogo,
// presença por horário, relações entre moradores e memória limitada persistida.
// Isolado em src/lib/rpg/vidaMoradores/ para conviver sem conflito com t1 (src/lib/rpg/npc/)
// até a integração final em t4; cada função de regra é pura e determinística (sem IA, sem XP).

export type Periodo = 'manha' | 'tarde' | 'noite'

export interface GameClockState {
  /** Deslocamento em minutos em relação ao relógio real do aparelho (0 = hora real). */
  offsetMin: number
}

export interface LugarVida {
  id: string
  nome: string // descrição curta em português (UI)
  de: string // nome no idioma-alvo
}

export interface BlocoAgenda {
  dias: number[] // 0 = domingo .. 6 = sábado
  de: string // 'HH:MM'
  ate: string // 'HH:MM'
  lugar: string // id em LUGARES_VIDA
  faz: string // o que está fazendo, em português
  acessivel: boolean // se o jogador pode iniciar conversa agora
  evento?: string // id em WORLD_EVENTS (opcional)
}

export interface MoradorRelacao {
  para: string // id de outro morador no elenco
  rotulo: string // ex.: "vizinha da Frau Keller"
}

export interface FalaGlosa {
  de: string // texto no idioma-alvo (alemão A1–A2)
  pt: string // glosa / resumo em português (até A2)
}

export interface MoradorAssunto {
  id: string
  tituloPt: string
  falaJogadorDe: string
  falaJogadorPt: string
  respostaDe: string
  respostaPt: string
}

export interface MoradorFavor {
  id: string
  objetivoIdx: number // índice em `objetivos`
  tituloPt: string
  pedidoDe: string
  pedidoPt: string
  acaoJogadorDe: string
  acaoJogadorPt: string
  agradecimentoDe: string
  agradecimentoPt: string
  /** Comentário que um conhecido faz depois de saber do favor (usa `{nome}` pelo nome do morador ajudado). */
  fofocaDe: string
  fofocaPt: string
}

export interface MoradorPerfil {
  id: string
  lingua: string
  nome: string
  profissao: string // UI em português
  profissaoDe: string // profissão em alemão
  tratamento: 'Sie' | 'du'
  personalidade: string
  objetivos: [string, string] | [string, string, string]
  relacoes: MoradorRelacao[]
  blocos: BlocoAgenda[]
  folga: { lugar: string; faz: string; acessivel: boolean }
  visitanteEvento?: string
  assuntos: MoradorAssunto[]
  favor: MoradorFavor
}

export interface PresencaMorador {
  morador: MoradorPerfil
  lugar: LugarVida
  faz: string
  ate?: string
  acessivel: boolean
  /** Quando não acessível, próximo horário em que volta a ficar acessível (DC-20: nunca "não existe"). */
  proximaAcessivel: Date | null
  foraDaCidadeEvento?: string
}

export interface GrupoLugar {
  lugar: LugarVida
  pessoas: PresencaMorador[]
}

export interface AgendaSlot {
  periodo: Periodo
  periodoPt: string
  horario: string
  lugar: LugarVida
  faz: string
  acessivel: boolean
}

export interface MemoriaNota {
  tipo: 'nome' | 'conversa' | 'favor' | 'presente' | 'ouviu'
  quando: string
  detalhe: string
  rotuloPt: string
  itemDe?: string
  outroNpcId?: string
}

export interface PresenteRecebido {
  itemId: string
  nomeDe: string
  glosaPt: string
  quando: string
}

export interface FofocaRecebida {
  deNpcId: string
  deNpcNome: string
  tipo: 'favor' | 'presente'
  resumoPt: string
  falaDe: string
  falaPt: string
  itemDe?: string
  quando: string
}

export interface MemoriaMorador {
  nomeJogador?: string
  ultimaConversa?: { assuntoId: string; tituloPt: string; quando: string }
  favoresFeitos: string[]
  itensRecebidos: PresenteRecebido[]
  ouviuDeOutros: FofocaRecebida[]
  notas: MemoriaNota[]
}

export interface NpcMemoryStore {
  v: 1
  porNpc: Record<string, MemoriaMorador>
}

export interface SaudacaoMorador extends FalaGlosa {
  motivo: 'primeira' | 'presente' | 'favor' | 'nome' | 'conhecido'
  fofoca?: {
    sobreNpcId: string
    sobreNome: string
    de: string
    pt: string
  }
}
