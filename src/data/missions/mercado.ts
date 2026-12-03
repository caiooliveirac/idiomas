import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/**
 * Família "mercado com orçamento" do GP (I-45): compras numa feira com dinheiro contado.
 * O orçamento é uma variável em código: o Claude só propõe o gasto de cada compra (passo limitado) e o final de
 * "estourou" é decidido pela condição, não pelo modelo (D-02).
 */
export const mercado: MissionDef = {
  id: 'mercado', v: 1, genre: 'cotidiano', minLevel: 'A1', maxTurns: 18, timeout: 'tempo',
  title: 'Feira com orçamento', pt: 'Você recebe amigos para jantar e tem um valor fixo para gastar na feira. Pergunte preços, compare, peça a quantidade certa e não passe do orçamento.',
  learnerRole: 'someone hosting four friends for dinner tonight, shopping at an open-air market with a fixed amount of cash', learnerRolePt: 'anfitrião do jantar',
  setting: 'busy open-air food market on a Saturday morning in a city where the target language is spoken; prices in the local currency',
  cast: [
    { char: 'feirante', role: 'a talkative market stallholder selling vegetables, fruit and cheese; proud of the products, open to a small discount for a friendly, polite customer', pt: 'feirante' },
  ],
  slots: [
    { id: 'orcamento', pt: 'Seu orçamento', en: 'the cash the learner has for the whole shopping, a round amount in local currency (shown to the learner at the start)' },
    { id: 'precos', pt: 'Preços do dia', en: 'today\'s prices per kilo or unit for three products the learner needs (local currency)', revealAfter: 'q_precos' },
    { id: 'oferta', pt: 'Oferta escondida', en: 'one deal the stallholder only mentions if asked (two for one, end-of-day price, a cheaper variety)', revealAfter: 'q_oferta' },
    { id: 'total', pt: 'Total da compra', en: 'the total the stallholder charges, consistent with prices and quantities agreed', revealAfter: 'q_total' },
  ],
  vars: [{ id: 'gasto', pt: 'Parte do orçamento gasta', en: 'share of the budget already spent, from 0 (nothing) to 10 (all of it); each purchase raises it in proportion to its price', min: 0, max: 10, start: 0, maxStep: 3, bad: true }],
  objectives: [
    { id: 'cumprimentar', pt: 'Cumprimentar e dizer o que procura', en: 'greets the stallholder and says what they are looking for and for how many people', kind: 'social' },
    { id: 'q_precos', pt: 'Perguntar os preços', en: 'asks the prices of the products they need', kind: 'elicit', slot: 'precos', requires: ['cumprimentar'] },
    { id: 'comparar', pt: 'Comparar duas opções', en: 'compares two products or varieties (price, quality, freshness) before choosing', kind: 'convey', requires: ['q_precos'] },
    { id: 'q_oferta', pt: 'Perguntar se há alguma oferta', en: 'asks whether there is a discount, a deal or something cheaper', kind: 'elicit', slot: 'oferta', optional: true },
    { id: 'pedir', pt: 'Pedir quantidades exatas', en: 'orders precise quantities (kilos, grams, units) of at least two products', kind: 'request', requires: ['q_precos'] },
    { id: 'q_total', pt: 'Perguntar o total', en: 'asks how much everything costs in total', kind: 'elicit', slot: 'total', requires: ['pedir'] },
    { id: 'conferir', pt: 'Conferir o troco ou ajustar a compra', en: 'checks the total against their budget and either pays and checks the change, or removes/changes an item to fit the budget', kind: 'decide', requires: ['q_total'] },
  ],
  phases: [
    { id: 'chegar', pt: 'Chegada', objectives: ['cumprimentar', 'q_precos', 'q_oferta'], exit: { all: ['q_precos'] }, next: 'escolher' },
    { id: 'escolher', pt: 'Escolha', objectives: ['comparar', 'pedir'], exit: { all: ['pedir'] }, next: 'pagar' },
    { id: 'pagar', pt: 'Pagamento', objectives: ['q_total', 'conferir'], exit: { all: ['conferir'] } },
  ],
  endings: [
    { id: 'estourou', pt: 'O dinheiro não deu', outcome: 'fail', when: { vars: [['gasto', '>=', 10]] } },
    { id: 'economia', pt: 'Compra feita e sobrou dinheiro', outcome: 'success', when: { all: ['conferir', 'comparar'], vars: [['gasto', '<=', 8]] } },
    { id: 'justo', pt: 'Compra feita no limite', outcome: 'partial', when: { all: ['conferir'] } },
    { id: 'tempo', pt: 'A feira fechou', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.numbers, T.compare, T.polite, T.questions, T.objects],
}
