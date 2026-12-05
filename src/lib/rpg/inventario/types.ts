// Camada editorial por cima de ItemDef; o inventário continua sendo rpg/inv.
export type Categoria = 'consumivel' | 'colecionavel' | 'ferramenta' | 'missao' | 'aprendizado'
export type Figura = 'caneca' | 'brezel' | 'recibo' | 'lupa' | 'plaqueta' | 'lua' | 'saco' | 'forma' | 'chave' | 'livro' | 'lanterna' | 'foto' | 'estrela' | 'objeto'
export const CATEGORIAS: Record<Categoria, string> = {
  consumivel: 'Consumível', colecionavel: 'Colecionável', ferramenta: 'Ferramenta', missao: 'Missão', aprendizado: 'Aprendizado',
}
export interface TextoItem { texto: string; pt: string }
export interface FonteCenaTermo { tipo: string; quest: string; no: string }
export interface Termo {
  lema: string // lema canônico, sem artigo; expressão inteira quando for unidade lexical
  forma: string
  glosa: string
  frase: string
  traducao: string
  sentido: string // identificador estável de sentido, compartilhado nas fichas
  fonte?: FonteCenaTermo // documento/fala exatos do pack narrativo
}
export interface FichaItem {
  categoria: Categoria
  figura: Figura
  lingua: string
  nome?: string // especialização do nome já existente, sem mudar o ItemDef
  A1: TextoItem
  B1: TextoItem
  cultura: string
  variantes?: { forma: string; nota: string }[]
  funcao: string
  termos: readonly Termo[]
  fonteCultural?: string
  evento?: string // tema cultural, não prova de presença na data
}
export interface OfertaLocal {
  item: string
  lugarId: string
  lugar: string
  npc: string
  preco: number // euro do personagem, inclui Pfand se houver
  chamada: string // fala curta de balcão, em alemão
  evento?: string
  pfand?: number
  recibo: string
}
