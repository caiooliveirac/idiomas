import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

export const aeroporto: MissionDef = {
  id: 'aeroporto', v: 1, genre: 'viagem', minLevel: 'A1', maxTurns: 18, timeout: 'tempo',
  title: 'Mala perdida no aeroporto', pt: 'Sua mala não chegou. Você descreve o voo e a mala, entende o procedimento e confirma o número do protocolo.',
  learnerRole: 'a traveller who just landed for a medical conference; the suitcase did not arrive', learnerRolePt: 'viajante a caminho de um congresso',
  setting: 'lost-and-found / baggage service desk at the main airport of a country where the target language is spoken',
  cast: [{ char: 'atendente', role: 'the baggage-service agent, efficient, follows the procedure, uses standard airport phrases', pt: 'atendente' }],
  slots: [
    { id: 'onde', pt: 'Onde está a mala', en: 'where the suitcase probably is (stayed at the transfer airport, will come on a later flight)', revealAfter: 'q_onde' },
    { id: 'prazo', pt: 'Quando chega', en: 'when it will be delivered and how', revealAfter: 'q_prazo' },
    { id: 'protocolo', pt: 'Número do protocolo', en: 'a file reference code (3 letters + 5 digits, e.g. FRA12345)', revealAfter: 'endereco' },
    { id: 'reembolso', pt: 'O que a companhia paga', en: 'what the airline reimburses for essentials and up to which amount', revealAfter: 'q_reembolso' },
  ],
  vars: [],
  objectives: [
    { id: 'relatar', pt: 'Dizer o que aconteceu e o número do voo', en: 'explains the suitcase did not arrive and gives the flight', kind: 'convey' },
    { id: 'descrever', pt: 'Descrever a mala', en: 'describes the suitcase (colour, size, material, distinctive features)', kind: 'convey', requires: ['relatar'] },
    { id: 'q_onde', pt: 'Perguntar onde a mala está', en: 'asks where the suitcase is', kind: 'elicit', slot: 'onde', requires: ['relatar'] },
    { id: 'endereco', pt: 'Dar o endereço de entrega', en: 'gives the delivery address (hotel name and street)', kind: 'convey', requires: ['descrever'] },
    { id: 'q_prazo', pt: 'Perguntar quando chega', en: 'asks when / how it will be delivered', kind: 'elicit', slot: 'prazo' },
    { id: 'q_reembolso', pt: 'Perguntar o que pode comprar enquanto isso', en: 'asks whether they can buy essentials and get reimbursed', kind: 'elicit', slot: 'reembolso', optional: true },
    { id: 'confirmar', pt: 'Confirmar o número do protocolo em voz alta', en: 'repeats the file reference back to confirm it', kind: 'decide', mustMention: 'protocolo', requires: ['endereco'] },
  ],
  phases: [
    { id: 'relatar', pt: 'Relatar', objectives: ['relatar', 'descrever', 'q_onde'], exit: { all: ['relatar', 'descrever'] }, next: 'resolver' },
    { id: 'resolver', pt: 'Resolver', objectives: ['endereco', 'q_prazo', 'q_reembolso', 'confirmar'], exit: { all: ['confirmar'] } },
  ],
  endings: [
    { id: 'resolvido', pt: 'Mala a caminho do hotel', outcome: 'success', when: { all: ['confirmar', 'q_prazo'] } },
    { id: 'quase', pt: 'Protocolo aberto, mas você não sabe quando a mala chega', outcome: 'partial', when: { all: ['confirmar'] } },
    { id: 'tempo', pt: 'A fila andou e você ficou sem protocolo', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.past, T.objects, T.numbers, T.questions, T.polite, T.time],
}
