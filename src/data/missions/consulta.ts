import type { MissionDef } from '../../lib/scenario/types'
import { T } from './targets'

/** Protótipo A do GP: consulta no pronto-socorro, com anamnese, explicação e passagem de caso. */
export const consulta: MissionDef = {
  id: 'consulta', v: 1, genre: 'medicina', minLevel: 'A1', maxTurns: 22, timeout: 'tempo',
  title: 'Consulta no pronto-socorro', pt: 'Você atende um paciente, descobre o que ele tem, explica em linguagem simples e passa o caso para a colega.',
  learnerRole: 'a junior doctor on duty in the emergency department', learnerRolePt: 'médico residente de plantão',
  setting: 'emergency department of a city hospital in a country where the target language is spoken; evening shift',
  cast: [
    { char: 'paciente', role: 'the patient, a local adult with a real complaint, a little worried, answers only what is asked', pt: 'paciente' },
    { char: 'colega', role: 'the senior physician on duty, friendly but busy, expects a short structured handover', pt: 'médica sênior' },
  ],
  slots: [
    { id: 'queixa', pt: 'Queixa principal', en: 'main complaint (one concrete symptom)', revealAfter: 'q_queixa' },
    { id: 'inicio', pt: 'Quando começou', en: 'when and how it started', revealAfter: 'q_inicio' },
    { id: 'remedios', pt: 'Remédios em uso', en: 'regular medication (one or two real drug names)', revealAfter: 'q_remedios' },
    { id: 'alergia', pt: 'Alergia', en: 'a drug allergy that matters for treatment', revealAfter: 'q_alergia' },
    { id: 'medo', pt: 'O que o preocupa', en: 'the hidden worry behind the visit (e.g. a relative died of something similar)', revealAfter: 'q_medo' },
    { id: 'hipotese', pt: 'Diagnóstico provável', en: 'the most likely diagnosis given the history (keep it plausible and common)' },
  ],
  vars: [{ id: 'confianca', pt: 'Confiança do paciente', en: 'patient trust (goes up with empathy and clear language, down with jargon or rushing)', min: 0, max: 5, start: 2, maxStep: 1 }],
  objectives: [
    { id: 'apresentar', pt: 'Apresentar-se e explicar seu papel', en: 'introduces themself by name and role', kind: 'social' },
    { id: 'q_queixa', pt: 'Descobrir a queixa principal', en: 'asks what brings the patient / what the problem is', kind: 'elicit', slot: 'queixa' },
    { id: 'q_inicio', pt: 'Descobrir quando começou', en: 'asks since when / how it started', kind: 'elicit', slot: 'inicio', requires: ['q_queixa'] },
    { id: 'q_remedios', pt: 'Perguntar pelos remédios', en: 'asks about regular medication', kind: 'elicit', slot: 'remedios' },
    { id: 'q_alergia', pt: 'Perguntar por alergias', en: 'asks about allergies', kind: 'elicit', slot: 'alergia' },
    { id: 'q_medo', pt: 'Descobrir o que preocupa o paciente', en: 'asks what worries the patient most / their concerns (open, empathic question)', kind: 'elicit', slot: 'medo', optional: true },
    { id: 'explicar', pt: 'Explicar a hipótese em linguagem simples', en: 'explains the likely problem in plain, non-technical language', kind: 'convey', requires: ['q_queixa', 'q_inicio'] },
    { id: 'plano', pt: 'Propor exame ou tratamento e pedir consentimento', en: 'proposes a test or treatment and asks for the patient\'s agreement', kind: 'request', requires: ['explicar'] },
    { id: 'checar', pt: 'Checar se o paciente entendeu', en: 'checks understanding (asks the patient to repeat or if they have questions)', kind: 'social', optional: true },
    { id: 'passagem', pt: 'Passar o caso para a colega em poucas frases', en: 'gives the senior colleague a short structured handover (who, problem, findings, plan)', kind: 'convey' },
  ],
  phases: [
    { id: 'acolher', pt: 'Acolher', objectives: ['apresentar'], exit: { all: ['apresentar'] }, next: 'anamnese', cast: ['paciente'] },
    { id: 'anamnese', pt: 'Anamnese', objectives: ['q_queixa', 'q_inicio', 'q_remedios', 'q_alergia', 'q_medo'], exit: { all: ['q_queixa', 'q_inicio', 'q_remedios', 'q_alergia'] }, next: 'explicar', cast: ['paciente'] },
    { id: 'explicar', pt: 'Explicar e combinar', objectives: ['explicar', 'plano', 'checar'], exit: { all: ['explicar', 'plano'] }, next: 'passagem', cast: ['paciente'] },
    { id: 'passagem', pt: 'Passagem de caso', objectives: ['passagem'], exit: { all: ['passagem'] }, cast: ['colega'] },
  ],
  endings: [
    { id: 'excelente', pt: 'Paciente seguro e caso bem passado', outcome: 'success', when: { all: ['passagem', 'q_medo'], vars: [['confianca', '>=', 3]] } },
    { id: 'ok', pt: 'Caso resolvido', outcome: 'success', when: { all: ['passagem'] } },
    { id: 'desconfianca', pt: 'O paciente perdeu a confiança e pediu outro médico', outcome: 'fail', when: { vars: [['confianca', '<=', 0]], minTurn: 4 } },
    { id: 'tempo', pt: 'O plantão apertou e a consulta ficou pela metade', outcome: 'partial', when: { minTurn: 999 } },
  ],
  targets: [T.questions, T.time, T.past, T.instruct, T.cause, T.polite],
}
