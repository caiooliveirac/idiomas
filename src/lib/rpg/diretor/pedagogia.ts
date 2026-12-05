// Vocabulário situado, sem nova fila de revisão. Só alvos que o roteiro já comporta:
// o aluno não precisa esperar a IA nem exercitar termos arbitrários fora da cena.
import type { Card } from '../../fsrs'
import { LEVELS, type Level } from '../../languages'
import { dueInText, keysOf } from '../../schedule/intext'
import { bandIx, glossForLine, unitById } from '../curriculum'
import { rotulo } from '../cultura'
import { CLASSES_FATO } from '../cultura/schema'
import { levelForCefr, type PilotLine } from '../pilotLines'
import type { PilotLevel } from '../pilot'
import type { EvidenciaPendente, Instancia } from './types'

const FAIXAS = ['A0', 'B1'] as const
const palavras = (s: string) => s.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}]+(?:[-’'][\p{L}\p{M}]+)*/gu) || []
const chave = (s: string) => palavras(s).join(' ')
const semArtigo = (s: string) => s.replace(/^(?:der|die|das|den|dem|des|ein|eine|un|une|le|la|les|il|lo|gli|the|a|an)\s+/i, '')
const chaveTermo = (s: string) => chave(semArtigo(s))
const contem = (texto: string, termo: string) => !!chave(termo) && (' ' + chave(texto) + ' ').includes(' ' + chave(termo) + ' ')
const termoValido = (x: unknown): x is string => typeof x === 'string' && x.length <= 80 && /^[\p{L}\p{M}][\p{L}\p{M}\s’'-]*$/u.test(x) && chave(x).length >= 2

export interface Alvo {
  termo: string
  chave: string
  tipo: 'vencido' | 'novo'
  card?: string
  glosa?: string
  passos: { id: string; faixas: PilotLevel[] }[]
}
export interface PlanoPedagogico {
  v: 1
  lingua: string
  nivel: Level
  alvos: Alvo[]
  fora: { vencidos: number; novos: number; motivo: 'leve' | 'contexto-ou-limite' }
}

type Cena = Pick<Instancia, 'lingua' | 'falas' | 'intensidade' | 'duracao' | 'minutos'> & Partial<Pick<Instancia, 'slots'>>
const lim = (i: Cena) => i.intensidade === 1 || !i.falas.length || i.minutos < 3 ? [0, 0] :
  i.duracao === 'curta' ? [1, 1] : [3, 2]

function ocorrencias(i: Cena, termo: string): Alvo['passos'] {
  return i.falas.filter(l => l.lingua === i.lingua).flatMap(l => {
    const faixas = FAIXAS.filter(f => contem(l.nivel[f].fala, termo))
    return faixas.length ? [{ id: l.id, faixas }] : []
  })
}
const apareceNaFaixa = (a: Alvo, f: PilotLevel) => a.passos.some(p => p.faixas.includes(f))

// A t5 também classifica fontes narradas em voz alta, não só documentos lidos.
// São textos imutáveis: o rótulo audível precisa continuar antes do relato.
const ROTULOS_FONTES = new Set(CLASSES_FATO.map(rotulo))
export const falaDeFonte = (l: PilotLine): boolean => ROTULOS_FONTES.has(l.cena || '')

/** A mesma normalização do in-text para reconhecer artigos/lemas, mas com fronteira de
 * palavra para não creditar 'Boot' dentro de Holzboot nem colar duas palavras distintas. */
function formas(c: Card): string[] {
  const originais = [c.lemma, c.word].filter(termoValido)
  const candidatas = [...originais, ...originais.map(semArtigo)].filter(termoValido)
  const permitidas = new Set(candidatas.map(chave))
  // keysOf oferece o lema também sem artigo; não usar o primeiro token de uma
  // expressão multiword ("auf Wiedersehen" não é uma revisão de "auf").
  return [...new Set([...candidatas, ...keysOf(c).filter(k => permitidas.has(chave(k)))].filter(termoValido))]
}

export function escolherAlvos(i: Cena, dados: { lingua: string; nivel: Level; cards: readonly Card[]; conhecidos?: ReadonlySet<string>; agora: number }): PlanoPedagogico {
  const nivel = dados.nivel, faixa = levelForCefr(nivel)
  const plano: PlanoPedagogico = { v: 1, lingua: i.lingua, nivel, alvos: [], fora: { vencidos: 0, novos: 0, motivo: 'contexto-ou-limite' } }
  // Chamador passa exclusivamente o baralho l-<lingua>; defesa adicional contra cruzamento.
  if (dados.lingua !== i.lingua) return plano
  const due = dados.cards.filter(c => dueInText(c, dados.agora)).sort((a, b) => (a.due || 0) - (b.due || 0) || a.id.localeCompare(b.id))
  const [maxDue, maxNovos] = lim(i)
  if (!maxDue) { plano.fora = { vencidos: due.length, novos: 0, motivo: 'leve' }; return plano }
  const selecionados = new Set<string>()
  for (const c of due) {
    if (plano.alvos.length >= maxDue) break
    if (typeof c.id !== 'string' || !c.id || c.id.length > 180) continue
    const opcoes = formas(c).map(termo => ({ termo, passos: ocorrencias(i, termo) })).filter(a => a.passos.some(p => p.faixas.includes(faixa)))
    // Prefere a forma mais presente nos dois níveis; o lema/forma continuam ancorados no card.
    opcoes.sort((a, b) => b.passos.reduce((n, p) => n + p.faixas.length, 0) - a.passos.reduce((n, p) => n + p.faixas.length, 0))
    const a = opcoes[0]
    if (!a || selecionados.has(chaveTermo(a.termo))) continue
    // Dedup de variantes/card duplicado, por lema normalizado e por forma efetivamente vista.
    const canon = chaveTermo(c.lemma || a.termo)
    if (!canon || canon.length > 80 || selecionados.has(canon)) continue
    plano.alvos.push({ ...a, chave: canon, tipo: 'vencido', card: c.id })
    selecionados.add(canon); selecionados.add(chaveTermo(a.termo))
  }
  plano.fora.vencidos = due.length - plano.alvos.length
  const conhecidos = new Set([...dados.conhecidos || []].map(chave))
  // Inclusive cards novos/pendentes: não chamar de novidade o que já está no baralho.
  for (const c of dados.cards) for (const f of formas(c)) conhecidos.add(chave(f))
  const novos = new Map<string, Alvo>()
  // Alguns autores guardam o nome lexical do próprio objeto na gramática.
  // A glosa é o nome PT autoral, nunca uma tradução gerada. Só entra se a
  // expressão estiver literalmente na fala (com artigo ou sem ele).
  const o = i.slots?.objeto as (Instancia['slots']['objeto'] & { de?: string; fr?: string }) | undefined
  const nome = i.lingua === 'de' ? o?.de : i.lingua === 'fr' ? o?.fr : undefined
  if (o && termoValido(nome) && o.nome.length <= 240) {
    const nomeCurto = semArtigo(nome)
    const k = chave(nomeCurto), passos = ocorrencias(i, nomeCurto)
    if (termoValido(nomeCurto) && passos.some(p => p.faixas.includes(faixa)) && !conhecidos.has(k) &&
      !conhecidos.has(chave(nome)) && !selecionados.has(k)) {
      novos.set(k, { termo: nomeCurto, chave: k, tipo: 'novo', glosa: o.nome, passos })
    }
  }
  for (const l of i.falas) {
    if (l.lingua !== i.lingua) continue
    const v = l.nivel[faixa]
    for (const u of v.ensina.map(unitById)) {
      if (!u || u.lingua !== i.lingua || bandIx(u.faixa) > bandIx(nivel) + 1) continue
      const gloss = glossForLine(i.lingua, v.fala, [u.id])
      for (const c of u.chunks) {
        if (!termoValido(c.t) || !contem(v.fala, c.t)) continue
        const k = chave(c.t), canon = chaveTermo(c.t)
        if (conhecidos.has(k) || conhecidos.has(canon) || selecionados.has(canon) ||
          novos.has(canon) || palavras(c.t).every(w => conhecidos.has(w))) continue
        const g = gloss(palavras(c.t)[0])
        if (!g?.pt) continue
        novos.set(canon, { termo: c.t, chave: k, tipo: 'novo', glosa: c.pt, passos: ocorrencias(i, c.t) })
      }
    }
  }
  const nts = [...novos.values()].filter(a => apareceNaFaixa(a, faixa))
  plano.alvos.push(...nts.slice(0, maxNovos))
  plano.fora.novos = Math.max(0, nts.length - maxNovos)
  return plano
}

type DadosAluno = Parameters<typeof escolherAlvos>[1]

// Pequena gramática de recuperação em contexto. Um único lembrete opcional
// por cena, sem mudar a pista ou as opções; também funciona no site offline.
// Só reciclamos uma palavra realmente vencida, não puxamos texto do card.
const RECUPERACAO = [
  { lingua: 'de', termo: 'genau', modalidades: ['observacao', 'investigacao', 'busca'], fala: 'Schauen wir genau hin!', glosa: 'Vamos olhar com atenção!' },
  { lingua: 'de', termo: 'vorsichtig', modalidades: ['observacao', 'busca'], fala: 'Ganz vorsichtig!', glosa: 'Com muito cuidado!' },
  { lingua: 'de', termo: 'zusammen', modalidades: ['conversa', 'producao', 'negociacao'], fala: 'Machen wir das zusammen?', glosa: 'Vamos fazer isso juntos?' },
  { lingua: 'fr', termo: 'ensemble', modalidades: ['conversa', 'producao', 'negociacao'], fala: 'On y va ensemble ?', glosa: 'Vamos juntos?' },
  { lingua: 'fr', termo: 'attention', modalidades: ['observacao', 'investigacao', 'busca'], fala: 'Attention aux détails !', glosa: 'Atenção aos detalhes!' },
]

/** Tece uma revisão contextual que ainda não estava na fala, se houver espaço
 * e uma moldura curada pertinente. A fala original (incluindo a pista) continua
 * literal, o exercício/rota é o mesmo; uma seleção impossível não força nada. */
export function prepararPedagogia(i: Instancia, dados: DadosAluno): Instancia {
  const plano = escolherAlvos(i, dados)
  const [md] = lim(i)
  const base = { ...i, pedagogia: plano }
  if (dados.lingua !== i.lingua || plano.alvos.filter(a => a.tipo === 'vencido').length >= md) return base
  const due = dados.cards.filter(c => dueInText(c, dados.agora)).sort((a, b) => (a.due || 0) - (b.due || 0))
  for (const c of due) {
    if (plano.alvos.some(a => a.card === c.id)) continue
    const m = RECUPERACAO.find(m => m.lingua === i.lingua && m.modalidades.includes(i.modalidade) && formas(c).some(f => chave(f) === m.termo))
    if (!m) continue
    // Uma deixa conversacional é para uma pessoa; nunca interpolar um recado
    // ou documento histórico como se fosse parte da fonte.
    const linha = i.falas.find(l => l.lingua === i.lingua && (l.modalidade === 'ouvir' || l.modalidade === 'falar') && l.npc && !falaDeFonte(l) &&
      l.nivel.A0.fala.length + m.fala.length < 140 && l.nivel.B1.fala.length + m.fala.length < 400)
    if (!linha) continue
    const falas = i.falas.map(l => {
      if (l !== linha) return l
      const nivel = Object.fromEntries(FAIXAS.map(f => [f, { ...l.nivel[f],
        fala: m.fala + ' ' + l.nivel[f].fala, glosa: m.glosa + ' ' + l.nivel[f].glosa }])) as PilotLine['nivel']
      return { ...l, nivel }
    })
    const narrada = { ...i, falas }
    const p = escolherAlvos(narrada, dados)
    if (p.alvos.some(a => a.card === c.id)) return { ...narrada, pedagogia: p }
  }
  return base
}

/** Save antigo/corrompido: reconstitui os endereços dos alvos a partir das falas autorais.
 * Nada vindo do narrador pode criar um alvo, marcar vencimento, ou forjar um card. */
export function cleanPedagogia(i: Cena, raw: unknown): PlanoPedagogico | undefined {
  const p = raw as PlanoPedagogico | undefined
  if (!p || p.v !== 1 || p.lingua !== i.lingua || !LEVELS.includes(p.nivel) || !Array.isArray(p.alvos) || p.alvos.length > 5) return
  const [md, mn] = lim(i), alvos: Alvo[] = []
  for (const a of p.alvos) {
    if (!a || !termoValido(a.termo) || !termoValido(a.chave) || a.chave !== chave(a.chave) ||
      alvos.some(x => x.chave === a.chave || chaveTermo(x.termo) === chaveTermo(a.termo))) return
    const passos = ocorrencias(i, a.termo)
    if (!passos.length || !passos.some(s => s.faixas.includes(levelForCefr(p.nivel)))) return
    if (a.tipo === 'vencido' && typeof a.card === 'string' && a.card.length > 0 && a.card.length <= 180) {
      if (alvos.some(x => x.card === a.card)) return
      alvos.push({ termo: a.termo, chave: a.chave, tipo: 'vencido', card: a.card, passos })
    } else if (a.tipo === 'novo' && typeof a.glosa === 'string' && a.glosa.length <= 240 && a.chave === chave(a.termo)) {
      alvos.push({ termo: a.termo, chave: a.chave, tipo: 'novo', glosa: a.glosa, passos })
    } else return
  }
  if (alvos.filter(a => a.tipo === 'vencido').length > md || alvos.filter(a => a.tipo === 'novo').length > mn) return
  const count = (x: unknown) => Number.isSafeInteger(x) && Number(x) >= 0 ? Number(x) : 0
  return { v: 1, lingua: i.lingua, nivel: p.nivel, alvos, fora: { vencidos: count(p.fora?.vencidos), novos: count(p.fora?.novos), motivo: md ? 'contexto-ou-limite' : 'leve' } }
}

function faixasPossiveis(l: PilotLine, unidades: string[]): PilotLevel[] {
  // Challenge devolve as unidades da versão efetivamente mostrada. Se ambíguo
  // (ou sem callback), só creditamos o termo que existe *em ambas*.
  const iguais = (a: string[], b: string[]) => a.length === b.length && a.every(x => b.includes(x))
  const certas = unidades.length ? FAIXAS.filter(f => iguais(l.nivel[f].ensina, unidades)) : []
  return certas.length ? certas : [...FAIXAS]
}

export function evidenciasDeTermos(i: Instancia, turno: EvidenciaPendente): EvidenciaPendente[] {
  const id = turno.evidencia.edge.replace(/-ajuda$/, '')
  const l = i.falas.find(l => l.id === id && l.lingua === i.lingua)
  if (!l) return []
  const faixas = faixasPossiveis(l, turno.unidades)
  return (i.pedagogia?.alvos || []).flatMap(a => {
    if (a.tipo !== 'vencido' || !a.card || !faixas.every(f => contem(l.nivel[f].fala, a.termo))) return []
    const termo = { chave: a.chave, card: a.card }
    return [{ ...turno, id: 'dir:' + i.id + ':termo:' + encodeURIComponent(a.chave), unidades: [], termo }]
  })
}
