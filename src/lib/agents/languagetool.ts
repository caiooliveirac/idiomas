// W16 · I-116: ponte com o LanguageTool (LGPL-2.1, github.com/languagetool-org/languagetool), fora do app.
// O Artifact não tem rede (D-01) e o LanguageTool precisa de servidor Java com dicionários morfológicos (centenas de MB):
// não dá para rodar na página. Caminho B do D-01: uma sessão fora do app (Mac do Caio, `docker run` ou o servidor
// público) checa as produções em lote, e este módulo converte as correções em pedidos `cards.add` da caixa de
// entrada (W12), que nascem `needsReview`. Sem imports de propósito: roda direto no Node (scripts/lt/check.ts).

/** Códigos do app → códigos do LanguageTool (v2/languages): 14 dos 25. Ausente (ko, no, fi, sr, hu, cs, tr, he, id, vi, th) = o LanguageTool não cobre. */
export const LT_LANG: Record<string, string> = {
  de: 'de-DE', en: 'en-US', fr: 'fr', es: 'es', it: 'it', nl: 'nl', pl: 'pl-PL', ru: 'ru-RU', sv: 'sv', da: 'da-DK', el: 'el-GR', ar: 'ar', ja: 'ja-JP', zh: 'zh-CN',
}

/** As mesmas categorias do recast (prompts.ts ERROR_CATS), para somar nas lacunas do aluno. */
export const LT_CATS = ['Caso/Declinação', 'Gênero/Artigo', 'Concordância', 'Ordem das palavras', 'Conjugação', 'Tempo/Aspecto', 'Preposição/Partícula', 'Conectivo', 'Escolha de palavra', 'Colocação', 'Ortografia/Escrita', 'Registro', 'Interferência de outra língua', 'Outro'] as const
export type LtCat = (typeof LT_CATS)[number]

export interface LtMatch {
  message: string; shortMessage?: string; offset: number; length: number
  replacements: { value: string }[]
  sentence?: string
  rule: { id: string; description?: string; issueType?: string; category: { id: string; name?: string } }
}

/** Pistas no id da regra (as regras do LanguageTool seguem nomes estáveis: DE_AGREEMENT, DE_CASE, EN_A_VS_AN…). */
const RULE_HINTS: [RegExp, LtCat][] = [
  [/CASE|KASUS|DATIV|AKKUSATIV|GENITIV|PRAEP_(DAT|AKK|GEN)/, 'Caso/Declinação'],
  [/PREP|PRAEP|PREPOSITION|PARTICLE/, 'Preposição/Partícula'],
  [/ARTICLE|ARTIKEL|A_VS_AN|DET_|GENDER|GENUS/, 'Gênero/Artigo'],
  [/AGREEMENT|KONGRUENZ|CONCORD|SUBJECT_VERB|SVA/, 'Concordância'],
  [/WORD_ORDER|VERB_POS|SATZSTELLUNG|INVERSION|NEBENSATZ/, 'Ordem das palavras'],
  [/TENSE|PERFEKT|PRAETERITUM|PAST|ASPECT|TEMPUS/, 'Tempo/Aspecto'],
  [/VERB|KONJUG|CONJUG|INFINITIV|PARTICIP|AUX/, 'Conjugação'],
  [/COMMA|KOMMA|CONJUNCTION|KONJUNKTION|DASS_DAS/, 'Conectivo'],
  [/COLLOCATION|KOLLOKATION|IDIOM/, 'Colocação'],
  [/FORMAL|INFORMAL|REGISTER|POLITENESS|SIE_DU|TU_VOUS|USTED/, 'Registro'],
  [/FALSE_FRIEND|ANGLICISM|ANGLIZISMUS/, 'Interferência de outra língua'],
]
const CATEGORY: Record<string, LtCat> = {
  TYPOS: 'Ortografia/Escrita', CASING: 'Ortografia/Escrita', COMPOUNDING: 'Ortografia/Escrita', MULTITOKEN_SPELLING: 'Ortografia/Escrita', TYPOGRAPHY: 'Ortografia/Escrita', PUNCTUATION: 'Ortografia/Escrita',
  CONFUSED_WORDS: 'Escolha de palavra', SEMANTICS: 'Escolha de palavra', REDUNDANCY: 'Escolha de palavra', STYLE: 'Escolha de palavra', PLAIN_ENGLISH: 'Escolha de palavra', WIKIPEDIA: 'Escolha de palavra',
  COLLOCATIONS: 'Colocação', IDIOMS: 'Colocação', FALSE_FRIENDS: 'Interferência de outra língua', REGIONALISMS: 'Registro', COLLOQUIALISMS: 'Registro',
  GRAMMAR: 'Outro', MISC: 'Outro',
}
/** Categorias que não valem card: estilo de editor, tipografia, sugestões de "texto mais bonito". */
const SKIP = new Set(['TYPOGRAPHY', 'STYLE', 'PLAIN_ENGLISH', 'WIKIPEDIA', 'REDUNDANCY', 'PUNCTUATION'])

/** Categorias de grafia mandam mais que o nome da regra (DE_CASE é maiúscula/minúscula, não caso gramatical). */
const SPELLING = new Set(['TYPOS', 'CASING', 'COMPOUNDING', 'MULTITOKEN_SPELLING'])

export function categorize(m: Pick<LtMatch, 'rule'>): LtCat {
  const id = String(m.rule?.id || '').toUpperCase(), cat = String(m.rule?.category?.id || '').toUpperCase()
  if (SPELLING.has(cat)) return 'Ortografia/Escrita'
  for (const [re, cat] of RULE_HINTS) if (re.test(id)) return cat
  return CATEGORY[String(m.rule?.category?.id || '').toUpperCase()] || 'Outro'
}

export interface LtError { cat: LtCat; orig: string; fix: string; wrong: string; right: string; rule: string; msg: string }

/** Frase que contém o trecho [a, b): do último fim de frase antes de a até o próximo depois de b. */
export function sentenceAround(text: string, a: number, b: number): { s: number; e: number } {
  const ends = /[.!?。！？؟\n]/g
  let s = 0, e = text.length, m: RegExpExecArray | null
  while ((m = ends.exec(text))) {
    if (m.index < a) s = m.index + 1
    else if (m.index >= b) { e = m.index + 1; break }
  }
  return { s, e }
}

/**
 * Converte as correções do LanguageTool em erros no formato do recast ({cat, orig, fix}), um por trecho, com a frase
 * inteira corrigida. Ignora correção sem sugestão, sugestões de estilo/tipografia e trechos sobrepostos (fica o primeiro).
 */
export function ltToErrors(text: string, matches: LtMatch[], max = 20): LtError[] {
  const out: LtError[] = [], used: [number, number][] = []
  for (const m of [...matches].sort((x, y) => x.offset - y.offset)) {
    const cat = String(m.rule?.category?.id || '').toUpperCase()
    const right = m.replacements?.[0]?.value
    if (SKIP.has(cat) || right == null || m.length <= 0) continue
    const a = m.offset, b = m.offset + m.length
    if (a < 0 || b > text.length || used.some(([x, y]) => a < y && b > x)) continue
    used.push([a, b])
    const { s, e } = sentenceAround(text, a, b)
    const orig = text.slice(s, e).trim(), wrong = text.slice(a, b)
    const fix = (text.slice(s, a) + right + text.slice(b, e)).trim()
    if (!orig || orig === fix) continue
    out.push({ cat: categorize(m), orig, fix, wrong, right, rule: m.rule.id, msg: String(m.shortMessage || m.message || '').slice(0, 200) })
    if (out.length >= max) break
  }
  return out
}

/** Pedido `cards.add` para a caixa de entrada (docs/agent-api.md): um card por erro, frase corrigida com o trecho marcado. */
export function ltInboxRequest(lang: string, errors: LtError[], o: { now: number; agent?: string; source?: string }) {
  const seen = new Set<string>()
  const cards = errors.filter(x => x.right.trim()).filter(x => { const k = x.right.trim().toLocaleLowerCase(); if (seen.has(k)) return false; seen.add(k); return true }).slice(0, 50).map(x => {
    const i = x.fix.indexOf(x.right)
    const front = i >= 0 ? x.fix.slice(0, i) + '**' + x.right + '**' + x.fix.slice(i + x.right.length) : x.fix
    return { lemma: x.right.trim().slice(0, 80), front: front.slice(0, 400), why: `LanguageTool (${x.cat}): "${x.wrong}" → "${x.right}". ${x.msg}`.slice(0, 300) }
  })
  return { v: 1, kind: 'cards.add', lang, created: o.now, from: { agent: o.agent || 'LanguageTool', session: o.source }, status: 'pending', payload: { domain: 'agente', cards } }
}
