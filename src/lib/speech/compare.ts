// Comparação honesta entre a frase-alvo e o que o reconhecedor de voz (ou o aluno, no ditado) escreveu.
// Inspirado no jiwer (alinhamento de Levenshtein com substituição, omissão e inserção; WER e CER) e no
// normalizador básico do Whisper (NFKC, minúsculas, sem pontuação). Não é nota de pronúncia: o reconhecedor
// corrige sozinho muita coisa e erra vozes legítimas (D-10, I-33). Mede só o que dá para medir: palavras
// que ficaram de fora, que vieram diferentes, que sobraram, ordem e velocidade.

/** Idiomas sem espaço entre palavras: compara por caractere (CER), não por palavra. */
const CHAR_LANGS = new Set(['ja', 'zh', 'th'])
export type Unit = 'word' | 'char'
export const unitFor = (code: string): Unit => (CHAR_LANGS.has(code) ? 'char' : 'word')

const AR_DIACRITICS = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/g // harakat, tanwin, shadda, sukun, alef sobrescrito, tatweel
const HE_NIQQUD = /[֑-ׇ]/g
const ARABIC_DIGITS = /[٠-٩۰-۹]/g

/** Normalização por idioma. Tudo o que não muda a palavra falada sai: pontuação, caixa, sinais de vogal opcionais. */
export function normalizeFor(text: string, code: string): string {
  let s = String(text || '').normalize('NFKC')
  s = s.replace(/[<\[][^>\]]*[>\]]/g, ' ') // [risos], <ruído>
  s = s.replace(ARABIC_DIGITS, d => String((d.charCodeAt(0) & 0xf) % 10))
  if (code === 'ar') s = s.replace(AR_DIACRITICS, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  if (code === 'he') s = s.replace(HE_NIQQUD, '')
  if (code === 'ja') s = s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)) // katakana → hiragana
  s = s.toLocaleLowerCase(code)
  if (code === 'de') s = s.replace(/ß/g, 'ss')
  if (code === 'tr') s = s.replace(/ı/g, 'i')
  // pontuação e símbolos viram espaço; marcas combinantes ficam (são parte da letra em hi, th, vi…)
  s = s.replace(/[\p{P}\p{S}]/gu, ' ')
  return s.replace(/\s+/g, ' ').trim()
}

/** Unidades de comparação: palavras (Intl.Segmenter quando há) ou caracteres visíveis. */
export function units(text: string, code: string, unit = unitFor(code)): string[] {
  const s = normalizeFor(text, code)
  if (!s) return []
  if (unit === 'char') return [...s.replace(/\s+/g, '')].filter(c => /[\p{L}\p{N}]/u.test(c) || /\p{M}/u.test(c)).reduce<string[]>((a, c) => { if (/\p{M}/u.test(c) && a.length) a[a.length - 1] += c; else a.push(c); return a }, [])
  return s.split(' ').filter(Boolean)
}

/** Semelhança de grafia 0–1 (Levenshtein normalizado), para separar "quase" de "outra palavra". */
export function similarity(a: string, b: string): number {
  if (a === b) return 1
  const A = [...a], B = [...b]
  if (!A.length || !B.length) return 0
  let prev = Array.from({ length: B.length + 1 }, (_, j) => j)
  for (let i = 1; i <= A.length; i++) {
    const cur = [i]
    for (let j = 1; j <= B.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1))
    prev = cur
  }
  return 1 - prev[B.length] / Math.max(A.length, B.length)
}

const isNum = (s: string) => /^\p{N}+$/u.test(s)

export type OpKind = 'ok' | 'near' | 'sub' | 'miss' | 'extra'
export interface Op { op: OpKind; ref?: string; hyp?: string; /** forma original da frase-alvo (com caixa e sinais), para exibir */ show?: string }

/**
 * Alinhamento de Levenshtein (como rapidfuzz/jiwer) com custo de substituição graduado:
 * palavra parecida custa menos, então "Haus"/"Hause" alinham juntas em vez de virar omissão + inserção.
 */
export function align(ref: string[], hyp: string[]): Op[] {
  const n = ref.length, m = hyp.length
  if (n * m > 400_000) return [...ref.map(r => ({ op: 'miss' as const, ref: r })), ...hyp.map(h => ({ op: 'extra' as const, hyp: h }))]
  const subCost = (a: string, b: string) => (a === b ? 0 : isNum(a) !== isNum(b) ? 0.9 : 1 - 0.5 * similarity(a, b))
  const D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1))
  for (let i = 0; i <= n; i++) D[i][0] = i
  for (let j = 0; j <= m; j++) D[0][j] = j
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++)
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + subCost(ref[i - 1], hyp[j - 1]))
  const out: Op[] = []
  let i = n, j = m
  const eps = 1e-9
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && Math.abs(D[i][j] - (D[i - 1][j - 1] + subCost(ref[i - 1], hyp[j - 1]))) < eps) {
      const a = ref[i - 1], b = hyp[j - 1]
      out.push({ op: a === b ? 'ok' : similarity(a, b) >= 0.6 && !isNum(a) && !isNum(b) ? 'near' : 'sub', ref: a, hyp: b }); i--; j--
    } else if (i > 0 && Math.abs(D[i][j] - (D[i - 1][j] + 1)) < eps) { out.push({ op: 'miss', ref: ref[--i] }) }
    else { out.push({ op: 'extra', hyp: hyp[--j] }) }
  }
  return out.reverse()
}

export interface Report {
  unit: Unit
  ops: Op[]
  n: number               // unidades da frase-alvo
  ok: number; near: number; sub: number; miss: number; extra: number
  /** Taxa de erro (WER ou CER): (S + D + I) / N, "near" conta meia substituição. Pode passar de 1. */
  errorRate: number
  /** Quanto da frase-alvo apareceu reconhecida: (ok + ½ near) / N, entre 0 e 1. */
  coverage: number
  /** Palavras que estão nas duas frases mas em outra posição. */
  moved: string[]
  /** Palavras/caracteres-alvo que não apareceram (nem parecidos): onde ouvir de novo. */
  missing: string[]
  /** Ritmo: unidades por minuto do aluno e razão de duração aluno/modelo, quando os tempos existem. */
  pace?: { perMin: number; ratio?: number; verdict: 'lento' | 'ok' | 'rápido' }
}

export interface CompareOpts { durMs?: number; modelMs?: number; unit?: Unit }

/** Compara a frase-alvo com o que veio do ditado (ou do teclado). Aceita alvos alternativos (ex.: leitura em kana) e fica com o melhor. */
export function compare(target: string | string[], heard: string, code: string, opts: CompareOpts = {}): Report {
  const targets = (Array.isArray(target) ? target : [target]).filter(t => t && t.trim())
  const unit = opts.unit || unitFor(code)
  const hyp = units(heard, code, unit)
  let best: Report | null = null
  for (const t of targets.length ? targets : ['']) {
    const r = build(units(t, code, unit), hyp, unit)
    attachOriginal(r, t, code, unit)
    if (!best || r.coverage > best.coverage || (r.coverage === best.coverage && r.errorRate < best.errorRate)) best = r
  }
  const r = best!
  if (opts.durMs && opts.durMs > 300) {
    const perMin = Math.round((r.n / opts.durMs) * 60000)
    const ratio = opts.modelMs && opts.modelMs > 300 ? +(opts.durMs / opts.modelMs).toFixed(2) : undefined
    r.pace = { perMin, ratio, verdict: ratio == null ? 'ok' : ratio > 1.6 ? 'lento' : ratio < 0.75 ? 'rápido' : 'ok' }
  }
  return r
}

function build(ref: string[], hyp: string[], unit: Unit): Report {
  const ops = align(ref, hyp)
  const c = { ok: 0, near: 0, sub: 0, miss: 0, extra: 0 }
  ops.forEach(o => { c[o.op]++ })
  const n = ref.length
  const missedW = ops.filter(o => o.op === 'miss' || o.op === 'sub').map(o => o.ref!)
  const extraW = new Set(ops.filter(o => o.op === 'extra' || o.op === 'sub').map(o => o.hyp!))
  const moved = unit === 'word' ? [...new Set(missedW.filter(w => extraW.has(w)))] : []
  return {
    unit, ops, n, ...c,
    errorRate: n ? +((c.sub + c.miss + c.extra + 0.5 * c.near) / n).toFixed(3) : (hyp.length ? 1 : 0),
    coverage: n ? +((c.ok + 0.5 * c.near) / n).toFixed(3) : 0,
    moved,
    missing: missedW.filter(w => !moved.includes(w)),
  }
}

/** Faixa legível. Deliberadamente sem a palavra "pronúncia". */
export function band(r: Report): { label: string; tone: 'ok' | 'mid' | 'low' } {
  if (r.coverage >= 0.9 && r.errorRate <= 0.15) return { label: 'O reconhecedor entendeu quase tudo', tone: 'ok' }
  if (r.coverage >= 0.65) return { label: 'Entendeu a maior parte', tone: 'mid' }
  return { label: 'Entendeu pouco', tone: 'low' }
}

/** Liga cada unidade normalizada à forma escrita original (caixa, harakat, acentos) quando a contagem bate. */
function attachOriginal(r: Report, target: string, code: string, unit: Unit) {
  if (unit !== 'word') return
  const orig = String(target).normalize('NFKC').split(/\s+/).map(w => w.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '')).filter(w => normalizeFor(w, code))
  if (orig.length !== r.n || orig.some(w => normalizeFor(w, code).includes(' '))) return
  let k = 0
  r.ops.forEach(o => { if (o.op !== 'extra') o.show = orig[k++] })
}
