// Gamificação que mede o que ensina: minutos de input compreensível (escuta + leitura), não acertos nem XP.
// Marcos por horas acumuladas em cada idioma, na linha das trilhas de input (Dreaming Spanish e afins):
// as horas de escuta e leitura compreensível são o melhor preditor simples de compreensão oral.
// A meta diária se ajusta sozinha para você cumprir em ~6 de 7 dias (sucesso alto mantém a constância).
import type { Day, LangData } from '../state'
import { dkey } from './text'

export const inputSec = (x?: Day) => !x ? 0 : (x.listenSec || 0) + (x.sec?.ler || 0)

export const MARKS: { h: number; t: string; p: string }[] = [
  { h: 10, t: 'Primeiros sons', p: 'O ouvido começa a separar as palavras.' },
  { h: 25, t: 'Ilhas de sentido', p: 'Frases curtas e devagar já fazem sentido.' },
  { h: 50, t: 'Conversa lenta', p: 'Conteúdo para aprendizes, devagar, quase todo.' },
  { h: 150, t: 'Podcast para aprendizes', p: 'Episódios feitos para estrangeiros, sem esforço.' },
  { h: 300, t: 'Conteúdo nativo fácil', p: 'Vlogs e conversas do dia a dia, com algum esforço.' },
  { h: 600, t: 'Séries com legenda no idioma', p: 'Séries e podcasts nativos, entendendo o essencial.' },
  { h: 1000, t: 'Sem legenda', p: 'Vídeos e podcasts do seu campo sem legenda.' },
  { h: 1500, t: 'Como em casa', p: 'Entretenimento nativo rápido, sotaques variados.' },
]

/** Horas no app mais as horas de antes do app que você informou. */
export const totalH = (d: LangData) => (d.prof.inputBase || 0) + Object.values(d.days).reduce((s, x) => s + inputSec(x), 0) / 3600

export function markOf(h: number) {
  const i = MARKS.findIndex(m => h < m.h)
  const prev = i <= 0 ? 0 : MARKS[i - 1].h, next = i < 0 ? null : MARKS[i]
  return { done: i < 0 ? MARKS.length : i, prev, next, frac: next ? (h - prev) / (next.h - prev) : 1 }
}

export const goalMin = (d: LangData) => d.prof.inputGoal || Math.max(10, Math.round(d.prof.minutes * 0.5 / 5) * 5)

/** Dias dos últimos 7 (sem hoje) em que a meta foi cumprida, e a meta sugerida a partir disso. */
export function goalCheck(d: LangData) {
  const g = goalMin(d) * 60, x = new Date()
  let hit = 0, active = 0
  for (let i = 1; i <= 7; i++) { x.setDate(x.getDate() - 1); const s = inputSec(d.days[dkey(x)]); if (s > 0) active++; if (s >= g) hit++ }
  const cur = goalMin(d)
  const suggest = active >= 5 && hit >= 6 ? cur + 5 : active >= 3 && hit <= 2 && cur > 10 ? cur - 5 : null
  return { hit, active, suggest }
}
