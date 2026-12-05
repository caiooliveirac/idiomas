// Palco por lugar da #427. O transporte não conhece esta quest: o próximo
// ato só existe junto à pessoa, sua banca ou à caixa de entregas autorizada.
import { moradorPorId, ondeEstaMorador, proximaAparicao } from '../../rpg/npc'
import { LUGARES, quandoPt } from '../../rpg/routines'
import { options, nodeOf, type Run } from '../../rpg/quest'
import { count, type Inventory } from '../../rpg/items'
import { TRAVESSIA_ID, TRAVESSIA_ITEMS, travessiaLineFor, travessiaQuest } from '../../rpg/packs/travessia-saint-claire'
import type { StageInteraction, StageText } from './types'
import type { StageAction, StageSnapshot } from './bridge'
import { PRESENCE_TABLES } from '../presence'
import { FREIBURG, SAINT_CLAIRE } from './sites'

export const TRAVESSIA_TARGETS = {
  yilmaz: 'tsc-encomenda-banca', odile: 'tsc-banca-odile', marcel: 'tsc-casier-cafe',
  engano: 'ardoise-pain', pista: 'tsc-endereco-corrigido',
} as const
const T = TRAVESSIA_TARGETS
export const TRAVESSIA_DEF = travessiaQuest()

export const TRAVESSIA_RESPOSTAS: Record<string, StageText> = {
  'tsc-retirar': { lingua: 'de', texto: 'Danke! Die Kiste ist jetzt bei Ihnen. Grüßen Sie Odile von mir!', glosa: 'Obrigada! O caixote está com você. Mande lembranças a Odile!' },
  'tsc-endereco': { lingua: 'fr', texto: 'Gardez le colis. La nouvelle adresse est au kiosque, sur la place.', glosa: 'Guarde a encomenda. O endereço novo está no quiosque da praça.' },
  'tsc-corrigir': { lingua: 'fr', texto: 'Au marché ou au café des Tilleuls : vous avez le choix.', glosa: 'Na feira ou no Café des Tilleuls: você escolhe.' },
  'tsc-odile': { lingua: 'fr', texto: 'Merci ! Voilà le pot pour Frau Yilmaz. Bon retour à Freiburg !', glosa: 'Obrigada! Aqui está o pote para Frau Yilmaz. Boa volta a Freiburg!' },
  'tsc-marcel': { lingua: 'fr', texto: 'Caisse pour Odile : reçue. Pot pour Frau Yilmaz : remis. Merci !', glosa: 'Caixote para Odile: recebido. Pote para Frau Yilmaz: entregue. Obrigado!' },
  'tsc-fechar': { lingua: 'de', texto: 'Die Kiste ist bei Odile, und das Glas ist hier. Vielen Dank für Ihre Mühe!', glosa: 'A caixa está com Odile, e o pote está aqui. Muito obrigada pelo seu esforço!' },
}

const nameByTarget: Readonly<Record<string, string>> = {
  [T.yilmaz]: 'frau-yilmaz', 'markt-yilmaz': 'frau-yilmaz', mercado: 'frau-yilmaz', 'frau-yilmaz': 'frau-yilmaz',
  [T.odile]: 'sc-odile', 'sc-odile': 'sc-odile',
  [T.marcel]: 'sc-marcel', 'terrasse-cafe': 'sc-marcel', 'sc-marcel': 'sc-marcel',
  lucie: 'lucie', [T.engano]: 'lucie',
}
export const travessiaNpcAt = (target: string) => nameByTarget[target]
const isCounter = (target: string) => [T.yilmaz, T.odile, T.marcel, 'markt-yilmaz', 'terrasse-cafe', 'mercado', T.engano, T.pista].includes(target)

function present(id: string, now: Date, atWork = false) {
  const person = moradorPorId(id, id === 'frau-yilmaz' ? 'de' : 'fr')
  // Antes de #425 integrar, o balcão autoral continua jogável. Não criar
  // outro corpo, NPC, relógio ou ficha; quando a ficha chegar, ela manda.
  if (!person) return true
  const p = ondeEstaMorador(person, now)
  if (!p.naCidade) return false
  if (atWork) return p.trabalhando && p.lugar.id === person.rotina.trabalho
  return p.trabalhando && p.lugar.id === person.rotina.trabalho || !!PRESENCE_TABLES[person.regiao]?.spots[p.lugar.id]?.length
}

export function travessiaStageActions(s: StageSnapshot | null, region: string, target: string, now: Date): StageAction[] {
  const run = s?.runs[TRAVESSIA_ID]
  if (!s || !run || run.terminada || nodeOf(TRAVESSIA_DEF, run.no).regiao !== region) return []
  const npc = travessiaNpcAt(target)
  const allowed = (edge: string) => {
    switch (edge) {
      case 'tsc-retirar': case 'tsc-fechar':
        return region === FREIBURG && npc === 'frau-yilmaz' && (isCounter(target) || present(npc, now))
      case 'tsc-odile':
        return region === SAINT_CLAIRE && npc === 'sc-odile' && present(npc, now, target === T.odile)
      case 'tsc-marcel':
        return region === SAINT_CLAIRE && npc === 'sc-marcel' && (isCounter(target) || present(npc, now))
      case 'tsc-endereco':
        return region === SAINT_CLAIRE && (target === T.engano || target === 'lucie' && present('lucie', now))
      case 'tsc-corrigir':
        return region === SAINT_CLAIRE && target === T.pista
      default: return false
    }
  }
  const opts = options(TRAVESSIA_DEF, run, s.inv).filter(o => !o.bloqueio).map(o => o.edge)
  return opts.filter(e => !e.assistida && allowed(e.id)).map(edge => {
    const assisted = opts.find(e => e.id === edge.id + '-ajuda')
    const interaction: StageInteraction = {
      id: edge.id, local: region, alvo: target, tipo: 'fala', arestas: [edge.id, assisted?.id].filter(Boolean),
      fala: edge.id, resposta: TRAVESSIA_RESPOSTAS[edge.id],
    }
    return { quest: TRAVESSIA_ID, edge, assisted, line: travessiaLineFor(edge.id), interaction }
  })
}

export function travessiaObjective(run: Run | undefined) {
  return run && !run.terminada && run.no !== TRAVESSIA_DEF.inicio
    ? { title: TRAVESSIA_DEF.titulo, node: nodeOf(TRAVESSIA_DEF, run.no) } : null
}

export function travessiaAtlasReason(run: Run | undefined): { region: string; text: string } | null {
  if (!travessiaObjective(run)) return null
  return run!.no === 'volta'
    ? { region: FREIBURG, text: 'Frau Yilmaz espera o pote de Odile' }
    : { region: SAINT_CLAIRE, text: 'Odile espera a encomenda' }
}

export function travessiaHint(target: string, now: Date) {
  const id = travessiaNpcAt(target)
  if (!id || !['frau-yilmaz', 'sc-odile', 'sc-marcel'].includes(id)) return ''
  const person = moradorPorId(id, id === 'frau-yilmaz' ? 'de' : 'fr')
  const fallback = id === 'sc-odile' ? 'Se Odile não estiver na banca, leve ao armário de entregas de Marcel no Café des Tilleuls.'
    : id === 'sc-marcel' ? 'O armário autorizado do café permanece acessível, mesmo se Marcel estiver fora.'
      : 'Se Yilmaz estiver fora, o recado e o compartimento de entregas ficam na banca.'
  if (!person) return fallback
  const p = ondeEstaMorador(person, now)
  const work = person.rotina.trabalho
  const next = work && (!p.trabalhando || p.lugar.id !== work) ? proximaAparicao(person, work, now) : null
  return [`${person.nome}: ${p.lugar.nome} · ${p.faz}${p.ate ? ', até ' + p.ate : ''}.`,
    next ? `No trabalho de novo ${quandoPt(next, now)} (${LUGARES[work!]?.nome || work}).` : '', fallback].filter(Boolean).join(' ')
}

export function travessiaBag(inv: Inventory) {
  return Object.values(TRAVESSIA_ITEMS).filter(id => count(inv, id) > 0)
}

export function travessiaTargetText(s: StageSnapshot | null, region: string, target: string, now: Date): StageText[] {
  const npc = travessiaNpcAt(target)
  if ((region !== FREIBURG && region !== SAINT_CLAIRE) || !npc) return []
  const lang = region === FREIBURG ? 'de' : 'fr'
  const fav = s?.travessiaMemories?.[lang]?.npcs[npc]?.favores.some(f => f.id === TRAVESSIA_ID)
  if (fav) {
    if (npc === 'frau-yilmaz') return [{ lingua: 'de', texto: 'Ach, Sie sind wieder da! Odiles Mirabellenmarmelade war wunderbar. Danke noch einmal!', glosa: 'Ah, você voltou! A geleia de mirabelas de Odile estava maravilhosa. Obrigada mais uma vez!' }]
    if (npc === 'sc-odile' && target === T.odile && !present(npc, now, true)) return [{ lingua: 'fr', texto: 'Merci encore pour mes étiquettes ! Je suis absente pour le moment. — Odile', glosa: 'Obrigada de novo pelas etiquetas! Estou ausente neste momento. — Odile' }]
    if (npc === 'sc-odile') return [{ lingua: 'fr', texto: 'Ah, vous revoilà ! Merci encore pour mes étiquettes. Regardez, elles sont sur mes pots !', glosa: 'Ah, você voltou! Obrigada de novo pelas etiquetas. Veja, estão nos meus potes!' }]
    if (npc === 'lucie') return [{ lingua: 'fr', texto: 'Bonjour ! Merci d’avoir signalé cette ancienne adresse. Vous savez maintenant où déposer le colis !', glosa: 'Olá! Obrigada por avisar sobre aquele endereço antigo. Agora você sabe onde deixar a encomenda!' }]
    if (npc === 'sc-marcel') return [{ lingua: 'fr', texto: 'Bonjour ! Je me souviens de la caisse d’Odile. Grâce à vous, elle est arrivée !', glosa: 'Olá! Lembro do caixote de Odile. Graças a você, ele chegou!' }]
  }
  if (target === T.odile && s?.runs[TRAVESSIA_ID]?.no === 'entrega' && !present('sc-odile', now, true))
    return [{ lingua: 'fr', texto: 'Je suis absente. Pour les livraisons, adressez-vous à Marcel au café des Tilleuls. — Odile', glosa: 'Estou ausente. Para entregas, procure Marcel no Café des Tilleuls. — Odile' }]
  return []
}
