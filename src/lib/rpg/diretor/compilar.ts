import { FIOS } from './direcao'
import { validate } from '../validate'
import { start, step, type QuestDef, type Edge, type Run, type Ctx } from '../quest'
import { WORLD_CATALOG, WORLD_NPCS, type Story } from '../stories'
import { unitById } from '../curriculum'
import { SKILLS } from '../skills'
import { somarDias } from './contexto'
import { falaNarrada, desfechoNarrado } from './narrador'
import type { Contexto, Familia, GanchoPendente, Instancia, Slots, Consequencia } from './types'

export const chaveSegura = (s: unknown): s is string => typeof s === 'string' && /^[a-zA-Z0-9_:-]{1,180}$/.test(s) && !['__proto__', 'constructor', 'prototype'].includes(s)
export const texto = (s: unknown): s is string => typeof s === 'string' && s.trim().length > 0
export const strings = (s: unknown): s is string[] => Array.isArray(s) && s.every(texto)
const inteiro = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) > 0
const skill = (id: string) => SKILLS.some(s => s.id === id)
const npcExiste = (id: string) => Object.hasOwn(WORLD_NPCS, id)
const objeto = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const valorFato = (x: unknown) => typeof x === 'string' || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x))

export function consequenciaValida(c: Consequencia, podePagar: boolean): boolean {
  if (!c || !texto(c.texto)) return false
  if (c.fatos && (!Array.isArray(c.fatos) || c.fatos.some(f => !f || !chaveSegura(f.chave) || !valorFato(f.valor)))) return false
  if (c.memorias && (!Array.isArray(c.memorias) || c.memorias.some(m => !m || !npcExiste(m.npc) || !chaveSegura(m.fato)))) return false
  const g = c.gancho
  if (g && (!chaveSegura(g.familia) || !inteiro(g.esperaDias) || g.esperaDias > 366 || !texto(g.texto) ||
    (g.esperaDiasJogados !== undefined && (!inteiro(g.esperaDiasJogados) || g.esperaDiasJogados > 366)) ||
    [g.pessoa, g.incidente, g.lugar, g.objeto].some(s => s !== undefined && !chaveSegura(s)))) return false
  const r = c.recompensa
  if (r) {
    if (!podePagar || !objeto(r)) return false
    if (r.itens && (!objeto(r.itens) || Object.entries(r.itens).some(([id, n]) => !WORLD_CATALOG.has(id) || !inteiro(n) || n > 1000))) return false
    if (r.skills && (!strings(r.skills) || !r.skills.every(skill))) return false
    if ([r.conhecimentos, r.acessos].some(a => a && (!Array.isArray(a) || !a.every(chaveSegura)))) return false
  }
  return true
}

function comAjuda(e: Edge): Edge[] {
  return e.desafio ? [e, { ...e, id: e.id + '-ajuda', assistida: true, texto: e.texto + ' (com ajuda)' }] : [e]
}

/** Validação de fronteira também para snapshots lidos do save. O grafo é só navegação/linguagem;
 * nenhum Edge pode alterar patrimônio. Todo prêmio sai pelo recibo dir:<instância>:recompensa. */
export function validarSnapshot(i: Instancia): boolean {
  try {
    const d = i.def
    if (!d || d.id !== i.id || d.version !== i.versao || !texto(d.titulo) || !chaveSegura(d.casa) ||
      !chaveSegura(d.inicio) || !strings(d.fins) || !Array.isArray(d.nos) || d.nos.length > 40 || d.colecoes || d.fins.includes(d.inicio)) return false
    if (!i.origem || !strings(i.origem.padroes) || !strings(i.origem.fatos) ||
      !strings(i.objetivos) || !i.objetivos.length || !strings(i.alternativas) || new Set(i.alternativas).size < 2 ||
      !objeto(i.desfechos) || !Array.isArray(i.falas)) return false
    if (Object.keys(i.desfechos).length !== d.fins.length || new Set(d.fins).size !== d.fins.length) return false
    for (const f of d.fins) {
      const c = i.desfechos[f]
      if (!c || !['concluida', 'falhou'].includes(c.estado) || !consequenciaValida(c, c.estado === 'concluida')) return false
    }
    if (!d.fins.some(f => i.desfechos[f].estado === 'falhou' && (i.desfechos[f].gancho || i.desfechos[f].fatos?.length))) return false
    if (!i.alternativas.every(f => i.desfechos[f]?.estado === 'concluida')) return false
    if (![i.recusa, i.abandono, i.expiracao].every(c => consequenciaValida(c, false))) return false
    const linhas = new Map(i.falas.map(l => [l.id, l]))
    if (linhas.size !== i.falas.length) return false
    const used = new Set<string>()
    for (const n of d.nos) {
      if (!chaveSegura(n.id) || !texto(n.lugar) || !texto(n.objetivo) || !chaveSegura(n.regiao) || !Array.isArray(n.saidas) ||
        n.saidas.length > 40 || (d.fins.includes(n.id) && n.saidas.length)) return false
      for (const e of n.saidas) {
        if (!chaveSegura(e.id) || !texto(e.texto) || !chaveSegura(e.para) || e.dar || e.tomar || e.montar || e.op ||
          !['perguntar','ouvir','ler','examinar','pegar','trocar','comprar','entregar','combinar','viajar','anotar','trabalhar'].includes(e.acao) ||
          ['trocar','comprar'].includes(e.acao) || (e.npc && !npcExiste(e.npc)) ||
          (e.lembra && (!npcExiste(e.lembra.npc) || !chaveSegura(e.lembra.fato))) ||
          (e.treina && (!strings(e.treina) || !e.treina.every(skill))) ||
          (e.skill && (!skill(e.skill.id) || !inteiro(e.skill.nivel))) ||
          (e.requer && (!objeto(e.requer) || Object.entries(e.requer).some(([id, q]) => !WORLD_CATALOG.has(id) || !inteiro(q)))) ||
          [e.flags, e.sem, e.marca].some(a => a && (!Array.isArray(a) || !a.every(chaveSegura)))) return false
        if (e.desafio) {
          const id = e.id.replace(/-ajuda$/, '')
          const l = linhas.get(id)
          if (!l || l.lingua !== i.lingua || l.lingua !== e.desafio.lingua || l.modalidade !== e.desafio.modalidade ||
            !['ler', 'ouvir', 'falar', 'escrever'].includes(l.modalidade) || (l.npc && !npcExiste(l.npc))) return false
          if (e.id.endsWith('-ajuda') !== !!e.assistida || !n.saidas.some(x => x.id === (e.assistida ? id : id + '-ajuda') && x.para === e.para)) return false
          used.add(id)
        } else if (e.assistida) return false
      }
    }
    if (used.size !== linhas.size) return false
    for (const l of i.falas) for (const v of [l.nivel.A0, l.nivel.B1]) {
      if (!texto(v.fala) || !texto(v.glosa) || !texto(v.pergunta) || !strings(v.opcoes) || v.opcoes.length < 2 ||
        !strings(v.porque) || v.porque.length !== v.opcoes.length || !Number.isInteger(v.certa) || v.certa < 0 || v.certa >= v.opcoes.length ||
        !strings(v.ensina) || v.ensina.some(u => unitById(u)?.lingua !== l.lingua) ||
        (v.opcoesGlosa && (!strings(v.opcoesGlosa) || v.opcoesGlosa.length !== v.opcoes.length))) return false
    }
    if (!validate(d, WORLD_CATALOG).ok) return false
    // O validador prova ausência de softlock. Além disso, não basta declarar duas alternativas
    // no papel: todos os finais precisam ser alcançáveis com as condições opcionais abertas.
    const all = d.nos.flatMap(n => n.saidas)
    const ctx: Ctx = {
      skills: Object.fromEntries(all.filter(e => e.skill).map(e => [e.skill!.id, 99])),
      eventos: all.map(e => e.evento).filter(Boolean), companheiros: all.map(e => e.com).filter(Boolean),
    }
    const itens: Record<string, number> = {}
    for (const e of all) for (const [id, q] of Object.entries(e.requer || {})) itens[id] = Math.max(itens[id] || 0, q)
    const inv = { items: itens, ops: [] }
    const fila: Run[] = [start(d)], vistos = new Set<string>(), finais = new Set<string>()
    for (let pos = 0; pos < fila.length; pos++) {
      const run = fila[pos]
      const chave = JSON.stringify([run.no, [...run.flags].sort()])
      if (vistos.has(chave)) continue
      if (vistos.size >= 20_000) return false
      vistos.add(chave)
      if (run.terminada) { finais.add(run.no); continue }
      for (const e of d.nos.find(n => n.id === run.no)!.saidas) {
        const r = step(d, WORLD_CATALOG, run, inv, e.id, ctx)
        if (r.ok) fila.push(r.run)
      }
    }
    return d.fins.every(f => finais.has(f))
  } catch { return false }
}

export function compilar(f: Familia, s: Slots, c: Contexto, id: string, semente: number, gancho?: GanchoPendente): Instancia | null {
  try {
    const r = f.compor(s, { ...c, geracao: { semente, instancia: id } }, gancho)
    if (!r || !chaveSegura(f.id) || !inteiro(f.versao) || !texto(r.resumo) || !inteiro(f.minutos)) return null
    const def: QuestDef = {
      id, version: f.versao, titulo: r.titulo, casa: f.regiao, inicio: r.inicio, fins: Object.keys(r.desfechos),
      nos: r.nos.map(n => ({ ...n, saidas: n.saidas.flatMap(comAjuda) })),
    }
    const i: Instancia = {
      id, familia: f.id, versao: f.versao, semente, lingua: f.lingua, natureza: f.natureza,
      tom: s.incidente.tom || f.tom, modalidade: s.incidente.modalidade || f.modalidade,
      intensidade: s.incidente.intensidade || f.intensidade, duracao: f.duracao, minutos: f.minutos,
      origem: r.origem ?? f.origem, slots: s,
      momento: { dia: c.dia, hora: c.hora, nivel: c.nivel, eventos: [...c.eventos], paradeiro: c.paradeiros[s.pessoa.id] },
      venceOferta: somarDias(c.dia, Math.max(1, f.ofertaDias || 1)),
      venceRetomada: f.retomadaDias === undefined ? undefined : somarDias(c.dia, Math.max(1, f.retomadaDias)),
      ganchoDe: gancho?.id, estado: 'oferecida',
      resumo: r.resumo, texto: 'bolso',
      // Não enviar toda a história do jogador. Só chaves relacionadas à combinação
      // resolvida e aos requisitos; o resumo autoral já incorpora a continuidade.
      memoriaNarrativa: [
        ...(gancho ? [{ chave: 'gancho-anterior', valor: gancho.texto.slice(0, 300) }] : []),
        ...Object.values(c.fatos).filter(x =>
          FIOS.some(fio => fio.para === f.id && fio.fato === x.chave) ||
          [f.id, s.pessoa.id, s.objeto.id, s.lugar.id].some(k => x.chave.split(':').includes(k)) ||
          [f.requer, s.incidente.requer, s.pessoa.requer, s.objeto.requer, s.lugar.requer].some(req => req?.fatos?.some(y => y.chave === x.chave)))
          .sort((a, b) => b.dia.localeCompare(a.dia) || a.chave.localeCompare(b.chave))
          .map(({ chave, valor }) => ({ chave, valor: typeof valor === 'string' ? valor.slice(0, 300) : valor })),
      ].slice(0, 12),
      objetivos: r.objetivos, alternativas: r.alternativas, def, falas: r.falas,
      desfechos: r.desfechos, recusa: r.recusa, abandono: r.abandono, expiracao: r.expiracao,
      run: start(def), historico: [{ dia: c.dia, marco: 'oferta', estado: 'oferecida' }], recibos: [], evidencias: [],
    }
    // Snapshot isolado do autor e do contexto, limitado para o documento do Artifact.
    const snapshot = JSON.stringify(i)
    if (new TextEncoder().encode(snapshot).length > 100_000 || !npcExiste(s.pessoa.id) || !validarSnapshot(i)) return null
    return JSON.parse(snapshot) as Instancia
  } catch { return null }
}

export function historiaDe(i: Instancia): Story {
  return {
    id: i.id, def: i.def, lineFor: id => {
      const l = i.falas.find(l => l.id === id.replace(/-ajuda$/, ''))
      return l && falaNarrada(i, l)
    },
    fim: i.desfechos[i.run.no] ? desfechoNarrado(i, i.run.no).texto : i.resumo,
  }
}
