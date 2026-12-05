// A oficina da Frau Sommer (frente de skills): consertos por encomenda, a atividade repetível da Fabricação.
// Um morador deixa um objeto com um bilhete em alemão contando o defeito. O jogador:
// 1. diagnostica pelo bilhete (qual peça falhou); diagnóstico errado custa a peça errada, comprada à toa;
// 2. monta o conserto na ordem certa, a partir das instruções da oficina em alemão ("Zuerst…", "Dann…");
//    cada passo fora de ordem a Frau Sommer corrige, e o pagamento cai um pouco;
// 3. entrega e recebe. Teste da direção: quem já fala alemão acha graça? É um quebra-cabeça de diagnóstico
//    e de sequência com custo, como um jogo de conserto; a língua é o bilhete e o manual.
// O que a Fabricação muda: com nível N, os N primeiros passos já saem certos (você sabe o começo de cor);
// a caixa de ferramentas soma +1. Investigação ajuda no bilhete: com nível 2, a Frau Sommer descarta uma
// causa errada antes de você escolher.
// Puro: nada grava, chama rede ou paga XP (D-84, D-91). Euro é item do inventário.
import { applyOp, count, type Catalog, type Inventory, type ItemDef } from './items'
import { praticarChave, type SkillLog } from './skills'
import type { Fala } from './stories'

export interface Conserto {
  id: string
  cliente: string
  objeto: Fala
  bilhete: Fala // o defeito contado pelo cliente
  causas: { de: string; pt: string; certa?: boolean }[]
  peca: { de: string; pt: string; preco: number } // custo da peça certa (a errada custa o mesmo)
  passos: Fala[] // na ordem certa; a tela embaralha
  paga: number
  porque: string // por que é essa causa (mostrado depois)
}

export interface Andamento { diagnostico?: number; erradas: number[]; feitos: number; deslizes: number; fiado?: boolean }
export interface Oficina { andamento: Record<string, Andamento>; entregues: Record<string, { dia: string; paga: number }>; rodada?: number }
export const emptyOficina = (): Oficina => ({ andamento: {}, entregues: {} })

export const PENALIDADE = 2 // € a menos por passo fora de ordem
export const POR_DIA = 2

const andamentoDe = (o: Oficina, id: string): Andamento => o.andamento[id] || { erradas: [], feitos: 0, deslizes: 0 }
const com = (o: Oficina, id: string, a: Andamento): Oficina => ({ ...o, andamento: { ...o.andamento, [id]: a } })
const opDe = (o: Oficina, c: Conserto, x: string) => `oficina:${o.rodada ? `r${o.rodada}:` : ''}${c.id}:${x}`

function hash(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}

// Um conserto por dia; o que está em andamento fica; quando todos foram entregues, rodada nova num dia novo.
export function renovarOficina(lista: readonly Conserto[], o: Oficina, dia: string): Oficina {
  if (!lista.every(c => o.entregues[c.id]) || Object.values(o.entregues).some(e => e.dia === dia)) return o
  return { andamento: {}, entregues: {}, rodada: (o.rodada || 0) + 1 }
}
export function consertosDoDia(lista: readonly Conserto[], dia: string, o: Oficina): Conserto[] {
  const ordem = [...lista].sort((a, b) => hash(dia + a.id) - hash(dia + b.id))
  const emCurso = ordem.filter(c => o.andamento[c.id] && !o.entregues[c.id])
  const hoje = ordem.filter(c => o.entregues[c.id]?.dia === dia)
  const novos = ordem.filter(c => !o.andamento[c.id] && !o.entregues[c.id])
  return [...emCurso, ...hoje, ...novos].slice(0, POR_DIA)
}

// Com Investigação 2, uma causa errada já vem descartada (a Frau Sommer lê o bilhete com você).
export const descartada = (c: Conserto, sk: Readonly<Record<string, number>>) => ((sk.investigacao || 0) >= 2 ? c.causas.findIndex(x => !x.certa) : -1)
// Com Fabricação N, os N primeiros passos já estão no lugar.
export const passosProntos = (c: Conserto, sk: Readonly<Record<string, number>>) => Math.min(c.passos.length - 1, sk.fabricacao || 0)

type R = { ok: true; o: Oficina; inv: Inventory; skills: SkillLog; msg: string } | { ok: false; motivo: string }

// Diagnosticar compra a peça da causa escolhida. Errar gasta o dinheiro da peça e deixa tentar de novo.
export function diagnosticar(o: Oficina, skills: SkillLog, inv: Inventory, cat: Catalog, c: Conserto, i: number): R {
  const a = andamentoDe(o, c.id)
  if (a.diagnostico !== undefined || o.entregues[c.id]) return { ok: false, motivo: 'já diagnosticado' }
  if (!c.causas[i] || a.erradas.includes(i)) return { ok: false, motivo: 'escolha outra causa' }
  if (count(inv, 'euro') < c.peca.preco) return { ok: false, motivo: `a peça custa ${c.peca.preco} € e você não tem; a Frau Sommer adianta, e desconta no pagamento` }
  const r = applyOp(inv, { id: opDe(o, c, `peca${i}`), kind: 'comprar', remove: { euro: c.peca.preco } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  if (!c.causas[i].certa) return { ok: true, o: com(o, c.id, { ...a, erradas: [...a.erradas, i] }), inv: r.inv, skills, msg: `Não era isso: a peça nova não resolveu (${c.peca.preco} € perdidos). Leia o bilhete de novo.` }
  const s2 = a.erradas.length === 0 ? praticarChave(skills, `oficina:${c.id}:diagnostico`, ['investigacao']) : skills
  return { ok: true, o: com(o, c.id, { ...a, diagnostico: i, feitos: 0 }), inv: r.inv, skills: s2, msg: 'Diagnóstico certo. Agora o conserto, na ordem.' }
}

// Adiantamento: sem dinheiro, a Frau Sommer paga a peça e desconta da entrega (nunca prende).
// O diagnóstico vale o mesmo que pago: a prática de Investigação conta se acertou de primeira.
export function diagnosticarFiado(o: Oficina, skills: SkillLog, c: Conserto, i: number): { o: Oficina; skills: SkillLog } | null {
  const a = andamentoDe(o, c.id)
  if (a.diagnostico !== undefined || !c.causas[i]?.certa) return null
  const s2 = a.erradas.length === 0 ? praticarChave(skills, `oficina:${c.id}:diagnostico`, ['investigacao']) : skills
  return { o: com(o, c.id, { ...a, diagnostico: i, feitos: 0, fiado: true }), skills: s2 }
}

// Colocar o próximo passo: certo avança; errado conta deslize (a Frau Sommer corrige, o pagamento cai).
export function passo(o: Oficina, skills: SkillLog, inv: Inventory, c: Conserto, idx: number, sk: Readonly<Record<string, number>>): R {
  const a = andamentoDe(o, c.id)
  if (a.diagnostico === undefined) return { ok: false, motivo: 'primeiro o diagnóstico' }
  const feitos = Math.max(a.feitos, passosProntos(c, sk))
  if (feitos >= c.passos.length) return { ok: false, motivo: 'conserto pronto' }
  if (idx !== feitos) return { ok: true, o: com(o, c.id, { ...a, feitos, deslizes: a.deslizes + 1 }), inv, skills, msg: 'A Frau Sommer segura sua mão: ainda não. Leia de novo a ordem.' }
  const n = feitos + 1
  const s2 = n === c.passos.length && a.deslizes === 0 ? praticarChave(skills, `oficina:${c.id}:montagem`, ['fabricacao']) : skills
  return { ok: true, o: com(o, c.id, { ...a, feitos: n }), inv, skills: s2, msg: n === c.passos.length ? 'Funciona!' : '' }
}

export const pagamento = (c: Conserto, a: Andamento) => Math.max(1, c.paga - PENALIDADE * a.deslizes - (a.fiado ? c.peca.preco : 0))

export function entregar(o: Oficina, skills: SkillLog, inv: Inventory, cat: Catalog, c: Conserto, dia: string): R {
  const a = andamentoDe(o, c.id)
  if (o.entregues[c.id]) return { ok: false, motivo: 'já entregue' }
  if (a.diagnostico === undefined || a.feitos < c.passos.length) return { ok: false, motivo: 'o conserto não está pronto' }
  const paga = pagamento(c, a)
  const r = applyOp(inv, { id: opDe(o, c, 'paga'), kind: 'obter', add: { euro: paga } }, cat)
  if (r.ok === false) return { ok: false, motivo: r.motivo }
  return { ok: true, o: { ...o, entregues: { ...o.entregues, [c.id]: { dia, paga } } }, inv: r.inv, skills, msg: `${c.cliente} paga ${paga} €.` }
}

export const oficinaItems: ItemDef[] = [
  { id: 'sk-werkzeugkasten', kind: 'objeto', nome: 'der Werkzeugkasten', glosa: 'caixa de ferramentas de relojoeiro (Fabricação +1)', origem: 'frau-sommer', usos: ['oficina'], raridade: 'comum', unico: true },
]

export function cleanOficina(x: unknown): Oficina {
  const v = x as Oficina | null
  if (!v || typeof v !== 'object') return emptyOficina()
  const andamento: Record<string, Andamento> = {}
  for (const [k, a] of Object.entries(v.andamento || {})) if (a && Array.isArray(a.erradas)) andamento[k] = { ...a, feitos: Number(a.feitos) || 0, deslizes: Number(a.deslizes) || 0 }
  const entregues: Record<string, { dia: string; paga: number }> = {}
  for (const [k, e] of Object.entries(v.entregues || {})) if (e && typeof e.dia === 'string') entregues[k] = { dia: e.dia, paga: Number(e.paga) || 0 }
  return { andamento, entregues, rodada: typeof v.rodada === 'number' ? v.rodada : 0 }
}
