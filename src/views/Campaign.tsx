// W08 · Campanha: XP de maestria, constância semanal e escudo de plantão.
// O estado é derivado do log de eventos (W01); nada aqui declara domínio (D-03).
import { useEffect, useState } from 'react'
import { app, useApp, L, bump, saveGlobal, studiedDays, shieldDays, toast } from '../state'
import { readEvents, type LearningEvent } from '../lib/events'
import { xpLedger, TRACKS, TRACK_PT, dayOf } from '../lib/game/economy'
import { weekState, weekDays, toggleShield, shieldsInMonth, SHIELD_MONTH_MAX } from '../lib/game/week'
import { langName } from '../lib/polyglot'
import { effectiveW } from '../lib/fsrs'
import { dkey, today } from '../lib/text'
import { Stat } from '../ui'

const WD = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const fmt = (n: number) => (Math.round(n) === n ? String(n) : n.toFixed(1).replace('.', ','))

/** Constância semanal: usada também no selo de Hoje. */
export const weekNow = () => weekState(studiedDays(), shieldDays(), today())

function useEvents(code: string) {
  const [evs, setEvs] = useState<LearningEvent[] | null>(null)
  useEffect(() => { let live = true; setEvs(null); readEvents(code).then(e => { if (live) setEvs(e) }).catch(() => { if (live) setEvs([]) }); return () => { live = false } }, [code])
  return evs
}

export default function Campaign() {
  useApp()
  const code = app.global.current, d = L(code)
  const evs = useEvents(code)
  const ws = weekNow(), t = today()
  const target = d?.prof.retention || 0.9, W = effectiveW(d?.prof as any, app.global)
  const led = evs ? xpLedger(evs, target, W) : null
  const wk = weekDays(ws.current.start)
  const weekXp = led ? wk.reduce((s, k) => s + (led.byDay[k] || 0), 0) : 0
  const weekByTrack = (() => {
    const z = Object.fromEntries(TRACKS.map(k => [k, 0])) as Record<string, number>
    if (!evs) return z
    const ks = new Set(wk), sub = evs.filter(e => ks.has(dayOf(e.t)))
    const l = xpLedger(sub, target, W); for (const k of TRACKS) z[k] = l.byTrack[k]
    return z
  })()
  const maxTrack = Math.max(1, ...Object.values(weekByTrack))
  const sh = app.global.freeze?.shield || []
  const next14 = Array.from({ length: 14 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() + i); return dkey(x) })
  const act = studiedDays()

  function flip(k: string) {
    const r = toggleShield(sh, k, t)
    if ('error' in r) { toast(r.error); return }
    const f = app.global.freeze || (app.global.freeze = { have: 0, used: [], earned: [] })
    f.shield = r.list.filter(x => x >= dkey(new Date(Date.now() - 120 * 864e5)))
    saveGlobal(); bump()
  }

  return (
    <div className="gut"><div className="wrap pt-7 pb-16 max-w-[880px]">
      <h1 className="display text-[34px] mb-1">Campanha</h1>
      <p className="text-muted max-w-[68ch] mb-8">XP de maestria só nasce de evidência: acertar na 1ª tentativa o que estava difícil de lembrar, entender um áudio com perguntas, escrever o ditado, falar e ser comparado pelo reconhecimento de voz. Minutos, cards vistos e autoavaliação não rendem XP. Nada aqui se perde, e semana falhada não apaga nada.</p>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-3">Esta semana</h2>
        <div className="grid grid-cols-3 max-[600px]:grid-cols-2 gap-6 mb-5">
          <Stat n={`${ws.current.credited}/${ws.goal}`} label="dias de estudo na semana" tone={ws.current.met ? 'var(--ok)' : undefined} />
          <Stat n={ws.run} label={ws.run === 1 ? 'semana cumprida seguida' : 'semanas cumpridas seguidas'} />
          <Stat n={led ? fmt(weekXp) : '…'} label={`XP de maestria · ${langName(code)}`} />
        </div>
        <div className="flex gap-1.5 mb-2" aria-label="Dias da semana">
          {wk.map((k, i) => {
            const on = act.has(k), s = sh.includes(k), fut = k > t
            return <div key={k} className="flex-1 text-center">
              <div className={'h-9 rounded-md border flex items-center justify-center text-[13px] ' + (on ? 'bg-ink text-bg border-ink' : s ? 'border-dashed border-ink' : 'border-line')} style={fut && !s ? { opacity: 0.45 } : undefined} title={on ? 'estudou' : s ? 'plantão' : fut ? 'a vir' : 'sem estudo'}>
                {on ? '✓' : s ? 'P' : ''}
              </div>
              <div className={'text-[12px] mt-1 ' + (k === t ? 'font-semibold' : 'text-muted')}>{WD[i]}</div>
            </div>
          })}
        </div>
        <p className="text-sm text-muted">Meta: {ws.goal} dias. Um congelamento por semana cobre um dia que faltar, sozinho. A meta sobe depois de 4 semanas cumpridas e desce depois de 3 que não deram certo. Melhor série: {ws.best} {ws.best === 1 ? 'semana' : 'semanas'}.</p>
      </section>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-3">XP da semana por habilidade</h2>
        {!led ? <p className="text-muted">Lendo o histórico…</p> : (
          <div className="grid gap-2.5">
            {TRACKS.map(k => (
              <div key={k} className="grid grid-cols-[8em_minmax(0,1fr)_3.5em] gap-3 items-center text-sm">
                <span>{TRACK_PT[k]}</span>
                <div className="h-2 rounded-full bg-c0 overflow-hidden"><i className="block h-full rounded-full bg-ink" style={{ width: `${weekByTrack[k] / maxTrack * 100}%` }} /></div>
                <span className="num text-right">{fmt(weekByTrack[k])}</span>
              </div>
            ))}
            <p className="text-sm text-muted mt-2">Total no idioma desde que o histórico começou: <b className="num text-ink">{fmt(led.total)}</b> XP em {led.paid} evidências. Card revisado no prazo vale ~10; revisado cedo demais vale 0; com pista, 3.</p>
          </div>
        )}
      </section>

      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Escudo de plantão</h2>
        <p className="text-sm text-muted mb-3 max-w-[68ch]">Marque antes os dias de plantão. Eles contam como dia de estudo na semana e na sequência, sem gastar congelamento. Até {SHIELD_MONTH_MAX} por mês; este mês: {shieldsInMonth(sh, t.slice(0, 7))}.</p>
        <div className="grid grid-cols-7 max-[600px]:grid-cols-4 gap-1.5">
          {next14.map(k => {
            const on = sh.includes(k), dt = new Date(k + 'T12:00')
            return <button key={k} className={'btn sm ' + (on ? '' : 'ghost')} aria-pressed={on} onClick={() => flip(k)}>
              {WD[(dt.getDay() + 6) % 7]} {dt.getDate()}{on ? ' · P' : ''}
            </button>
          })}
        </div>
      </section>
    </div></div>
  )
}
