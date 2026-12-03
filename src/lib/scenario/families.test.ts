// W16 · I-45: as quatro famílias de jogo que faltavam (escape room, mercado com orçamento, negociação, entrevista).
// Mesmo formato das 6 missões do W06: caminho completo e retomada (JSON ida e volta no meio) em de, ja e ar,
// sem mudar código; e as regras próprias de cada família decididas em código (D-02).
import { describe, it, expect } from 'vitest'
import { missionById, MISSIONS } from '../../data/missions'
import { validateMission, phasePath } from './validate'
import { newRun, step, summary } from './engine'
import type { MissionDef, MissionRun, Proposal } from './types'

type Line = [text: string, objective: string, quote: string, vars?: Record<string, number>]
type Script = { world: Record<string, string>; lines: Line[] }

const start = (m: MissionDef, lang: string, world: Record<string, string>) => newRun(m, lang, 'B1', { world, names: {}, targets: [] }, 1000, 'f-' + m.id + '-' + lang)
const say = (m: MissionDef, run: MissionRun, t: string, p: Proposal) => step(m, run, t, p, 2000 + run.turn)
const play = (m: MissionDef, lang: string, s: Script, upTo = s.lines.length, from?: MissionRun) => {
  let r = from || start(m, lang, s.world)
  for (const [t, obj, quote, vars] of s.lines.slice(from ? from.turn : 0, upTo)) {
    const res = say(m, r, t, { reply: '…', claims: [{ objective: obj, quote }], vars: vars || {} })
    expect(res.rejected, `${m.id} ${lang} ${obj}`).toEqual([])
    r = res.run
  }
  return r
}

const FAMILIES: Record<string, { ending: string; scripts: Record<string, Script> }> = {
  escape: {
    ending: 'livre',
    scripts: {
      de: { world: { painel: 'vier Ziffern, nach drei Fehlern gesperrt', pista1: 'der Kalender an der Wand', pista2: 'nur die roten Zahlen, rückwärts', codigo: '4721' }, lines: [
        ['Hallo? Hier ist Dr. Silva, ich bin im Archiv eingeschlossen!', 'contato', 'ich bin im Archiv eingeschlossen'],
        ['Wie funktioniert das Tastenfeld an der Tür?', 'q_painel', 'Wie funktioniert das Tastenfeld'],
        ['Links neben dem Regal hängt ein Kalender, und auf dem Tisch steht eine Uhr.', 'descrever', 'neben dem Regal hängt ein Kalender'],
        ['Und wie soll ich die Zahlen lesen?', 'q_pista', 'wie soll ich die Zahlen lesen'],
        ['Die roten Zahlen sind 1, 2, 7 und 4, also rückwärts gelesen ergibt das den Code.', 'raciocinar', 'also rückwärts gelesen ergibt das den Code'],
        ['Ich tippe jetzt 4721 ein.', 'abrir', 'Ich tippe jetzt 4721 ein'],
      ] },
      ja: { world: { painel: '四桁、三回まちがえるとロック', pista1: '壁のカレンダー', pista2: '赤い数字だけを逆から読む', codigo: '4721' }, lines: [
        ['もしもし、医師のシルバです。資料室に閉じ込められました。', 'contato', '資料室に閉じ込められました'],
        ['ドアのパネルはどうやって使いますか？', 'q_painel', 'パネルはどうやって使いますか'],
        ['棚の左にカレンダーがあって、机の上に時計があります。', 'descrever', '棚の左にカレンダーがあって'],
        ['数字はどうやって読めばいいですか？', 'q_pista', 'どうやって読めばいいですか'],
        ['赤い数字は1、2、7、4なので、逆から読むと暗証番号になります。', 'raciocinar', '逆から読むと暗証番号になります'],
        ['今から4721を入力します。', 'abrir', '今から4721を入力します'],
      ] },
      ar: { world: { painel: 'أربعة أرقام، يقفل بعد ثلاث محاولات', pista1: 'التقويم على الحائط', pista2: 'الأرقام الحمراء فقط، بالعكس', codigo: '4721' }, lines: [
        ['ألو؟ أنا الدكتور سيلفا، أنا محبوس في الأرشيف!', 'contato', 'أنا محبوس في الأرشيف'],
        ['كيف تعمل لوحة الأرقام على الباب؟', 'q_painel', 'كيف تعمل لوحة الأرقام'],
        ['على يسار الرف يوجد تقويم، وعلى الطاولة ساعة.', 'descrever', 'على يسار الرف يوجد تقويم'],
        ['كيف أقرأ الأرقام؟', 'q_pista', 'كيف أقرأ الأرقام'],
        ['الأرقام الحمراء هي 1 و2 و7 و4، لذلك إذا قرأناها بالعكس نحصل على الرمز.', 'raciocinar', 'إذا قرأناها بالعكس نحصل على الرمز'],
        ['سأكتب الآن 4721.', 'abrir', 'سأكتب الآن 4721'],
      ] },
    },
  },
  mercado: {
    ending: 'economia',
    scripts: {
      de: { world: { orcamento: '40 Euro', precos: 'Tomaten 3 €/kg, Käse 18 €/kg, Erdbeeren 4 € die Schale', oferta: 'zwei Schalen für 7 €', total: '27,50 €' }, lines: [
        ['Guten Morgen! Ich koche heute für vier Personen.', 'cumprimentar', 'Ich koche heute für vier Personen'],
        ['Was kosten die Tomaten und der Käse?', 'q_precos', 'Was kosten die Tomaten'],
        ['Gibt es heute ein Angebot?', 'q_oferta', 'Gibt es heute ein Angebot'],
        ['Der Bergkäse ist teurer als der Gouda, aber er schmeckt besser.', 'comparar', 'ist teurer als der Gouda'],
        ['Ich nehme ein Kilo Tomaten, 300 Gramm Käse und zwei Schalen Erdbeeren.', 'pedir', 'ein Kilo Tomaten, 300 Gramm Käse', { gasto: 3 }],
        ['Was macht das zusammen?', 'q_total', 'Was macht das zusammen', { gasto: 3 }],
        ['Hier sind 30 Euro, dann bekomme ich 2,50 zurück, stimmt das?', 'conferir', 'dann bekomme ich 2,50 zurück'],
      ] },
      ja: { world: { orcamento: '5000円', precos: 'トマト1キロ600円、チーズ100グラム500円、いちご1パック800円', oferta: '二パックで1400円', total: '3400円' }, lines: [
        ['おはようございます。今夜四人分の料理を作ります。', 'cumprimentar', '今夜四人分の料理を作ります'],
        ['トマトとチーズはいくらですか？', 'q_precos', 'トマトとチーズはいくらですか'],
        ['今日は何かお得なものがありますか？', 'q_oferta', '何かお得なものがありますか'],
        ['このチーズはあのチーズより高いですが、おいしいです。', 'comparar', 'あのチーズより高いですが'],
        ['トマトを1キロ、チーズを200グラム、いちごを二パックください。', 'pedir', 'トマトを1キロ、チーズを200グラム', { gasto: 3 }],
        ['全部でいくらですか？', 'q_total', '全部でいくらですか', { gasto: 3 }],
        ['4000円で払います。おつりは600円ですね。', 'conferir', 'おつりは600円ですね'],
      ] },
      ar: { world: { orcamento: '200 درهم', precos: 'الطماطم 8 دراهم للكيلو، الجبن 90 درهما للكيلو، الفراولة 20 درهما', oferta: 'علبتان بـ 35 درهما', total: '140 درهما' }, lines: [
        ['صباح الخير! سأطبخ الليلة لأربعة أشخاص.', 'cumprimentar', 'سأطبخ الليلة لأربعة أشخاص'],
        ['بكم الطماطم والجبن؟', 'q_precos', 'بكم الطماطم والجبن'],
        ['هل عندك عرض اليوم؟', 'q_oferta', 'هل عندك عرض اليوم'],
        ['هذا الجبن أغلى من ذلك، لكنه ألذ.', 'comparar', 'هذا الجبن أغلى من ذلك'],
        ['أريد كيلو طماطم و300 غرام جبن وعلبتين فراولة.', 'pedir', 'أريد كيلو طماطم و300 غرام جبن', { gasto: 3 }],
        ['كم المجموع؟', 'q_total', 'كم المجموع', { gasto: 3 }],
        ['هذه 150 درهما، إذن الباقي 10 دراهم، صحيح؟', 'conferir', 'إذن الباقي 10 دراهم'],
      ] },
    },
  },
  negociacao: {
    ending: 'ganha_ganha',
    scripts: {
      de: { world: { oferta_dela: '1.500 € im Monat für 12 Monate', prioridade: 'Start vor dem Audit im März', limite: '2.200 € im Monat' }, lines: [
        ['Danke für den Termin, ich hoffe, wir finden eine Lösung, die für beide passt.', 'abrir', 'eine Lösung, die für beide passt'],
        ['Was schwebt Ihnen denn vor?', 'q_oferta', 'Was schwebt Ihnen denn vor'],
        ['Wir bräuchten 2.400 € im Monat, weil die Betreuung der Patienten Personal kostet.', 'ancorar', 'weil die Betreuung der Patienten Personal kostet', { distancia: -1 }],
        ['Was wäre für Sie außer dem Preis am wichtigsten?', 'q_prioridade', 'außer dem Preis am wichtigsten', { distancia: -1 }],
        ['Wenn Sie 24 Monate unterschreiben, starten wir schon im Februar, vor dem Audit.', 'troca', 'Wenn Sie 24 Monate unterschreiben', { distancia: -1 }],
        ['Also: 2.100 € im Monat, 24 Monate, Start im Februar mit Schulung.', 'resumir', '2.100 € im Monat, 24 Monate', { distancia: -1 }],
        ['Dann schicke ich Ihnen den Vertrag bis Freitag.', 'fechar', 'schicke ich Ihnen den Vertrag bis Freitag'],
      ] },
      ja: { world: { oferta_dela: '月15万円、12か月', prioridade: '三月の監査の前に導入したい', limite: '月22万円' }, lines: [
        ['本日はお時間をいただきありがとうございます。お互いに良い形にしたいと思います。', 'abrir', 'お互いに良い形にしたいと思います'],
        ['どのようなご提案をお考えですか？', 'q_oferta', 'どのようなご提案をお考えですか'],
        ['患者さんのサポートに人手がかかるので、月24万円が必要です。', 'ancorar', '人手がかかるので、月24万円が必要です', { distancia: -1 }],
        ['価格以外で一番大切なことは何ですか？', 'q_prioridade', '価格以外で一番大切なことは何ですか', { distancia: -1 }],
        ['24か月の契約をしていただければ、監査の前の二月に導入します。', 'troca', '24か月の契約をしていただければ', { distancia: -1 }],
        ['では、月21万円、24か月、二月から研修付きで開始ですね。', 'resumir', '月21万円、24か月', { distancia: -1 }],
        ['金曜日までに契約書をお送りします。', 'fechar', '金曜日までに契約書をお送りします'],
      ] },
      ar: { world: { oferta_dela: '6000 درهم شهريا لمدة 12 شهرا', prioridade: 'التشغيل قبل التدقيق في مارس', limite: '8500 درهم شهريا' }, lines: [
        ['شكرا على وقتك، أتمنى أن نصل إلى اتفاق مناسب للطرفين.', 'abrir', 'اتفاق مناسب للطرفين'],
        ['ما هو اقتراحك؟', 'q_oferta', 'ما هو اقتراحك'],
        ['نحتاج 9000 درهم شهريا لأن متابعة المرضى تحتاج إلى موظفين.', 'ancorar', 'لأن متابعة المرضى تحتاج إلى موظفين', { distancia: -1 }],
        ['ما أهم شيء بالنسبة لك غير السعر؟', 'q_prioridade', 'ما أهم شيء بالنسبة لك غير السعر', { distancia: -1 }],
        ['إذا وقعتم عقدا لمدة 24 شهرا، نبدأ في فبراير قبل التدقيق.', 'troca', 'إذا وقعتم عقدا لمدة 24 شهرا', { distancia: -1 }],
        ['إذن: 8000 درهم شهريا، 24 شهرا، والبداية في فبراير مع التدريب.', 'resumir', '8000 درهم شهريا، 24 شهرا', { distancia: -1 }],
        ['سأرسل لك العقد قبل يوم الجمعة.', 'fechar', 'سأرسل لك العقد قبل يوم الجمعة'],
      ] },
    },
  },
  entrevista: {
    ending: 'contratado',
    scripts: {
      de: { world: { vaga: 'Rotation Innere, fünf Nachtdienste im Monat', caso: 'eine Familie verlangt eine Behandlung, die nicht sinnvoll ist', duvida: 'die Approbation dauert noch' }, lines: [
        ['Guten Tag, Frau Professorin, mein Name ist Ana Silva.', 'apresentar', 'mein Name ist Ana Silva'],
        ['Ich habe 2018 in São Paulo das Studium abgeschlossen und drei Jahre in der Notaufnahme gearbeitet.', 'trajetoria', 'drei Jahre in der Notaufnahme gearbeitet', { impressao: 1 }],
        ['Einmal wollte eine Familie alles machen lassen; ich habe ein Gespräch organisiert und am Ende haben wir gemeinsam entschieden.', 'responder_caso', 'ich habe ein Gespräch organisiert', { impressao: 1 }],
        ['Mein Deutsch am Telefon ist noch langsam, deshalb übe ich jeden Tag.', 'fraqueza', 'deshalb übe ich jeden Tag'],
        ['Wie sieht die Einarbeitung im ersten Monat aus?', 'q_vaga', 'Wie sieht die Einarbeitung'],
        ['Haben Sie noch Bedenken bei meiner Bewerbung?', 'q_duvida', 'Haben Sie noch Bedenken'],
        ['Ich möchte hier arbeiten, weil Sie Lehre ernst nehmen. Wie geht es weiter?', 'encerrar', 'Wie geht es weiter'],
      ] },
      ja: { world: { vaga: '内科ローテーション、月五回の当直', caso: '家族が意味のない治療を求める', duvida: '医師免許の手続きに時間がかかる' }, lines: [
        ['はじめまして、シルバと申します。よろしくお願いいたします。', 'apresentar', 'シルバと申します'],
        ['2018年に大学を卒業して、三年間救急で働きました。', 'trajetoria', '三年間救急で働きました', { impressao: 1 }],
        ['家族がすべての治療を望んだとき、話し合いの場を作って、最後は一緒に決めました。', 'responder_caso', '話し合いの場を作って', { impressao: 1 }],
        ['電話の日本語がまだ遅いので、毎日練習しています。', 'fraqueza', '毎日練習しています'],
        ['最初の一か月の研修はどのようになっていますか？', 'q_vaga', '研修はどのようになっていますか'],
        ['私の応募について何か心配な点はありますか？', 'q_duvida', '何か心配な点はありますか'],
        ['教育を大切にしているこちらで働きたいです。次はどうなりますか？', 'encerrar', '次はどうなりますか'],
      ] },
      ar: { world: { vaga: 'دوران في الباطنة، خمس مناوبات ليلية في الشهر', caso: 'عائلة تطلب علاجا غير مفيد', duvida: 'معادلة الشهادة تحتاج وقتا' }, lines: [
        ['مساء الخير يا دكتورة، اسمي آنا سيلفا.', 'apresentar', 'اسمي آنا سيلفا'],
        ['تخرجت سنة 2018 وعملت ثلاث سنوات في الطوارئ.', 'trajetoria', 'عملت ثلاث سنوات في الطوارئ', { impressao: 1 }],
        ['مرة أرادت عائلة كل العلاجات، فنظمت اجتماعا وفي النهاية قررنا معا.', 'responder_caso', 'فنظمت اجتماعا وفي النهاية قررنا معا', { impressao: 1 }],
        ['عربيتي في الهاتف ما زالت بطيئة، لذلك أتدرب كل يوم.', 'fraqueza', 'لذلك أتدرب كل يوم'],
        ['كيف يكون التدريب في الشهر الأول؟', 'q_vaga', 'كيف يكون التدريب في الشهر الأول'],
        ['هل لديك أي قلق بشأن طلبي؟', 'q_duvida', 'هل لديك أي قلق بشأن طلبي'],
        ['أريد العمل هنا لأنكم تهتمون بالتعليم. ما الخطوة التالية؟', 'encerrar', 'ما الخطوة التالية'],
      ] },
    },
  },
}

describe('I-45: famílias de jogo novas na biblioteca', () => {
  it('as 10 missões passam no validador e percorrem todas as fases', () => {
    expect(MISSIONS.map(m => m.id)).toEqual(['consulta', 'aluguel', 'aeroporto', 'congresso', 'pitch', 'detetive', 'escape', 'mercado', 'negociacao', 'entrevista'])
    for (const m of MISSIONS) { expect(validateMission(m), m.id).toEqual([]); expect(phasePath(m)).toEqual(m.phases.map(p => p.id)) }
  })
  it('definições sem texto no idioma-alvo (o conteúdo nasce no idioma da sessão)', () => {
    for (const id of Object.keys(FAMILIES)) {
      const m = missionById(id)!
      const en = [m.learnerRole, m.setting, ...m.cast.map(c => c.role), ...m.slots.map(s => s.en), ...m.objectives.map(o => o.en)].join(' ')
      expect(en, id).not.toMatch(/[぀-ヿ一-鿿؀-ۿ]/)
    }
  })
})

for (const [id, fam] of Object.entries(FAMILIES)) {
  describe(`missão ${id}: caminho completo e retomada em de, ja e ar sem mudar código`, () => {
    const m = missionById(id)!
    for (const [lang, s] of Object.entries(fam.scripts)) {
      it(`${lang}: chega ao final de sucesso`, () => {
        const r = play(m, lang, s)
        expect(r.status).toBe('done'); expect(r.ending).toBe(fam.ending); expect(r.outcome).toBe('success')
        const sm = summary(m, r)
        expect(sm.requiredDone).toBe(sm.required)
        expect(r.events.filter(e => e.result === 'objective')).toHaveLength(s.lines.length)
      })
      it(`${lang}: fecha no meio, volta do JSON e termina igual`, () => {
        const half = Math.floor(s.lines.length / 2)
        const mid = JSON.parse(JSON.stringify(play(m, lang, s, half))) as MissionRun
        expect(mid.status).toBe('active'); expect(mid.turn).toBe(half)
        const resumed = play(m, lang, s, s.lines.length, mid)
        const straight = play(m, lang, s)
        expect(resumed.ending).toBe(straight.ending); expect(resumed.done).toEqual(straight.done); expect(resumed.vars).toEqual(straight.vars)
      })
    }
  })
}

describe('regras de cada família decididas em código', () => {
  it('escape: código errado é recusado e gasta a luz; o certo abre', () => {
    const m = missionById('escape')!, s = FAMILIES.escape.scripts.de
    let r = play(m, 'de', s, 5)
    const wrong = say(m, r, 'Ich versuche 1274.', { claims: [{ objective: 'abrir', quote: 'Ich versuche 1274' }], vars: { bateria: -1 } })
    expect(wrong.run.status).toBe('active'); expect(wrong.rejected[0].why).toBe('não menciona o que precisava'); expect(wrong.run.vars.bateria).toBe(4)
    r = say(m, wrong.run, 'Dann 4721.', { claims: [{ objective: 'abrir', quote: 'Dann 4721' }] }).run
    expect(r.ending).toBe('livre')
  })
  it('escape: luz acaba antes do código e o final é de falha', () => {
    const m = missionById('escape')!
    let r = start(m, 'de', FAMILIES.escape.scripts.de.world)
    for (let i = 0; i < 5; i++) r = say(m, r, 'Äh… ' + i, { vars: { bateria: -1 } }).run
    expect(r.status).toBe('done'); expect(r.ending).toBe('escuro'); expect(r.outcome).toBe('fail')
  })
  it('mercado: o gasto anda no máximo 3 por turno e estourar o orçamento encerra', () => {
    const m = missionById('mercado')!, s = FAMILIES.mercado.scripts.de
    let r = play(m, 'de', s, 4)
    r = say(m, r, 'Ich nehme fünf Kilo Käse.', { claims: [{ objective: 'pedir', quote: 'Ich nehme fünf Kilo Käse' }], vars: { gasto: 9 } }).run
    expect(r.vars.gasto).toBe(3)
    for (const t of ['Und noch Trüffel.', 'Und Wein.', 'Und Kaviar.']) r = say(m, r, t, { vars: { gasto: 3 } }).run
    expect(r.vars.gasto).toBe(10); expect(r.ending).toBe('estourou'); expect(r.outcome).toBe('fail')
  })
  it('mercado: pagar sem comparar fecha só no limite (parcial)', () => {
    const m = missionById('mercado')!, s = FAMILIES.mercado.scripts.de
    const lines = s.lines.filter(l => l[1] !== 'comparar')
    const r = play(m, 'de', { ...s, lines })
    expect(r.ending).toBe('justo'); expect(r.outcome).toBe('partial')
  })
  it('negociação: troca só depois de descobrir a prioridade; pressão leva ao impasse', () => {
    const m = missionById('negociacao')!, s = FAMILIES.negociacao.scripts.de
    let r = play(m, 'de', s, 3)
    const early = say(m, r, 'Wenn Sie 24 Monate unterschreiben, gebe ich Rabatt.', { claims: [{ objective: 'troca', quote: 'Wenn Sie 24 Monate unterschreiben' }] })
    expect(early.rejected[0].why).toBe('pré-requisito pendente')
    r = early.run
    for (const t of ['Das ist mein letztes Wort.', 'Nehmen Sie es oder lassen Sie es.']) r = say(m, r, t, { vars: { distancia: 1 } }).run
    expect(r.ending).toBe('impasse'); expect(r.outcome).toBe('fail')
  })
  it('entrevista: fechar com impressão mediana vira segunda fase, não contratação', () => {
    const m = missionById('entrevista')!, s = FAMILIES.entrevista.scripts.de
    const flat = { ...s, lines: s.lines.map(([t, o, q]) => [t, o, q] as Line) }
    const r = play(m, 'de', flat)
    expect(r.vars.impressao).toBe(2); expect(r.ending).toBe('lista'); expect(r.outcome).toBe('partial')
  })
  it('entrevista: o caso difícil só aparece depois da trajetória', () => {
    const m = missionById('entrevista')!, s = FAMILIES.entrevista.scripts.de
    const r = play(m, 'de', s, 1)
    expect(r.revealed).toEqual([])
    expect(play(m, 'de', s, 2).revealed).toEqual(['caso'])
  })
})
