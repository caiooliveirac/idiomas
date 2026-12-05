import type { Card, Grade } from '../../fsrs'
import { norm } from '../../text'

export type Modo = 'producao' | 'reconhecimento'
export type Pistas = 0 | 1 | 2 | 3
export type Entrada = 'texto' | 'ditado' | 'escolha'

// Avaliamos recuperação LEXICAL, não correção gramatical da frase. Um artigo inicial é opcional
// (inclusive declinado); não damos crédito por gênero/caso. Nada de distância de edição,
// aceitar um trecho dentro de uma frase ou remover todos os acentos (schon ≠ schön).
const ARTIGO = /^(?:der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines)\s+/u
export function normalizar(s: string, lang: string): string {
  const n = s.normalize('NFC').toLocaleLowerCase(lang).trim()
    .replace(/^[\p{P}\s]+|[\p{P}\s]+$/gu, '').replace(/\s+/g, ' ')
  return lang === 'de' ? n.replace(ARTIGO, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss') : n
}

// Plurais/casos/formas de verbos explicitamente curados; fora daqui, só as formas observadas no card.
// Não cortamos sufixos por heurística: isso aceitaria outras palavras (z.B. Brot/Brote vs. Brötchen).
const FLEXOES: Record<string, string[]> = {
  brot: ['Brote', 'Broten', 'Brots', 'Brotes'],
  apfel: ['Äpfel', 'Äpfeln', 'Apfels'],
  tasse: ['Tassen'], becher: ['Bechers', 'Bechern'], brezel: ['Brezeln'],
  buch: ['Bücher', 'Büchern', 'Buches', 'Buchs'], hund: ['Hunde', 'Hunden', 'Hundes', 'Hunds'],
  stern: ['Sterne', 'Sternen', 'Sterns', 'Sternes'], mond: ['Monde', 'Monden', 'Monds', 'Mondes'],
  teig: ['Teige', 'Teiges', 'Teigs'], mehl: ['Mehls', 'Mehles'], leine: ['Leinen'],
  uhr: ['Uhren'], hammer: ['Hämmer', 'Hämmern', 'Hammers'], schluessel: ['Schlüsseln', 'Schlüssels'],
  wiegen: ['wiege', 'wiegst', 'wiegt', 'wog', 'gewogen'], backen: ['backe', 'bäckst', 'backst', 'bäckt', 'backt', 'buk', 'gebacken'],
}

export function formasAceitas(c: Card, lang: string): string[] {
  // **…** é a forma minerada marcada no front; alguns cards só têm word/lemma.
  const marcada = [...c.front.matchAll(/\*\*([^*]+)\*\*/g)].map(m => m[1])
  const lema = normalizar(c.lemma, lang)
  // addCards usa norm(lemma).slice(0,40) quando não recebeu word. Isso pode
  // colar uma expressão inteira (dasBrot) ou truncá-la; não é uma forma observada.
  const word = c.word === norm(c.lemma).slice(0, 40) && normalizar(c.word, lang) !== lema ? '' : c.word
  return [...new Set([c.lemma, word, ...(marcada.length === 1 ? marcada : []), ...(lang === 'de' && Object.hasOwn(FLEXOES, lema) ? FLEXOES[lema] : [])]
    .map(s => s?.trim()).filter((s): s is string => !!s && !!normalizar(s, lang)))]
}

export interface Resultado {
  correta: boolean
  independente: boolean
  grade: Grade
  /** Resposta canônica para o feedback, mesmo quando a forma digitada foi aceita. */
  correcao: string
}

/** Uma tentativa, uma nota. Easy nunca é produzido pelo NPC.
 *  Produção correta sem ajuda → Good; com pista contextual/letra → Hard;
 *  reconhecimento correto → no máximo Hard; resposta errada ou revelada → Again.
 */
export function avaliar(lang: string, alvo: string, formas: readonly string[], resposta: string, pistas: Pistas, modo: Modo): Resultado {
  const n = normalizar(resposta, lang)
  const correta = !!n && formas.some(f => normalizar(f, lang) === n)
  const independente = correta && pistas === 0 && modo === 'producao'
  return { correta, independente, grade: !correta || pistas === 3 ? 1 : independente ? 3 : 2, correcao: alvo }
}

// Guarda contra vazamento: compara palavras/frases completas, inclusive compostos que
// contenham uma forma de 4+ letras (Brot/Brotform) e equivalentes ortográficos.
// Conservador por design: um falso positivo envia o card para revisão direta.
export function revelaAlvo(texto: string, formas: readonly string[], lang: string): boolean {
  const tokens = (s: string) => (s.match(/[\p{L}\p{N}]+/gu) || []).map(t => normalizar(t, lang))
  const palavras = tokens(texto), inteira = ' ' + palavras.join(' ') + ' '
  return formas.some(forma => {
    const f = tokens(normalizar(forma, lang)).join(' ')
    return !!f && (inteira.includes(' ' + f + ' ') || (!f.includes(' ') && f.length >= 4 && palavras.some(p => p.includes(f))))
  })
}
