// W08 fatia 5 (UI): fera da semana, foco, combos de sinergia, equipamento e bestiário (D-81).
// A lógica fica em src/lib/game/rpg.ts (puro, testado). Nada aqui paga XP: o dano é o XP de maestria que já existe.
import { useEffect, useState } from 'react'
import { L, go, shieldDays, toast } from '../state'
import * as db from '../lib/store'
import type { LearningEvent } from '../lib/events'
import { today } from '../lib/text'
import { isNew } from '../lib/fsrs'
import { TRACKS, TRACK_PT, type Track } from '../lib/game/economy'
import { weekStart, weekDays } from '../lib/game/week'
import { tracks, type Best } from '../lib/game/tracks'
import { hero } from '../lib/game/hero'
import { bossView, weekLemmas, type BossRec } from '../lib/game/boss'
import { totalH } from '../lib/input'
import { BOSS_EVT } from './Boss'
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

export function RpgWeek({ code, evs, weekByTrack, byDay }: { code: string; evs: LearningEvent[]; weekByTrack: Record<string, number>; byDay: Record<string, number> }) {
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

  const calc = (() => {
    if (!ready || !d) return null
    const views = tracks({ cards: d.cards, events: evs, inputHours: totalH(d), best: best || {} }).views
    const h = hero(views), gear = gearOf(h.attrs)
    const backlog = d.cards.filter(c => !isNew(c) && !c.suspended && !c.needsReview && (c.due || 0) <= now).length
    const bv = bossView(bossRec && bossRec.week === week ? bossRec : null, { week, today: t, backlog, lemmas: weekLemmas(evs, d.cards, week).length, now })
    const wbt = Object.fromEntries(TRACKS.map(k => [k, weekByTrack[k] || 0])) as Record<Track, number>
    const cs = combos({ week, events: evs, weekByTrack: wbt, boss: bv.status })
    const sh = new Set(weekDays(week)), shN = [...shieldDays()].filter(k => sh.has(k)).length
    const focus = focusOf(focusRec, week)
    const v = beast({ lang: code, week, today: t, weekByTrack: wbt, byDay, shieldDays: shN, focus, gear, combos: cs })
    return { h, gear, cs, v, focus, shN }
  })()

  const killed = calc?.v.defeated && !(bestiary && bestiary[week])
  useEffect(() => {
    if (!killed || !calc) return
    const nb = recordKill(bestiary, week, calc.v, Date.now())
    if (nb) { db.put(`l-${code}/game/bestiary`, nb, 1500); setBestiary(nb); toast(`${calc.v.def.name} caiu. Entrou no bestiário.`) }
  }, [killed, code, week])

  if (!calc) return <p className="text-muted text-sm mb-10">Lendo a fera da semana…</p>
  const { h, gear, cs, v, focus, shN } = calc
  const sug = suggestFocus(h.weak, v.def)

  function choose(k: Track) {
    const r = pickFocus(focusRec, week, k, Date.now())
    if ('error' in r) { toast(r.error); return }
    db.put(`l-${code}/game/focus`, r, 0); setFocusRec(r)
  }

  const pct = Math.round(v.left / v.hp * 100)
  const kills = killsBy(bestiary)
  return (
    <>
      <section className="mb-10">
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
          {focus ? <p className="text-sm text-muted">O XP de {TRACK_PT[focus]} tira 35 % a mais de HP nesta semana. Muda na segunda.</p> : (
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
