import { DIRECAO, TEMPORADAS } from './direcao'
import { ajuda, restaurar, step, type Ctx } from '../quest'
import { WORLD_CATALOG } from '../stories'
import { applyOp } from '../items'
import { praticarChave, treinosDe } from '../skills'
import { lembrar } from '../bonds'
import { registrar } from '../provenance'
import { somarDias } from './contexto'
import { evidenciasDeTermos } from './pedagogia'
import { desfechoNarrado } from './narrador'
import type { Comando, Consequencia, Contexto, EstadoDiretor, FatoCanonico, GanchoPendente, Instancia, Recibo, Recursos, Registro, EstadoInstancia } from './types'

export const MAX_OFERTAS_DIA = DIRECAO.orcamento.novasPorDia
export const MAX_ABERTAS = DIRECAO.orcamento.abertas
export const vazio = (semente: string): EstadoDiretor => ({ v: 1, semente, visita: null, instancias: [] })
export const aberta = (i: Instancia) => i.estado === 'oferecida' || i.estado === 'aceita'
export const retomavel = (i: Instancia, dia: string) =>
  (i.estado === 'arquivada' || i.estado === 'abandonada') && (!i.venceRetomada || dia < i.venceRetomada)
export const totalAbertas = (w: EstadoDiretor) => w.instancias.filter(aberta).length
export const ofertasNoDia = (w: EstadoDiretor, dia: string) => w.instancias.filter(i => i.momento.dia === dia).length
export const opDiretor = (i: Instancia, chave: string) => `dir:${i.id}:${chave}`
export function ultimoDia(w: EstadoDiretor): string {
  let max = w.visita?.dia || ''
  for (const i of w.instancias) {
    if (i.momento.dia > max) max = i.momento.dia
    for (const h of i.historico) if (h.dia > max) max = h.dia
    for (const r of i.recibos) if (r.dia > max) max = r.dia
  }
  return max
}
const diaSeguro = (w: EstadoDiretor, dia: string) => {
  const max = ultimoDia(w)
  return max > dia ? max : dia
}
const atualizar = (w: EstadoDiretor, i: Instancia): EstadoDiretor => ({ ...w, instancias: w.instancias.map(x => x.id === i.id ? i : x) })
export const consequenciaDe = (i: Instancia, r: Recibo): Consequencia =>
  r.chave === 'final' ? i.desfechos[r.final!] : i[r.chave]
export const ultimaConsequencia = (i: Instancia) => {
  const r = i.recibos.at(-1)
  return r ? r.chave === 'final' ? desfechoNarrado(i, r.final!) : consequenciaDe(i, r) : null
}
const reciboId = (i: Instancia, r: Recibo) => opDiretor(i, r.chave)

/** A história persistida é a fonte dos fatos. Não guarda duas cópias (que poderiam divergir na sync).
 * A ordem é por dia e ID, e dentro da instância pela sequência de recibos. */
function recibos(w: EstadoDiretor) {
  return w.instancias.flatMap(i => i.recibos.map((r, index) => ({ i, r, index })))
    .sort((a, b) => a.r.dia.localeCompare(b.r.dia) || (a.r.ordem || 0) - (b.r.ordem || 0) || a.i.id.localeCompare(b.i.id) || a.index - b.index)
}
export function fatosDe(w: EstadoDiretor): Record<string, FatoCanonico> {
  const fatos: Record<string, FatoCanonico> = {}
  for (const { i, r } of recibos(w)) {
    const c = consequenciaDe(i, r)
    for (const f of [
      ...(c.fatos || []),
      ...(c.recompensa?.conhecimentos || []).map(id => ({ chave: `conhecimento:${id}`, valor: true })),
      ...(c.recompensa?.acessos || []).map(id => ({ chave: `acesso:${id}`, valor: true })),
      ...(c.memorias || []).map(m => ({ chave: `memoria:${m.npc}:${m.fato}`, valor: true })),
      { chave: `${reciboId(i, r)}:aconteceu`, valor: true },
      { chave: `${reciboId(i, r)}:pessoa`, valor: i.slots.pessoa.id },
    ]) fatos[f.chave] = { ...f, instancia: i.id, dia: r.dia }
  }
  for (const i of w.instancias) for (const h of i.historico) {
    if (h.marco !== 'passo' || !h.edge) continue
    const e = i.def.nos.flatMap(n => n.saidas).find(e => e.id === h.edge)
    if (e?.lembra) {
      const chave = `memoria:${e.lembra.npc}:${e.lembra.fato}`
      if (!fatos[chave] || fatos[chave].dia <= h.dia) fatos[chave] = { chave, valor: true, instancia: i.id, dia: h.dia }
    }
  }
  return fatos
}
export function contextoComEstado(c: Contexto, w: EstadoDiretor): Contexto {
  return {
    ...c, fatos: { ...c.fatos, ...fatosDe(w) },
    encontros: [...new Set([...c.encontros, ...w.instancias.filter(i => i.recibos.some(r => r.chave === 'final')).map(i => i.familia)])],
  }
}
export function ganchosPendentes(w: EstadoDiretor): GanchoPendente[] {
  const usados = new Set(w.instancias.map(i => i.ganchoDe).filter(Boolean))
  return recibos(w).flatMap(({ i, r }) => {
    const g = consequenciaDe(i, r).gancho
    const id = reciboId(i, r)
    return g && !usados.has(id) ? [{ ...g, id, instancia: i.id, prontoEm: somarDias(r.dia, g.esperaDias),
      ...(g.esperaDiasJogados === undefined ? {} : { prontoNoDiaJogado: r.diaJogado + g.esperaDiasJogados }) }] : []
  }).sort((a, b) => a.prontoEm.localeCompare(b.prontoEm) || a.id.localeCompare(b.id))
}

const ordemRecibo = (w: EstadoDiretor) => w.instancias.reduce((n, i) => i.recibos.reduce((m, r) => Math.max(m, r.ordem || 0), n), 0) + 1

function registrarMarco(i: Instancia, marco: Registro, recibo?: Recibo): Instancia {
  return { ...i, estado: marco.estado, historico: [...i.historico, marco],
    recibos: recibo && !i.recibos.some(r => r.chave === recibo.chave) ? [...i.recibos, recibo] : i.recibos }
}

export type Resultado = { ok: true; estado: EstadoDiretor } | { ok: false; estado: EstadoDiretor; motivo: string }
const falha = (w: EstadoDiretor, motivo: string): Resultado => ({ ok: false, estado: w, motivo })
const sucesso = (w: EstadoDiretor, i: Instancia): Resultado => ({ ok: true, estado: atualizar(w, i) })

export function impedimento(w: EstadoDiretor, i: Instancia, comando: Comando, dia: string): string | null {
  dia = diaSeguro(w, dia)
  const atual = i.estado
  if (comando === 'aceitar') return atual !== 'oferecida' ? 'Esta aventura não está em oferta.' : dia >= i.venceOferta ? 'A situação mudou; veja o Diário atualizado.' : null
  if (comando === 'recusar') return atual !== 'oferecida' ? 'Só se recusa uma oferta.' : dia >= i.venceOferta ? 'A situação mudou; veja o Diário atualizado.' : null
  if (comando === 'arquivar') return !aberta(i) ? 'Só se arquiva uma oferta ou aventura em andamento.' : null
  if (comando === 'abandonar') return !['aceita', 'arquivada'].includes(atual) ? 'Não há aventura em andamento para abandonar.' : null
  if (comando === 'retomar') {
    if (!retomavel(i, dia)) return 'Esta situação já não pode ser retomada.'
    if (totalAbertas(w) >= MAX_ABERTAS) return `Há ${MAX_ABERTAS} aventuras abertas. Arquive uma primeiro, se quiser retomar esta.`
    if (w.instancias.some(x => x.id !== i.id && aberta(x) && x.familia === i.familia && x.slots.pessoa.id === i.slots.pessoa.id)) return 'Esta pessoa já tem outra situação aberta. Termine ou arquive a outra primeiro.'
    return null
  }
  return 'Comando desconhecido.'
}

export function transicao(w: EstadoDiretor, id: string, comando: Comando, dia: string, diaJogado: number): Resultado {
  const i = w.instancias.find(x => x.id === id)
  if (!i) return falha(w, 'Aventura não encontrada.')
  dia = diaSeguro(w, dia)
  const why = impedimento(w, i, comando, dia)
  if (why) return falha(w, why)
  const estados: Record<Comando, EstadoInstancia> = { aceitar: 'aceita', recusar: 'recusada', arquivar: 'arquivada', retomar: 'aceita', abandonar: 'abandonada' }
  const chave = comando === 'recusar' ? 'recusa' : comando === 'abandonar' ? 'abandono' : undefined
  const texto = chave ? i[chave].texto : undefined
  return sucesso(w, registrarMarco(i, { dia, marco: comando, estado: estados[comando], texto }, chave ? { chave, dia, diaJogado, ordem: ordemRecibo(w) } : undefined))
}

/** Não realiza a passagem silenciosamente se o jogador deixou a aventura aberta numa tela antiga.
 * O estado e o nó esperado fazem parte do comando (duplo clique, Voltar, sincronização). */
export function jogar(w: EstadoDiretor, id: string, no: string, edge: string, dia: string, t: number, recursos: Recursos, ctx: Ctx,
  extra?: { tentativas: number; unidades: string[] }): Resultado {
  const i = w.instancias.find(x => x.id === id)
  if (!i || i.estado !== 'aceita' || i.run.no !== no) return falha(w, 'Esta ação não está mais disponível.')
  return passoComRecursos(w, i, edge, diaSeguro(w, dia), recursos.bonds.dia, t, ctx, recursos.inv, extra)
}

function passoComRecursos(w: EstadoDiretor, i: Instancia, edge: string, dia: string, diaJogado: number, t: number, ctx: Ctx,
  inv: Recursos['inv'], extra?: { tentativas: number; unidades: string[] }): Resultado {
  const r = step(i.def, WORLD_CATALOG, i.run, inv, edge, ctx)
  if (r.ok === false) return falha(w, r.motivo)
  const e = r.evidencia
  if (e && (!Number.isSafeInteger(t) || t < 1e12)) return falha(w, 'Data da evidência inválida.')
  const line = e && i.falas.find(l => l.id === e.edge.replace(/-ajuda$/, ''))
  const unidadesDeclaradas = line ? [...line.nivel.A0.ensina, ...line.nivel.B1.ensina] : []
  const unidades = [...new Set((Array.isArray(extra?.unidades) ? extra.unidades : []).filter(u => unidadesDeclaradas.includes(u)))]
  const tentativas = Number.isSafeInteger(extra?.tentativas) ? Math.max(1, extra!.tentativas) : 1
  const eid = e && opDiretor(i, 'evidencia:' + e.edge.replace(/-ajuda$/, ''))
  const turno = e && {
    id: eid!, t, evidencia: { ...e, tipo: tentativas > 1 ? 'assistida' as const : e.tipo },
    tentativas, unidades,
  }
  const novos = turno && !i.evidencias.some(ant => ant.id === turno.id) ? [turno, ...evidenciasDeTermos(i, turno)].filter(x => !i.evidencias.some(ant => ant.id === x.id)) : []
  const evs = novos.length ? [...i.evidencias, ...novos] : i.evidencias
  const fim = r.run.terminada ? i.desfechos[r.run.no] : null
  return sucesso(w, registrarMarco({ ...i, run: r.run, evidencias: evs }, {
    dia, diaJogado, marco: 'passo', edge, estado: fim?.estado || 'aceita', texto: fim?.texto,
  }, fim ? { chave: 'final', final: r.run.no, dia, diaJogado, ordem: ordemRecibo(w) } : undefined))
}

export function pedirAjuda(w: EstadoDiretor, id: string): { estado: EstadoDiretor; nivel: number; texto: string } | null {
  const i = w.instancias.find(x => x.id === id && x.estado === 'aceita')
  if (!i) return null
  const h = ajuda(i.def, i.run)
  return { estado: atualizar(w, { ...i, run: h.run }), nivel: h.nivel, texto: h.texto }
}
export function voltarCheckpoint(w: EstadoDiretor, id: string, dia: string): Resultado {
  const i = w.instancias.find(x => x.id === id && x.estado === 'aceita')
  if (!i) return falha(w, 'Aventura não está em andamento.')
  return sucesso(w, registrarMarco({ ...i, run: restaurar(i.run) }, { dia: diaSeguro(w, dia), marco: 'restaurar', estado: 'aceita' }))
}

/** Evolui só o que realmente existia. Não gera 30 dias de ofertas, não desconta recursos,
 * não vence nenhuma aventura aceita (e uma arquivada sem prazo permanece retomável). */
export function simular(w: EstadoDiretor, c: Contexto, diaJogado: number): EstadoDiretor {
  const maxDia = ultimoDia(w)
  if (maxDia && c.dia < maxDia) return w
  let proximas = w.instancias
  const novidades: string[] = []
  for (const i of w.instancias) {
    if ((i.estado === 'oferecida' && (c.dia >= i.venceOferta || (TEMPORADAS[i.familia] && !c.eventos.includes(TEMPORADAS[i.familia])))) ||
      (['arquivada', 'abandonada'].includes(i.estado) && i.venceRetomada && c.dia >= i.venceRetomada)) {
      if (i.duracao === 'sazonal' && i.estado === 'oferecida') {
        // A temporada deixa uma lembrança jogável, não um prazo perdido. O marco
        // de arquivo já é compreendido pelos saves anteriores.
        const reprise = registrarMarco(i, { dia: c.dia, marco: 'arquivar', estado: 'arquivada' })
        proximas = proximas.map(x => x.id === i.id ? reprise : x)
        novidades.push(i.expiracao.texto)
        continue
      }
      const prazo = i.estado === 'oferecida' ? i.venceOferta : i.venceRetomada!
      const ultimo = i.historico.at(-1)?.dia || i.momento.dia
      const dataResolucao = prazo < ultimo ? ultimo : prazo
      const resolvida = registrarMarco(i, { dia: dataResolucao, marco: 'expiracao', estado: 'falhou', texto: i.expiracao.texto },
        { chave: 'expiracao', dia: dataResolucao, diaJogado: w.visita?.diaJogado ?? diaJogado, ordem: ordemRecibo({ ...w, instancias: proximas }) })
      proximas = proximas.map(x => x.id === i.id ? resolvida : x)
      novidades.push(i.expiracao.texto)
    }
  }
  const visitou = w.visita
  const diaNovo = !visitou || visitou.dia !== c.dia
  // Também entre duas visitas no mesmo dia: não gera oferta nova além do teto, mas a cidade
  // continua tendo rotina. Registra uma mudança por pessoa, não uma fila de horas ausentes.
  const lugaresMudaram = !!visitou && Object.entries(c.paradeiros).some(([id, lugar]) => visitou.paradeiros[id] !== lugar)
  if (visitou && (diaNovo || lugaresMudaram || visitou.diaJogado !== diaJogado)) {
    // Antes da rotina: o que aconteceu sem você e os fios maduros têm prioridade
    // na pequena coluna de notícias. Recibo datado do dia em que a oferta mudou.
    for (const g of ganchosPendentes({ ...w, instancias: proximas })) if (g.prontoEm <= c.dia &&
      (g.prontoNoDiaJogado ?? 0) <= diaJogado &&
      (g.prontoEm > visitou.dia || (g.prontoNoDiaJogado ?? 0) > (visitou.diaJogado ?? 0) ||
        w.instancias.find(i => i.id === g.instancia)?.estado !== proximas.find(i => i.id === g.instancia)?.estado)) novidades.push(g.texto)
    for (const i of proximas.filter(x => aberta(x) || retomavel(x, c.dia))) {
      const p = i.slots.pessoa
      const ant = visitou.paradeiros[p.id], atual = c.paradeiros[p.id]
      if (ant && atual && ant !== atual) novidades.push(`${p.nome} mudou de lugar desde sua última visita. Consulte o paradeiro de hoje na aventura.`)
    }

  }
  const mudou = diaNovo || lugaresMudaram || novidades.length || visitou?.diaJogado !== diaJogado
  const visita = mudou ? { dia: c.dia, diaJogado, paradeiros: { ...c.paradeiros }, novidades: [...new Set([...novidades, ...(diaNovo ? [] : visitou?.novidades || [])])].slice(0, 5) } : visitou
  return proximas === w.instancias && visita === w.visita ? w : { ...w, instancias: proximas, visita }
}

// ---- Execução/reexecução de recibos. Toda função é pura; o adaptador grava primeiro o recibo.
// A bolsa tem um único id de prêmio por instância. Skills usam as mesmas chaves estáveis.
// Memórias são limitadas no bonds.ts; reexecuta só as que ainda não foram integradas.

export function reconciliar(w: EstadoDiretor, recursos: Recursos): Recursos {
  let { inv, skills, bonds, prov } = recursos
  const mem = (npc: string, fato: string, diaJogado: number) => {
    const anterior = bonds.dia
    const datado = { ...bonds, dia: diaJogado }
    const atualizado = lembrar(datado, npc, fato)
    if (atualizado !== datado) bonds = { ...atualizado, dia: anterior }
  }
  for (const i of w.instancias) for (const r of i.historico) {
    if (r.marco !== 'passo' || !r.edge) continue
    const e = i.def.nos.flatMap(n => n.saidas).find(x => x.id === r.edge)
    if (!e) continue
    skills = praticarChave(skills, opDiretor(i, 'passo:' + e.id.replace(/-ajuda$/, '')), treinosDe(e))
    if (e.lembra && !r.integrado) mem(e.lembra.npc, e.lembra.fato, r.diaJogado ?? bonds.dia)
  }
  for (const { i, r } of recibos(w)) {
    const c = consequenciaDe(i, r)
    const reward = c.recompensa
    if (reward?.itens && Object.keys(reward.itens).length) {
      const p = applyOp(inv, { id: opDiretor(i, 'recompensa'), kind: 'obter', add: reward.itens }, WORLD_CATALOG)
      if (!p.ok) throw new Error('Recibo inválido no catálogo: ' + opDiretor(i, 'recompensa'))
      prov = registrar(prov, { items: {}, ops: [] }, { items: reward.itens, ops: [] }, WORLD_CATALOG, { quando: r.dia, lugar: i.slots.lugar.nome, regiao: i.def.casa, quest: i.id, titulo: i.def.titulo, com: i.slots.pessoa.id })
      inv = p.inv
    }
    if (reward?.skills) skills = praticarChave(skills, opDiretor(i, 'recompensa'), reward.skills)
    if (!r.integrado) {
      // Inclui recusa/falha/abandono: todos são lembrados sem punição (mesmo sem fala autoral).
      // Uma oferta que se resolveu sem encontro não ocupa a memória do jogador/NPC.
      if (r.chave !== 'expiracao') mem(i.slots.pessoa.id, opDiretor(i, r.chave === 'final' ? i.desfechos[r.final!].estado : r.chave), r.diaJogado)
      for (const m of c.memorias || []) mem(m.npc, m.fato, r.diaJogado)
    }
  }
  return { inv, skills, bonds, prov }
}

/** Só depois de persistir bolsa/skills/memórias e enfileirar eventos no W01. */
export function confirmarIntegracao(w: EstadoDiretor, evidencias: ReadonlySet<string>): EstadoDiretor {
  let mudou = false
  const instancias = w.instancias.map(i => {
    if (i.recibos.every(r => r.integrado) && i.historico.every(r => r.marco !== 'passo' || r.integrado) &&
      i.evidencias.every(e => e.integrada || !evidencias.has(e.id))) return i
    mudou = true
    return { ...i, recibos: i.recibos.map(r => ({ ...r, integrado: true })),
      historico: i.historico.map(r => r.marco === 'passo' ? { ...r, integrado: true } : r),
      evidencias: i.evidencias.map(e => evidencias.has(e.id) ? { ...e, integrada: true } : e) }
  })
  return mudou ? { ...w, instancias } : w
}
