// Conversa guiada com um NPC (D-93, sem ElevenLabs): vale quando o crédito acaba, no Artifact (que não alcança
// o servidor) e para NPC sem agente. O NPC responde só com o que a persona dele tem (fatos com fonte, opiniões,
// rotina, propostas e aberturas), sem inventar nada. O jogador escolhe uma pergunta no idioma-alvo ou digita.
// Onde há IA na página (Artifact), o texto livre vai para ela com a mesma persona; a resposta continua sendo só fala:
// o jogo manda em item, euro e XP (D-84, D-91).
import personas from '../../data/personas.json'

export type Kind = 'sabe' | 'opina' | 'rotina' | 'propoe' | 'conta' | 'devagar' | 'tchau'
export interface Question { kind: Kind; text: string; pt: string }
export interface Persona {
  nome: string; papel: string; jeito?: string; registro?: string; onde?: string; rotina?: string
  /** A rotina dita pelo próprio NPC, em primeira pessoa (a `rotina` é nota para o agente). */
  dia?: string
  diaPt?: string
  /** Histórias contadas pelo próprio NPC, em primeira pessoa, com a tradução (a `conta` é nota para o agente). */
  historias?: { de: string; pt: string }[]
  sabe?: { fato: string; fonte: string; em: string }[]; opina?: string[]; propoe?: string[]
  conta?: { historia: string; ficcao?: boolean }[]
  aberturas?: { primeira?: string[]; volta?: string[] }; palavras?: string[]; limites?: string[]
}
export interface Guided { lang: string; npc: string; used: string[]; last: string; turns: number }
export interface Reply { text: string; kind: Kind | 'livre' | 'nao-sei' | 'idioma' | 'abertura'; fonte?: string; pt?: string; end?: boolean }

const P = personas as unknown as { langs: Record<string, { npcs: Record<string, Persona> }> }
export const personaOf = (lang: string, npc: string): Persona | null => P.langs[lang]?.npcs?.[npc] ?? null
export const hasPersona = (lang: string, npc: string) => !!personaOf(lang, npc)

/** Perguntas que o jogador toca. Ficam no idioma-alvo, com a glosa em português no título. */
export const QUESTIONS: Record<string, Question[]> = {
  de: [
    { kind: 'sabe', text: 'Erzählen Sie mir etwas über Freiburg.', pt: 'Me conte algo sobre Freiburg.' },
    { kind: 'opina', text: 'Was denken Sie darüber?', pt: 'O que o senhor/a senhora acha disso?' },
    { kind: 'rotina', text: 'Wie sieht Ihr Tag aus?', pt: 'Como é o seu dia?' },
    { kind: 'conta', text: 'Erzählen Sie mir eine Geschichte.', pt: 'Me conte uma história.' },
    { kind: 'propoe', text: 'Was kann ich hier machen?', pt: 'O que eu posso fazer aqui?' },
    { kind: 'devagar', text: 'Wie bitte? Langsamer, bitte.', pt: 'Como? Mais devagar, por favor.' },
    { kind: 'tchau', text: 'Danke! Auf Wiedersehen.', pt: 'Obrigado! Até logo.' },
  ],
  fr: [
    { kind: 'sabe', text: 'Parlez-moi un peu de la ville.', pt: 'Me fale um pouco da cidade.' },
    { kind: 'opina', text: "Qu'est-ce que vous en pensez ?", pt: 'O que você acha disso?' },
    { kind: 'rotina', text: 'Comment se passe votre journée ?', pt: 'Como é o seu dia?' },
    { kind: 'conta', text: 'Racontez-moi une histoire.', pt: 'Me conte uma história.' },
    { kind: 'propoe', text: "Qu'est-ce que je peux faire ici ?", pt: 'O que eu posso fazer aqui?' },
    { kind: 'devagar', text: "Pardon ? Plus lentement, s'il vous plaît.", pt: 'Como? Mais devagar, por favor.' },
    { kind: 'tchau', text: 'Merci ! Au revoir.', pt: 'Obrigado! Até logo.' },
  ],
}

// Frases de ligação do próprio NPC. Curtas, no registro de quem fala com um recém-chegado.
const GLUE: Record<string, { rotina: string; propoe: string; nada: Record<string, string>; naoSei: string[]; idioma: string; tchau: string[] }> = {
  de: {
    rotina: 'Mein Tag? ', propoe: 'Ich hätte eine Idee: ',
    nada: { sabe: 'Mehr weiß ich darüber leider nicht sicher. Fragen Sie Dr. Lenz im Stadtarchiv.', opina: 'Mehr sage ich dazu lieber nicht.', propoe: 'Im Moment fällt mir nichts mehr ein.', rotina: 'Das ist alles, wirklich. Ein ganz normaler Tag.', conta: 'Ein andermal erzähle ich mehr.' },
    naoSei: ['Hm, da bin ich nicht sicher. Fragen Sie mich lieber, was man hier machen kann.', 'Das weiß ich nicht. Aber über den Markt kann ich Ihnen etwas erzählen.'],
    idioma: 'Auf Deutsch, bitte. Ganz einfach ist gut.',
    tchau: ['Auf Wiedersehen! Bis bald.', 'Tschüss, und schönen Tag noch!', 'Bis zum nächsten Mal!'],
  },
  fr: {
    rotina: 'Ma journée ? ', propoe: "J'ai une idée : ",
    nada: { sabe: "Je n'en sais pas plus, désolé.", opina: "Je n'en dirai pas plus.", propoe: 'Pour le moment, rien de plus.', rotina: "C'est tout, vraiment.", conta: 'Une autre fois, je vous raconterai.' },
    naoSei: ["Hm, je ne suis pas sûr. Demandez-moi plutôt ce qu'on peut faire ici.", 'Ça, je ne sais pas.'],
    idioma: "En français, s'il vous plaît. Tout simple, ça va.",
    tchau: ['Au revoir ! À bientôt.', 'Bonne journée !', 'À la prochaine !'],
  },
}

const TAGS = /\[[^\]]{1,60}\]\s*/g
const clean = (t: string) => t.replace(TAGS, '').replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim()
const words = (t: string) => clean(t).split(/\s+/).filter(w => /\p{L}/u.test(w)).length
const hash = (s: string) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h }
const end = (t: string) => /[.!?…]$/.test(t) ? t : `${t}.`
/** No A1/A2 o NPC prefere a frase curta (as mesmas faixas do agente: 20 e 26 palavras). */
export const maxWordsFor = (level?: string) => /^A1/i.test(level || '') ? 20 : /^A/i.test(level || '') ? 26 : 48

/** Tudo que o NPC pode dizer, por tipo, já limpo. A fonte acompanha o fato. */
export function material(p: Persona, lang: string): Record<'sabe' | 'opina' | 'rotina' | 'propoe' | 'conta', { text: string; fonte?: string; pt?: string }[]> {
  const g = GLUE[lang] ?? GLUE.de
  return {
    sabe: (p.sabe ?? []).map(f => ({ text: end(clean(f.fato)), fonte: f.fonte })),
    opina: (p.opina ?? []).map(o => ({ text: end(clean(o)) })),
    // `rotina` é nota em terceira pessoa para o agente; a fala usa `dia`, escrita em primeira pessoa (Codex #288)
    rotina: p.dia ? [{ text: g.rotina + end(clean(p.dia)), pt: p.diaPt ? `Meu dia? ${p.diaPt}` : undefined }] : [],
    propoe: (p.propoe ?? []).map(x => ({ text: g.propoe + end(clean(x)) })),
    // `conta` são notas em terceira pessoa para o agente; a guiada conta as `historias`, já em primeira pessoa
    conta: (p.historias ?? []).map(h => ({ text: end(clean(h.de)), pt: h.pt })),
  }
}

export function openGuided(lang: string, npc: string, o: { visits?: number; seed?: string; level?: string } = {}): { state: Guided; reply: Reply } | null {
  const p = personaOf(lang, npc)
  if (!p) return null
  const kind = o.visits ? 'volta' : 'primeira'
  const any = (p.aberturas?.[kind]?.length ? p.aberturas[kind] : p.aberturas?.primeira) ?? []
  const max = maxWordsFor(o.level)
  const fit = any.filter(a => words(a) <= max)
  const pool = fit.length ? fit : any
  const text = pool.length ? clean(pool[hash(o.seed ?? npc) % pool.length]) : (lang === 'fr' ? 'Bonjour !' : 'Guten Tag!')
  return { state: { lang, npc, used: [], last: text, turns: 0 }, reply: { text, kind: 'abertura' } }
}

/** Próxima fala do NPC para uma pergunta tocada. Não repete o que já disse; no nível baixo, o curto primeiro. */
export function answer(s: Guided, kind: Kind, level?: string, seed = ''): { state: Guided; reply: Reply } {
  const p = personaOf(s.lang, s.npc)
  const g = GLUE[s.lang] ?? GLUE.de
  const next = (r: Reply): { state: Guided; reply: Reply } => ({ state: { ...s, used: r.kind === 'devagar' ? s.used : [...s.used, r.text], last: r.kind === 'devagar' ? s.last : r.text, turns: s.turns + 1 }, reply: r })
  if (kind === 'devagar') return next({ text: s.last, kind: 'devagar' })
  if (kind === 'tchau') return next({ text: g.tchau[hash(seed + s.npc + s.turns) % g.tchau.length], kind: 'tchau', end: true })
  const all = p ? material(p, s.lang)[kind] : []
  const fresh = all.filter(x => !s.used.includes(x.text))
  if (!fresh.length) return next({ text: g.nada[kind] ?? g.naoSei[0], kind })
  const max = maxWordsFor(level)
  const pick = [...fresh].sort((a, b) => (words(a.text) > max ? 1 : 0) - (words(b.text) > max ? 1 : 0))[0]
  return next({ text: pick.text, kind, fonte: pick.fonte, pt: pick.pt })
}

const STOP = new Set('der die das und ist ein eine einen nicht ich sie wir was wie wer wo hier mit von für auf aus den dem des zu im am es er mir mich ihr ihnen bitte le la les un une des et est je vous tu de du en que qui pas ce'.split(' '))
const PT = /(?<!\p{L})(você|voce|não|nao|obrigad[oa]|onde|quando|porque|por que|como|eu|qual|tudo|bem|olá|ola|oi|sim|muito|fala|português)(?!\p{L})/iu
const lemma = (w: string) => w.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '').replace(/(en|er|es|e|n|s)$/u, '')

/** Texto livre sem IA: acha na persona a fala com mais palavras em comum. Português ganha um pedido gentil. */
export function freeAnswer(s: Guided, text: string, level?: string): { state: Guided; reply: Reply } {
  const p = personaOf(s.lang, s.npc)
  const g = GLUE[s.lang] ?? GLUE.de
  const step = (r: Reply) => ({ state: { ...s, used: [...s.used, r.text], last: r.text, turns: s.turns + 1 }, reply: r })
  if (PT.test(text) && !/[äöüßèàù]/i.test(text)) return step({ text: g.idioma, kind: 'idioma' })
  const q = new Set(text.split(/\s+/).map(lemma).filter(w => w.length > 2 && !STOP.has(w)))
  if (/tschüss|wiedersehen|au revoir|à bientôt|bis bald/i.test(text)) return answer(s, 'tchau', level, text)
  const when = /\b(wann|uhr|quand|heure)\b/i.test(text)
  let best: { text: string; fonte?: string; pt?: string; kind: Kind } | null = null, score = 0
  if (p && q.size) {
    const m = material(p, s.lang)
    for (const kind of ['sabe', 'opina', 'rotina', 'propoe', 'conta'] as const) for (const x of m[kind]) {
      const ws = x.text.split(/\s+/).map(lemma)
      // palavra igual vale 1; dentro de composto ("Markt" em "Münstermarkt") vale meio; "wann?" puxa horário
      const n = ws.filter(w => q.has(w)).length + 0.5 * [...q].filter(w => w.length > 3 && ws.some(v => v !== w && v.includes(w))).length
        + (when && /\d/.test(x.text) ? 1 : 0) - (s.used.includes(x.text) ? 0.5 : 0)
      if (n > score) { score = n; best = { ...x, kind } }
    }
  }
  if (best && score >= 1) return step({ text: best.text, kind: best.kind, fonte: best.fonte, pt: best.pt })
  return step({ text: g.naoSei[s.turns % g.naoSei.length], kind: 'nao-sei' })
}

/** Prompt para a IA da página (Artifact) responder como o NPC. Só fala; nada de itens, preços pagos ou XP. */
export function aiPrompt(lang: string, npc: string, level: string | undefined, history: { role: 'npc' | 'me'; text: string }[], text: string): string {
  const p = personaOf(lang, npc)!
  const max = maxWordsFor(level)
  const fatos = (p.sabe ?? []).map(f => `- ${f.fato}`).join('\n') || '- (nada além do dia a dia)'
  const hist = history.slice(-8).map(h => `${h.role === 'npc' ? p.nome : 'Jogador'}: ${h.text}`).join('\n')
  return `Você interpreta ${p.nome} (${p.papel}) num jogo para aprender ${lang === 'fr' ? 'francês' : 'alemão'}, nível ${level || 'A2'} do jogador.
Jeito: ${p.jeito ?? ''}
Registro: ${p.registro ?? ''}
Opiniões: ${(p.opina ?? []).join(' | ')}
Fatos que pode afirmar (não invente outros números, datas ou nomes; se não souber, diga que não sabe):
${fatos}
Limites: ${(p.limites ?? []).join(' ')} Você não dá itens, dinheiro nem pontos; não fala de aprendizado nem de IA; não elogia o idioma do jogador; não cumprimenta de novo.
Regras de fala: responda só no idioma-alvo, no máximo ${max} palavras, uma pergunta no máximo, sem perguntas genéricas como "Posso ajudar em algo mais?". Se o jogador errar, reformule a frase certa de passagem, sem corrigir.
Conversa até aqui:
${hist}
Jogador: ${text}
Responda em JSON: {"fala": "<fala de ${p.nome}>", "pt": "<tradução natural em português do Brasil>"}`
}
