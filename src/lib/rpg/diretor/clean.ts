// Fronteira do save: snapshots validados de novo, histórico reexecutado sem efeitos.
// Nunca confia em run.terminada nem em valores de recompensas avulsos vindos do disco.
import { start, step, restaurar, type Ctx } from '../quest'
import { WORLD_CATALOG, WORLD_NPCS } from '../stories'
import { unitById } from '../curriculum'
import { chaveSegura, strings, texto, validarSnapshot } from './compilar'
import { dataValida } from './contexto'
import { opDiretor } from './estado'
import { cleanPedagogia, evidenciasDeTermos } from './pedagogia'
import { aplicarNarrativa, bolso } from './narrador'
import type { EstadoDiretor, EstadoInstancia, EvidenciaPendente, Instancia, Recibo, Registro, Visita } from './types'

const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
const n = (x: unknown): x is number => Number.isSafeInteger(x) && Number(x) >= 0
const estados: EstadoInstancia[] = ['oferecida', 'aceita', 'recusada', 'arquivada', 'abandonada', 'concluida', 'falhou']
const idInstancia = (s: unknown): s is string => typeof s === 'string' && /^dir-[a-z0-9]+-\d{4}-\d{2}-\d{2}-[01]$/.test(s)

export function cleanVisita(x: unknown): Visita | null {
  if (!obj(x) || !dataValida(x.dia)) return null
  return { dia: x.dia, ...(n(x.diaJogado) ? { diaJogado: x.diaJogado } : {}), paradeiros: Object.fromEntries(Object.entries(obj(x.paradeiros) ? x.paradeiros : {}).filter(([k, v]) => chaveSegura(k) && chaveSegura(v))) as Record<string, string>,
    novidades: Array.isArray(x.novidades) ? x.novidades.filter(texto).slice(0, 5) : [] }
}

export interface MetaDiretor { v: 1; semente: string; visita: Visita | null; meses: string[] }
export function cleanMeta(x: unknown, semente: string): MetaDiretor {
  const v = obj(x) ? x : {}
  return { v: 1, semente: typeof v.semente === 'string' && v.semente.length > 0 && v.semente.length <= 180 ? v.semente : semente,
    visita: cleanVisita(v.visita),
    meses: Array.isArray(v.meses) ? [...new Set<string>(v.meses.filter((m): m is string => typeof m === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(m)))].sort() : [] }
}

/** Reconstroi o percurso sem gastar nada. Exigências contextuais já foram verificadas em cada
 * comando original; na leitura, avalia-se somente a consistência estrutural do histórico. */
function reconstruir(i: Instancia): { run: Instancia['run']; historico: Registro[]; recibos: Recibo[]; evidencias: EvidenciaPendente[]; estado: EstadoInstancia } | null {
  const raw = i.historico
  if (!Array.isArray(raw) || !raw.length || raw[0]?.marco !== 'oferta' || raw[0].dia !== i.momento.dia || !Array.isArray(i.recibos)) return null
  let estado: EstadoInstancia = 'oferecida'
  let run = start(i.def)
  const hist: Registro[] = [{ dia: i.momento.dia, marco: 'oferta', estado }]
  const recibos: Recibo[] = [], evidencias: EvidenciaPendente[] = []
  const all = i.def.nos.flatMap(n => n.saidas)
  const ctx: Ctx = { eventos: all.map(e => e.evento).filter(Boolean), companheiros: all.map(e => e.com).filter(Boolean), skills: Object.fromEntries(all.filter(e => e.skill).map(e => [e.skill!.id, 99])) }
  const saveRecibo = (chave: Recibo['chave'], dia: string, final?: string) => {
    if (recibos.some(r => r.chave === chave)) return
    const r = i.recibos.find(r => r?.chave === chave && r.dia === dia && r.final === final)
    if (!r || !n(r.diaJogado) || !n(r.ordem)) throw new Error('recibo inconsistente')
    recibos.push({ chave, dia, diaJogado: r.diaJogado, ordem: r.ordem, final, integrado: r.integrado === true })
  }
  let diaAtual = i.momento.dia
  for (const h of raw.slice(1)) {
    if (!obj(h) || !dataValida(h.dia) || h.dia < diaAtual || !estados.includes(h.estado)) return null
    diaAtual = h.dia
    const antes = estado
    let texto: string | undefined
    switch (h.marco) {
      case 'aceitar':
        if (antes !== 'oferecida' || h.dia >= i.venceOferta) return null
        estado = 'aceita'; break
      case 'recusar':
        if (antes !== 'oferecida' || h.dia >= i.venceOferta) return null
        estado = 'recusada'; saveRecibo('recusa', h.dia); texto = i.recusa.texto; break
      case 'arquivar':
        if (antes !== 'oferecida' && antes !== 'aceita') return null
        estado = 'arquivada'; break
      case 'retomar':
        if (antes !== 'arquivada' && antes !== 'abandonada' || (i.venceRetomada && h.dia >= i.venceRetomada)) return null
        estado = 'aceita'; break
      case 'abandonar':
        if (antes !== 'aceita' && antes !== 'arquivada') return null
        estado = 'abandonada'; saveRecibo('abandono', h.dia); texto = i.abandono.texto; break
      case 'expiracao':
        if (!(antes === 'oferecida' && h.dia >= i.venceOferta || ['arquivada', 'abandonada'].includes(antes) && i.venceRetomada && h.dia >= i.venceRetomada)) return null
        estado = 'falhou'; saveRecibo('expiracao', h.dia); texto = i.expiracao.texto; break
      case 'restaurar':
        if (antes !== 'aceita') return null
        run = restaurar(run); break
      case 'passo': {
        if (antes !== 'aceita' || !chaveSegura(h.edge)) return null
        const e = i.def.nos.find(no => no.id === run.no)?.saidas.find(e => e.id === h.edge)
        if (!e) return null
        const r = step(i.def, WORLD_CATALOG, run, { items: e.requer || {}, ops: [] }, e.id, ctx)
        if (!r.ok) return null
        run = r.run
        if (r.evidencia) {
          const id = opDiretor(i, 'evidencia:' + e.id.replace(/-ajuda$/, ''))
          const ev = Array.isArray(i.evidencias) && i.evidencias.find(x => x?.id === id && x.evidencia?.edge === e.id)
          if (ev && n(ev.t) && ev.t >= 1e12 && n(ev.tentativas) && !evidencias.some(x => x.id === id)) {
            const turno: EvidenciaPendente = { id, t: ev.t, evidencia: { ...r.evidencia, tipo: ev.evidencia.tipo === 'assistida' || ev.tentativas > 1 || e.assistida ? 'assistida' : 'independente' },
              tentativas: ev.tentativas, unidades: Array.isArray(ev.unidades) ? [...new Set(ev.unidades.filter(u => typeof u === 'string' &&
                unitById(u)?.lingua === i.lingua && i.falas.some(l => l.id === e.id.replace(/-ajuda$/, '') && (l.nivel.A0.ensina.includes(u) || l.nivel.B1.ensina.includes(u)))))] : [], integrada: ev.integrada === true }
            evidencias.push(turno)
            for (const te of evidenciasDeTermos(i, turno)) {
              if (evidencias.some(x => x.id === te.id)) continue
              const salva = i.evidencias.find(x => x?.id === te.id && x.evidencia?.edge === e.id && x.t === te.t)
              // A identidade e a modalidade são derivadas do turno; o save só confirma integração.
              if (salva) evidencias.push({ ...te, integrada: salva.integrada === true })
            }
          }
        }
        if (run.terminada) { estado = i.desfechos[run.no].estado; saveRecibo('final', h.dia, run.no); texto = i.desfechos[run.no].texto }
        break
      }
      default: return null
    }
    hist.push({ dia: h.dia, marco: h.marco, estado, edge: h.marco === 'passo' ? h.edge : undefined, texto, diaJogado: n(h.diaJogado) ? h.diaJogado : 0, integrado: h.integrado === true })
  }
  const ajuda = obj(i.run?.ajuda) ? Object.fromEntries(Object.entries(i.run.ajuda).filter(([k, v]) => i.def.nos.some(n => n.id === k) && n(v) && v <= 5)) : {}
  return { run: { ...run, ajuda, evidencias: evidencias.filter(ev => !ev.termo).map(ev => ev.evidencia) }, historico: hist, recibos, evidencias, estado }
}

export function cleanInstancia(x: unknown): Instancia | null {
  try {
    if (!obj(x)) return null
    const i = x as unknown as Instancia
    if (!idInstancia(i.id) || !chaveSegura(i.familia) || !n(i.versao) || i.versao < 1 || !n(i.semente) || !chaveSegura(i.lingua) ||
      !['ajuda','misterio','encontro'].includes(i.natureza) ||
      !['cotidiano','afeto','humor','misterio','descoberta','dilema','ciencia','cultura','nostalgia'].includes(i.tom) ||
      !['conversa','audio','observacao','investigacao','busca','negociacao','producao'].includes(i.modalidade) ||
      ![1, 2, 3].includes(i.intensidade) || !['curta','capitulos','sazonal'].includes(i.duracao) || !n(i.minutos) || !texto(i.resumo) ||
      !i.origem || !strings(i.origem.padroes) || !strings(i.origem.fatos) ||
      !i.momento || !dataValida(i.momento.dia) || !i.id.includes(i.momento.dia) || !n(i.momento.hora) || i.momento.hora > 23 ||
      !strings(i.momento.eventos) || !['A0','B1'].includes(i.momento.nivel) || !dataValida(i.venceOferta) || i.venceOferta <= i.momento.dia ||
      (i.venceRetomada && (!dataValida(i.venceRetomada) || i.venceRetomada <= i.momento.dia)) || (i.ganchoDe && !chaveSegura(i.ganchoDe))) return null
    const s = i.slots
    const textoSlot = (v: unknown, max = 300) => texto(v) && v.length <= max && !/[\p{Cc}\p{Cf}]/u.test(v)
    if (!s || ![s.incidente, s.pessoa, s.lugar, s.objeto].every(x => x && chaveSegura(x.id) && textoSlot(x.nome, 180)) ||
      !Object.hasOwn(WORLD_NPCS, s.pessoa.id) || !textoSlot(s.incidente.necessidade) || !textoSlot(s.pessoa.motivacao) || !textoSlot(s.objeto.pista) || !Object.hasOwn(i, 'def') || !validarSnapshot(i)) return null
    const base = i.aberturaBolso && texto(i.aberturaBolso.resumo) && texto(i.aberturaBolso.objetivo)
      ? bolso(i) : { ...i, aberturaBolso: undefined, narrativa: undefined, texto: 'bolso' as const }
    const plano = cleanPedagogia(base, i.pedagogia)
    const memoria = Array.isArray(i.memoriaNarrativa) ? i.memoriaNarrativa.filter(f =>
      obj(f) && chaveSegura(f.chave) && (typeof f.valor === 'boolean' || typeof f.valor === 'number' && Number.isFinite(f.valor) ||
        typeof f.valor === 'string' && f.valor.length <= 300 && !/[\p{Cc}\p{Cf}]/u.test(f.valor))).slice(0, 12).map(f => ({ chave: f.chave, valor: f.valor })) : undefined
    const comPlano = { ...base, pedagogia: plano, memoriaNarrativa: memoria }
    const narrada = i.texto === 'narrador' && i.aberturaBolso ? aplicarNarrativa(comPlano, i.narrativa) : comPlano
    const r = reconstruir(narrada)
    return r ? { ...narrada, ...r } : null
  } catch { return null }
}

export function cleanEstado(meta: unknown, instancias: unknown, seed: string): EstadoDiretor {
  const m = cleanMeta(meta, seed)
  const validas = new Map<string, Instancia>()
  for (const x of Array.isArray(instancias) ? instancias : []) { const i = cleanInstancia(x); if (i && !validas.has(i.id)) validas.set(i.id, i) }
  return { v: 1, semente: m.semente, visita: m.visita, instancias: [...validas.values()].sort((a, b) => a.id.localeCompare(b.id)) }
}
