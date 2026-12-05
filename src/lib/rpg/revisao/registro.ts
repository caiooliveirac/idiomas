// Estado de interação, não de memória FSRS. Puro: o runtime guarda em l-<lang>/rpg/revisao
// e chama o reviewCore; o histórico durável de evidências é o log W01, não este documento.
import { DAY, dayNo, type Card } from '../../fsrs'
import type { LearningEvent, EventInput } from '../../events'
import { LANGS } from '../../languages'
import { WORLD_NPCS } from '../stories'
import type { Encontro } from './adaptador'
import { avaliar, normalizar, type Pistas, type Entrada, type Resultado, type Modo } from './avaliar'

export const MAX_NPC = 3
export const MAX_DIA = 6
export const langValido = (lang: string) => LANGS.some(l => l.code === lang)
export const caminho = (lang: string) => {
  if (!langValido(lang)) throw new Error(`idioma inválido: ${lang}`)
  return `l-${lang}/rpg/revisao`
}
export const chave = (c: Pick<Card, 'id' | 'due'>) => `${c.id}:${c.due}`

export type Estagio = 'apresentado' | 'compreendido' | 'recuperado' | 'automatizado'
export interface Sessao {
  encontro: Encontro
  shownAt: number
  pistas: Pistas
  modo: Modo
  consultouFonte?: boolean // a fonte com o gabarito foi reaberta nesta tentativa
  resultado?: Resultado
  resposta?: string
  finalizadoEm?: number
}
export interface EstadoRevisao {
  v: 1
  lang: string
  dia: number
  visitas: { key: string; npc: string }[]
  sessao?: Sessao
}

export const vazio = (lang: string, agora: number): EstadoRevisao => ({ v: 1, lang, dia: dayNo(agora), visitas: [] })

const MODALIDADES = new Set(['pedido-falado', 'pedido-escrito', 'identificar', 'descrever', 'compra-entrega', 'escuta'])
const ID_SEGURO = /^[A-Za-z0-9_.-]+$/
const idSeguro = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 180 && ID_SEGURO.test(s) && s !== '.' && s !== '..'
const strArray = (x: unknown, max = 50): x is string[] => Array.isArray(x) && x.length <= max && x.every(v => typeof v === 'string')
const resultadoValido = (r: unknown, finalizadoEm: unknown): r is Resultado => !!r && typeof r === 'object'
  && [1, 2, 3].includes((r as Resultado).grade)
  && typeof (r as Resultado).correta === 'boolean'
  && typeof (r as Resultado).independente === 'boolean'
  && typeof (r as Resultado).correcao === 'string'
  && typeof finalizadoEm === 'number' && Number.isFinite(finalizadoEm)

export function limpar(lang: string, raw: unknown, agora: number): EstadoRevisao {
  if (!langValido(lang)) return vazio(lang, agora)
  const x = raw as EstadoRevisao | null
  if (!x || x.v !== 1 || x.lang !== lang || !Array.isArray(x.visitas)) return vazio(lang, agora)
  const s = x.sessao, e = s?.encontro
  const sessaoValida = !!(s && e?.lang === lang && WORLD_NPCS[e.npc]?.lingua === lang
    && idSeguro(e.cardId) && Number.isFinite(e.due) && e.key === chave({ id: e.cardId, due: e.due })
    && (e.last === undefined || Number.isFinite(e.last)) && typeof e.reps === 'number' && Number.isFinite(e.reps) && e.reps >= 0
    && typeof e.lugar === 'string' && typeof e.lugarId === 'string' && typeof e.rotina === 'string'
    && typeof e.cefr === 'string' && e.cefr.length > 0 && typeof e.pontos === 'number' && Number.isFinite(e.pontos) && strArray(e.motivos)
    && Number.isFinite(s.shownAt) && [0, 1, 2, 3].includes(s.pistas)
    && e.cena && MODALIDADES.has(e.cena.modalidade) && (e.cena.nivel === 'A0/A1' || e.cena.nivel === 'B1')
    && typeof e.cena.motivo === 'string' && typeof e.cena.fala === 'string' && typeof e.cena.acao === 'string'
    && typeof e.cena.pedido === 'string' && typeof e.cena.alvo === 'string' && typeof e.cena.sucesso === 'string' && typeof e.cena.reparo === 'string'
    && strArray(e.cena.formas) && e.cena.formas.length > 0 && strArray(e.cena.pistas, 3) && e.cena.pistas.length === 3
    && (e.cena.opcoes === undefined || strArray(e.cena.opcoes, 10))
    && (e.cena.reconhecimentoAceita === undefined || strArray(e.cena.reconhecimentoAceita, 10))
    && (s.modo === 'producao' || (s.modo === 'reconhecimento' && !!e.cena.opcoes?.length)))
  // Resultado vindo do banco/sync sem formato válido (ex.: Easy=4 ou objeto corrompido) é descartado;
  // se a revisão já estiver no log W01, restaurarFeedback recompõe o recibo.
  const sessao: Sessao | undefined = !sessaoValida ? undefined
    : s!.resultado === undefined ? s
    : resultadoValido(s!.resultado, s!.finalizadoEm) ? s
    : { encontro: s!.encontro, shownAt: s!.shownAt, pistas: s!.pistas, modo: s!.modo, ...(s!.consultouFonte ? { consultouFonte: true } : {}) }
  const visitas = x.visitas.filter(v => v && typeof v.key === 'string' && WORLD_NPCS[v.npc]?.lingua === lang).slice(0, MAX_DIA)
  // Uma cena aberta que atravessa a madrugada conta também no dia de retomada.
  return { v: 1, lang, dia: dayNo(agora), visitas: x.dia === dayNo(agora) ? visitas
    : sessao && !sessao.resultado ? [{ key: sessao.encontro.key, npc: sessao.encontro.npc }] : [], sessao }
}

export function contagem(x: EstadoRevisao | undefined, agora: number) {
  const v = x?.dia === dayNo(agora) ? x.visitas : []
  const porNpc: Record<string, number> = {}
  for (const i of v) porNpc[i.npc] = (porNpc[i.npc] || 0) + 1
  return { total: v.length, porNpc, chaves: new Set(v.map(i => i.key)) }
}

export function iniciar(x: EstadoRevisao, e: Encontro, agora: number): EstadoRevisao {
  if (x.lang !== e.lang || x.sessao) return x
  const w = limpar(x.lang, x, agora)
  const { total, porNpc, chaves } = contagem(w, agora)
  if (total >= MAX_DIA || (porNpc[e.npc] || 0) >= MAX_NPC || chaves.has(e.key)) return x
  return { ...w, sessao: { encontro: e, shownAt: agora, pistas: 0, modo: 'producao' }, visitas: [...w.visitas, { key: e.key, npc: e.npc }] }
}

export const pista = (x: EstadoRevisao): EstadoRevisao => !x.sessao || x.sessao.resultado || x.sessao.pistas >= (x.sessao.encontro.momento ? 1 : 3) ? x
  : { ...x, sessao: { ...x.sessao, pistas: (x.sessao.pistas + 1) as Pistas } }

// Opt-in irreversível para esta tentativa: ver alternativas não pode virar recuperação
// independente ao recarregar ou trocar de volta para digitação.
export const reconhecer = (x: EstadoRevisao): EstadoRevisao => !x.sessao || x.sessao.resultado || !x.sessao.encontro.cena.opcoes?.length || x.sessao.pistas === 3 ? x
  : { ...x, sessao: { ...x.sessao, modo: 'reconhecimento', pistas: Math.max(1, x.sessao.pistas) as Pistas } }

export const sair = (x: EstadoRevisao): EstadoRevisao => ({ ...x, sessao: undefined })

export function concluirSessao(x: EstadoRevisao, resposta: string, agora: number): EstadoRevisao {
  const s = x.sessao
  if (!s || s.resultado) return x
  const { cena } = s.encontro
  const formas = s.modo === 'reconhecimento' && cena.reconhecimentoAceita ? cena.reconhecimentoAceita : cena.formas
  const resultado = avaliar(s.modo === 'reconhecimento' && cena.reconhecimentoAceita ? 'pt' : x.lang, cena.alvo, formas, resposta, s.pistas, s.modo)
  // Consultar o gabarito fora da conversa não pode virar produção independente.
  // Só há nota se o jogador concluir uma tentativa; consultar e sair continua exposição.
  return { ...x, sessao: { ...s, resposta, finalizadoEm: agora, resultado: s.consultouFonte ? { ...resultado, grade: 1, independente: false } : resultado } }
}

export function mesmoVencimento(e: Encontro, c: Card | undefined, agora: number) {
  return !!c && c.id === e.cardId && c.due === e.due && c.due <= agora && normalizar(c.lemma, e.lang) === normalizar(e.cena.alvo, e.lang) && c.last === e.last && (c.reps || 0) === e.reps && !c.suspended && !c.needsReview
}

// Automação é evidência conservadora, NÃO estimativa FSRS: três recuperações independentes
// (Good, produção, sem ajuda), cada uma ≥24h da anterior, primeira e última ≥7 dias.
// Um Again posterior (inclusive revisão direta) interrompe a sequência; revisão direta Good
// sem evidência de independência não entra na sequência. Reconhecimento/ajuda só comprova compreensão.
type Historico = Pick<LearningEvent, 'lang' | 'kind' | 'item' | 't' | 'grade' | 'meta' | 'hints'>
export function estagio(lang: string, cardId: string, historico: readonly Historico[]): Estagio {
  let atual: Estagio = 'apresentado'
  let independentes: number[] = []
  for (const ev of historico.filter(e => e.lang === lang && e.item === cardId && e.kind === 'review').slice().sort((a, b) => a.t - b.t)) {
    if (ev.grade === 1) { independentes = []; atual = 'apresentado'; continue }
    if (typeof ev.meta?.encontro !== 'string') continue
    if (ev.meta.independente === true && ev.grade === 3 && !ev.hints && ev.meta.modo === 'producao') {
      if (!independentes.length || ev.t - independentes.at(-1)! >= DAY) independentes.push(ev.t)
      atual = independentes.length >= 3 && independentes.at(-1)! - independentes[0] >= 7 * DAY ? 'automatizado' : 'recuperado'
    } else if (ev.meta.correta === true && atual === 'apresentado') atual = 'compreendido'
  }
  return atual
}

export const reviewId = (e: Encontro) => `npc-review:${e.lang}:${e.key}`
export type TipoExposicao = 'apresentado' | 'opcoes' | 'revelado'
export const exposureId = (s: Sessao, tipo: TipoExposicao) => `npc-encounter:${s.encontro.lang}:${s.encontro.key}:${s.shownAt}:${tipo}`

type Meta = NonNullable<LearningEvent['meta']>
export function contextoMeta(e: Encontro, agora: number): Meta {
  return {
    ...(e.momento ? { momento: e.momento.id, quest: e.momento.quest, no: e.momento.no,
      termo: e.momento.termo, fonteCena: e.momento.fonteCena, criterio: e.momento.criterio } : {}),
    encontro: e.key, alvo: e.cena.alvo, npc: e.npc, lugar: e.lugarId, where: 'npc:' + e.npc,
    modalidade: e.cena.modalidade, cefrCena: e.cena.nivel, dificuldade: typeof e.dificuldade === 'number' && Number.isFinite(e.dificuldade) ? e.dificuldade : e.cefr,
    itemEvocado: e.cena.item?.id || '', origemEvento: e.cena.item?.origem.evento || '',
    origemQuest: e.cena.item?.origem.quest || '', origemLugar: e.cena.item?.origem.lugar || '',
    origemData: e.cena.item?.origem.quando || '', ...(e.cena.item?.posseAtual !== undefined ? { posseAtual: e.cena.item.posseAtual } : {}), timestamp: agora,
  }
}

export function evidencia(s: Sessao, entrada: Entrada, historico: readonly LearningEvent[]): Meta {
  const e = s.encontro, r = s.resultado!, t = s.finalizadoEm!
  const meta: Meta = {
    ...contextoMeta(e, t), modo: s.modo, entrada,
    resposta: s.resposta || '', pistas: s.pistas, pistasMostradas: [...e.cena.pistas.slice(0, s.pistas), ...(s.pistas && e.cena.pistaGlosa ? [e.cena.pistaGlosa] : []), ...(s.consultouFonte ? ['Consulta à fonte da gravação durante a tentativa'] : [])].join(' | '), independente: r.independente, correta: r.correta,
    respostaRevelada: s.pistas === 3 || !!s.consultouFonte, consultouFonte: !!s.consultouFonte, correcaoMostrada: r.correcao,
    formasAceitas: e.cena.formas.join(' | '), ...(s.modo === 'reconhecimento' ? { alternativasMostradas: e.cena.opcoes?.join(' | ') || '', reconhecimentoAceita: e.cena.reconhecimentoAceita?.join(' | ') || e.cena.formas.join(' | ') } : {}), pontosCasamento: e.pontos, motivosCasamento: e.motivos.join(' · '),
  }
  meta.estagio = estagio(e.lang, e.cardId, [...historico, { kind: 'review', lang: e.lang, item: e.cardId, t, grade: r.grade, hints: s.pistas, meta }])
  return meta
}

/** Reconstrói o feedback se o log terminou de gravar mas a janela fechou antes do recibo da cena.
 * Nunca reaplica nota. W01 é a prova de revisão, inclusive quando o card mudou de vencimento.
 */
export function restaurarFeedback(x: EstadoRevisao, eventos: readonly LearningEvent[]): EstadoRevisao {
  const s = x.sessao
  if (!s || s.resultado) return x
  const ev = eventos.find(e => e.lang === x.lang && e.kind === 'review' && e.id === reviewId(s.encontro))
  if (!ev?.grade) return x
  return { ...x, sessao: { ...s, consultouFonte: ev.meta?.consultouFonte === true || s.consultouFonte, resposta: String(ev.meta?.resposta || ''), finalizadoEm: ev.t, resultado: {
    grade: ev.grade, correta: ev.meta?.correta === true, independente: ev.meta?.independente === true, correcao: s.encontro.cena.alvo,
  } } }
}

// A exposição NÃO leva rv/grade. Só as formas realmente exibidas em items, não o alvo
// escondido. O meta identifica qual objetivo foi apresentado (não comprova compreensão).
export function metaExposicao(s: Sessao, agora: number, tipo: TipoExposicao): Pick<EventInput, 'id' | 't' | 'hints' | 'meta'> {
  return { id: exposureId(s, tipo), t: agora, hints: s.pistas, meta: {
    ...contextoMeta(s.encontro, agora), estagio: 'apresentado', tipoExposicao: tipo, modo: s.modo, respostaRevelada: tipo === 'revelado', independente: false,
  } }
}
