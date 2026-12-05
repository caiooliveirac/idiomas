// Skills que nascem das ações (RPG-07, direção criativa §13). Não são XP de maestria (D-84), não são CEFR e
// não se compram: cada ação diferente que o jogador faz no mundo conta uma vez para a skill que ela pratica.
// Toda skill abre rotas a mais (Edge.skill), nunca a única: o validador termina toda quest sem nenhuma.
// Para cada skill, as perguntas da direção: quando o jogador quer usá-la, o que muda ao subir, e onde se testa.
import type { Edge } from './quest'

export interface SkillDef {
  id: string
  nome: string
  quando: string // situação concreta em que o jogador quer usar
  muda: string // o que o nível alto abre que o baixo não abria
}

export const SKILLS: SkillDef[] = [
  { id: 'avaliacao', nome: 'Avaliação', quando: 'diante de um objeto antigo: é original? quanto vale?', muda: 'reconhece a peça original numa caixa de peças e não aceita a primeira oferta numa venda' },
  { id: 'investigacao', nome: 'Investigação', quando: 'com pistas soltas: marca, etiqueta, carta, recado', muda: 'chega à conclusão com menos pistas' },
  { id: 'barganha', nome: 'Barganha', quando: 'num preço alto ou com pouco dinheiro', muda: 'consegue desconto sem estragar a relação com o vendedor' },
  { id: 'fabricacao', nome: 'Fabricação', quando: 'montando, consertando ou restaurando', muda: 'segue instruções de oficina com menos ajuda (próximas oficinas)' },
]

export type SkillLog = Readonly<Record<string, readonly string[]>> // skill → ações distintas já feitas
export const NIVEIS = [2, 5, 10] // ações distintas para chegar aos níveis 1, 2 e 3

// O que cada ação pratica: o declarado na passagem ou, sem declaração, o que o verbo indica.
export function treinosDe(e: Edge): string[] {
  if (e.treina) return e.treina
  if (e.acao === 'comprar' || e.acao === 'trocar') return ['barganha']
  if (e.acao === 'combinar' || e.montar) return ['fabricacao']
  if (e.acao === 'ler' && e.marca?.length) return ['investigacao']
  if (e.acao === 'examinar' && e.marca?.length) return ['avaliacao']
  return []
}

// Idempotente: a mesma ação (mesma passagem da mesma quest, com ou sem ajuda) conta uma vez só.
export function praticar(log: SkillLog, questId: string, e: Edge): SkillLog {
  const key = `${questId}:${e.id.replace(/-ajuda$/, '')}`
  let out = log
  for (const id of treinosDe(e)) {
    const cur = out[id] || []
    if (cur.includes(key)) continue
    out = { ...out, [id]: [...cur, key] }
  }
  return out
}

// Mesma regra de praticar para ações fora do grafo de quest (bancada do antiquário, oficina, banca):
// a chave diz qual ação foi; repetir a mesma ação não conta de novo, então não há como subir moendo.
export function praticarChave(log: SkillLog, key: string, ids: readonly string[]): SkillLog {
  let out = log
  for (const id of ids) {
    const cur = out[id] || []
    if (cur.includes(key)) continue
    out = { ...out, [id]: [...cur, key] }
  }
  return out
}

export const nivel = (log: SkillLog, id: string) => NIVEIS.filter(n => (log[id]?.length || 0) >= n).length
export const niveis = (log: SkillLog): Record<string, number> => Object.fromEntries(SKILLS.map(s => [s.id, nivel(log, s.id)]))
export const proximo = (log: SkillLog, id: string) => NIVEIS.find(n => (log[id]?.length || 0) < n) ?? null

// Equipamento (o "equip" do Ragnarok, sem combate): ferramenta que o jogador compra ou ganha e que soma à
// skill enquanto está na bolsa. Não substitui a skill: sem ela o jogador faz o mesmo, com menos opções.
export interface EquipDef { item: string; bonus: Record<string, number>; efeito: string }
export const EQUIP: EquipDef[] = [
  { item: 'sk-lupe', bonus: { avaliacao: 1 }, efeito: 'Avaliação +1: repara em detalhes de objetos sem gastar exame' },
  { item: 'sk-werkzeugkasten', bonus: { fabricacao: 1 }, efeito: 'Fabricação +1: um passo a mais do conserto já sai certo' },
  { item: 'sk-leserausweis', bonus: { investigacao: 1 }, efeito: 'Investigação +1: um exame a mais por objeto (consulta ao arquivo)' },
]

// Nível que vale no jogo: o das ações mais o do equipamento que está na bolsa.
// `extra` é o bônus do ofício (classes.ts, bonusClasse).
export function efetivos(log: SkillLog, items: Readonly<Record<string, number>> = {}, extra: Readonly<Record<string, number>> = {}): Record<string, number> {
  const out = niveis(log)
  for (const [id, n] of Object.entries(extra)) out[id] = (out[id] || 0) + n
  for (const e of EQUIP) if ((items[e.item] || 0) > 0) for (const [id, n] of Object.entries(e.bonus)) out[id] = (out[id] || 0) + n
  return out
}

export function cleanSkillLog(x: unknown): SkillLog {
  if (!x || typeof x !== 'object') return {}
  const out: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) if (Array.isArray(v)) out[k] = v.filter(s => typeof s === 'string')
  return out
}
