import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/**
 * Família "entrevista de emprego" do GP (I-45): perguntas difíceis que só aparecem quando a anterior foi respondida,
 * uma pergunta de volta do candidato e uma impressão que sobe com respostas concretas (exemplo com situação e resultado).
 */
export const entrevista: MissionDef = {
  id: 'entrevista', v: 1, genre: 'trabalho', minLevel: 'A2', maxTurns: 20, timeout: 'tempo',
  title: 'Entrevista no hospital', pt: 'Você se candidatou a uma vaga de médico assistente num hospital universitário. A chefe do serviço entrevista: trajetória, um caso difícil, uma fraqueza, e no fim a sua pergunta.',
  learnerRole: 'a foreign-trained physician applying for a resident/assistant doctor position', learnerRolePt: 'médico candidato à vaga',
  setting: 'office of the head of department at a university hospital in a country where the target language is spoken; formal register',
  cast: [{ char: 'chefe', role: 'the head of department: experienced, direct, values concrete examples and honesty, slightly sceptical about language skills', pt: 'chefe do serviço' }],
  slots: [
    { id: 'vaga', pt: 'Como é a vaga', en: 'what the position involves: shifts, team, what they expect in the first months', revealAfter: 'q_vaga' },
    { id: 'caso', pt: 'O caso difícil', en: 'the tricky scenario the head asks about (a conflict with a nurse, a mistake, a family that wants everything done)', revealAfter: 'trajetoria' },
    { id: 'duvida', pt: 'A dúvida dela', en: 'her real concern about the candidate (language, recognition of the diploma, night shifts), revealed only if the candidate asks for feedback', revealAfter: 'q_duvida' },
  ],
  vars: [{ id: 'impressao', pt: 'Impressão da chefe', en: 'how convinced the head is: concrete examples and honest answers raise it, vague or memorised answers lower it', min: 0, max: 5, start: 2, maxStep: 1 }],
  objectives: [
    { id: 'apresentar', pt: 'Apresentar-se com formalidade', en: 'greets formally and introduces themself', kind: 'social' },
    { id: 'trajetoria', pt: 'Contar a trajetória no passado', en: 'summarises their training and experience in the past tense with at least one date or duration', kind: 'convey', slot: 'caso', requires: ['apresentar'] },
    { id: 'responder_caso', pt: 'Responder ao caso com situação, ação e resultado', en: 'answers the tricky scenario with a concrete example: situation, what they did, result', kind: 'convey', requires: ['trajetoria'] },
    { id: 'fraqueza', pt: 'Falar de um ponto fraco e do plano', en: 'names one honest weakness and what they are doing about it', kind: 'convey', requires: ['trajetoria'] },
    { id: 'q_vaga', pt: 'Perguntar sobre a vaga', en: 'asks a specific question about the position, team or training', kind: 'elicit', slot: 'vaga' },
    { id: 'q_duvida', pt: 'Pedir um retorno franco', en: 'asks whether she has any doubt or concern about their application', kind: 'elicit', slot: 'duvida', optional: true },
    { id: 'encerrar', pt: 'Encerrar com motivação e próximo passo', en: 'closes: says why they want this job and asks about the next step', kind: 'decide', requires: ['q_vaga'] },
  ],
  phases: [
    { id: 'abertura', pt: 'Abertura', objectives: ['apresentar', 'trajetoria'], exit: { all: ['trajetoria'] }, next: 'perguntas' },
    { id: 'perguntas', pt: 'Perguntas difíceis', objectives: ['responder_caso', 'fraqueza'], exit: { all: ['responder_caso', 'fraqueza'] }, next: 'vez' },
    { id: 'vez', pt: 'Sua vez', objectives: ['q_vaga', 'q_duvida', 'encerrar'], exit: { all: ['encerrar'] } },
  ],
  endings: [
    { id: 'contratado', pt: 'Ela quer você no plantão de teste', outcome: 'success', when: { all: ['encerrar'], vars: [['impressao', '>=', 4]] } },
    { id: 'lista', pt: 'Você foi para a segunda fase', outcome: 'partial', when: { all: ['encerrar'] } },
    { id: 'nao', pt: 'Ela agradeceu e encerrou cedo', outcome: 'fail', when: { vars: [['impressao', '<=', 0]], minTurn: 4 } },
    { id: 'tempo', pt: 'A próxima candidata chegou', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.past, T.time, T.cause, T.questions, T.polite, T.opinion],
}
