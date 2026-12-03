import { describe, it, expect } from 'vitest'
import { MISSIONS, missionById } from '../../data/missions'
import { validateMission, phasePath } from './validate'
import { newRun, step, finish, openObjectives, revealable, summary, grade, retry, stalled } from './engine'
import { normQ, quoteIn, mentions } from './normalize'
import { pickTargets } from './director'
import { newCharacter, remember, recall, meet, forget, MEM_CAP } from './memory'
import type { MissionDef, MissionRun, Proposal } from './types'
import { toEventInput } from './evidence'
import { makeEvent, validateEvent } from '../events'

const consulta = missionById('consulta')!
const W = { queixa: 'Brustschmerzen', inicio: 'seit gestern Abend', remedios: 'Ramipril', alergia: 'Penicillin', medo: 'Vater hatte Herzinfarkt', hipotese: 'Angina pectoris' }
const start = (m: MissionDef = consulta, lang = 'de', world: Record<string, string> = W) => newRun(m, lang, 'B1', { world, names: { paciente: 'Herr Brandt', colega: 'Dr. Lena Vogt' }, targets: ['questions', 'time'] }, 1000, 'r1')
const say = (run: MissionRun, t: string, p: Proposal, m: MissionDef = consulta) => step(m, run, t, p, 2000 + run.turn)

describe('biblioteca de missões', () => {
  it('as 6 missões do W06 abrem a biblioteca e todas passam no validador', () => {
    expect(MISSIONS.slice(0, 6).map(m => m.id)).toEqual(['consulta', 'aluguel', 'aeroporto', 'congresso', 'pitch', 'detetive'])
    for (const m of MISSIONS) expect(validateMission(m), m.id).toEqual([])
  })
  it('o caminho de fases passa por todas as fases', () => {
    for (const m of MISSIONS) expect(phasePath(m)).toEqual(m.phases.map(p => p.id))
  })
})

describe('validador pega erros de autoria', () => {
  const broken = (f: (m: MissionDef) => void) => { const m = structuredClone(consulta); f(m); return validateMission(m) }
  it('id duplicado', () => expect(broken(m => m.objectives.push({ ...m.objectives[0] }))).toContain('objetivo duplicado: apresentar'))
  it('referência quebrada', () => expect(broken(m => { m.objectives[2].requires = ['nada'] }).join()).toMatch(/pré-requisito inexistente nada/))
  it('ciclo de pré-requisitos', () => expect(broken(m => { m.objectives.find(o => o.id === 'q_queixa')!.requires = ['q_inicio'] }).join()).toMatch(/ciclo/))
  it('fase inalcançável', () => expect(broken(m => { m.phases[1].next = 'passagem' }).join()).toMatch(/inalcançável: explicar/))
  it('slot inexistente', () => expect(broken(m => { m.objectives[1].slot = 'xyz' }).join()).toMatch(/slot inexistente xyz/))
  it('sem final de sucesso', () => expect(broken(m => { m.endings = m.endings.filter(e => e.outcome !== 'success') }).join()).toMatch(/nenhum final de sucesso/))
  it('pré-requisito em fase posterior', () => expect(broken(m => { m.objectives.find(o => o.id === 'apresentar')!.requires = ['passagem'] }).join()).toMatch(/fase posterior/))
})

describe('normalização de citações em várias escritas', () => {
  it('alemão: maiúsculas e pontuação', () => {
    expect(quoteIn('seit wann haben Sie Schmerzen', 'Guten Tag! Seit wann haben Sie Schmerzen?')).toBe(true)
    expect(quoteIn('Haben Sie Fieber', 'Seit wann haben Sie Schmerzen?')).toBe(false)
  })
  it('japonês sem espaços e com 。、？', () => {
    expect(quoteIn('いつから痛いですか', 'こんにちは。いつから 痛いですか？')).toBe(true)
    expect(quoteIn('アレルギーはありますか', 'いつから痛いですか？')).toBe(false)
  })
  it('árabe com e sem harakat e ؟ ،', () => {
    expect(normQ('مَتَى بَدَأَ الأَلَمُ؟')).toBe(normQ('متى بدأ الالم'))
    expect(quoteIn('متى بدأ الألم', 'مرحبا، مَتَى بَدَأَ الأَلَمُ؟')).toBe(true)
    expect(quoteIn('هل عندك حساسية', 'متى بدأ الألم؟')).toBe(false)
  })
  it('citação curta demais não vale', () => {
    expect(quoteIn('a', 'a b c')).toBe(false)
    const r = say(start(), 'Guten Abend, ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'ich' }] })
    expect(r.rejected[0].why).toBe('citação curta demais')
    // fala curta inteira vale; japonês aceita 3 caracteres
    expect(say(start(), 'Silva.', { claims: [{ objective: 'apresentar', quote: 'Silva' }] }).accepted).toContain('objetivo apresentar')
    expect(say(start(), 'シルバです', { claims: [{ objective: 'apresentar', quote: 'シルバ' }] }, consulta).accepted).toContain('objetivo apresentar')
  })
  it('menção a nome', () => {
    expect(mentions('Ich glaube, es war Frau Hoffmann.', 'Lena Hoffmann')).toBe(true)
    expect(mentions('Es war Herr Klein.', 'Lena Hoffmann')).toBe(false)
    expect(mentions('犯人は田中さんです', '田中 一郎')).toBe(true)
  })
})

describe('motor: estado só muda por transição válida (D-02)', () => {
  it('abertura e fase inicial', () => {
    const r = start()
    expect(r.phase).toBe('acolher'); expect(r.revealed).toEqual([]); expect(r.vars.confianca).toBe(2)
    expect(openObjectives(consulta, r).map(o => o.id)).toEqual(['apresentar'])
  })
  it('objetivo com citação real é aceito e a fase avança', () => {
    const r = say(start(), 'Guten Abend, ich bin Dr. Silva, der Assistenzarzt.', { reply: 'Guten Abend.', claims: [{ objective: 'apresentar', quote: 'ich bin Dr. Silva' }] })
    expect(r.accepted).toContain('objetivo apresentar'); expect(r.run.phase).toBe('anamnese')
  })
  it('citação inventada é recusada e nada muda', () => {
    const r0 = start()
    const r = say(r0, 'Guten Abend.', { claims: [{ objective: 'apresentar', quote: 'ich bin der Arzt' }], reveal: ['queixa'] })
    expect(r.run.done).toEqual({}); expect(r.run.phase).toBe('acolher'); expect(r.run.revealed).toEqual([])
    expect(r.rejected.map(x => x.why)).toEqual(['citação não está na fala do aluno', 'condição não satisfeita'])
    expect(r0.turn).toBe(0) // não muta o estado anterior
  })
  it('objetivo de fase futura e pré-requisito pendente são recusados', () => {
    const r = say(start(), 'Was führt Sie her? Seit wann?', { claims: [{ objective: 'q_inicio', quote: 'Seit wann' }, { objective: 'passagem', quote: 'Was führt Sie her' }] })
    expect(r.run.done).toEqual({})
    expect(r.rejected.every(x => x.why === 'pertence a uma fase futura')).toBe(true)
  })
  it('objetivo inexistente, variável não declarada, passo grande e relação limitada', () => {
    const r = say(start(), 'Hallo, ich bin Ana, Ärztin hier.', { claims: [{ objective: 'voar', quote: 'Hallo' }], vars: { dinheiro: 3, confianca: 4 }, rapport: 3 })
    const why = r.rejected.map(x => x.what + ':' + x.why)
    expect(why).toContain('objetivo voar:não existe nesta missão')
    expect(why).toContain('variável dinheiro:não declarada')
    expect(r.run.vars.confianca).toBe(3) // 2 + passo máximo 1
    expect(r.run.rapport.paciente).toBe(1)
  })
  it('eliciar revela o slot; cadeia no mesmo turno funciona quando a fase já permite', () => {
    let r = say(start(), 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }] }).run
    r = say(r, 'Was führt Sie zu uns, und seit wann haben Sie das?', { claims: [{ objective: 'q_inicio', quote: 'seit wann haben Sie das' }, { objective: 'q_queixa', quote: 'Was führt Sie zu uns' }] }).run
    expect(Object.keys(r.done).sort()).toEqual(['apresentar', 'q_inicio', 'q_queixa'])
    expect(r.revealed).toEqual(['queixa', 'inicio'])
    expect(revealable(consulta, r).map(s => s.id)).toEqual(['hipotese'])
  })
  it('falante ausente na fase é trocado pelo presente', () => {
    const r = say(start(), 'Hallo', { reply: 'Na?', speaker: 'colega' })
    expect(r.run.transcript.at(-1)!.who).toBe('paciente'); expect(r.rejected[0].what).toBe('falante colega')
  })
  it('turno repetido não duplica evidência (idempotência)', () => {
    const r1 = say(start(), 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }] }).run
    const again = step(consulta, r1, 'Ich bin Dr. Silva.', null)
    expect(again.rejected[0].why).toBe('turno repetido'); expect(again.run).toBe(r1)
    expect(step(consulta, r1, 'Was führt Sie her?', null).run.turn).toBe(2)
  })
  it('sessão encerrada não aceita turnos', () => {
    const r = finish(consulta, start())
    expect(r.status).toBe('done'); expect(r.ending).toBe('tempo')
    expect(step(consulta, r, 'Hallo', {}).rejected[0].why).toBe('sessão encerrada')
  })
  it('final por falta de confiança e final por tempo', () => {
    let r = start()
    for (let i = 0; i < 4; i++) r = say(r, 'Na und? ' + i, { vars: { confianca: -1 } }).run
    expect(r.status).toBe('done'); expect(r.ending).toBe('desconfianca'); expect(r.outcome).toBe('fail')
    let t = start()
    for (let i = 0; i < consulta.maxTurns; i++) t = say(t, 'Hmm ' + i, {}).run
    expect(t.ending).toBe('tempo'); expect(t.turn).toBe(consulta.maxTurns)
  })
  it('encerrar pedido pelo Claude sem final é recusado', () => {
    expect(say(start(), 'Tschüss', { end: true }).rejected.at(-1)!.what).toBe('encerrar')
  })
  it('memória: no máximo 2 por turno, importância limitada', () => {
    const r = say(start(), 'Ich komme aus Brasilien.', { memory: [{ text: 'Der Arzt kommt aus Brasilien', importance: 9 }, { text: 'b', importance: 1 }, { text: 'c', importance: 1 }] })
    expect(r.memory).toHaveLength(2); expect(r.memory[0]).toEqual({ char: 'paciente', text: 'Der Arzt kommt aus Brasilien', importance: 5 })
  })
  it('serializa e retoma (JSON ida e volta) no mesmo ponto', () => {
    const r = say(start(), 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }] }).run
    const back = JSON.parse(JSON.stringify(r)) as MissionRun
    expect(back).toEqual(r)
    const next = say(back, 'Was führt Sie her?', { claims: [{ objective: 'q_queixa', quote: 'Was führt Sie her' }] }).run
    expect(next.phase).toBe('anamnese'); expect(next.done.q_queixa).toBe(2)
  })
})

// Caminho completo da consulta (Protótipo A) em três escritas com a MESMA definição.
const SCRIPTS: Record<string, { world: Record<string, string>; lines: [string, string, string][] }> = {
  de: { world: W, lines: [
    ['Guten Abend, ich bin Dr. Silva.', 'apresentar', 'ich bin Dr. Silva'],
    ['Was führt Sie zu uns?', 'q_queixa', 'Was führt Sie zu uns'],
    ['Seit wann haben Sie die Schmerzen?', 'q_inicio', 'Seit wann haben Sie die Schmerzen'],
    ['Nehmen Sie regelmäßig Medikamente?', 'q_remedios', 'Nehmen Sie regelmäßig Medikamente'],
    ['Haben Sie Allergien?', 'q_alergia', 'Haben Sie Allergien'],
    ['Was macht Ihnen am meisten Sorgen?', 'q_medo', 'Was macht Ihnen am meisten Sorgen'],
    ['Wahrscheinlich ist das Herz nicht gut durchblutet.', 'explicar', 'das Herz nicht gut durchblutet'],
    ['Wir machen ein EKG, sind Sie einverstanden?', 'plano', 'sind Sie einverstanden'],
    ['Herr Brandt, 78, Brustschmerzen seit gestern, EKG läuft.', 'passagem', 'Brustschmerzen seit gestern, EKG läuft'],
  ] },
  ja: { world: { queixa: '胸の痛み', inicio: '昨日の夜から', remedios: 'アムロジピン', alergia: 'ペニシリン', medo: '父が心筋梗塞で亡くなった', hipotese: '狭心症' }, lines: [
    ['こんばんは、医師のシルバです。', 'apresentar', '医師のシルバです'],
    ['今日はどうされましたか？', 'q_queixa', 'どうされましたか'],
    ['いつから痛いですか？', 'q_inicio', 'いつから痛いですか'],
    ['普段飲んでいる薬はありますか？', 'q_remedios', '飲んでいる薬はありますか'],
    ['アレルギーはありますか？', 'q_alergia', 'アレルギーはありますか'],
    ['一番心配なことは何ですか？', 'q_medo', '一番心配なことは何ですか'],
    ['心臓の血の流れが少し悪いかもしれません。', 'explicar', '心臓の血の流れが少し悪い'],
    ['心電図をとってもいいですか？', 'plano', '心電図をとってもいいですか'],
    ['78歳男性、昨日から胸痛、心電図検査中です。', 'passagem', '昨日から胸痛、心電図検査中です'],
  ] },
  ar: { world: { queixa: 'ألم في الصدر', inicio: 'منذ مساء أمس', remedios: 'راميبريل', alergia: 'البنسلين', medo: 'مات والده بجلطة', hipotese: 'ذبحة صدرية' }, lines: [
    ['مساء الخير، أنا الدكتور سيلفا.', 'apresentar', 'أنا الدكتور سيلفا'],
    ['ما الذي أتى بك اليوم؟', 'q_queixa', 'ما الذي أتى بك'],
    ['مُنْذُ مَتَى تَشْعُرُ بِالأَلَمِ؟', 'q_inicio', 'منذ متى تشعر بالألم'],
    ['هل تتناول أدوية بانتظام؟', 'q_remedios', 'هل تتناول أدوية'],
    ['هل عندك حساسية من أي دواء؟', 'q_alergia', 'هل عندك حساسية'],
    ['ما الذي يقلقك أكثر؟', 'q_medo', 'ما الذي يقلقك أكثر'],
    ['ربما لا يصل الدم جيدا إلى القلب.', 'explicar', 'لا يصل الدم جيدا إلى القلب'],
    ['سنعمل تخطيط القلب، هل توافق؟', 'plano', 'هل توافق'],
    ['رجل عمره ٧٨ سنة، ألم في الصدر منذ أمس، تخطيط القلب جار.', 'passagem', 'ألم في الصدر منذ أمس'],
  ] },
}
describe('consulta completa em de, ja e ar sem mudar código', () => {
  for (const [lang, s] of Object.entries(SCRIPTS)) it(lang, () => {
    let r = start(consulta, lang, s.world)
    for (const [t, obj, quote] of s.lines) {
      const res = say(r, t, { reply: '…', speaker: obj === 'passagem' ? 'colega' : undefined, claims: [{ objective: obj, quote }], vars: obj === 'q_medo' ? { confianca: 1 } : {} })
      expect(res.rejected, `${lang} ${obj}`).toEqual([])
      r = res.run
    }
    expect(r.status).toBe('done'); expect(r.ending).toBe('excelente'); expect(r.outcome).toBe('success')
    expect(r.revealed.sort()).toEqual(['alergia', 'inicio', 'medo', 'queixa', 'remedios'])
    const sm = summary(consulta, r)
    expect(sm.requiredDone).toBe(sm.required)
    expect(r.events.filter(e => e.result === 'objective')).toHaveLength(9)
    expect(r.transcript.filter(t => t.who === 'colega')).toHaveLength(1) // a colega só fala na passagem
  })
})

describe('missão de detetive: acusação verificada em código', () => {
  const m = missionById('detetive')!
  const world = { hora: '19 Uhr', suspeitos: 'Lena Hoffmann (CTO), Paul Klein (Praktikant), Sara Yıldız (Vertrieb)', detalhe: 'Türcode um 23:10', alibi: 'Paul Klein', culpado: 'Paul Klein' }
  const go = (lines: [string, string, string][]) => lines.reduce((r, [t, o, q]) => say(r, t, { claims: [{ objective: o, quote: q }] }, m).run, newRun(m, 'de', 'B1', { world, names: {}, targets: [] }, 1, 'd'))
  const base: [string, string, string][] = [
    ['Ich bin Ana Silva, keine Sorge.', 'acalmar', 'keine Sorge'],
    ['Wann haben Sie den Laptop zuletzt gesehen?', 'q_hora', 'zuletzt gesehen'],
    ['Wer war gestern Abend im Büro?', 'q_quem', 'Wer war gestern Abend im Büro'],
    ['Ist Ihnen etwas Seltsames aufgefallen?', 'q_detalhe', 'etwas Seltsames'],
    ['Wo war Herr Klein um elf?', 'q_alibi', 'Wo war Herr Klein'],
    ['Also: um 23:10 hat jemand den Code benutzt.', 'reconstruir', 'hat jemand den Code benutzt'],
  ]
  it('nome errado é recusado, nome certo resolve', () => {
    const r = go([...base, ['Es war Frau Hoffmann!', 'acusar', 'Es war Frau Hoffmann']])
    expect(r.status).toBe('active'); expect(r.log.at(-1)!.why).toBe('não menciona o que precisava')
    const ok = say(r, 'Nein, es war Paul Klein.', { claims: [{ objective: 'acusar', quote: 'es war Paul Klein' }] }, m).run
    expect(ok.ending).toBe('resolvido')
  })
  it('acusar todos os suspeitos de uma vez não vale', () => {
    const r = go([...base, ['Paul Klein, Lena Hoffmann oder Sara Yıldız!', 'acusar', 'Paul Klein, Lena Hoffmann oder Sara Yıldız']])
    expect(r.status).toBe('active'); expect(r.log.at(-1)!.why).toBe('cita mais de um candidato')
  })
})

describe('diretor pedagógico', () => {
  it('prioriza alvos ligados às lacunas e explica o porquê', () => {
    const p = pickTargets(consulta, 'B1', { 'Tempo/Aspecto': 6, 'Preposição/Partícula': 2 }, {})
    expect(p.map(x => x.target.id)).toEqual(['time', 'past'])
    expect(p[0].why).toMatch(/Tempo\/Aspecto/)
  })
  it('sem lacunas, prefere o que foi menos usado; é determinístico', () => {
    const a = pickTargets(consulta, 'B1', {}, { questions: 3, time: 2 })
    expect(a.map(x => x.target.id)).toEqual(['past', 'instruct'])
    expect(pickTargets(consulta, 'B1', {}, { questions: 3, time: 2 })).toEqual(a)
  })
  it('respeita nível mínimo', () => {
    expect(pickTargets(consulta, 'A1', { Conectivo: 9 }, {}).map(x => x.target.id)).not.toContain('cause')
  })
})

describe('memória narrativa dos personagens', () => {
  const D = 864e5
  it('recupera por importância, recência e relevância', () => {
    let c = newCharacter('paciente', 'de', 'Herr Brandt', 'freundlich')
    c = remember(c, [{ text: 'Mag Fußball', importance: 1 }], 'consulta', ['medicina'], 0)
    c = remember(c, [{ text: 'Der Arzt hat ihm ruhig zugehört', importance: 5 }], 'consulta', ['medicina'], 0)
    c = remember(c, [{ text: 'Hat über Mieten geschimpft', importance: 2 }], 'aluguel', ['burocracia'], 10 * D)
    expect(recall(c, 11 * D, ['medicina'], 2).map(m => m.text)).toEqual(['Der Arzt hat ihm ruhig zugehört', 'Mag Fußball'])
    // sem relevância, a recência e a importância decidem
    expect(recall(c, 11 * D, [], 2).map(m => m.text)).toEqual(['Der Arzt hat ihm ruhig zugehört', 'Hat über Mieten geschimpft'])
  })
  it('não duplica e respeita o teto', () => {
    let c = newCharacter('x', 'ja', '田中', '')
    for (let i = 0; i < MEM_CAP + 10; i++) c = remember(c, [{ text: 'm' + i, importance: (i % 5) + 1 }], 'a', [], i * D)
    c = remember(c, [{ text: 'M0', importance: 1 }], 'a', [], 0)
    expect(c.memory.length).toBe(MEM_CAP)
  })
  it('o aluno pode apagar uma lembrança', () => {
    let c = remember(newCharacter('x', 'de', 'A', ''), [{ text: 'Mag Kaffee', importance: 2 }, { text: 'Ist Arzt', importance: 4 }], 'm', [], 5)
    c = forget(c, 5, 'Mag Kaffee')
    expect(c.memory.map(m => m.text)).toEqual(['Ist Arzt'])
  })
  it('encontro acumula relação limitada a −3..3', () => {
    let c = newCharacter('x', 'ar', 'سارة', '')
    c = meet(c, 'consulta', 5, 1); c = meet(c, 'congresso', 2, 2)
    expect(c.rapport).toBe(3); expect(c.met).toBe(2); expect(c.missions).toEqual(['consulta', 'congresso'])
  })
})

describe('adendo do Meta: nota em código, caminho de volta, missão curta, escolhas', () => {
  it('nota por dimensão é função determinística das evidências (D-34)', () => {
    let r = start()
    r = say(r, 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }], rapport: 1 }).run
    r = say(r, 'Was führen Sie her?', { recast: 'Was führt Sie her?', note: 'conjugação', claims: [{ objective: 'q_queixa', quote: 'Was führen Sie her' }], targets_used: [{ target: 'questions', quote: 'Was führen Sie her' }] }).run
    const g = grade(consulta, r)
    expect(g.tarefa).toBe(Math.round(100 * 2 / 8))      // 2 de 8 principais
    expect(g.precisao).toBe(50)                           // 1 de 2 falas sem correção
    expect(g.alvos).toBe(50)                              // 1 de 2 alvos
    expect(grade(consulta, r)).toEqual(g)
    expect(g.interacao).toBeGreaterThan(50)
  })
  it('caminho de volta: final ruim reabre na mesma fase, clima volta ao início', () => {
    let r = start()
    for (let i = 0; i < 4; i++) r = say(r, 'Na und? ' + i, { vars: { confianca: -1 } }).run
    expect(r.outcome).toBe('fail')
    const again = retry(consulta, r)
    expect(again.status).toBe('active'); expect(again.vars.confianca).toBe(2); expect(again.phase).toBe(r.phase); expect(again.retries).toBe(1)
    expect(say(again, 'Entschuldigung, ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'ich bin Dr. Silva' }] }).run.phase).toBe('anamnese')
    expect(retry(consulta, again)).toBe(again) // sessão ativa não muda
  })
  it('missão curta: 8 falas e correção por pista', () => {
    let r = newRun(consulta, 'de', 'A2', { world: W, names: {}, targets: ['questions', 'time'], maxTurns: 8, feedback: 'prompt' }, 1, 's')
    expect(r.feedback).toBe('prompt')
    for (let i = 0; i < 8; i++) r = say(r, 'Hallo ' + i, {}).run
    expect(r.status).toBe('done'); expect(r.turn).toBe(8); expect(r.ending).toBe('tempo')
    expect(newRun(consulta, 'de', 'A2', { world: W, names: {}, targets: [], maxTurns: 99 }).maxTurns).toBe(consulta.maxTurns)
  })
  it('opções guardadas e contador de falas sem avanço', () => {
    let r = say(start(), 'Hallo', { options: ['Ich bin Dr. Silva.', 'Guten Abend!', 'x', 'y'] }).run
    expect(r.options).toHaveLength(3); expect(stalled(r)).toBe(1)
    r = say(r, 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }] }).run
    expect(stalled(r)).toBe(0)
  })
})

describe('evidência vira LearningEvent válido do W01', () => {
  it('objetivo, turno e final', () => {
    let r = say(start(), 'Ich bin Dr. Silva.', { claims: [{ objective: 'apresentar', quote: 'Ich bin Dr. Silva' }] }).run
    r = finish(consulta, r)
    const ins = r.events.map(e => toEventInput(e, 1))
    expect(ins.map(x => x.result)).toEqual(['done', 'ok', 'partial'])
    for (const x of ins) expect(validateEvent(makeEvent({ ...x, t: Date.now() }, 'de', Date.now()))).toEqual([]) // no app, t é o relógio real
    expect(new Set(ins.map(x => x.id)).size).toBe(ins.length)
  })
})

describe('achados da revisão do PR #47', () => {
  it('ة antes de pontuação', () => expect(quoteIn('حساسية', 'هل عندك حساسية؟')).toBe(true))
  it('variável "ruim" invertida na interação', () => {
    const m = missionById('detetive')!
    const calm = newRun(m, 'de', 'B1', { world: {}, names: {}, targets: [] }, 1, 'a'); calm.vars.nervos = 0
    const tense = newRun(m, 'de', 'B1', { world: {}, names: {}, targets: [] }, 1, 'b'); tense.vars.nervos = 5
    expect(grade(m, calm).interacao).toBeGreaterThan(grade(m, tense).interacao)
  })
  it('recomeçar de final parcial reabre o objetivo final e limpa o debriefing', () => {
    const m = missionById('pitch')!
    let r = newRun(m, 'de', 'B1', { world: {}, names: {}, targets: [] }, 1, 'p')
    const L: [string, string][] = [['Das Problem ist die Herzinsuffizienz.', 'abrir'], ['Unsere Waage sendet Daten.', 'solucao'], ['Wir sind DiGA-konform.', 'resp1'], ['Die Krankenkassen zahlen.', 'resp2'], ['Wir brauchen 500.000 Euro.', 'pedido']]
    for (const [t, o] of L) r = say(r, t, { claims: [{ objective: o, quote: t }] }, m).run
    expect(r.ending).toBe('talvez')
    const again = retry(m, { ...r, debrief: { praise: 'x' } })
    expect(again.done.pedido).toBeUndefined(); expect(again.phase).toBe('pedido'); expect(again.debrief).toBeUndefined()
    let x = again
    for (let i = 0; i < 2; i++) x = say(x, 'Die Rendite ist hoch ' + i, { vars: { interesse: 1 } }, m).run
    x = say(x, 'Also: 500.000 Euro für den Vertrieb.', { claims: [{ objective: 'pedido', quote: '500.000 Euro für den Vertrieb' }] }, m).run
    expect(x.ending).toBe('term')
  })
})
