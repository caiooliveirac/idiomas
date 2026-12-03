import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/** Família "detetive" do GP: interrogatório com pistas ocultas; acusar exige citar o nome certo (verificado em código). */
export const detetive: MissionDef = {
  id: 'detetive', v: 1, genre: 'jogo', minLevel: 'A2', maxTurns: 24, timeout: 'tempo',
  title: 'O notebook sumido', pt: 'O notebook com dados de pacientes sumiu da sala de uma startup. Você interroga a testemunha, cruza as pistas e acusa a pessoa certa.',
  learnerRole: 'an external data-protection investigator called in by a small health-tech startup', learnerRolePt: 'investigador de proteção de dados',
  setting: 'meeting room of a small health-tech startup office, the morning after a laptop with patient data disappeared',
  cast: [{ char: 'testemunha', role: 'the office manager who was there that evening; cooperative but nervous, answers precisely what is asked and nothing more', pt: 'testemunha' }],
  slots: [
    { id: 'hora', pt: 'Quando foi visto pela última vez', en: 'when the laptop was last seen and by whom', revealAfter: 'q_hora' },
    { id: 'suspeitos', pt: 'Quem estava no escritório', en: 'three people who were in the office that evening, with first and last names and roles', revealAfter: 'q_quem' },
    { id: 'detalhe', pt: 'Detalhe estranho', en: 'one odd detail the witness noticed (door code used late, a taxi, a deleted calendar entry)', revealAfter: 'q_detalhe' },
    { id: 'alibi', pt: 'Álibi que não fecha', en: 'which suspect\'s alibi contradicts the odd detail', revealAfter: 'q_alibi' },
    { id: 'culpado', pt: 'Culpado', en: 'the full name of the guilty person (one of the three suspects, consistent with the clues)' },
  ],
  vars: [{ id: 'nervos', pt: 'Nervosismo da testemunha', en: 'witness stress: rises with aggressive or accusing questions, falls with calm ones; at 5 the witness stops talking', min: 0, max: 5, start: 2, maxStep: 1, bad: true }],
  objectives: [
    { id: 'acalmar', pt: 'Apresentar-se e acalmar a testemunha', en: 'introduces themself and reassures the witness', kind: 'social' },
    { id: 'q_hora', pt: 'Descobrir quando o notebook foi visto', en: 'asks when the laptop was last seen', kind: 'elicit', slot: 'hora' },
    { id: 'q_quem', pt: 'Descobrir quem estava lá', en: 'asks who was in the office that evening', kind: 'elicit', slot: 'suspeitos' },
    { id: 'q_detalhe', pt: 'Descobrir algo fora do comum', en: 'asks whether anything unusual happened', kind: 'elicit', slot: 'detalhe', requires: ['q_quem'] },
    { id: 'q_alibi', pt: 'Confrontar um álibi', en: 'asks about where a specific suspect was / checks an alibi', kind: 'elicit', slot: 'alibi', requires: ['q_detalhe'] },
    { id: 'reconstruir', pt: 'Reconstruir a noite em voz alta', en: 'summarises the sequence of events in their own words', kind: 'convey', requires: ['q_alibi', 'q_hora'] },
    { id: 'acusar', pt: 'Acusar o culpado pelo nome', en: 'names the person they believe took the laptop', kind: 'decide', mustMention: 'culpado', exclusiveFrom: 'suspeitos', requires: ['reconstruir'] },
  ],
  phases: [
    { id: 'entrada', pt: 'Entrada', objectives: ['acalmar'], exit: { all: ['acalmar'] }, next: 'interrogar' },
    { id: 'interrogar', pt: 'Interrogatório', objectives: ['q_hora', 'q_quem', 'q_detalhe', 'q_alibi'], exit: { all: ['q_alibi', 'q_hora'] }, next: 'deduzir' },
    { id: 'deduzir', pt: 'Dedução', objectives: ['reconstruir', 'acusar'], exit: { all: ['acusar'] } },
  ],
  endings: [
    { id: 'resolvido', pt: 'Caso resolvido', outcome: 'success', when: { all: ['acusar'] } },
    { id: 'calou', pt: 'A testemunha se fechou e pediu um advogado', outcome: 'fail', when: { vars: [['nervos', '>=', 5]] } },
    { id: 'tempo', pt: 'O caso esfriou', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.past, T.questions, T.reported, T.time, T.objects, T.cause],
}
