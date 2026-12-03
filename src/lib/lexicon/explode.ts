// Sentence Explosion (W03): tocar numa frase abre de uma vez tudo o que ela tem —
// tradução no contexto, quebra em blocos com função, cada palavra com lema e sentido,
// nuance de nativo, colocações e um gancho mnemônico. Ideia do LingKuma ("words boom":
// consultar todas as palavras novas da frase de uma vez, com tradução da frase em cache),
// estendida com o que o Raio-X já fazia (funções sintáticas e cores).
//
// Cache por frase e por idioma em l-<lang>/xs/<hash>: a mesma frase em outra leitura,
// no Estúdio ou no Ouvir não gasta outra chamada.
import { norm } from '../text'
import { link, type LexData } from './index'

export interface XChunk { t: string; role: string; gloss?: string; note?: string }
export interface XWord { w: string; lemma?: string; pos?: string; pt?: string; register?: string }
export interface Explosion {
  natural: string                 // tradução natural no contexto
  literal?: string                // quase palavra por palavra
  translit?: string               // romanização da frase (escritas não latinas)
  chunks: XChunk[]                // blocos na ordem, cobrindo a frase
  words: XWord[]                  // cada palavra de conteúdo com lema e sentido aqui
  grammar: { name: string; why: string }[]
  nuance?: string                 // o que um nativo ouve: tom, registro, implicação
  collocations: { t: string; pt?: string; lemma?: string }[]
  mnemonic?: { for: string; hook: string }
  v: number
}

/** Chave estável da frase: espaços colapsados, sem diferença de maiúsculas; FNV-1a 32 bits + tamanho. */
export function sentKey(sentence: string): string {
  const s = String(sentence || '').normalize('NFC').replace(/\s+/g, ' ').trim().toLocaleLowerCase()
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(36) + s.length.toString(36)
}

const str = (x: unknown, max = 400) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const arr = (x: unknown) => (Array.isArray(x) ? x : [])

/** Valida e limpa a resposta do Claude (nunca confie no formato). null se não servir. */
export function normalizeExplosion(j: any): Explosion | null {
  if (!j || typeof j !== 'object') return null
  const natural = str(j.natural, 600)
  if (!natural) return null
  return {
    natural,
    literal: str(j.literal, 600) || undefined,
    translit: str(j.translit, 600) || undefined,
    chunks: arr(j.chunks).map((c: any) => ({ t: str(c?.t, 200), role: str(c?.role, 40) || 'outro', gloss: str(c?.gloss, 120) || undefined, note: str(c?.note, 200) || undefined })).filter(c => c.t).slice(0, 24),
    words: arr(j.words).map((w: any) => ({ w: str(w?.w, 60), lemma: str(w?.lemma, 60) || undefined, pos: str(w?.pos, 30) || undefined, pt: str(w?.pt, 80) || undefined, register: str(w?.register, 40) || undefined })).filter(w => w.w).slice(0, 40),
    grammar: arr(j.grammar).map((g: any) => ({ name: str(g?.name, 100), why: str(g?.why, 400) })).filter(g => g.name).slice(0, 3),
    nuance: str(j.nuance, 500) || undefined,
    collocations: arr(j.collocations).map((c: any) => ({ t: str(c?.t, 80), pt: str(c?.pt, 80) || undefined, lemma: str(c?.lemma, 60) || undefined })).filter(c => c.t).slice(0, 5),
    mnemonic: j.mnemonic && str(j.mnemonic.hook) ? { for: str(j.mnemonic.for, 60), hook: str(j.mnemonic.hook, 400) } : undefined,
    v: 1,
  }
}

/**
 * Passa o que a explosão ensinou para o léxico: forma → lema, glosa curta e registro.
 * Só liga palavras que aparecem de fato na frase (evita lixo do modelo). Devolve quantas mudaram.
 */
export function applyToLexicon(d: LexData, x: Explosion, sentence: string): number {
  const inSent = new Set(String(sentence).split(/[\s\p{P}]+/u).map(norm).filter(Boolean))
  const whole = norm(sentence)
  let n = 0
  for (const w of x.words) {
    const k = norm(w.w)
    if (!k || (!inSent.has(k) && !whole.includes(k))) continue
    if (link(d, w.w, w.lemma, { g: w.pt, r: w.register && !/^(neutro|neutral|padrão|standard)$/i.test(w.register) ? w.register : undefined })) n++
  }
  return n
}
