import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

export const aluguel: MissionDef = {
  id: 'aluguel', v: 1, genre: 'burocracia', minLevel: 'A1', maxTurns: 20, timeout: 'tempo',
  title: 'Alugar um apartamento', pt: 'Você visita um apartamento, descobre as condições, negocia e sai sabendo quais documentos levar.',
  learnerRole: 'a foreign doctor who just moved to the city for a hospital job and needs a flat quickly', learnerRolePt: 'médico estrangeiro recém-chegado',
  setting: 'viewing of a small rented flat in a typical residential building of a city where the target language is spoken',
  cast: [{ char: 'senhorio', role: 'the landlord/landlady, cautious with foreigners at first, warms up with clear, polite answers; follows local rental customs', pt: 'senhorio' }],
  slots: [
    { id: 'valor', pt: 'Aluguel', en: 'monthly rent with currency, and whether utilities are included', revealAfter: 'q_valor' },
    { id: 'caucao', pt: 'Caução', en: 'deposit amount (local custom)', revealAfter: 'q_caucao' },
    { id: 'data', pt: 'Disponível a partir de', en: 'date the flat is free', revealAfter: 'q_data' },
    { id: 'docs', pt: 'Documentos exigidos', en: 'two or three documents the landlord requires (local custom, e.g. proof of income, ID, previous landlord reference)', revealAfter: 'q_docs' },
    { id: 'problema', pt: 'Defeito escondido', en: 'one hidden problem of the flat the landlord only admits if asked directly (noise, heating, mould…)', revealAfter: 'q_problema' },
  ],
  vars: [{ id: 'interesse', pt: 'Disposição do senhorio', en: 'how willing the landlord is to rent to the learner', min: 0, max: 5, start: 2, maxStep: 1 }],
  objectives: [
    { id: 'cumprimentar', pt: 'Cumprimentar e dizer quem você é', en: 'greets and says who they are and why they are here', kind: 'social' },
    { id: 'q_valor', pt: 'Perguntar o valor do aluguel', en: 'asks about the rent / costs', kind: 'elicit', slot: 'valor' },
    { id: 'q_caucao', pt: 'Perguntar pela caução', en: 'asks about the deposit', kind: 'elicit', slot: 'caucao' },
    { id: 'q_data', pt: 'Perguntar quando fica livre', en: 'asks when the flat is available / when they can move in', kind: 'elicit', slot: 'data' },
    { id: 'q_problema', pt: 'Perguntar por defeitos', en: 'asks directly about problems with the flat (noise, heating, damage, neighbours)', kind: 'elicit', slot: 'problema', optional: true },
    { id: 'convencer', pt: 'Mostrar que é um bom inquilino', en: 'convinces the landlord they are a reliable tenant (job, income, habits)', kind: 'convey', requires: ['cumprimentar'] },
    { id: 'negociar', pt: 'Negociar uma condição', en: 'negotiates one condition (lower deposit, earlier date, repair before moving in, furniture)', kind: 'request', requires: ['q_valor'] },
    { id: 'q_docs', pt: 'Perguntar quais documentos levar', en: 'asks which documents are needed', kind: 'elicit', slot: 'docs' },
    { id: 'combinar', pt: 'Combinar o próximo passo', en: 'agrees on the next step (when to bring documents, sign, call)', kind: 'decide', requires: ['q_docs'] },
  ],
  phases: [
    { id: 'visita', pt: 'Visita', objectives: ['cumprimentar', 'q_valor', 'q_caucao', 'q_data', 'q_problema'], exit: { all: ['cumprimentar', 'q_valor', 'q_data'] }, next: 'negociar' },
    { id: 'negociar', pt: 'Negociação', objectives: ['convencer', 'negociar'], exit: { all: ['convencer', 'negociar'] }, next: 'fechar' },
    { id: 'fechar', pt: 'Fechar', objectives: ['q_docs', 'combinar'], exit: { all: ['combinar'] } },
  ],
  endings: [
    { id: 'chave', pt: 'Apartamento garantido', outcome: 'success', when: { all: ['combinar'], vars: [['interesse', '>=', 3]] } },
    { id: 'lista', pt: 'Você entrou na lista de interessados', outcome: 'partial', when: { all: ['combinar'] } },
    { id: 'recusa', pt: 'O senhorio preferiu outro inquilino', outcome: 'fail', when: { vars: [['interesse', '<=', 0]], minTurn: 4 } },
    { id: 'tempo', pt: 'A visita acabou sem acordo', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.questions, T.polite, T.numbers, T.hedge, T.compare, T.cause],
}
