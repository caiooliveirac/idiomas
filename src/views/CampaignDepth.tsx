// W08 fatia 4 (UI): ficha do personagem, missões do dia, mapa de territórios, conquistas e chefe das sanguessugas.
// A lógica fica em src/lib/game/{hero,quests,trophies,leech}.ts (puro, testado). Nada aqui paga XP nem declara domínio.
import { useEffect, useState } from 'react'
import { app, L, go, shieldDays } from '../state'
import * as db from '../lib/store'
import { readEvents, type LearningEvent } from '../lib/events'
import { Stat } from '../ui'
import { today } from '../lib/text'
import { isNew } from '../lib/fsrs'
import { tracks, type Best, type TrackView } from '../lib/game/tracks'
import { totalH } from '../lib/input'
import { hero, hexMap, hexPoints, ATTR, type Hex } from '../lib/game/hero'
import { questsFor, checkQuest, type QuestDay } from '../lib/game/quests'
import { trophies, GROUP_PT, type Trophy, type TrophyGroup } from '../lib/game/trophies'
import { leechBoss } from '../lib/game/leech'
import { weekStart } from '../lib/game/week'
import { bossView, weekLemmas, type BossRec } from '../lib/game/boss'
import { byCode } from '../lib/languages'

const qPath = (code: string, d: string) => `l-${code}/game/quests-${d}`
const fmtDate = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' })

/** Todos os registros de chefe do idioma (um por semana), para as conquistas. */
function useBosses(code: string) {
  const [bs, setBs] = useState<BossRec[] | null>(null)
  useEffect(() => {
    let live = true
    db.list<any>(`l-${code}/game`).then(xs => { if (live) setBs(xs.filter(x => x && x.v === 1 && typeof x.week === 'string' && x.state)) }).catch(() => live && setBs([]))
    return () => { live = false }
  }, [code])
  return bs
}

/** Missões do dia: lê a seleção gravada ou sorteia e grava (a lista do dia não muda com o estado). */
export function useQuests(code: string, evs: LearningEvent[] | null, views: TrackView[] | null) {
  const [saved, setSaved] = useState<QuestDay | null | undefined>(undefined)
  const [boss, setBoss] = useState<BossRec | null | undefined>(undefined)
  const t = today(), week = weekStart(t)
  useEffect(() => {
    let live = true
    setSaved(undefined); setBoss(undefined)
    db.get<QuestDay>(qPath(code, t)).then(x => live && setSaved(x)).catch(() => live && setSaved(null))
    db.get<BossRec>(`l-${code}/game/boss-${week}`).then(x => live && setBoss(x && x.week === week ? x : null)).catch(() => live && setBoss(null))
    return () => { live = false }
  }, [code, t])
  const d = L(code)
  if (!d || !evs || !views || saved === undefined || boss === undefined) return null
  const now = Date.now()
  const backlog = d.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= now).length
  const bv = bossView(boss, { week, today: t, backlog, lemmas: weekLemmas(evs, d.cards, week).length, now })
  const r = questsFor(saved, { day: t, lang: code, cards: d.cards, events: evs, views, now, boss: bv.status, bossCanPlay: bv.canStart1 || bv.canStart2, shield: shieldDays().has(t) })
  if (r.isNew) { db.put(qPath(code, t), r.day, 1500); setTimeout(() => setSaved(r.day), 0) }
  return r.day.quests.map(q => checkQuest(q, { day: t, events: evs, cards: d.cards, now }))
}

/** Ficha do personagem + missões do dia (topo da Campanha). */
export function HeroAndQuests({ code, evs }: { code: string; evs: LearningEvent[] }) {
  const d = L(code)
  const [best, setBest] = useState<Best | null>(null)
  useEffect(() => { let live = true; db.get<Best>(`l-${code}/game/best`).then(b => live && setBest(b || {})).catch(() => live && setBest({})); return () => { live = false } }, [code])
  const views = best && d ? tracks({ cards: d.cards, events: evs, inputHours: totalH(d), best }).views : null
  const qs = useQuests(code, evs, views)
  if (!views || !d) return null
  const h = hero(views), lang = byCode(code), lv = app.global.langs[code]?.level || d.prof.level
  const shield = shieldDays().has(today())
  return (
    <section className="mb-10 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] max-[760px]:grid-cols-1 gap-8">
      <div className="panel">
        <div className="kicker">Personagem · {lang?.pt} · {lv}</div>
        <div className="display text-[26px] mt-1">{h.rank}</div>
        <p className="text-sm text-muted mb-4">{h.cls} · {h.won} de {h.total} territórios{h.next ? ` · faltam ${h.next.need} para ${h.next.title}` : ''}</p>
        <div className="grid gap-2">
          {h.attrs.map(a => (
            <div key={a.id} className="grid grid-cols-[5.5em_minmax(0,1fr)_3.2em] gap-3 items-center text-sm">
              <span>{a.name}</span>
              <div className="h-2.5 rounded-full bg-c0 overflow-hidden" role="meter" aria-valuemin={0} aria-valuemax={a.total} aria-valuenow={a.won} aria-label={a.name}>
                <i className="block h-full rounded-full bg-ink" style={{ width: `${a.frac * 100}%` }} />
              </div>
              <span className="num text-right">{a.won}/{a.total}{a.patrol ? <span className="text-red"> ↺</span> : null}</span>
            </div>
          ))}
        </div>
        <p className="text-[12.5px] text-muted mt-3">O posto só sobe quando um território cai por evidência. XP não compra nível.{h.weak && h.weak.frac < 1 ? ` Ponto fraco agora: ${ATTR[h.weak.id].name}.` : ''}</p>
      </div>
      <div>
        <h2 className="display text-[22px] mb-1">Missões do dia</h2>
        <p className="text-sm text-muted mb-3">{shield ? 'Dia de plantão: uma missão só.' : 'Até três, escolhidas pelo estado da campanha.'} Missão não paga nada à parte: a evidência que a cumpre já rende o XP normal.</p>
        {!qs ? <p className="text-muted text-sm">Lendo…</p> : !qs.length ? <p className="text-sm text-muted">Nada urgente hoje. Siga o plano do Hoje.</p> : (
          <ul className="grid gap-2.5">
            {qs.map(q => (
              <li key={q.kind} className={'border rounded-lg p-3 ' + (q.done ? 'border-ok' : 'border-line')}>
                <div className="flex justify-between gap-3 items-start">
                  <b className="font-semibold text-[15px]">{q.done ? '✓ ' : ''}{q.label}</b>
                  {q.need > 1 && <span className="num text-sm text-muted flex-none">{q.have}/{q.need}</span>}
                </div>
                <p className="text-[13px] text-muted mt-1">{q.why}</p>
                {!q.done && <button className="btn sm ghost mt-2" onClick={() => go(q.go)}>Ir</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

const FILL: Record<string, string> = { won: 'var(--ink)', patrol: 'var(--bg)', evidence: 'var(--ysoft)', locked: 'var(--c0)' }

/** Mapa em colmeia: uma linha por trilha; a fronteira pisca de leve. */
export function TerritoryMap({ views }: { views: TrackView[] }) {
  const R = 22, m = hexMap(views, R)
  const [sel, setSel] = useState<Hex | null>(null)
  const pick = sel && m.hexes.find(h => h.id === sel.id)
  return (
    <div>
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${m.w} ${m.h}`} className="w-full h-auto" style={{ maxWidth: m.w * 1.25, minWidth: Math.min(m.w, 460) }} role="img" aria-label="Mapa de territórios">
          {views.map(v => <text key={v.id} x={4} y={m.rowY[v.id] + 4} fontSize="12" fill="var(--muted)">{v.label}</text>)}
          {m.hexes.map(h => (
            <g key={h.id} onClick={() => setSel(h)} style={{ cursor: 'pointer' }}>
              <title>{`${h.label} · ${h.have}/${h.need}`}</title>
              <polygon points={hexPoints(h.x, h.y, R - 1.5)} fill={FILL[h.state]} stroke={h.state === 'patrol' ? 'var(--red)' : h.frontier ? 'var(--ink)' : 'var(--line2)'} strokeWidth={h.frontier || h.state === 'patrol' ? 2 : 1} strokeDasharray={h.state === 'evidence' || (h.frontier && h.state === 'locked') ? '4 3' : undefined} />
              <text x={h.x} y={h.y + 4} textAnchor="middle" fontSize="11" fill={h.state === 'won' ? 'var(--bg)' : h.state === 'patrol' ? 'var(--red)' : 'var(--ink)'}>{h.state === 'won' ? '⚑' : h.state === 'patrol' ? '↺' : h.frontier ? '⚔' : ''}</text>
            </g>
          ))}
        </svg>
      </div>
      <p className="text-[12.5px] text-muted mt-2">⚑ seu · ⚔ fronteira (o próximo a conquistar) · ↺ precisa de patrulha · tracejado: falta evidência. Toque num território para ver o que falta.</p>
      {pick && <p className="text-sm mt-2 border-l-2 border-ink pl-3"><b className="font-semibold">{pick.label}</b>: {pick.have} de {pick.need}. {pick.hint || (pick.state === 'won' ? 'Conquistado.' : pick.state === 'patrol' ? 'Já foi seu; os cards firmes caíram abaixo do limiar. Revisar no prazo devolve.' : '')}</p>}
    </div>
  )
}

/** Conquistas por maestria: grava a data da primeira vez e nunca apaga. */
export function Trophies({ code, evs, views }: { code: string; evs: LearningEvent[]; views: TrackView[] }) {
  const d = L(code), bosses = useBosses(code)
  const [stored, setStored] = useState<Record<string, number> | null>(null)
  useEffect(() => { let live = true; db.get<Record<string, number>>(`l-${code}/game/trophies`).then(x => live && setStored(x || {})).catch(() => live && setStored({})); return () => { live = false } }, [code])
  const r = stored && bosses && d ? trophies({ events: evs, cards: d.cards, bosses, views, target: d.prof.retention || 0.9 }, stored, Date.now()) : null
  const fresh = r ? Object.keys(r.fresh).join(',') : ''
  useEffect(() => { if (r && fresh) { const all = { ...stored, ...r.fresh }; db.put(`l-${code}/game/trophies`, all, 1500); setStored(all) } }, [fresh, code])
  if (!r) return <p className="text-muted text-sm">Lendo conquistas…</p>
  const got = r.list.filter(t => t.ok).length
  const groups = [...new Set(r.list.map(t => t.group))] as TrophyGroup[]
  return (
    <div>
      <p className="text-sm text-muted mb-4 max-w-[68ch]">{got} de {r.list.length}. Cada uma é uma prova de que algo ficou: lembrar depois de semanas, entender um áudio com perguntas, derrubar o chefe com reavaliação. Nenhuma sai de minutos ou de lição concluída, e o que foi conquistado não se perde.</p>
      <div className="grid gap-5">
        {groups.map(g => (
          <div key={g}>
            <div className="kicker mb-2">{GROUP_PT[g]}</div>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(14em,1fr))] gap-2">
              {r.list.filter(t => t.group === g).map(t => <TrophyCard key={t.id} t={t} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function TrophyCard({ t }: { t: Trophy }) {
  return (
    <div className={'rounded-lg border p-3 text-sm ' + (t.ok ? 'border-ink' : 'border-line')} style={t.ok ? undefined : { opacity: 0.72 }}>
      <div className="flex justify-between gap-2"><b className="font-semibold">{t.ok ? '★ ' : '☆ '}{t.label}</b>{!t.ok && t.need > 1 && <span className="num text-muted">{t.have}/{t.need}</span>}</div>
      <p className="text-[12.5px] text-muted mt-1">{t.desc}</p>
      {t.ok && t.first && <p className="text-[12px] mt-1">desde {fmtDate(t.first)}</p>}
    </div>
  )
}

/** Chefe das sanguessugas: as palavras que resistem, domadas só com acerto espaçado. */
export function LeechBoss({ code, evs }: { code: string; evs: LearningEvent[] }) {
  const d = L(code)
  if (!d) return null
  const v = leechBoss(d.cards, evs), lang = byCode(code)
  if (v.state === 'none') return <p className="text-sm text-muted">Chefe das sanguessugas: nenhuma palavra resistindo agora. Ele aparece quando um card cai três vezes seguidas.</p>
  return (
    <div className="border rounded-lg p-4 border-line">
      <div className="flex justify-between gap-3 flex-wrap items-baseline">
        <b className="font-semibold">Chefe das sanguessugas · {v.state === 'defeated' ? 'domado' : `${v.tamed.length} de ${v.total} domadas`}</b>
        {v.open.some(o => o.suspended) && <button className="btn sm ghost" onClick={() => go('cards')}>Reativar em Cards</button>}
      </div>
      <p className="text-[13px] text-muted mt-1 mb-3">Cada palavra cai quando você a lembra de primeira, sem pista, com 7 dias ou mais desde o último erro. Sem prazo e sem dano.</p>
      <div className="flex flex-wrap gap-1.5">
        {v.open.slice(0, 24).map(o => <span key={o.id} className={'border rounded-md px-2 py-1 text-[13px] ' + (o.suspended ? 'border-dashed border-red text-red' : 'border-line')} title={(o.pt || '') + (o.suspended ? ' · suspensa' : '')} style={{ fontFamily: lang?.font }}>{o.lemma}</span>)}
        {v.open.length > 24 && <span className="text-sm text-muted">+{v.open.length - 24}</span>}
      </div>
    </div>
  )
}

/** Selo pequeno para o Hoje: missões cumpridas do idioma atual. Abre a Campanha. */
export function QuestStat() {
  const code = app.global.current, d = L(code)
  const [evs, setEvs] = useState<LearningEvent[] | null>(null)
  const [best, setBest] = useState<Best | null>(null)
  useEffect(() => {
    let live = true
    readEvents(code).then(e => live && setEvs(e)).catch(() => live && setEvs([]))
    db.get<Best>(`l-${code}/game/best`).then(b => live && setBest(b || {})).catch(() => live && setBest({}))
    return () => { live = false }
  }, [code])
  const views = best && d && evs ? tracks({ cards: d.cards, events: evs, inputHours: totalH(d), best }).views : null
  const qs = useQuests(code, evs, views)
  if (!qs || !qs.length) return null
  const done = qs.filter(q => q.done).length
  return (
    <button className="text-left" onClick={() => go('campanha')} aria-label="Abrir as missões do dia na campanha">
      <Stat n={`${done}/${qs.length}`} label="missões do dia" tone={done === qs.length ? 'var(--ok)' : undefined} />
    </button>
  )
}
