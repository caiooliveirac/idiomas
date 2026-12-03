// W16 · I-31: "Voo" e diálogo tolerante a erro (LangTrainer), como minijogos: lógica pura testada aqui.
import { describe, it, expect } from 'vitest'
import { newRajada } from './leitner'
import { flightMs, launch, position, tick, shoot, relaunch, FLIGHT_MS } from './fly'
import { allowedTypos, checkLine, nextHint, newDState, submitLine, finishedD, parseDialogue, dialogueFromCards, type Dialogue } from './dialogue'
import { makeEvent, validateEvent } from '../events'
import { MODALITY, LADDER } from './rotation'
import { verdictResult } from './log'

describe('Voo', () => {
  it('tempo de voo: 20 s base, mais para respostas longas, teto de 30 s', () => {
    expect(flightMs('Haus', 'de')).toBe(FLIGHT_MS)
    expect(flightMs('Krankenhausaufenthalt', 'de')).toBe(30_000)
    expect(flightMs('Krankenhaus', 'de')).toBe(21_000)
    expect(flightMs('Haus', 'de', true)).toBe(30_000)
  })
  it('a posição vai de 0 a 1 e o tempo esgotado falha, mostra a resposta e relança o mesmo item', () => {
    const r = newRajada(3, 42)
    let f = launch(r, 0, 1000, 10_000)
    expect(position(f, 6000)).toBeCloseTo(0.5)
    expect(tick(f, 10_999)).toBe(f)
    f = tick(f, 11_000)
    expect(f.phase).toBe('shown'); expect(f.missed).toBe(1); expect(f.r.misses).toBe(1)
    f = relaunch(f, 16_000, 10_000)
    expect(f.phase).toBe('flying'); expect(f.i).toBe(0); expect(position(f, 16_000)).toBe(0)
  })
  it('tiro errado conta falha mas o item continua voando sem reiniciar o relógio', () => {
    const r = newRajada(2, 7)
    const f0 = launch(r, r.active[0].i, 0, 20_000)
    const f = shoot(f0, false, 5000, () => 20_000)
    expect(f.phase).toBe('flying'); expect(f.launched).toBe(0); expect(f.i).toBe(f0.i); expect(f.shots).toBe(1); expect(f.r.misses).toBe(1)
  })
  it('acertos sobem as caixas até formar todos e terminar (3 acertos seguidos por item)', () => {
    let f = launch(newRajada(2, 3), 0, 0, 20_000)
    f = { ...f, i: f.r.active[0].i }
    let n = 0
    while (f.phase !== 'done' && n < 20) { f = shoot(f, true, n * 1000, () => 20_000); n++ }
    expect(f.phase).toBe('done'); expect(f.hits).toBe(6); expect(f.r.misses).toBe(0)
  })
  it('é formato de recuperação escrita na escada do W05 e vira evento drill válido', () => {
    expect(MODALITY.voo).toBe('write')
    expect(LADDER.find(s => s.key === 'recupera')!.formats).toContain('voo')
    const e = makeEvent({ kind: 'drill', modality: MODALITY.voo, result: verdictResult('near'), item: 'c1', src: 'w05', ms: 4000, meta: { format: 'voo' } }, 'de', 1.8e12)
    expect(validateEvent(e, 'de')).toEqual([])
  })
})

const D = (lang: string, lines: Dialogue['lines']): Dialogue => ({ id: 'd1', lang, title: 't', lines, src: 'claude' })

describe('Diálogo tolerante a erro', () => {
  it('erros permitidos como no LangTrainer: 0 até 4 letras, 1 a cada 10, no máximo 4', () => {
    expect(allowedTypos('Ja.', 'de')).toBe(0)
    expect(allowedTypos('Danke', 'de')).toBe(1)
    expect(allowedTypos('Ich hätte gern einen Termin am Montag.', 'de')).toBe(3)
    expect(allowedTypos('Könnten Sie mir bitte sagen, wo die Notaufnahme in diesem Krankenhaus ist?', 'de')).toBe(4)
  })
  it('aceita erros de digitação dentro do limite, ignora caixa, pontuação, acento e hífen', () => {
    const l = { t: 'Ich hätte gern einen Termin am Montag.' }
    expect(checkLine('ich hätte gern einen termin am montag', l, 'de').verdict).toBe('ok')
    expect(checkLine('Ich hatte gern einen Termin am Montag', l, 'de').verdict).toBe('ok') // acento: tolerante
    expect(checkLine('Ich häte gern einen Temin am Mntag', l, 'de')).toMatchObject({ verdict: 'near', typos: 3 })
    expect(checkLine('Ich möchte einen Termin am Dienstag', l, 'de').verdict).toBe('wrong')
    expect(checkLine('E-Mail', { t: 'Email' }, 'de').verdict).toBe('ok')
    expect(checkLine('', l, 'de').verdict).toBe('wrong')
  })
  it('versões alternativas (como no LibreLingo) contam', () => {
    const l = { t: 'Guten Morgen!', alts: ['Morgen!'] }
    expect(checkLine('Morgen', l, 'de')).toMatchObject({ verdict: 'ok', expected: 'Morgen!' })
  })
  it('japonês sem espaços e árabe com ou sem harakat', () => {
    expect(checkLine('よやくをおねがいします', { t: '予約をお願いします。', alts: ['よやくをおねがいします'] }, 'ja').verdict).toBe('ok')
    expect(checkLine('予約をお願いしまう', { t: '予約をお願いします。' }, 'ja').verdict).toBe('near')
    expect(checkLine('أُرِيدُ مَوْعِدًا يَوْمَ الإِثْنَيْن', { t: 'أريد موعدا يوم الاثنين' }, 'ar').verdict).toBe('ok')
  })
  it('dica: letras certas e a próxima esperada, pulando pontuação', () => {
    expect(nextHint('Guten Mo', 'Guten Morgen!', 'de')).toEqual({ right: 7, next: 'r' })
    expect(nextHint('guten, morgen', 'Guten Morgen!', 'de')).toEqual({ right: 11, next: null })
    expect(nextHint('Gutn', 'Guten Morgen!', 'de')).toEqual({ right: 3, next: 'e' })
  })
  it('sessão: o aluno faz o lado b; erro conta tentativa; a 2ª errada mostra a resposta e avança sem crédito', () => {
    const d = D('de', [
      { who: 'a', t: 'Praxis Dr. Weber, guten Tag.', pt: 'Consultório…' },
      { who: 'b', t: 'Guten Tag, ich hätte gern einen Termin.', pt: 'Bom dia, eu queria marcar uma consulta.' },
      { who: 'a', t: 'Wann passt es Ihnen?', pt: 'Quando fica bom?' },
      { who: 'b', t: 'Am Montag, bitte.', pt: 'Na segunda, por favor.' },
    ])
    let s = newDState(d, 'b')
    expect(s.pos).toBe(1)
    let r = submitLine(d, 'b', s, 'Guten Tag, ich hatte gern einen Termn')
    expect(r.check.verdict).toBe('near'); expect(r.s.pos).toBe(3); expect(r.s.firstTry).toBe(1); s = r.s
    r = submitLine(d, 'b', s, 'Am Dienstag'); expect(r.advanced).toBe(false); s = r.s
    r = submitLine(d, 'b', s, 'Am Freitag'); expect(r.reveal).toBe(true); expect(r.s.shown).toBe(1); s = r.s
    expect(finishedD(d, s)).toBe(true); expect(s.firstTry).toBe(1)
  })
  it('pedir a resposta revela na hora', () => {
    const d = D('de', [{ who: 'a', t: 'Hallo', pt: 'oi' }, { who: 'b', t: 'Hallo, wie geht es?', pt: 'oi, tudo bem?' }])
    const r = submitLine(d, 'b', newDState(d, 'b'), '', true)
    expect(r.reveal).toBe(true); expect(r.s.shown).toBe(1)
  })
  it('valida o JSON do Claude e tem plano B com frases mineradas', () => {
    expect(parseDialogue({ lines: [{ who: 'a', t: 'x', pt: 'y' }] }, 'de', 'd')).toBeNull()
    const ok = parseDialogue({ title: 'Na farmácia', lines: [1, 2, 3, 4].map(i => ({ who: i % 2 ? 'a' : 'b', t: 'Satz ' + i, pt: 'frase ' + i, alts: i === 2 ? ['Satz zwei'] : undefined })) }, 'de', 'd')
    expect(ok!.lines).toHaveLength(4); expect(ok!.lines[1].alts).toEqual(['Satz zwei'])
    const cards = [1, 2, 3].map(i => ({ id: 'c' + i, front: `Das ist **Wort${i}** hier.`, ctx: { tr: 'Isto é ' + i } }))
    const fb = dialogueFromCards(cards, 'de')!
    expect(fb.src).toBe('cards'); expect(fb.lines[0]).toEqual({ who: 'b', t: 'Das ist Wort1 hier.', pt: 'Isto é 1' })
    expect(dialogueFromCards(cards.slice(0, 2), 'de')).toBeNull()
  })
  it('evento drill do diálogo é válido e não aparece na escada (não é item de card)', () => {
    expect(MODALITY.dialogo).toBe('write')
    expect(LADDER.some(s => s.formats.includes('dialogo'))).toBe(false)
    const e = makeEvent({ kind: 'drill', modality: MODALITY.dialogo, result: verdictResult('ok'), item: 'dlg:d1:1', src: 'w05', meta: { format: 'dialogo' } }, 'ar', 1.8e12)
    expect(validateEvent(e, 'ar')).toEqual([])
  })
})
