// Avaliações periódicas por habilidade (W13). Cada medida guarda o método e quantas horas de estudo
// havia naquele momento, para medir competência por minuto (D-03): ganho de nível por 10 h de estudo.
// Dados: data/users/<uid>/l-<lang>/cefr/assess/<id>.
import { cefrName } from './estimate'

export type Skill = 'leitura' | 'escuta' | 'escrita' | 'fala' | 'vocabulario'
export const SKILLS: Record<Skill, string> = { leitura: 'Leitura', escuta: 'Escuta', escrita: 'Escrita', fala: 'Fala', vocabulario: 'Vocabulário' }
export type Method = 'sonda' | 'claude' | 'autoavaliacao' | 'simnao'
export const METHODS: Record<Method, string> = { sonda: 'teste de compreensão', claude: 'avaliação do Claude por descritores', autoavaliacao: 'autoavaliação (descritores do CEFR)', simnao: 'teste Sim/Não de vocabulário' }

export interface Assessment { id: string; date: string; t: number; skill: Skill; method: Method; x: number; studyMin: number; detail?: any }

/** A cada 28 dias por habilidade: tempo suficiente para mudar e pouco o bastante para corrigir o rumo. */
export const EVERY_DAYS = 28

/**
 * Descritores "eu consigo" por habilidade e nível, parafraseados da grelha de autoavaliação do Quadro Europeu
 * (Conselho da Europa, 2001/2020). A autoavaliação é o método menos confiável; serve de âncora e de contraste.
 */
export const CAN_DO: Record<Exclude<Skill, 'vocabulario'>, string[]> = {
  escuta: [
    'Entendo palavras e frases muito básicas sobre mim e o que está à minha volta, se falarem devagar e claro.',
    'Entendo frases e palavras frequentes sobre assuntos do dia a dia e o essencial de avisos curtos e claros.',
    'Entendo os pontos principais de falas claras sobre assuntos familiares e de muitos programas de rádio ou TV sobre temas do meu interesse.',
    'Entendo palestras e conversas longas, e a maioria dos noticiários e filmes em língua padrão.',
    'Entendo falas longas mesmo pouco estruturadas, e programas de TV e filmes sem muito esforço.',
    'Entendo qualquer fala, ao vivo ou gravada, mesmo rápida, com tempo para me acostumar ao sotaque.',
  ],
  leitura: [
    'Entendo nomes, palavras e frases muito simples em avisos, cartazes ou catálogos.',
    'Leio textos curtos e simples e acho informação previsível em anúncios, cardápios e horários.',
    'Entendo textos com linguagem frequente do dia a dia ou do trabalho, e cartas pessoais.',
    'Leio artigos e relatórios sobre problemas atuais em que o autor toma posição, e prosa literária contemporânea.',
    'Entendo textos longos e complexos, factuais ou literários, e artigos técnicos fora da minha área.',
    'Leio com facilidade qualquer forma de texto, inclusive abstrato ou estrutural e linguisticamente complexo.',
  ],
  fala: [
    'Interajo de forma simples se a outra pessoa repetir ou reformular devagar; uso frases simples sobre onde moro e quem conheço.',
    'Me viro em trocas curtas e rotineiras; descrevo com frases simples minha família, minha formação e meu trabalho.',
    'Me viro na maioria das situações de viagem; conto experiências, sonhos e planos e justifico opiniões brevemente.',
    'Interajo com fluência e espontaneidade com nativos; exponho com clareza e detalhe temas do meu interesse.',
    'Me expresso fluente e espontaneamente sem procurar muito as palavras, com uso flexível na vida profissional.',
    'Participo de qualquer conversa sem esforço, com domínio de expressões idiomáticas e nuances finas.',
  ],
  escrita: [
    'Escrevo um cartão-postal curto e simples e preencho formulários com dados pessoais.',
    'Escrevo notas e mensagens curtas e uma carta pessoal muito simples.',
    'Escrevo texto simples e coerente sobre assuntos familiares e cartas pessoais sobre experiências e impressões.',
    'Escrevo textos claros e detalhados, um ensaio ou relatório argumentando a favor ou contra um ponto de vista.',
    'Escrevo textos claros e bem estruturados sobre temas complexos, com o estilo adequado ao leitor.',
    'Escrevo textos complexos e fluentes, resumos e resenhas de obras profissionais ou literárias.',
  ],
}

/**
 * Sonda adaptativa: um texto por nível, 3 perguntas cada. Passa no nível com ≥ 2 de 3.
 * O nível é o mais alto passado numa sequência contínua desde o mais baixo; acerto parcial no seguinte soma 0,3.
 */
export function probeLevel(res: { level: number; ok: number; n: number }[]): number {
  const s = [...res].sort((a, b) => a.level - b.level)
  if (!s.length) return NaN
  let x = s[0].level - 0.5
  for (let i = 0; i < s.length; i++) {
    const r = s[i]
    if (r.n && r.ok / r.n >= 2 / 3) { x = r.level; continue }
    if (r.n && r.ok / r.n >= 1 / 3 && i > 0) x += 0.3
    break
  }
  return x
}
/** Níveis da sonda em volta do nível atual: um abaixo, o atual e um acima (A1..C1). */
export function probeLevels(cur: number): string[] {
  const c = Math.min(5, Math.max(1, Math.round(cur || 1)))
  const lo = Math.max(1, Math.min(3, c - 1))
  return [lo, lo + 1, lo + 2].map(cefrName)
}

/**
 * Tamanho de vocabulário (das 5.000 mais frequentes, teste Sim/Não) para CEFR, segundo Milton (2010) e
 * Milton e Alexiou (2009): A1 < 1.500, A2 1.500–2.500, B1 2.750–3.250, B2 3.250–3.750, C1 3.750–4.500, C2 > 4.500.
 * Interpolação linear entre os pontos médios. Medido em inglês, francês e grego; nos outros idiomas é aproximação.
 */
const MILTON: [number, number][] = [[750, 1], [2000, 2], [3000, 3], [3500, 4], [4125, 5], [4750, 6]]
export function vocabToLevel(est: number): number {
  if (est <= MILTON[0][0]) return Math.max(0.5, est / MILTON[0][0])
  for (let i = 1; i < MILTON.length; i++) {
    const [a, la] = MILTON[i - 1], [b, lb] = MILTON[i]
    if (est <= b) return la + (lb - la) * (est - a) / (b - a)
  }
  return 6
}

/** Habilidades com avaliação vencida (nunca feitas ou com mais de 28 dias). */
export function dueSkills(list: Assessment[], now = Date.now()): Skill[] {
  return (Object.keys(SKILLS) as Skill[]).filter(s => {
    const last = list.filter(a => a.skill === s && a.method !== 'autoavaliacao').sort((a, b) => b.t - a.t)[0]
    return !last || now - last.t > EVERY_DAYS * 864e5
  })
}

export const latest = (list: Assessment[], skill: Skill, objective = true) =>
  list.filter(a => a.skill === skill && (!objective || a.method !== 'autoavaliacao')).sort((a, b) => b.t - a.t)[0] || null

export interface Gain { skill: Skill; from: number; to: number; hours: number; per10h: number | null; days: number }
/** Ganho de nível por 10 h de estudo entre a primeira e a última medida objetiva da habilidade. */
export function gains(list: Assessment[]): Gain[] {
  return (Object.keys(SKILLS) as Skill[]).flatMap(skill => {
    const a = list.filter(x => x.skill === skill && x.method !== 'autoavaliacao').sort((p, q) => p.t - q.t)
    if (a.length < 2) return []
    const f = a[0], l = a[a.length - 1], hours = (l.studyMin - f.studyMin) / 60
    return [{ skill, from: f.x, to: l.x, hours, per10h: hours >= 1 ? (l.x - f.x) / hours * 10 : null, days: Math.round((l.t - f.t) / 864e5) }]
  })
}

/** Minutos de estudo ativo registrados no idioma (tempo por aba, contado só com interação; ver App.tsx). */
export function studyMinutes(days: Record<string, { sec: Record<string, number> }>, until = '9999'): number {
  return Object.values(days).filter((d: any) => (d.id || '') <= until).reduce((s, d) => s + Object.values(d.sec || {}).reduce((a, b) => a + b, 0), 0) / 60
}
