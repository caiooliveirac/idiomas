import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

export const congresso: MissionDef = {
  id: 'congresso', v: 1, genre: 'medicina', minLevel: 'A2', maxTurns: 20, timeout: 'tempo',
  title: 'Networking no congresso', pt: 'No intervalo de um congresso de saúde digital, você puxa conversa, troca ideias de pesquisa e marca um próximo contato. A colega do hospital aparece.',
  learnerRole: 'a physician building a digital-health startup, attending a medical informatics congress', learnerRolePt: 'médico e fundador de healthtech',
  setting: 'coffee break of a digital-health / medical informatics congress in a city where the target language is spoken',
  cast: [
    { char: 'pesquisadora', role: 'a researcher who just gave a talk on remote patient monitoring; curious, a bit reserved with strangers', pt: 'pesquisadora' },
    { char: 'colega', role: 'the senior physician from the learner\'s hospital, who happens to be at the congress and joins the conversation', pt: 'médica sênior' },
  ],
  slots: [
    { id: 'pesquisa', pt: 'Pesquisa dela', en: 'her current research project in one sentence (realistic, local)', revealAfter: 'q_pesquisa' },
    { id: 'desafio', pt: 'Maior dificuldade', en: 'the main practical obstacle in her project (data protection, adherence, reimbursement…)', revealAfter: 'q_desafio' },
    { id: 'evento', pt: 'Próximo encontro', en: 'a concrete next opportunity to meet (workshop, lab visit, call) with day', revealAfter: 'contato' },
  ],
  vars: [{ id: 'abertura', pt: 'Abertura da pesquisadora', en: 'how open the researcher is to collaborate', min: 0, max: 5, start: 1, maxStep: 1 }],
  objectives: [
    { id: 'abordar', pt: 'Puxar conversa sobre a palestra', en: 'starts small talk referring to her talk or the congress', kind: 'social' },
    { id: 'apresentar', pt: 'Apresentar-se e o seu projeto', en: 'introduces themself and their project briefly', kind: 'convey', requires: ['abordar'] },
    { id: 'q_pesquisa', pt: 'Perguntar sobre a pesquisa dela', en: 'asks about her research', kind: 'elicit', slot: 'pesquisa' },
    { id: 'q_desafio', pt: 'Descobrir a maior dificuldade dela', en: 'asks about difficulties or challenges in her project', kind: 'elicit', slot: 'desafio', requires: ['q_pesquisa'] },
    { id: 'conectar', pt: 'Ligar o seu projeto ao dela', en: 'connects their project to her challenge with a concrete idea', kind: 'convey', requires: ['q_desafio'] },
    { id: 'apresentar_colega', pt: 'Apresentar a colega à pesquisadora', en: 'introduces the senior colleague to the researcher', kind: 'social', optional: true },
    { id: 'contato', pt: 'Combinar um próximo contato', en: 'proposes a next step and exchanges contact details', kind: 'request', requires: ['conectar'] },
  ],
  phases: [
    { id: 'abordar', pt: 'Abordagem', objectives: ['abordar', 'apresentar'], exit: { all: ['apresentar'] }, next: 'trocar', cast: ['pesquisadora'] },
    { id: 'trocar', pt: 'Troca', objectives: ['q_pesquisa', 'q_desafio', 'conectar'], exit: { all: ['conectar'] }, next: 'combinar', cast: ['pesquisadora'] },
    { id: 'combinar', pt: 'A colega chega', objectives: ['apresentar_colega', 'contato'], exit: { all: ['contato'] }, cast: ['pesquisadora', 'colega'] },
  ],
  endings: [
    { id: 'parceria', pt: 'Encontro marcado para colaborar', outcome: 'success', when: { all: ['contato'], vars: [['abertura', '>=', 3]] } },
    { id: 'cartao', pt: 'Cartões trocados, sem compromisso', outcome: 'partial', when: { all: ['contato'] } },
    { id: 'tempo', pt: 'O intervalo acabou', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.questions, T.opinion, T.reported, T.hedge, T.cause, T.past],
}
