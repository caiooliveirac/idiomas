// Estimador de nível CEFR de um texto (W13). Três sinais separados, sem supor que vocabulário basta:
//  1) forma do texto: traços (features.ts) passados por um modelo ridge calibrado em textos rotulados
//     (de: DEplain-web; ja: OpenJLPT; ar/en/fr/ru: ReadMe++, a base multilíngue do UniversalCEFR);
//  2) vocabulário do aluno: cobertura pelo mapa de palavras (words.ts), que é pessoal e não é "nível";
//  3) opinião do Claude (cefrRatePrompt), quando houver: vocabulário, gramática e discurso.
// O resultado diz de onde veio a calibração e o erro medido no teste, para a UI não prometer precisão que não tem.
import { CALIB, type Calib } from './calib'
import { textFeatures, type TextFeatures, type FeatureOpts } from './features'

export const CEFR = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Cefr = typeof CEFR[number]
/** 1 = A1 … 6 = C2 (contínuo). A0 vira 0.5; B2.1/B2.2 contam como B2. */
export const cefrNum = (l: string): number => {
  const s = String(l || '').toUpperCase().trim()
  if (s === 'A0') return 0.5
  const i = CEFR.indexOf(s.slice(0, 2) as Cefr)
  return i < 0 ? NaN : i + 1 + (s.endsWith('+') ? 0.5 : 0) + (s === 'B2.2' ? 0.3 : 0)
}
export const cefrName = (x: number): Cefr => CEFR[Math.min(5, Math.max(0, Math.round(x) - 1))]

export type CalibKind = 'proprio' | 'emprestado' | 'nenhum'
export interface TextLevel {
  x: number                // nível contínuo 1..6 (NaN se não calibrado)
  cefr: Cefr | null
  band: [Cefr, Cefr] | null // faixa plausível, do erro absoluto médio medido no teste
  lang?: string
  kind: CalibKind
  mae: number | null
  reasons: { t: string; dir: 1 | -1 }[]   // por que (português): o que puxa para cima ou para baixo
  f: TextFeatures
}

const ALPHA = new Set(['latin', 'cyrillic', 'greek', 'arabic', 'hebrew'])

export function calibFor(lang: string, script: string): { c: Calib; kind: CalibKind } | null {
  if (CALIB[lang]) return { c: CALIB[lang], kind: 'proprio' }
  if (ALPHA.has(script)) return { c: CALIB._pool, kind: 'emprestado' }
  return null
}

const derived = (f: TextFeatures): Record<string, number> => ({ ...(f as any), lmsl: Math.log(Math.max(1, f.msl)), lcommas: Math.log1p(f.commas) })

// Traços correlacionados viram um motivo só (senão o ridge mostra "palavras longas ↑" e "poucas longas ↓" juntos).
const GROUP: Record<string, string> = { lmsl: 'frase', lcommas: 'sub', mwl: 'palavra', longR: 'palavra', mattr: 'div', rare: 'raras', kanjiR: 'kanji', kanjiLvl: 'kanji', kanjiHard: 'kanji' }
const LABEL: Record<string, (f: TextFeatures, up: boolean) => string> = {
  frase: (f, up) => up ? `frases longas (${f.msl.toFixed(0)} palavras por frase)` : `frases curtas (${f.msl.toFixed(0)} palavras por frase)`,
  sub: (f, up) => up ? `muitas orações encaixadas (${f.commas.toFixed(1).replace('.', ',')} vírgulas por frase)` : 'pouca subordinação',
  palavra: (f, up) => up ? `palavras longas (${Math.round(f.longR * 100)}% longas)` : `palavras curtas (${Math.round(f.longR * 100)}% longas)`,
  div: (_, up) => up ? 'vocabulário variado (pouca repetição)' : 'vocabulário repetido',
  raras: (f, up) => up ? `muitas palavras raras (${Math.round((f.rare || 0) * 100)}% fora das 2.000 mais frequentes)` : 'vocabulário frequente',
  kanji: (f, up) => up ? `kanji de nível alto (${Math.round((f.kanjiHard || 0) * 100)}% N2–N1)` : 'kanji básicos, mais kana',
}

export function scoreWith(c: Calib, f: TextFeatures) {
  const d = derived(f)
  // traço ausente (ex.: `rare` sem o pacote de frequência carregado) entra pela média do treino: contribuição neutra
  const parts = c.feats.map((k, i) => ({ k, v: c.w[i + 1] * ((d[k] ?? c.mu[i]) - c.mu[i]) / c.sd[i] }))
  const x = c.w[0] + parts.reduce((s, p) => s + p.v, 0)
  return { x: Math.min(c.hi + 0.49, Math.max(c.lo - 0.49, x)), parts }
}

export function estimateText(text: string, lang: string, o: FeatureOpts = {}): TextLevel {
  const f = textFeatures(text, lang, o)
  const cal = calibFor(lang, o.script || 'latin')
  if (!cal || f.tokens < 3) return { x: NaN, cefr: null, band: null, kind: cal ? cal.kind : 'nenhum', mae: null, reasons: [], f }
  const { x, parts } = scoreWith(cal.c, f)
  // emprestado: a ordem entre textos se mantém, mas o nível absoluto erra mais (validação deixando o idioma de fora)
  const mae = cal.kind === 'proprio' ? cal.c.test.mae : Math.max(1.2, cal.c.test.mae)
  const band: [Cefr, Cefr] = [cefrName(x - mae), cefrName(x + mae)]
  const g = new Map<string, number>()
  parts.forEach(p => { const k = GROUP[p.k] || p.k; g.set(k, (g.get(k) || 0) + p.v) })
  const reasons = [...g].filter(([, v]) => Math.abs(v) >= 0.15).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 3)
    .map(([k, v]) => ({ t: LABEL[k]?.(f, v > 0) || k, dir: (v > 0 ? 1 : -1) as 1 | -1 }))
  return { x, cefr: cefrName(x), band, kind: cal.kind, mae, reasons, f, lang }
}

/** Idiomas cujo modelo próprio passa na média, mas erra num tipo de texto que o app usa (docs/experiments/cefr-validacao.md):
 *  de acerta ±1 em 80% no geral, mas só em ~40% dos textos da web do DEplain; o Claude continua pesando 0,7. */
export const CLAUDE_HEAVY = new Set(['de'])

/** Mistura com a nota do Claude quando houver. Peso do Claude maior onde o modelo local é emprestado ou fraco. */
export function blend(t: TextLevel, llm?: number | null): number {
  const ok = llm != null && !Number.isNaN(llm)
  if (Number.isNaN(t.x)) return ok ? llm! : NaN
  if (!ok) return t.x
  const wl = t.kind === 'proprio' && (t.mae || 9) < 0.8 && !CLAUDE_HEAVY.has(t.lang || '') ? 0.5 : 0.7
  return wl * llm! + (1 - wl) * t.x
}

export interface Fit { tone: 'ok' | 'ink' | 'red' | 'muted'; t: string; p: string }
/**
 * O texto serve para este aluno agora? Duas condições independentes:
 * nível do texto perto do nível do aluno (i+1: até meio nível acima) E cobertura de vocabulário ≥ 95–98 %.
 */
export function fitFor(level: number, learner: string, coverage: number | null, mapSize: number): Fit {
  const me = cefrNum(learner)
  if (Number.isNaN(level)) return { tone: 'muted', t: 'Sem nível estimado', p: 'Este idioma ainda não tem calibração própria nem emprestada; peça a opinião do Claude.' }
  const gap = level - me
  const covKnown = coverage != null && mapSize >= 300
  const covTxt = covKnown ? ` Cobertura pelo seu mapa: ${(coverage! * 100).toFixed(1).replace('.', ',')}%.` : ''
  if (gap > 1.2) return { tone: 'red', t: 'Acima do seu nível', p: `O texto parece ${cefrName(level)} e você está em ${learner}. Prefira a versão adaptada ou frase a frase.${covTxt}` }
  if (covKnown && coverage! < 0.95) return { tone: 'red', t: 'Vocabulário ainda não dá', p: `A forma do texto está ao seu alcance, mas faltam palavras.${covTxt} Minere antes as palavras mais frequentes.` }
  if (gap < -1.5) return { tone: 'muted', t: 'Fácil demais', p: `Bom para fluência e velocidade; pouco input novo.${covTxt}` }
  if (covKnown && coverage! < 0.98) return { tone: 'ink', t: 'Dá com apoio', p: `Nível ok, vocabulário perto do limiar.${covTxt}` }
  return { tone: 'ok', t: 'Na medida (i+1)', p: `Nível compatível com ${learner}.${covTxt || ' Seu mapa de palavras ainda é pequeno para medir a cobertura.'}` }
}
