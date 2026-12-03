// Construtor dos pacotes embutidos (W07). `lemma` = palavra sem artigo; `forms` = formas que o "Lembrar" também
// aceita (plurais irregulares, nome curto do dia a dia), porque a busca por prefixo não acha Apfel → Äpfel.
import type { LangPack } from '../../lib/visual/types'
import { stripArticle } from '../../lib/visual/activities'

const prov = { by: 'claude-autor' as const, date: '2026-12-03' }
export type It = [w: string, translit?: string, reading?: string]

/** Formas extras por idioma e lema (só o que o prefixo não cobre). */
const FORMS: Record<string, Record<string, string[]>> = {
  de: {
    Apfel: ['Äpfel'], Stuhl: ['Stühle'], Buch: ['Bücher'], Baum: ['Bäume'], Haus: ['Häuser'], Bank: ['Bänke'], Korb: ['Körbe'],
    Mann: ['Männer'], Zug: ['Züge'], Fahrrad: ['Fahrräder', 'Rad'], Kühlschrank: ['Kühlschränke'], Fahrkartenautomat: ['Automat'],
    Anzeigetafel: ['Tafel'], Bushaltestelle: ['Haltestelle'], Marktstand: ['Stand', 'Stände'], Preisschild: ['Schild'],
    'Check-in-Schalter': ['Schalter'], Reisepass: ['Pass', 'Pässe'], Kleiderschrank: ['Schrank', 'Schränke'], Kopfkissen: ['Kissen'],
    Handtuch: ['Handtücher', 'Tuch'], Gast: ['Gäste'], Speisekarte: ['Karte'], Glas: ['Gläser'], Flugzeug: ['Flieger'], Couchtisch: ['Tisch'],
  },
  en: { man: ['men'], woman: ['women'], 'departure board': ['board'], 'ticket machine': ['machine'], 'check-in desk': ['desk', 'counter'], 'bedside table': ['nightstand'], plane: ['airplane', 'aeroplane'], fridge: ['refrigerator'], TV: ['television', 'telly'] },
  es: { plátanos: ['plátano', 'banana', 'bananas'], nevera: ['frigorífico', 'heladera', 'refrigerador'], coche: ['carro', 'auto'], 'mostrador de facturación': ['mostrador'], 'máquina de billetes': ['máquina'], 'panel de salidas': ['panel'], 'parada de autobús': ['parada'], 'mesita de noche': ['mesita'], 'etiqueta del precio': ['etiqueta'] },
  fr: { réfrigérateur: ['frigo'], télévision: ['télé'], 'feu tricolore': ['feu', 'feux'], "comptoir d'enregistrement": ['comptoir'], 'distributeur de billets': ['distributeur'], 'tableau des départs': ['tableau'], carte: ['menu'], 'table de nuit': ['table'], 'arrêt de bus': ['arrêt'], 'étiquette de prix': ['étiquette'] },
  it: { frigorifero: ['frigo'], televisione: ['tv', 'tivù'], uomo: ['uomini'], 'banco del check-in': ['banco'], 'biglietteria automatica': ['biglietteria'], 'tabellone delle partenze': ['tabellone'], "fermata dell'autobus": ['fermata'], 'cartellino del prezzo': ['cartellino'] },
  ja: { チェックインカウンター: ['カウンター'], ナイトテーブル: ['サイドテーブル'], 伝票: ['お会計', '会計'], ウェイター: ['店員'], コップ: ['グラス'], 電気スタンド: ['スタンド'], ローテーブル: ['テーブル'] },
  ar: { 'مكتب تسجيل الوصول': ['مكتب'], 'جواز السفر': ['جواز'], 'قائمة الطعام': ['قائمة'], فاتورة: ['حساب'], كأس: ['كوب'], 'طاولة جانبية': ['طاولة'], 'حقيبة سفر': ['حقيبة'] },
}

export function P(lang: string, scene: string, items: Record<string, It>, rel: string[], ins: [string, string][], act: [string, string][]): LangPack {
  const it: LangPack['items'] = {}
  for (const [k, [w, translit, reading]] of Object.entries(items)) {
    const lemma = stripArticle(w, lang)
    const forms = FORMS[lang]?.[lemma]
    it[k] = { w, lemma, ...(translit ? { translit } : {}), ...(reading ? { reading } : {}), ...(forms ? { forms } : {}) }
  }
  return { lang, scene, v: 1, items: it, rel, ins: ins.map(([t, a]) => ({ t, a })), act: act.map(([t, a]) => ({ t, a })), prov }
}
