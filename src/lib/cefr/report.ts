// Relatório semanal (I-103) e critério de sucesso dos 7 dias (I-107), a partir do que o app já guarda.
// "Uma conversa por dia" lê os eventos `roleplay_turn` do W06 (W15, I-107); o proxy por produção só vale enquanto o log não foi lido.
import type { Experiment } from '../experiments'

const DAY = 864e5
const dk = (t: number) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }

export interface RData {
  prof: { gapEx: { cat: string; orig: string; fix: string; date: string }[]; interf?: Record<string, number> }
  cards: { lemma: string; front?: string; lapses?: number; last?: number; state?: string; created: number; domain?: string; S?: number }[]
  days: Record<string, { readings?: number; outputs?: number; newCards?: number; reviews?: number; again?: number }>
  texts: { date: string; url?: string; source?: string; theme?: string }[]
  /** Eventos do log (W01). Com eles, a conversa diária conta falas do aluno em missões (roleplay_turn). */
  events?: { t: number; kind: string; meta?: Record<string, unknown> }[]
}

/** Dias (chave local) com pelo menos uma fala do aluno numa missão: evento roleplay_turn de turno (meta.w06 = 'turn'). */
export function talkDays(evs: NonNullable<RData['events']>): Set<string> {
  return new Set(evs.filter(e => e.kind === 'roleplay_turn' && e.meta?.w06 === 'turn').map(e => dk(e.t)))
}

export interface Weekly {
  from: string; to: string
  fell: { cat: string; now: number; before: number }[]          // tópicos (categorias de erro) que mais pioraram
  confusions: { orig: string; fix: string; cat: string; n: number }[]
  hardest: { lemma: string; front?: string; lapses: number }[]   // frases/cards que mais erram
  reviews: number; again: number
}

export function weekly(d: RData, now = Date.now()): Weekly {
  const to = dk(now), from = dk(now - 6 * DAY), prevFrom = dk(now - 13 * DAY)
  const inW = (s: string) => s >= from && s <= to, inP = (s: string) => s >= prevFrom && s < from
  const cnt = (f: (s: string) => boolean) => d.prof.gapEx.filter(e => f(e.date)).reduce<Record<string, number>>((m, e) => (m[e.cat] = (m[e.cat] || 0) + 1, m), {})
  const a = cnt(inW), b = cnt(inP)
  const fell = Object.keys(a).map(cat => ({ cat, now: a[cat], before: b[cat] || 0 })).filter(x => x.now > x.before).sort((x, y) => (y.now - y.before) - (x.now - x.before) || y.now - x.now).slice(0, 5)
  const conf = new Map<string, { orig: string; fix: string; cat: string; n: number }>()
  d.prof.gapEx.filter(e => inW(e.date)).forEach(e => { const k = e.orig.trim().toLowerCase() + '→' + e.fix.trim().toLowerCase(); const c = conf.get(k) || { orig: e.orig, fix: e.fix, cat: e.cat, n: 0 }; c.n++; conf.set(k, c) })
  const hardest = d.cards.filter(c => (c.lapses || 0) > 0 && (c.last || 0) >= now - 7 * DAY).sort((x, y) => (y.lapses || 0) - (x.lapses || 0)).slice(0, 8).map(c => ({ lemma: c.lemma, front: c.front, lapses: c.lapses || 0 }))
  const W = Object.entries(d.days).filter(([k]) => inW(k)).map(([, v]) => v)
  return { from, to, fell, confusions: [...conf.values()].sort((x, y) => y.n - x.n).slice(0, 8), hardest, reviews: W.reduce((s, x) => s + (x.reviews || 0), 0), again: W.reduce((s, x) => s + (x.again || 0), 0) }
}

export function weeklyMd(w: Weekly, langName: string): string {
  const strip = (s?: string) => String(s || '').replace(/\*\*/g, '')
  return `# Relatório semanal · ${langName} · ${w.from} a ${w.to}\n\n` +
    `Revisões: ${w.reviews} (${w.reviews ? Math.round(100 * (1 - w.again / w.reviews)) : 0}% de acerto).\n\n` +
    `## Tópicos que mais caíram (erros nesta semana × semana anterior)\n${w.fell.map(f => `- ${f.cat}: ${f.now} (antes ${f.before})`).join('\n') || '- nenhum piorou'}\n\n` +
    `## Confusões\n${w.confusions.map(c => `- ${c.orig} → ${c.fix} (${c.cat}${c.n > 1 ? `, ${c.n}×` : ''})`).join('\n') || '- nenhuma registrada'}\n\n` +
    `## Frases que mais erram (cards com lapsos revisados na semana)\n${w.hardest.map(h => `- ${h.lemma}: ${h.lapses} lapso(s)${h.front ? ` · ${strip(h.front)}` : ''}`).join('\n') || '- nenhuma'}\n`
}

/**
 * Critério de sucesso (I-107, Meta): em 7 dias, ler texto real, gerar/minerar frases i+1, jogar um cenário por dia
 * e lembrar as palavras 7 dias depois. Cada parte diz a fonte; "proxy" = medida aproximada até o log do W01.
 */
export interface Success { parts: { k: string; t: string; ok: boolean; v: string; src: string }[]; ok: boolean }
export function success7(d: RData, exps: Experiment[], now = Date.now()): Success {
  const from = dk(now - 6 * DAY), days = Array.from({ length: 7 }, (_, i) => dk(now - i * DAY))
  const real = d.texts.filter(t => t.date >= from && (t.url || t.source || t.theme === 'real')).length
  const mined = d.cards.filter(c => c.created >= now - 7 * DAY && (c.domain === 'estudio' || c.domain === 'mineracao')).length
  const talk = d.events ? talkDays(d.events) : null
  const outDays = talk ? days.filter(k => talk.has(k)).length : days.filter(k => (d.days[k]?.outputs || 0) > 0).length
  // lembrar em 7 dias: teste de 7 dias dos experimentos (medida direta); senão cards criados há 7–14 dias sem lapso (proxy)
  const t7 = exps.flatMap(e => e.items.flatMap(i => i.tests.filter(t => t.delay === 7 && t.at >= now - 7 * DAY)))
  const old = d.cards.filter(c => c.created >= now - 14 * DAY && c.created < now - 7 * DAY && c.state && c.state !== 'new')
  const rec = t7.length ? t7.filter(t => t.ok).length / t7.length : old.length ? old.filter(c => !(c.lapses || 0)).length / old.length : NaN
  const parts = [
    { k: 'real', t: 'Ler um texto real', ok: real >= 1, v: `${real} na semana`, src: 'textos lidos com fonte' },
    { k: 'i1', t: 'Minerar frases i+1', ok: mined >= 5, v: `${mined} frases`, src: 'cards do Estúdio/mineração (meta: 5)' },
    { k: 'cen', t: 'Uma conversa ou cenário por dia', ok: outDays >= 7, v: `${outDays} de 7 dias`, src: talk ? 'dias com fala sua numa missão (eventos roleplay_turn)' : 'dias com produção registrada (proxy enquanto o log não foi lido)' },
    { k: 'rec', t: 'Lembrar as palavras em 7 dias', ok: rec >= 0.8, v: Number.isNaN(rec) ? 'sem dados' : Math.round(rec * 100) + '%', src: t7.length ? 'teste de 7 dias dos experimentos' : 'cards de 7–14 dias sem lapso (proxy; meta 80%)' },
  ]
  return { parts, ok: parts.every(p => p.ok) }
}
