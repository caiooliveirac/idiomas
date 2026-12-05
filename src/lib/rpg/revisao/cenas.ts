// Cenas curadas locais: nenhuma chamada a LLM. Para termos fora do pequeno glossário
// reaproveitamos uma glosa segura do card; se não houver uma pista que permita recuperar
// o sentido, o adaptador prefere a revisão direta a inventar um diálogo ou vazar o alvo.
import type { Card } from '../../fsrs'
import type { Level } from '../../languages'
import { eventById } from '../calendar'
import { WORLD_NPCS } from '../stories'
import { LUGARES } from '../routines'
import type { Origin } from '../provenance'
import { formasAceitas, normalizar, revelaAlvo } from './avaliar'
import { contextosDoCard } from '../inventario/termos'
import type { ModalidadeCena, Perfil } from './perfis'
import { dadosRevisao, type DadosRevisao } from './dados'

// Modelos de fala, pistas de sentido (dicas) e grupos de alternativas moram em
// src/data/rpg/revisao/<lingua>.json (dados.ts). Uma dica não contém o lema nem flexões
// (o validador confere); é pista de sentido, não uma forma disfarçada.
type Linha = { de: string; pt: string }

export interface ItemEvocado { id: string; origem: Origin; posseAtual?: boolean }
export interface Cena {
  modalidade: ModalidadeCena
  nivel: 'A0/A1' | 'B1'
  motivo: string
  fala: string
  glosa?: string
  acao: string
  /** Pista de sentido já oferecida na situação, não a solução. */
  pedido: string
  pistas: [string, string, string]
  alvo: string
  formas: string[]
  /** Alternativas opcionais, só mostradas depois de escolher reconhecimento. */
  opcoes?: string[]
  /** Reconhecimento semântico curado (em português): não exibe a forma alemã. */
  reconhecimentoAceita?: string[]
  pistaGlosa?: string
  sucesso: string
  reparo: string
  item?: ItemEvocado
}

function opcoesPara(dados: DadosRevisao, c: Card, alvo: string, formas: string[]): string[] | undefined {
  const lang = dados.lingua
  const grupo = dados.grupos.find(g => g.some(w => normalizar(w, lang) === normalizar(alvo, lang)))
  if (!grupo) return undefined
  const outras = grupo.filter(w => !revelaAlvo(w, formas, lang)).slice(0, 2)
  if (outras.length < 2) return undefined
  const i = [...c.id].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3
  outras.splice(i, 0, alvo)
  return outras
}

const compact = (s?: string) => (s || '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim()
const dataPt = (d: string) => /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : d

// Não usa nome do objeto na fala inicial: quando o alvo é Tasse, mencionar "die Tasse"
// invalidaria a recuperação. Recorda o evento/lugar real e deixa o jogador recuperar o nome.
function evocacao(dados: DadosRevisao, item: ItemEvocado, formas: string[]): Linha {
  const lang = dados.lingua
  const ev0 = dados.evocacao
  const preencher = (l: { fala: string; pt: string }, nome: string, nomeLocal: string): Linha =>
    ({ de: l.fala.replaceAll('{nome}', nome).replaceAll('{nomeLocal}', nomeLocal), pt: l.pt.replaceAll('{nome}', nome).replaceAll('{nomeLocal}', nomeLocal) })
  const origem = item.origem
  const ev = origem.evento && eventById(origem.evento)
  const limpa = (s?: string) => !!s && !revelaAlvo(s, formas, lang)
  if (ev && limpa(ev.de)) return preencher(Object.hasOwn(ev0.eventos || {}, ev.id) ? ev0.eventos![ev.id] : ev0.evento, ev.nome, ev.de)
  const lugar = (Object.hasOwn(LUGARES, origem.lugar) ? LUGARES[origem.lugar] : undefined) || Object.values(LUGARES).find(l => origem.lugar?.includes(l.de))
  if (lugar && lugar.id !== 'casa' && limpa(lugar.de)) return preencher(ev0.lugar, lugar.nome, lugar.de)
  const npc = origem.com && WORLD_NPCS[origem.com]
  if (npc && npc.lingua === lang && limpa(npc.nome)) return preencher(ev0.npc, npc.nome, npc.nome)
  return preencher(ev0.generica, '', '')
}

// Fatia vertical: pedido realmente deixado por uma cliente, não um NPC
// perguntando a tradução de um card. A resposta completa a encomenda.
function encomendaPao(nivel: 'A0' | 'B1', modalidade: ModalidadeCena): Linha {
  const escrever = modalidade === 'pedido-escrito'
  return nivel === 'A0'
    ? { de: `Eine Kundin wartet. Sie möchte etwas aus Mehl und Wasser, in Scheiben. ${escrever ? 'Was schreibe ich auf den Zettel?' : 'Was packe ich ein?'}`, pt: `Uma cliente espera. Quer algo feito de farinha e água, em fatias. ${escrever ? 'O que anoto no recado?' : 'O que embrulho?'}` }
    : { de: `Eine Kundin hat gerade angerufen. Sie braucht etwas aus Mehl und Wasser, am besten schon in Scheiben geschnitten. ${escrever ? 'Was soll ich für meine Kollegin auf den Zettel schreiben?' : 'Was lege ich für sie zurück?'}`, pt: 'Uma cliente acabou de ligar. Precisa de algo feito de farinha e água, de preferência já fatiado. O que separo para ela?' }
}

export function criarCena(lang: string, c: Card, p: Perfil, nivel: Level, modalidade: ModalidadeCena, item?: ItemEvocado): Cena | null {
  const dados = dadosRevisao(lang)
  if (!dados) return null // idioma sem curadoria própria em src/data/rpg/revisao: nada de textos de outro idioma
  const alvo = compact(c.lemma)
  const formas = formasAceitas(c, lang)
  if (!alvo || alvo.length > 120 || !formas.length || formas.some(f => f.length > 120)) return null
  const iniciante = ['A0', 'A1', 'A2'].includes(nivel)
  const m = dados.modelos[modalidade]
  const modelo = { A0: { de: m.A0.fala, pt: m.A0.pt }, B1: { de: m.B1.fala, pt: m.B1.pt }, acao: m.acao }
  const pao = lang === 'de' && p.npc === 'frau-hug' && normalizar(alvo, lang) === 'brot' && !item
  const v = pao ? encomendaPao(iniciante ? 'A0' : 'B1', modalidade) : iniciante ? modelo.A0 : modelo.B1
  const lema = normalizar(alvo, lang)
  const d = Object.hasOwn(dados.dicas, lema) ? dados.dicas[lema] : undefined
  const segura = (s: string) => !!s && s.length <= 240 && !revelaAlvo(s, formas, lang)
  const ctxs = contextosDoCard(c)
  const glosasPt = new Set(ctxs.map(x => compact(x.glosa).toLocaleLowerCase('pt')))
  const ptCard = compact(c.pt)
  const ptLegado = ctxs.find(x => compact(x.tr) === ptCard)?.glosa
  const pt = compact(ptLegado) || ptCard || d?.pt || ''
  const deLimpo = compact(c.de)
  // Nunca injetar glosa em português de cards legados do inventário na fala alemã/TTS.
  const deDoCard = deLimpo && !glosasPt.has(deLimpo.toLocaleLowerCase('pt')) ? deLimpo : ''
  const dicaDe = (iniciante ? d?.A0 : d?.B1) || deDoCard
  // A fala é uma pergunta + descrição, jamais lê a frente/verso do flashcard.
  const descricao = segura(dicaDe) ? dicaDe : ''
  const pedido = iniciante && segura(pt) ? pt : descricao
  if (!pedido || !segura(pedido)) return null
  const e = item && evocacao(dados, item, formas)
  const fala = [e?.de, v.de, pao ? '' : descricao].filter(Boolean).join(' ')
  const glosa = iniciante ? [e?.pt, v.pt].filter(Boolean).join(' ') : undefined
  const origem = item?.origem
  const localSeguro = origem?.lugar && segura(origem.lugar) ? ` em ${origem.lugar}` : ''
  const npcNome = WORLD_NPCS[p.npc]?.nome || 'A pessoa'
  const motivo = origem ? `${npcNome} lembra da sua visita${localSeguro} (${dataPt(origem.quando)}). ${item?.posseAtual ? 'A lembrança está na sua bolsa. ' : ''}${p.motivo}` : p.motivo
  const cloze = compact(c.front.replace(/\*\*[^*]+\*\*/g, '…'))
  const contexto = d?.contexto || (cloze.includes('…') && cloze.length > 4 && segura(cloze) ? cloze : '')
  const categoria = `Pense no assunto desta visita: ${p.assuntos[0]}.`
  const pista1 = contexto && segura(contexto) ? contexto : segura(compact(c.ctx?.tr)) ? compact(c.ctx?.tr)
    : segura(categoria) ? categoria : 'Relacione a descrição ao recado que precisa completar.'
  const letra = normalizar(alvo, lang)[0]
  // Para a pista não revelar integralmente alvos de uma letra, omitimos a inicial nesses casos.
  const inicial = normalizar(alvo, lang).length > 1 ? `“${letra}”` : ''
  const dicaLetra = inicial ? `A forma de dicionário começa com ${inicial}.` : 'É a forma de dicionário, sem o artigo.'
  const pista2 = segura(dicaLetra) ? dicaLetra : inicial
  if (!segura(pista2)) return null
  const cena: Cena = { modalidade, nivel: iniciante ? 'A0/A1' : 'B1', motivo, fala, glosa, acao: pao ? (modalidade === 'pedido-escrito' ? 'Anote em alemão o alimento que a cliente quer.' : 'Diga o que separar para a cliente, em alemão.') : modelo.acao, pedido, pistas: [pista1, pista2, alvo], alvo, formas, opcoes: opcoesPara(dados, c, alvo, formas), sucesso: p.sucesso, reparo: p.reparo, item }
  // Guarda TODOS os campos mostrados antes de submeter, inclusive nomes próprios na cena,
  // pistas leves e glosa. Se o termo é muito genérico para esta fala, não força a revisão.
  if ([cena.fala, cena.glosa || '', cena.motivo, cena.acao, cena.pedido, pista1].some(s => revelaAlvo(s, formas, lang))) return null
  return cena
}
