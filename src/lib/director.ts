// W09 · Diretor do dia: monta a lista do Hoje de forma determinística e explica cada escolha (I-13, D-02).
// Mesma entrada → mesma saída. Nada aqui chama o Claude nem lê o banco: o chamador (Today.tsx) junta os dados.
// Spec e regras: docs/specs/W09-dominio-diretor.md §4.

export type Goal = 'escuta' | 'leitura' | 'fala' | 'prova'
export type Act = 'cards' | 'contraste' | 'sondagem' | 'ler' | 'ouvir' | 'treinar' | 'produzir' | 'missao'
export const GOAL_PT: Record<Goal, string> = { escuta: 'entender vídeo e podcast', leitura: 'ler com fluência', fala: 'falar', prova: 'passar na prova' }

/** Uma misconception ativa já resumida para o diretor (ver mastery/misconceptions.ts). */
export interface MiscBrief { id: string; title: string; n14: number; remedy: 'pontes' | 'produzir' | 'cards' | 'treinar'; advice?: string }

export interface DirectorInput {
  minutes: number                       // orçamento do dia neste idioma
  beginner: boolean                     // A0–A2
  goal: Goal
  due: number                           // cards de revisão vencidos (sem os novos)
  newLeft: number                       // cards novos que ainda cabem hoje
  secPerCard: number                    // medido no histórico; padrão 8
  week: Partial<Record<'ler' | 'ouvir' | 'treinar' | 'produzir', number>>   // minutos nos últimos 7 dias
  today: { min: number; reviews: number; again: number }
  hour: number                          // hora local
  examInDays?: number | null
  misc?: MiscBrief[]
  uncertain?: number                    // itens "incertos" em recuperar/produzir
  done?: Partial<Record<Act, boolean>>
  labels?: Partial<Record<Act, string>> // títulos vindos da tela (tema da leitura, falar ou escrever)
  /** Dia de simulação (rotação "falar" ou objetivo fala/prova): a âncora da sessão vira uma missão curta (I-99). */
  sim?: boolean
}

export interface PlanItem { a: Act; v: string; min: number; t: string; why: string; done: boolean; tag?: 'prioridade' | 'reforço' | 'sondagem' | 'leve' }

const VIEW: Record<Act, string> = { cards: 'cards', contraste: 'pontes', sondagem: 'cards', ler: 'ler', ouvir: 'ouvir', treinar: 'treinar', produzir: 'produzir', missao: 'missoes' }
const TITLE: Record<Act, string> = {
  cards: 'Revisar cards (FSRS)', contraste: 'Contraste do erro que mais se repete', sondagem: 'Sondagem rápida', ler: 'Ler', ouvir: 'Ouvir sem legenda', treinar: 'Ditado e shadowing', produzir: 'Falar ou escrever com recast', missao: 'Missão curta (simulação)',
}

/** Participação-alvo do tempo de input/produção por objetivo (cards ficam fora: são calculados pela fila). */
export const SHARE: Record<Goal, Record<'ler' | 'ouvir' | 'treinar' | 'produzir', number>> = {
  escuta: { ouvir: 0.4, ler: 0.28, treinar: 0.1, produzir: 0.22 },
  leitura: { ler: 0.45, ouvir: 0.25, treinar: 0.08, produzir: 0.22 },
  fala: { produzir: 0.35, ouvir: 0.3, ler: 0.22, treinar: 0.13 },
  prova: { produzir: 0.3, ler: 0.3, ouvir: 0.25, treinar: 0.15 },
}
const MODS = ['ler', 'ouvir', 'treinar', 'produzir'] as const
const MOD_PT = { ler: 'leitura', ouvir: 'escuta', treinar: 'ditado e shadowing', produzir: 'produção' }

export const CARD_CAP = 0.4, NEW_SEC = 25, MIN_BLOCK = 3

export function fatigue(i: DirectorInput): string | null {
  if (i.today.reviews >= 20 && i.today.again / i.today.reviews > 0.35) return `você errou ${Math.round(i.today.again / i.today.reviews * 100)} % das revisões de hoje, sinal de cansaço`
  if (i.today.min > 90) return `já são ${Math.round(i.today.min)} min de estudo hoje`
  if (i.hour >= 23 || i.hour < 5) return 'é tarde; memória consolida melhor dormindo do que estudando cansado'
  return null
}

/** Arredonda pesos para minutos inteiros que somam exatamente `total` (maior resto), com mínimo por bloco. */
export function apportion(weights: number[], total: number, min = MIN_BLOCK): number[] {
  const sum = weights.reduce((a, b) => a + b, 0)
  if (total <= 0 || sum <= 0) return weights.map(() => 0)
  const raw = weights.map(w => (w / sum) * total)
  const out = raw.map(Math.floor)
  let left = total - out.reduce((a, b) => a + b, 0)
  raw.map((r, k) => ({ k, f: r - Math.floor(r) })).sort((a, b) => b.f - a.f || a.k - b.k).forEach(({ k }) => { if (left > 0) { out[k]++; left-- } })
  // mínimo por bloco: tira de quem tem mais
  for (let k = 0; k < out.length; k++) while (weights[k] > 0 && out[k] < min) {
    const j = out.reduce((b, v, x) => (x !== k && v > out[b] ? x : b), k === 0 ? 1 : 0)
    if (out[j] <= min) break
    out[j]--; out[k]++
  }
  return out
}

export interface Plan { note: string | null; total: number; items: PlanItem[] }

export function plan(i: DirectorInput): Plan {
  const tired = fatigue(i)
  const M = Math.max(MIN_BLOCK * 2, Math.round(tired ? Math.min(i.minutes, 15) : i.minutes))
  const done = i.done || {}
  const out: PlanItem[] = []
  const mk = (a: Act, min: number, why: string, tag?: PlanItem['tag']): PlanItem => ({ a, v: VIEW[a], min, t: i.labels?.[a] || TITLE[a], why, done: !!done[a], tag })

  // 1. Revisões vencidas primeiro, com teto. Atraso grande zera os novos.
  const spc = Math.min(30, Math.max(4, i.secPerCard || 8))
  const dueMin = Math.ceil((i.due * spc) / 60), cap = Math.max(MIN_BLOCK, Math.floor(M * CARD_CAP))
  const backlog = dueMin > cap
  const newMin = backlog || tired ? 0 : Math.ceil((Math.max(0, i.newLeft) * NEW_SEC) / 60)
  const cardsMin = Math.min(cap, dueMin + newMin)
  if (cardsMin > 0) {
    const why = backlog
      ? `${i.due} cards vencidos (~${dueMin} min) passam do teto de ${cap} min. Hoje sem cards novos, para o atraso não crescer; faça os mais antigos primeiro.`
      : i.due
        ? `${i.due} vencidos${newMin ? ` e até ${i.newLeft} novos` : ''}. Lembrar antes de virar é o que fixa: começa por aqui enquanto a cabeça está fresca.`
        : `${i.newLeft} cards novos para hoje.`
    out.push(mk('cards', cardsMin, why, backlog ? 'prioridade' : undefined))
  } else out.push({ ...mk('cards', 0, 'Nada vencido agora.'), done: true })

  let rest = M - cardsMin
  // 2. Misconception ativa e frequente → bloco de contraste (5 min), se houver tempo.
  // a lista chega ordenada pelo chamador (base do grafo de pré-requisitos primeiro); empate fica com a ordem recebida
  const m = (i.misc || []).filter(x => x.n14 >= 3)[0]
  if (m && rest >= 12 && !tired) {
    const it = mk('contraste', 5, `“${m.title}” apareceu ${m.n14} vezes em 14 dias. ${m.advice || 'Treinar a diferença de propósito corrige mais rápido do que esperar o erro voltar.'}`, 'reforço')
    it.v = m.remedy === 'pontes' ? 'pontes' : m.remedy
    // o bloco está feito quando a atividade-remédio foi feita hoje (recast, revisão ou treino; Pontes usa done.contraste)
    it.done = m.remedy === 'pontes' ? !!done.contraste : !!done[m.remedy as Act]
    out.push(it); rest -= 5
  }
  // 3. Incerteza alta → sondagem curta.
  if ((i.uncertain || 0) >= 15 && rest >= 12 && !tired) {
    out.push(mk('sondagem', MIN_BLOCK, `${i.uncertain} itens com pouca evidência. Três minutos de teste separam o que você já sabe do que só parece saber.`, 'sondagem')); rest -= MIN_BLOCK
  }

  // 4. Modalidades: alvo pelo objetivo, bônus para a que ficou para trás, ajustes por prova, nível e cansaço.
  const share = { ...SHARE[i.goal] }
  if (i.beginner) { share.produzir *= 0.7; share.ouvir *= 1.15 }
  const exam = i.examInDays != null && i.examInDays >= 0 && i.examInDays <= 60
  if (exam) { share.treinar *= 1.2; share.produzir *= 1.2 }
  if (tired) { share.produzir *= 0.3; share.treinar *= 0.5; share.ouvir *= 1.3 }
  const total7 = MODS.reduce((a, k) => a + (i.week[k] || 0), 0), sumS = MODS.reduce((a, k) => a + SHARE[i.goal][k], 0)
  const behind: Record<string, string> = {}
  if (total7 >= 30) for (const k of MODS) {
    const target = (SHARE[i.goal][k] / sumS) * total7, got = i.week[k] || 0
    if (got < 0.5 * target) { share[k] *= 1.3; behind[k] = `só ${Math.round(got)} min de ${MOD_PT[k]} em 7 dias (o seu objetivo pede uns ${Math.round(target)})` }
  }
  const mins = apportion(MODS.map(k => share[k]), rest)
  const base: Record<(typeof MODS)[number], string> = {
    ler: 'Input compreensível a ~98 % de cobertura. Marque o que não souber: vira dado e card.',
    ouvir: i.goal === 'escuta' ? `O seu objetivo é ${GOAL_PT.escuta}: escuta é o maior bloco.` : 'Episódio no seu nível, ou mídia real frase a frase no Estúdio.',
    treinar: 'Escrever o que ouve e repetir em voz alta liga som e forma.',
    produzir: 'Cada erro corrigido vira dado de lacuna e pode virar card.',
  }
  MODS.forEach((k, x) => {
    if (!mins[x]) return
    const why = [behind[k] ? `Ficou para trás: ${behind[k]}.` : base[k]]
    if (exam && (k === 'treinar' || k === 'produzir')) why.push(`Prova em ${i.examInDays} dias: mais tempo de produção.`)
    if (tired && k === 'ouvir') why.push(`Mais leve porque ${tired}.`)
    out.push(mk(k, mins[x], why.join(' '), behind[k] ? 'reforço' : tired && k === 'ouvir' ? 'leve' : undefined))
  })
  anchor(out, i, tired, mk)
  return { note: tired ? `Hoje mais curto (${M} min): ${tired}.` : null, total: M, items: out }
}

export const ANCHOR_MIN = 5
/**
 * I-99: toda sessão tem uma âncora de contexto, uma leitura graduada ou uma simulação curta (missão).
 * Em dia de simulação o bloco de produção vira missão (fala numa missão conta como produção, D-42). Nos outros dias,
 * se o orçamento não deixou leitura, uma leitura curta entra tirando minutos do maior bloco de input/produção.
 * O total do dia não muda. Cansado, a âncora fica a leitura (missão pede mais esforço).
 */
function anchor(out: PlanItem[], i: DirectorInput, tired: string | null, mk: (a: Act, min: number, why: string, tag?: PlanItem['tag']) => PlanItem) {
  const done = i.done || {}
  const prod = out.findIndex(x => x.a === 'produzir')
  if (i.sim && !tired && prod >= 0 && out[prod].min >= ANCHOR_MIN) {
    const p = out[prod]
    out[prod] = { ...mk('missao', p.min, `Hoje é dia de simulação: uma missão curta com personagens é a produção do dia, e cada fala sua vira dado de lacuna. ${p.why}`), done: !!done.missao || p.done }
    return
  }
  const ler = out.find(x => x.a === 'ler')
  if (ler && ler.min >= MIN_BLOCK) { ler.why += ' É a leitura graduada da sessão: o vocabulário revisado aparece em contexto.'; return }
  const mods = out.filter(x => x.a === 'ouvir' || x.a === 'treinar' || x.a === 'produzir')
  const donor = mods.sort((a, b) => b.min - a.min)[0]
  if (!donor || donor.min < MIN_BLOCK + ANCHOR_MIN) return
  donor.min -= ANCHOR_MIN
  if (ler) { ler.min += ANCHOR_MIN; ler.why += ' É a leitura graduada da sessão.'; return }
  out.push(mk('ler', ANCHOR_MIN, 'Leitura graduada curta: toda sessão tem um texto no seu nível, onde o vocabulário revisado aparece em contexto.'))
}
