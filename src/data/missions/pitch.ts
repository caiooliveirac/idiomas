import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

export const pitch: MissionDef = {
  id: 'pitch', v: 1, genre: 'startup', minLevel: 'A2', maxTurns: 18, timeout: 'tempo',
  title: 'Pitch para investidora', pt: 'Você tem dez minutos com uma investidora de saúde digital: problema, solução, objeções difíceis e o pedido.',
  learnerRole: 'founder of an early-stage digital-health startup (remote monitoring for heart-failure patients)', learnerRolePt: 'fundador de startup de saúde digital',
  setting: 'short meeting in the office of a health-tech venture fund in a country where the target language is spoken',
  cast: [{ char: 'investidora', role: 'a partner at a health-tech fund, sharp and sceptical, asks hard questions, respects precise numbers', pt: 'investidora' }],
  slots: [
    { id: 'objecao1', pt: 'Objeção regulatória', en: 'her main regulatory objection (local medical-device or reimbursement rules)', revealAfter: 'solucao' },
    { id: 'objecao2', pt: 'Objeção de mercado', en: 'her market objection (who pays, sales cycle to hospitals, competition)', revealAfter: 'resp1' },
    { id: 'tese', pt: 'O que ela procura', en: 'what her fund really looks for in a deal (stage, ticket size, traction metric)', revealAfter: 'q_tese' },
  ],
  vars: [{ id: 'interesse', pt: 'Interesse da investidora', en: 'investor interest (precise answers and numbers raise it, vagueness lowers it)', min: 0, max: 5, start: 1, maxStep: 1 }],
  objectives: [
    { id: 'abrir', pt: 'Abrir com o problema', en: 'opens with the problem and why it matters', kind: 'convey' },
    { id: 'solucao', pt: 'Explicar a solução', en: 'explains the solution and how it works', kind: 'convey', requires: ['abrir'] },
    { id: 'resp1', pt: 'Responder à objeção regulatória', en: 'answers the regulatory objection concretely', kind: 'convey', requires: ['solucao'] },
    { id: 'resp2', pt: 'Responder à objeção de mercado', en: 'answers the market objection concretely', kind: 'convey', requires: ['resp1'] },
    { id: 'q_tese', pt: 'Perguntar o que o fundo procura', en: 'asks what the fund looks for / its investment thesis', kind: 'elicit', slot: 'tese', optional: true },
    { id: 'pedido', pt: 'Fazer o pedido (valor e uso)', en: 'makes the ask: amount and what it will be used for', kind: 'request', requires: ['resp2'] },
  ],
  phases: [
    { id: 'apresentar', pt: 'Apresentação', objectives: ['abrir', 'solucao'], exit: { all: ['solucao'] }, next: 'objecoes' },
    { id: 'objecoes', pt: 'Objeções', objectives: ['resp1', 'resp2', 'q_tese'], exit: { all: ['resp2'] }, next: 'pedido' },
    { id: 'pedido', pt: 'Pedido', objectives: ['pedido'], exit: { all: ['pedido'] } },
  ],
  endings: [
    { id: 'term', pt: 'Ela quer marcar a due diligence', outcome: 'success', when: { all: ['pedido'], vars: [['interesse', '>=', 3]] } },
    { id: 'talvez', pt: 'Ela vai pensar', outcome: 'partial', when: { all: ['pedido'] } },
    { id: 'nao', pt: 'Ela encerrou a reunião', outcome: 'fail', when: { vars: [['interesse', '<=', 0]], minTurn: 5 } },
    { id: 'tempo', pt: 'Os dez minutos acabaram', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.cause, T.numbers, T.opinion, T.hedge, T.compare, T.polite],
}
