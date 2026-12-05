// Cola com a persistência existente. Só este módulo fala com o app/store;
// o adaptador, cenas, avaliação e transições de registro continuam puros.
import { L } from '../../../state'
import { rateCard } from '../../reviewCore'
import * as db from '../../../lib/store'
import { encounterEvent, logEvent, readEvents, type LearningEvent } from '../../../lib/events'
import type { Card } from '../../../lib/fsrs'
import { PERFIS, disponivel } from '../../../lib/rpg/revisao/perfis'
import { cardVinculadoAoMomento, momentoCurado, type Encontro } from '../../../lib/rpg/revisao/adaptador'
import { loadRun } from '../../../lib/rpg/save'
import { storyOf } from '../../../lib/rpg/stories'
import { LANTERNA_TERMOS } from '../../../lib/rpg/packs/lanterna'
import { formasAceitas, normalizar, type Entrada } from '../../../lib/rpg/revisao/avaliar'
import { norm, tokenize } from '../../../lib/text'
import {
  caminho, langValido, limpar, vazio, iniciar, pista, reconhecer, sair, concluirSessao, mesmoVencimento,
  reviewId, restaurarFeedback, evidencia, metaExposicao, type EstadoRevisao, type Sessao, type TipoExposicao,
} from '../../../lib/rpg/revisao/registro'

export interface DadosRevisao {
  estado: EstadoRevisao
  historico: LearningEvent[]
}

/** Erro recuperável: nenhuma nota foi aplicada por esta ação. */
export class EncontroIndisponivel extends Error {}

// Uma operação por idioma por vez na janela; Web Locks estende a exclusão às abas
// do mesmo navegador. O vencimento/reps/last e o log são revalidados DEPOIS do lock.
const filas = new Map<string, Promise<unknown>>()
function serial<T>(lang: string, run: () => Promise<T>): Promise<T> {
  const anterior = filas.get(lang) || Promise.resolve()
  const work = anterior.catch(() => {}).then(() => {
    const locks = typeof navigator !== 'undefined' && navigator.locks
    return locks ? locks.request(`idiomas:npc-revisao:${db.S.uid || 'local'}:${lang}`, run) : run()
  })
  filas.set(lang, work)
  return work.finally(() => { if (filas.get(lang) === work) filas.delete(lang) })
}

const cardAtual = (e: Encontro) => L(e.lang)?.cards.find(c => c.id === e.cardId)

async function vigente(e: Encontro) {
  // A fila direta pode ter mudado o card enquanto a cena estava aberta.
  // O documento salvo também protege contra uma revisão numa segunda aba.
  await db.idle()
  const salvo = await db.get<Card>(`l-${e.lang}/cards/${e.cardId}`)
  const c = cardAtual(e)
  return mesmoVencimento(e, c, Date.now()) && mesmoVencimento(e, salvo || undefined, Date.now())
    && cardVinculadoAoMomento(c, e) && cardVinculadoAoMomento(salvo || undefined, e) ? c : undefined
}

// Uma sessão da história vive exatamente naquele nó. Retomar outra aba não transforma
// a pergunta em pedido genérico da rua; um avanço de capítulo invalida até o recibo local.
async function momentoAtivo(e: Encontro) {
  if (!e.momento) return true
  const m = momentoCurado(e.momento)
  if (!m || m.id !== e.momento.id || m.npc !== e.npc || m.lingua !== e.lang || m.lugarId !== e.lugarId) return false
  const def = storyOf(m.quest, 'A0')?.def
  if (!def) return false
  await db.idle()
  const run = await loadRun(def)
  return !run.terminada && run.no === m.no
}

const jaRevisadoNoLog = (e: Encontro, historico: readonly LearningEvent[]) =>
  historico.some(ev => ev.lang === e.lang && ev.kind === 'review' && ev.item === e.cardId && (ev.id === reviewId(e) || ev.t > (e.last ?? 0)))

export async function carregarRevisao(lang: string): Promise<DadosRevisao> {
  if (!langValido(lang)) return { estado: vazio(lang, Date.now()), historico: [] }
  const [raw, historico] = await Promise.all([db.get(caminho(lang)), readEvents(lang)])
  let estado = restaurarFeedback(limpar(lang, raw, Date.now()), historico)
  // Card apagado, suspenso, editado na agenda ou avaliado direto (inclusive em outra aba): não cobrar a cena antiga.
  if (estado.sessao) {
    const e = estado.sessao.encontro, c = cardAtual(e)
    if (!await momentoAtivo(e) || (!estado.sessao.resultado && (!mesmoVencimento(e, c, Date.now()) || !cardVinculadoAoMomento(c, e) || jaRevisadoNoLog(e, historico)))) estado = sair(estado)
  }
  const s = estado.sessao
  if (s && !s.resultado && !s.consultouFonte) {
    const alvoNorm = norm(s.encontro.cena.alvo)
    const formasNorm = new Set(s.encontro.cena.formas.map(f => normalizar(f, lang)).filter(Boolean))
    if (historico.some(ev => ev.kind === 'encounter' && ev.t >= s.shownAt && (ev.src.startsWith('rpg:item:') || ev.src === 'rpg:diario')
      && ev.items?.some(it => it === alvoNorm || formasNorm.has(normalizar(it, lang))))) {
      estado = { ...estado, sessao: { ...s, consultouFonte: true } }
    }
  }
  return { estado, historico }
}

const guardar = (x: EstadoRevisao) => db.setNow(caminho(x.lang), x)

function exposicao(s: Sessao, tipo: TipoExposicao) {
  const e = s.encontro
  // As alternativas semânticas do pack estão em português; não fingir que são
  // novas formas alemãs. O opt-in e a escolha constam na sessão/evidência da revisão.
  if (tipo === 'opcoes' && e.cena.reconhecimentoAceita) return
  const texto = tipo === 'revelado' ? e.cena.alvo : tipo === 'opcoes' ? e.cena.opcoes!.join(' ') : e.cena.fala
  const formas = tokenize(texto, e.lang).filter(t => t.word).map(t => norm(t.t))
  const extra = metaExposicao(s, Date.now(), tipo)
  const ev = encounterEvent(formas, { item: e.cardId, modality: 'read', src: 'npc', meta: extra.meta })
  if (ev) logEvent({ ...ev, ...extra }, e.lang)
}

export function abrirEncontro(e: Encontro): Promise<DadosRevisao> {
  if (!langValido(e.lang)) return Promise.reject(new EncontroIndisponivel('Idioma inválido.'))
  return serial(e.lang, async () => {
    const d = await carregarRevisao(e.lang)
    if (d.estado.sessao?.encontro.key === e.key && d.estado.sessao.encontro.momento?.id === e.momento?.id) return d // retomada, não reinicia pistas
    if (jaRevisadoNoLog(e, d.historico) || !await vigente(e)) throw new EncontroIndisponivel('Este pedido não está mais pendente. Você pode revisar direto.')
    if (e.momento) {
      if (!await momentoAtivo(e)) throw new EncontroIndisponivel('A conversa já seguiu. A revisão direta continua disponível.')
    } else {
      const p = PERFIS[e.lang]?.find(p => p.npc === e.npc)
      if (!p || disponivel(p, new Date())?.lugar.id !== e.lugarId) throw new EncontroIndisponivel('A pessoa mudou de lugar. Este pedido pode esperar; a revisão direta continua disponível.')
    }
    const estado = iniciar(d.estado, e, Date.now())
    if (estado === d.estado) throw new EncontroIndisponivel('Já há um pedido aberto ou o limite de hoje foi atingido.')
    // Antes de mostrar a fala, persiste a sessão e reserva uma das visitas do dia.
    await guardar(estado)
    exposicao(estado.sessao!, 'apresentado')
    return { ...d, estado }
  })
}

// Pista/recusa não precisam consultar todos os lotes de eventos. Lê apenas o pequeno
// documento de interação; a conclusão é que revalida o card e o histórico.
async function alterar(lang: string, key: string, f: (x: EstadoRevisao) => EstadoRevisao): Promise<EstadoRevisao> {
  if (!langValido(lang)) return vazio(lang, Date.now())
  return serial(lang, async () => {
    const atual = limpar(lang, await db.get(caminho(lang)), Date.now())
    if (atual.sessao?.encontro.key !== key) return atual
    const estado = f(atual)
    if (estado !== atual) await guardar(estado)
    if (estado.sessao?.pistas === 3 && atual.sessao?.pistas !== 3) exposicao(estado.sessao, 'revelado')
    if (estado.sessao?.modo === 'reconhecimento' && atual.sessao?.modo !== 'reconhecimento') exposicao(estado.sessao, 'opcoes')
    return estado
  })
}

export const pedirPista = (lang: string, key: string) => alterar(lang, key, pista)
export const escolherReconhecimento = (lang: string, key: string) => alterar(lang, key, reconhecer)
export const fecharEncontro = (lang: string, key: string) => alterar(lang, key, sair)

export async function finalizarEncontro(lang: string, key: string, resposta: string, entrada: Entrada = 'texto'): Promise<DadosRevisao> {
  if (!langValido(lang)) return { estado: vazio(lang, Date.now()), historico: [] }
  return serial(lang, async () => {
    const d = await carregarRevisao(lang)
    const s = d.estado.sessao
    if (!s || s.encontro.key !== key) return d
    if (s.resultado) { await guardar(d.estado); return d } // duplo clique/retry/reload
    const c = await vigente(s.encontro)
    if (!c || jaRevisadoNoLog(s.encontro, d.historico)) {
      const estado = sair(d.estado); await guardar(estado)
      return { ...d, estado }
    }
    if (!resposta.trim() && s.pistas !== 3) throw new EncontroIndisponivel('Dê uma resposta ou peça mais uma pista.')
    if (resposta.length > 300) throw new EncontroIndisponivel('Responda somente com o termo pedido (até 300 caracteres).')
    // Recalcula o gabarito a partir do card local / pack curado: um documento sincronizado
    // do servidor em l-<lang>/rpg/revisao jamais pode alterar formas aceitas nem decidir nota.
    const curado = s.encontro.momento ? momentoCurado(s.encontro.momento) : undefined
    const alvoAutoritario = curado ? LANTERNA_TERMOS.find(t => t.id === curado.termo)!.forma : c.lemma.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
    const formasAutoritarias = curado ? [...curado.aceita] : formasAceitas(c, lang)
    const seguro: EstadoRevisao = {
      ...d.estado,
      sessao: {
        ...s,
        encontro: {
          ...s.encontro,
          cena: {
            ...s.encontro.cena,
            alvo: alvoAutoritario,
            formas: formasAutoritarias,
            ...(curado ? { reconhecimentoAceita: [...curado.reconhecimento.aceita] } : { reconhecimentoAceita: undefined }),
          },
        },
      },
    }
    const t = Date.now()
    const estado = concluirSessao(seguro, resposta, t)
    const feito = estado.sessao!, r = feito.resultado!
    const escolha = s.modo === 'reconhecimento'
    const canal = escolha ? 'escolha' : entrada === 'ditado' ? 'ditado' : 'texto'
    // O MESMO caminho da aba Cards: nota, diário, FSRS, fx e um único evento review.
    // 'type' prova recuperação lexical, não competência de produzir frases inteiras.
    const { event } = rateCard({
      code: lang, card: c, grade: r.grade, where: 'npc:' + s.encontro.npc, format: escolha ? 'choose' : 'type',
      flipped: s.pistas === 3 || !!s.consultouFonte, shownAt: Math.min(t, s.shownAt), eventId: reviewId(s.encontro),
      modality: escolha ? 'read' : canal === 'ditado' ? 'speak' : 'write',
      res: { grade: r.grade, verdict: r.grade === 1 ? 'wrong' : r.independente || escolha ? 'ok' : 'near', ms: Math.max(0, t - s.shownAt), tries: 1, hints: s.consultouFonte ? Math.max(1, s.pistas) : s.pistas },
      evidence: evidencia(feito, canal, d.historico),
    })
    // O recibo só fica concluído após as gravações enfileiradas pelo reviewCore.
    // Se uma reentrada ocorrer antes do recibo, o log W01 e a versão do card
    // impedem a segunda nota (restaurarFeedback). Não há transação distribuída no store.
    db.flushDelayed()
    await db.idle()
    await guardar(estado)
    return { estado, historico: event ? [...d.historico, event] : d.historico }
  })
}
