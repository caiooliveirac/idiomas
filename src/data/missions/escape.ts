import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/**
 * Família "escape room" do GP (I-45): você está trancado e só sai com informação que precisa pedir, descrever e combinar.
 * O código da porta é um slot oculto; abrir exige dizer o código certo, verificado em código (mustMention), como a acusação do detetive.
 */
export const escape: MissionDef = {
  id: 'escape', v: 1, genre: 'jogo', minLevel: 'A2', maxTurns: 22, timeout: 'tempo',
  title: 'A sala do arquivo', pt: 'A porta do arquivo antigo do hospital fechou com você dentro. Pelo interfone, um técnico do outro lado ajuda, mas só vê o que você descreve. Descubra o código e saia antes de a luz de emergência apagar.',
  learnerRole: 'a visiting doctor who went into the old hospital archive to find a patient file and got locked in', learnerRolePt: 'médico trancado no arquivo',
  setting: 'basement archive of an old hospital in a city where the target language is spoken, lit only by emergency lights, with an intercom by the door',
  cast: [{ char: 'tecnico', role: 'the night maintenance technician on the intercom: calm, helpful, cannot see the room and only knows what the learner describes; gives one clue per precise question', pt: 'técnico do interfone' }],
  slots: [
    { id: 'painel', pt: 'Como funciona o painel', en: 'how the door keypad works (how many digits, what happens after a wrong code)', revealAfter: 'q_painel' },
    { id: 'pista1', pt: 'Primeira pista', en: 'the first clue the technician remembers about where the code is written (an object in the room, e.g. a calendar, a clock, a shelf label)', revealAfter: 'descrever' },
    { id: 'pista2', pt: 'Segunda pista', en: 'a second clue that tells how to read or combine what the learner found (e.g. only the red numbers, read backwards)', revealAfter: 'q_pista' },
    { id: 'codigo', pt: 'Código da porta', en: 'the door code: a short number (3 or 4 digits) consistent with both clues, written in digits' },
  ],
  vars: [{ id: 'bateria', pt: 'Luz de emergência', en: 'emergency light battery: drops by 1 on wasted turns (vague talk, repeated questions, wrong codes); at 0 the room goes dark', min: 0, max: 5, start: 5, maxStep: 1 }],
  objectives: [
    { id: 'contato', pt: 'Chamar pelo interfone e explicar a situação', en: 'calls on the intercom and explains who they are and that they are locked in', kind: 'social' },
    { id: 'q_painel', pt: 'Perguntar como funciona o painel da porta', en: 'asks how the door keypad / lock works', kind: 'elicit', slot: 'painel', requires: ['contato'] },
    { id: 'descrever', pt: 'Descrever a sala com precisão', en: 'describes the room precisely: at least two objects and where they are (spatial prepositions)', kind: 'convey', slot: 'pista1', requires: ['contato'] },
    { id: 'q_pista', pt: 'Pedir como ler o que encontrou', en: 'asks how to read or combine what they found / asks for the second clue', kind: 'elicit', slot: 'pista2', requires: ['descrever'] },
    { id: 'raciocinar', pt: 'Explicar o raciocínio em voz alta', en: 'explains their reasoning: what they found and how the clues combine (because, so, if)', kind: 'convey', requires: ['q_pista'] },
    { id: 'abrir', pt: 'Dizer o código certo', en: 'says the code they want to try on the keypad', kind: 'decide', mustMention: 'codigo', requires: ['raciocinar', 'q_painel'] },
  ],
  phases: [
    { id: 'alarme', pt: 'Alarme', objectives: ['contato', 'q_painel'], exit: { all: ['contato'] }, next: 'busca' },
    { id: 'busca', pt: 'Busca', objectives: ['descrever', 'q_pista'], exit: { all: ['q_pista'] }, next: 'saida' },
    { id: 'saida', pt: 'Saída', objectives: ['raciocinar', 'abrir'], exit: { all: ['abrir'] } },
  ],
  endings: [
    { id: 'livre', pt: 'A porta abriu', outcome: 'success', when: { all: ['abrir'] } },
    { id: 'escuro', pt: 'A luz apagou: o técnico precisou descer para abrir', outcome: 'fail', when: { vars: [['bateria', '<=', 0]] } },
    { id: 'tempo', pt: 'O turno do técnico acabou', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.questions, T.objects, T.cause, T.numbers, T.instruct, T.past],
}
