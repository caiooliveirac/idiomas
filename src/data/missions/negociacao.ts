import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/**
 * Família "negociação" do GP (I-45): duas partes com interesses ocultos. O aluno só chega a um acordo bom se descobrir
 * o interesse da outra parte (slot) e fizer uma proposta que o atenda; a distância entre as partes é variável em código.
 */
export const negociacao: MissionDef = {
  id: 'negociacao', v: 1, genre: 'trabalho', minLevel: 'B1', maxTurns: 20, timeout: 'tempo',
  title: 'Contrato com a clínica', pt: 'Uma rede de clínicas quer usar o software da sua startup. A diretora quer pagar menos; você precisa de um contrato que feche as contas. Descubra o que ela realmente precisa e troque concessões.',
  learnerRole: 'co-founder of a small digital-health startup selling a remote patient monitoring service to clinics', learnerRolePt: 'cofundador da startup',
  setting: 'meeting room at the head office of a private clinic network in a country where the target language is spoken; local business etiquette',
  cast: [{ char: 'diretora', role: 'the clinic network\'s operations director: friendly but firm, under budget pressure, has one hidden priority she only reveals to a good listener', pt: 'diretora de operações' }],
  slots: [
    { id: 'oferta_dela', pt: 'Primeira oferta dela', en: 'her opening offer: price per month and contract length, clearly below what the learner needs', revealAfter: 'q_oferta' },
    { id: 'prioridade', pt: 'O que ela realmente precisa', en: 'her hidden priority, more important to her than price (fast rollout before an audit, staff training included, data stored in-country…)', revealAfter: 'q_prioridade' },
    { id: 'limite', pt: 'Até onde ela pode ir', en: 'the maximum she can approve without the board, in local currency per month', revealAfter: 'troca' },
  ],
  vars: [{ id: 'distancia', pt: 'Distância entre as partes', en: 'how far apart the two positions are: falls when the learner listens, trades concessions and justifies with numbers; rises with pressure or rigid demands', min: 0, max: 5, start: 4, maxStep: 1, bad: true }],
  objectives: [
    { id: 'abrir', pt: 'Abrir a reunião e agradecer', en: 'opens the meeting politely and frames the goal (a deal good for both sides)', kind: 'social' },
    { id: 'q_oferta', pt: 'Pedir a proposta dela', en: 'asks for her proposal / what she has in mind', kind: 'elicit', slot: 'oferta_dela', requires: ['abrir'] },
    { id: 'ancorar', pt: 'Apresentar seu preço com argumento', en: 'states their own price or condition and justifies it with a concrete argument (cost, value, results)', kind: 'convey', requires: ['q_oferta'] },
    { id: 'q_prioridade', pt: 'Descobrir o que mais importa para ela', en: 'asks what matters most to her besides price / what would make this a success for her', kind: 'elicit', slot: 'prioridade', requires: ['q_oferta'] },
    { id: 'troca', pt: 'Propor uma troca de concessões', en: 'proposes a conditional trade: if she gives something, the learner gives something linked to her priority', kind: 'request', requires: ['q_prioridade'] },
    { id: 'resumir', pt: 'Resumir o acordo em voz alta', en: 'summarises the agreed terms (price, length, what each side does) to confirm', kind: 'convey', requires: ['troca'] },
    { id: 'fechar', pt: 'Fechar ou adiar com próximo passo', en: 'closes: agrees, or proposes a concrete next step and date', kind: 'decide', requires: ['resumir'] },
  ],
  phases: [
    { id: 'abertura', pt: 'Abertura', objectives: ['abrir', 'q_oferta'], exit: { all: ['q_oferta'] }, next: 'barganha' },
    { id: 'barganha', pt: 'Barganha', objectives: ['ancorar', 'q_prioridade', 'troca'], exit: { all: ['ancorar', 'troca'] }, next: 'acordo' },
    { id: 'acordo', pt: 'Acordo', objectives: ['resumir', 'fechar'], exit: { all: ['fechar'] } },
  ],
  endings: [
    { id: 'ganha_ganha', pt: 'Contrato fechado, bom para os dois', outcome: 'success', when: { all: ['fechar'], vars: [['distancia', '<=', 1]] } },
    { id: 'meio', pt: 'Acordo fechado, mas apertado', outcome: 'partial', when: { all: ['fechar'] } },
    { id: 'impasse', pt: 'Ela encerrou: posições distantes demais', outcome: 'fail', when: { vars: [['distancia', '>=', 5]], minTurn: 4 } },
    { id: 'tempo', pt: 'A reunião acabou sem acordo', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.hedge, T.numbers, T.cause, T.polite, T.compare, T.opinion],
}
