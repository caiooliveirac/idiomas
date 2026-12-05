// W08 · Campanha: XP de maestria, constância semanal e escudo de plantão.
// O estado é derivado do log de eventos (W01); nada aqui declara domínio (D-03).
import { useEffect, useState } from 'react'
import { app, useApp, L, studiedDays, shieldDays, toast } from '../state'
import { readEvents, type LearningEvent } from '../lib/events'
import { xpLedger, TRACKS, TRACK_PT, dayOf } from '../lib/game/economy'
import { weekState, weekDays, toggleShieldBlock, shieldsInMonth, SHIELD_MONTH_MAX } from '../lib/game/week'
import { agendaOf } from '../lib/schedule/agenda'
import { setAgenda } from '../lib/schedule/live'
import { langName } from '../lib/polyglot'
import { effectiveW } from '../lib/fsrs'
import { dkey, today } from '../lib/text'
import { Stat } from '../ui'
import Boss from './Boss'
import * as db from '../lib/store'
import { tracks, galaxy, type Best } from '../lib/game/tracks'
import { totalH } from '../lib/input'
import { THEMES } from '../lib/prompts'
import { HeroAndQuests, TerritoryMap, Trophies, LeechBoss } from './CampaignDepth'
import { RpgWeek } from './CampaignRpg'
import { REFRESH_EVT } from './World3D'
import { OpeningWorld } from './world3d/OpeningWorld'

const WD = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom']
const fmt = (n: number) => (Math.round(n) === n ? String(n) : n.toFixed(1).replace('.', ','))

/** Constância semanal: usada também no selo de Hoje. */
export const weekNow = () => weekState(studiedDays(), shieldDays(), today())

function useEvents(code: string) {
  const [evs, setEvs] = useState<LearningEvent[] | null>(null)
  useEffect(() => { let live = true; setEvs(null); readEvents(code).then(e => { if (live) setEvs(e) }).catch(() => { if (live) setEvs([]) }); return () => { live = false } }, [code])
  // W23: atividade feita dentro do mundo 3D: relê sem desmontar a cena (evs não volta a null)
  useEffect(() => {
    const f = () => { readEvents(code).then(e => setEvs(e)).catch(() => { /* mantém o que tinha */ }) }
    window.addEventListener(REFRESH_EVT, f)
    return () => window.removeEventListener(REFRESH_EVT, f)
  }, [code])
  return evs
}

export default function Campaign({ gameHome = false }: { gameHome?: boolean } = {}) {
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
  const world = evs && led && <RpgWeek gameHome={gameHome} code={code} evs={evs}
    weekByTrack={weekByTrack} byDay={led.byDay} target={target} w={W} />
  if (gameHome) return world || <OpeningWorld />

  const maxTrack = Math.max(1, ...Object.values(weekByTrack))
  const sh = [...shieldDays()]
  const next14 = Array.from({ length: 14 }, (_, i) => { const x = new Date(); x.setDate(x.getDate() + i); return dkey(x) })
  const act = studiedDays()

  function flip(k: string) {
    const cfg = agendaOf(app.global.agenda)
    const r = toggleShieldBlock(cfg.blocked, k, t)
    if ('error' in r) { toast(r.error); return }
    // histórico próprio: a Agenda apaga bloqueios passados, mas as semanas antigas continuam contando o plantão
    const f = app.global.freeze || (app.global.freeze = { have: 0, used: [], earned: [] })
    const on = r.blocks.length > cfg.blocked.length
    f.shield = on ? [...new Set([...(f.shield || []), k])].sort() : (f.shield || []).filter(x => x !== k)
    const n = setAgenda({ ...cfg, blocked: r.blocks })
    if (n) toast(`${n} revisões replanejadas por causa do plantão.`)
  }

  return (
    <div className="gut"><div className="wrap pt-7 pb-16 max-w-[880px]">
      <h1 className="display text-[34px] mb-1">Campanha</h1>
      <p className="text-muted max-w-[68ch] mb-8">XP de maestria só nasce de evidência: acertar na 1ª tentativa o que estava difícil de lembrar, entender um áudio com perguntas, escrever o ditado, falar e ser comparado pelo reconhecimento de voz. Minutos, cards vistos e autoavaliação não rendem XP. Nada aqui se perde, e semana falhada não apaga nada.</p>

      {world}

      {evs && <HeroAndQuests code={code} evs={evs} />}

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

      <section className="mb-10" id="chefe" style={{ scrollMarginTop: 80 }}>
        <h2 className="display text-[22px] mb-3">Chefe</h2>
        <Boss code={code} />
        {evs && <div className="mt-5"><LeechBoss code={code} evs={evs} /></div>}
      </section>


      {evs && <Territories code={code} evs={evs} />}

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
        <p className="text-sm text-muted mb-3 max-w-[68ch]">Marque antes os dias de plantão. Eles contam como dia de estudo na semana e na sequência, sem gastar congelamento; a agenda alivia os cards e o plano do dia vira o mínimo (cerca de 10 min). É a mesma lista de plantões da Agenda. Até {SHIELD_MONTH_MAX} por mês; este mês: {shieldsInMonth(sh, t.slice(0, 7))}.</p>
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

/** Trilhas por habilidade e galáxia de tópicos, só com evidência. */
function Territories({ code, evs }: { code: string; evs: LearningEvent[] }) {
  const d = L(code)
  const [best, setBest] = useState<Best | null>(null)
  useEffect(() => { let live = true; db.get<Best>(`l-${code}/game/best`).then(b => { if (live) setBest(b || {}) }).catch(() => live && setBest({})); return () => { live = false } }, [code])
  const r = best && d ? tracks({ cards: d.cards, events: evs, inputHours: totalH(d), best }) : null
  const grew = !!r && (r.best.vocab || 0) > (best?.vocab || 0)
  useEffect(() => { if (grew && r) db.put(`l-${code}/game/best`, r.best, 2000) }, [grew, code])
  if (!r || !d) return null
  const stars = galaxy(d.cards)
  return (
    <>
      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Territórios</h2>
        <p className="text-sm text-muted mb-4 max-w-[68ch]">Cada território cai só com evidência medida; nada se compra com XP. Em Ouvir, as horas abrem o território, mas ele só fica seu com compreensão medida em escutas com perguntas.</p>
        <TerritoryMap views={r.views} />
        <div className="grid gap-1 mt-3">{r.views.flatMap(v => v.nodes.filter(n => n.state === 'evidence').slice(0, 1).map(n => <p key={n.id} className="text-[12.5px] text-muted">{n.hint}</p>))}</div>
      </section>
      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Conquistas</h2>
        <Trophies code={code} evs={evs} views={r.views} />
      </section>
      <section className="mb-10">
        <h2 className="display text-[22px] mb-1">Galáxia de tópicos</h2>
        <p className="text-sm text-muted mb-3 max-w-[68ch]">Uma estrela por tópico dos seus cards. O tamanho é quantos cards há; o brilho é a fração já firme (≥ 21 dias). Estrela apagada não é falha: é o que ainda não ficou.</p>
        <Galaxy stars={stars} />
      </section>
    </>
  )
}

function Galaxy({ stars }: { stars: { id: string; label: string; n: number; lit: number; mature: number }[] }) {
  if (!stars.length) return <p className="text-muted text-sm">Ainda sem cards neste idioma.</p>
  const W = 640, H = 300, cx = W / 2, cy = H / 2, max = Math.max(...stars.map(s => s.n))
  const pos = stars.map((s, i) => { const a = i * 2.399963, r = 30 + 110 * Math.sqrt((i + 0.5) / stars.length); return { s, x: cx + Math.cos(a) * r * 1.9, y: cy + Math.sin(a) * r } })
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto rounded-lg" style={{ background: 'var(--ink)' }} role="img" aria-label="Galáxia de tópicos">
      {pos.map(({ s, x, y }) => {
        const rad = 4 + 14 * Math.sqrt(s.n / max)
        return <g key={s.id}>
          <circle cx={x} cy={y} r={rad + 6} fill="var(--y)" opacity={0.25 * s.lit} />
          <circle cx={x} cy={y} r={rad} fill="var(--y)" opacity={0.15 + 0.85 * s.lit} />
          <text x={x} y={y + rad + 13} textAnchor="middle" fontSize="11" fill="var(--bg)" opacity={0.85}>{(THEMES[s.label]?.pt || s.label).slice(0, 22)} · {s.mature}/{s.n}</text>
        </g>
      })}
    </svg>
  )
}
