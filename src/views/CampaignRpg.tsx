// W08 fatias 5 e 6 (UI): cidade 2.5D com NPCs, ficha (stats 1–99, Base Lv, skills, Job Lv), fera da semana, foco,
// combos de sinergia, equipamento e bestiário (D-81, D-84).
// A lógica fica em src/lib/game/rpg.ts (puro, testado). Nada aqui paga XP: o dano é o XP de maestria que já existe.
import { useEffect, useState, type ComponentType } from 'react'
import { L, go, shieldDays, studiedDays, toast } from '../state'
import * as db from '../lib/store'
import type { LearningEvent } from '../lib/events'
import { today } from '../lib/text'
import { isNew } from '../lib/fsrs'
import { TRACKS, TRACK_PT, type Track } from '../lib/game/economy'
import { weekStart, weekDays, weekState } from '../lib/game/week'
import { tracks, type Best } from '../lib/game/tracks'
import { hero } from '../lib/game/hero'
import { bossView, weekLemmas, type BossRec } from '../lib/game/boss'
import { totalH } from '../lib/input'
import { BOSS_EVT } from './Boss'
import { useQuests } from './CampaignDepth'
import World3D, { type World3DProps } from './World3D'
import { OpeningWorld } from './world3d/OpeningWorld'
import type { ConnectedWorldProps } from './worldConnected/ConnectedWorld'
import { worldClockScope } from '../lib/world/notebookClock'
import { initialWorldView, rememberWorldView, type WorldView } from '../lib/world/viewMode'
import { leechBoss } from '../lib/game/leech'
import { stations, npcs } from '../lib/game/city'
import { sheet, classBonus, CLASS_PT, JOB_MAX, type Sheet, type Skill } from '../lib/game/levels'
import { byCode } from '../lib/languages'
import {
  beast, combos, gearOf, focusOf, pickFocus, suggestFocus, recordKill, killsBy, BEASTS, type Focus, type Bestiary,
} from '../lib/game/rpg'

const fmt = (n: number) => (Math.round(n) === n ? String(n) : n.toFixed(1).replace('.', ','))
const fmtDate = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })

function useDoc<T>(path: string) {
  const [v, setV] = useState<T | null | undefined>(undefined)
  useEffect(() => { let live = true; setV(undefined); db.get<T>(path).then(x => live && setV(x)).catch(() => live && setV(null)); return () => { live = false } }, [path])
  return [v, setV] as const
}

export function RpgWeek({ code, evs, weekByTrack, byDay, target, w, gameHome = false }: { gameHome?: boolean; code: string; evs: LearningEvent[]; weekByTrack: Record<string, number>; byDay: Record<string, number>; target: number; w?: readonly number[] | null }) {
  const d = L(code), t = today(), week = weekStart(t)
  const [best] = useDoc<Best>(`l-${code}/game/best`)
  const [focusRec, setFocusRec] = useDoc<Focus>(`l-${code}/game/focus`)
  const [bestiary, setBestiary] = useDoc<Bestiary>(`l-${code}/game/bestiary`)
  const [bossRec, setBossRec] = useDoc<BossRec>(`l-${code}/game/boss-${week}`)
  useEffect(() => {
    const f = (e: Event) => { const r = (e as CustomEvent<BossRec>).detail; if (r && r.lang === code && r.week === week) setBossRec(r) }
    window.addEventListener(BOSS_EVT, f)
    return () => window.removeEventListener(BOSS_EVT, f)
  }, [code, week])
  const ready = d && best !== undefined && focusRec !== undefined && bestiary !== undefined && bossRec !== undefined
  const now = Date.now()

  const views = d && best !== undefined ? tracks({ cards: d.cards, events: evs, inputHours: totalH(d), best: best || {} }).views : null
  const qs = useQuests(code, evs, views)
  const calc = (() => {
    if (!ready || !d || !views) return null
    const h = hero(views), gear = gearOf(h.attrs)
    const backlog = d.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= now).length
    const bv = bossView(bossRec && bossRec.week === week ? bossRec : null, { week, today: t, backlog, lemmas: weekLemmas(evs, d.cards, week).length, now })
    const wbt = Object.fromEntries(TRACKS.map(k => [k, weekByTrack[k] || 0])) as Record<Track, number>
    const cs = combos({ week, events: evs, weekByTrack: wbt, boss: bv.status })
    const sh = new Set(weekDays(week)), shN = [...shieldDays()].filter(k => sh.has(k)).length
    const focus = focusOf(focusRec, week)
    const sh6 = sheet(evs, h.attrs, target, w)
    const v = beast({ lang: code, week, today: t, weekByTrack: wbt, byDay, shieldDays: shN, focus, gear, combos: cs, skill: classBonus(sh6.tree, focus) })
    const due = d.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= now).length
    const leech = leechBoss(d.cards, evs)
    const city = { due, newCards: d.cards.filter(isNew).length, beast: v, quests: qs, combos: cs, leech }
    const say = { lemma: leech && leech.state === 'open' ? leech.open[0]?.lemma : undefined, beast: v.def.name, weak: v.def.weak, left: v.left, text: d.cur?.title }
    return { h, gear, cs, v, focus, shN, sh6, st: stations(city), np: npcs(code, city), say, city }
  })()

  const killed = calc?.v.defeated && !(bestiary && bestiary[week])
  useEffect(() => {
    if (!killed || !calc) return
    const nb = recordKill(bestiary, week, calc.v, Date.now())
    if (nb) { db.put(`l-${code}/game/bestiary`, nb, 1500); setBestiary(nb); toast(`${calc.v.def.name} caiu. Entrou no bestiário.`) }
  }, [killed, code, week])

  if (!calc) return gameHome ? <OpeningWorld /> : <p className="text-muted text-sm mb-10">Lendo a fera da semana…</p>
  const { h, gear, cs, v, focus, shN, sh6, st, np, say, city } = calc
  const sug = suggestFocus(h.weak, v.def)

  function choose(k: Track) {
    const r = pickFocus(focusRec, week, k, Date.now())
    if ('error' in r) { toast(r.error); return }
    db.put(`l-${code}/game/focus`, r, 0); setFocusRec(r)
  }

  const world = <CampaignWorld key={code} gameHome={gameHome} code={code} stations={st} npcs={np} gear={gear} baseLv={sh6.base.level} title={`Cidade · ${byCode(code)?.native || code}`} ctx={say} beastAlive={!v.defeated}
        hud={{ sheet: sh6, beast: v, quests: qs, week: (() => { const ws = weekState(studiedDays(), shieldDays(), t); return { credited: ws.current.credited, goal: ws.goal } })(), focus, cls: h.cls, gear, due: city.due }} />
  if (gameHome) return world

  const pct = Math.round(v.left / v.hp * 100)
  const kills = killsBy(bestiary)
  return (
    <>
      {world}
      <SheetPanel s={sh6} focus={focus} />
      <section className="mb-10" id="fera" style={{ scrollMarginTop: 80 }}>
        <h2 className="display text-[22px] mb-1">Fera da semana</h2>
        <p className="text-sm text-muted mb-4 max-w-[68ch]">O HP é o seu próprio ritmo: a média de XP de maestria das últimas 4 semanas{shN ? `, com ${shN} ${shN === 1 ? 'dia' : 'dias'} de plantão descontados` : ''}. O dano é o XP que você já ganhou com evidência, multiplicado pela fraqueza da fera, pelo seu foco e pelo equipamento. Ela não pune: se escapar, a semana nova traz outra.</p>
        <div className={'panel ' + (v.defeated ? 'border-ok' : '')}>
          <div className="flex justify-between gap-3 flex-wrap items-baseline">
            <div>
              <div className="kicker">Fraca contra {TRACK_PT[v.def.weak]}</div>
              <div className="display text-[24px] mt-1">{v.def.name}{v.defeated ? ' · derrubada' : ''}</div>
            </div>
            <span className="num text-sm text-muted">{fmt(v.left)} / {fmt(v.hp)} HP</span>
          </div>
          <p className="text-[13px] text-muted mt-1">{v.def.lore}</p>
          <div className="h-3 rounded-full bg-c0 overflow-hidden mt-3" role="meter" aria-valuemin={0} aria-valuemax={v.hp} aria-valuenow={v.left} aria-label="HP da fera">
            <i className="block h-full rounded-full" style={{ width: `${pct}%`, background: v.defeated ? 'var(--ok)' : 'var(--red)' }} />
          </div>
          <p className="text-[12.5px] text-muted mt-2">
            {v.ghost > 0 ? `Seu ritmo: ${fmt(v.ghost)} XP por semana. ` : 'Sem semanas anteriores: HP mínimo. '}
            {v.defeated ? 'Você bateu o seu próprio ritmo nesta semana.' : v.pace >= 0 ? `À frente do seu ritmo em ${fmt(v.pace)}.` : `Atrás do seu ritmo em ${fmt(-v.pace)} (esperado até hoje: ${fmt(v.expected)}).`}
          </p>
          {v.log.length > 0 && (
            <ul className="grid gap-1 mt-3 text-sm">
              {v.log.map(l => (
                <li key={l.label} className="flex justify-between gap-3">
                  <span>{l.label}{l.tags.filter(x => x !== 'combo').length ? <span className="text-muted"> · {l.tags.filter(x => x !== 'combo').join(' · ')}</span> : null}</span>
                  <span className="num">−{fmt(l.dmg)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-5">
          <div className="kicker mb-2">Foco da semana {focus ? `· ${TRACK_PT[focus]} (até domingo)` : ''}</div>
          {focus ? <p className="text-sm text-muted">O XP de {TRACK_PT[focus]} tira 35 % a mais de HP nesta semana{classBonus(sh6.tree, focus) ? `, mais ${Math.round(classBonus(sh6.tree, focus) * 100)} % das skills de ${CLASS_PT[focus]}` : ''}. Muda na segunda.</p> : (
            <>
              <p className="text-sm text-muted mb-2">Escolha uma trilha para esta semana: ela tira 35 % a mais de HP. Sugestão: {TRACK_PT[sug]}{h.weak && h.weak.id === sug ? ' (seu ponto fraco)' : ' (fraqueza da fera)'}.</p>
              <div className="flex flex-wrap gap-1.5">
                {TRACKS.map(k => <button key={k} className={'btn sm ' + (k === sug ? '' : 'ghost')} onClick={() => choose(k)}>{TRACK_PT[k]}</button>)}
              </div>
            </>
          )}
        </div>
      </section>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Combos da semana</h2>
        <p className="text-sm text-muted mb-3 max-w-[68ch]">Combinações que valem mais do que repetir a mesma coisa. Cada combo fechado tira 10 % do HP da fera; nenhum paga XP à parte.</p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(15em,1fr))] gap-2.5">
          {cs.map(c => (
            <li key={c.id} className={'border rounded-lg p-3 ' + (c.done ? 'border-ok' : 'border-line')} style={c.locked ? { opacity: 0.72 } : undefined}>
              <div className="flex justify-between gap-3 items-start">
                <b className="font-semibold text-[15px]">{c.done ? '✓ ' : ''}{c.title}</b>
                <span className="num text-sm text-muted flex-none">{c.have}/{c.need}</span>
              </div>
              <p className="text-[13px] text-muted mt-1">{c.desc}</p>
              <p className="text-[12.5px] mt-1">{c.locked ? `Trancado: ${c.locked}` : c.next}</p>
              {!c.done && !c.locked && c.go !== 'campanha' && <button className="btn sm ghost mt-2" onClick={() => go(c.go)}>Ir</button>}
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Equipamento</h2>
        <p className="text-sm text-muted mb-3 max-w-[68ch]">Um item por trilha. Sobe de grau quando caem territórios (um terço, dois terços); grau raro dá +10 % de dano na fera e épico, +20 %. Território em patrulha enferruja o item até a revisão.</p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(14em,1fr))] gap-2">
          {gear.map(g => (
            <li key={g.track} className={'rounded-lg border p-3 text-sm ' + (g.tier === 3 ? 'border-ink' : 'border-line')}>
              <div className="kicker">{TRACK_PT[g.track]} · {g.rarity}</div>
              <b className="font-semibold">{g.name}{g.rusty ? <span className="text-red"> · enferrujado ↺</span> : null}</b>
              <p className="text-[12.5px] text-muted mt-1">{g.next ? `Próximo: ${g.next.name} (faltam ${g.next.need} ${g.next.need === 1 ? 'território' : 'territórios'})` : 'Grau máximo.'}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Bestiário</h2>
        <p className="text-sm text-muted mb-3">Feras derrubadas neste idioma. O que entra aqui não sai.</p>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(12em,1fr))] gap-2">
          {BEASTS.map(b => {
            const n = kills[b.id] || 0
            const last = Object.values(bestiary || {}).filter(e => e.beast === b.id).sort((x, y) => y.at - x.at)[0]
            return (
              <div key={b.id} className={'rounded-lg border p-3 text-sm ' + (n ? 'border-ink' : 'border-line')} style={n ? undefined : { opacity: 0.65 }}>
                <b className="font-semibold">{n ? '★ ' : '☆ '}{b.name}</b>
                <p className="text-[12.5px] text-muted mt-1">{n ? `${n}× · última em ${fmtDate(last.at)}` : `Fraca contra ${TRACK_PT[b.weak]}`}</p>
              </div>
            )
          })}
        </div>
      </section>
    </>
  )
}

function CampaignWorld(p: World3DProps) {
  const [view, setView] = useState(() => initialWorldView(p.code))
  const [failure, setFailure] = useState<string | null>(null)
  const [Beta, setBeta] = useState<ComponentType<ConnectedWorldProps> | null>(null)
  const [legacyAttempt, setLegacyAttempt] = useState(0)
  useEffect(() => {
    if (view !== 'beta' || Beta || failure) return
    let live = true
    import('./worldConnected/ConnectedWorld').then(m => {
      if (live) setBeta(() => m.default)
    }).catch(() => { if (live) setFailure('O Mundo (beta) não abriu neste aparelho.') })
    return () => { live = false }
  }, [view, Beta, failure])

  // Se o beta falhar, a vista legada continua com o contador de tempo
  // normal, mesmo que a preferência guardada ainda seja beta.
  useEffect(() => {
    if (view === 'beta' && failure) return worldClockScope(p.code, true)
  }, [view, failure, p.code])

  function choose(next: WorldView, current: WorldView) {
    if (next === view && current === next && !failure) return
    setFailure(null)
    setView(next)
    rememberWorldView(p.code, next)
    if (next === '3d' && current === '2d') setLegacyAttempt(n => n + 1)
  }

  function controls(current: WorldView) {
    return (
      <div className="max-w-full space-y-1">
        <div className="seg flex-wrap" role="group" aria-label="Vista da Campanha">
          <button aria-pressed={current === 'beta'} aria-describedby="beta-world-description" onClick={() => choose('beta', current)}>Mundo (beta)</button>
          <button aria-pressed={current === '3d'} onClick={() => choose('3d', current)}>3D atual</button>
          <button aria-pressed={current === '2d'} onClick={() => choose('2d', current)}>Cidade 2.5D</button>
        </div>
        <p id="beta-world-description" className="text-xs text-muted">Prévia do mundo conectado. Viaje entre regiões com seu caderno atual.</p>
      </div>
    )
  }

  if (view === 'beta' && !failure) {
    if (Beta) return <Beta {...p} controls={controls('beta')} onFail={setFailure} onNotebook={() => choose('3d', 'beta')} onFallback2d={() => choose('2d', 'beta')} />
    if (p.gameHome) return <OpeningWorld />
    return (
      <section className="mb-10">
        <div className="flex justify-end mb-2">{controls('beta')}</div>
        <p className="panel text-sm" role="status">Abrindo o Mundo (beta)…</p>
      </section>
    )
  }
  return (
    <>
      {failure && <p className="text-sm text-muted mb-2" role="status">{failure} Mostrando a vista disponível.</p>}
      <World3D key={legacyAttempt} {...p} mode={view === '2d' ? '2d' : '3d'} controls={controls} onWorldView={next => choose(next, view)} />
    </>
  )
}

const KIND_PT: Record<Skill['kind'], string> = { passiva: 'passiva', ativa: 'ativa', ultimate: 'ultimate' }

/** Ficha: Base Lv, Job Lv, stats 1–99 e árvore de skills por classe (fatia 6). */
function SheetPanel({ s, focus }: { s: Sheet; focus: Track | null }) {
  const [tab, setTab] = useState<Track>(focus || 'vocab')
  const tree = s.tree[tab]
  return (
    <section className="mb-10">
      <h2 className="display text-[22px] mb-1">Ficha</h2>
      <p className="text-sm text-muted mb-4 max-w-[68ch]">Base Lv sobe com o XP de maestria (só 1ª tentativa e pesado pela incerteza, então repetir o fácil não sobe nada). Cada stat vai de 1 a 99 e nunca desce. Job Lv é a soma das skills, e skill só destrava com a evidência pedida. Não há ponto para distribuir nem nada para comprar.</p>
      <div className="grid grid-cols-2 max-[600px]:grid-cols-1 gap-4 mb-5">
        <div className="panel">
          <div className="kicker">Base Lv</div>
          <div className="display text-[30px]">{s.base.level}</div>
          <div className="h-2 rounded-full bg-c0 overflow-hidden mt-1" role="meter" aria-valuemin={0} aria-valuemax={1} aria-valuenow={s.base.frac} aria-label="Progresso da Base Lv"><i className="block h-full rounded-full bg-ink" style={{ width: `${s.base.frac * 100}%` }} /></div>
          <p className="text-[12.5px] text-muted mt-1">{s.base.need === null ? 'Nível máximo.' : `${fmt(s.base.xp)} XP de maestria · faltam ${s.base.need} para o Lv ${s.base.level + 1}`}</p>
        </div>
        <div className="panel">
          <div className="kicker">Job Lv</div>
          <div className="display text-[30px]">{s.job}<span className="text-muted text-[16px]"> / {JOB_MAX}</span></div>
          <p className="text-[12.5px] text-muted mt-1">{TRACKS.reduce((n, t) => n + s.tree[t].filter(k => k.state !== 'locked').length, 0)} de {TRACKS.length * 3} skills abertas.</p>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(13em,1fr))] gap-2 mb-6">
        {s.stats.map(x => (
          <div key={x.id} className="rounded-lg border border-line p-3 text-sm">
            <div className="flex justify-between items-baseline"><b className="font-semibold">{x.name} <span className="text-muted text-[12px]">{x.id}</span></b><span className="num text-[18px]">{x.level}</span></div>
            <div className="h-1.5 rounded-full bg-c0 overflow-hidden mt-1.5"><i className="block h-full rounded-full bg-ink" style={{ width: `${x.frac * 100}%` }} /></div>
            <p className="text-[12px] text-muted mt-1">{x.rule}.{x.next !== null ? ` Faltam ${x.next} para ${x.level + 1}.` : ''}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5 mb-3" role="tablist" aria-label="Classes">
        {TRACKS.map(t => <button key={t} role="tab" aria-selected={tab === t} className={'btn sm ' + (tab === t ? '' : 'ghost')} onClick={() => setTab(t)}>{CLASS_PT[t]}{focus === t ? ' ●' : ''}</button>)}
      </div>
      <ol className="grid gap-2">
        {tree.map(k => (
          <li key={k.id} className={'rounded-lg border p-3 text-sm ' + (k.state === 'mastered' ? 'border-ok' : k.state === 'open' ? 'border-ink' : 'border-line')} style={k.state === 'locked' ? { opacity: 0.75 } : undefined}>
            <div className="flex justify-between gap-3 flex-wrap"><b className="font-semibold">{k.state === 'locked' ? '🔒 ' : ''}Tier {k.tier} · {k.name} <span className="text-muted font-normal">· {KIND_PT[k.kind]}</span></b><span className="num">{k.level}/{k.max}</span></div>
            <p className="text-[12.5px] mt-1">{k.effect}</p>
            {k.state === 'locked' && <p className="text-[12.5px] text-muted mt-1">Precisa de: {[k.after ? `${k.after} aberta` : '', ...k.reqs.map(r => `${r.label} ${r.have}/${r.need}${r.ok ? ' ✓' : ''}`)].filter(Boolean).join(' · ')}</p>}
          </li>
        ))}
      </ol>
      <p className="text-[12.5px] text-muted mt-2">As skills da classe em foco (●) somam dano na fera da semana.</p>
    </section>
  )
}
