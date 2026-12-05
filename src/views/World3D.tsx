// W21 (D-85): a Campanha em 3D. Cidade do idioma com prédios típicos, moradores que falam o idioma-alvo e entregam os
// desafios reais do city.ts (D-84) e as missões do W06. Sem WebGL, ou se o motor falhar, volta a cidade 2.5D.
// Nada aqui paga XP: falar com um morador só leva à aba onde a evidência acontece.
import { useEffect, useMemo, useRef, useState } from 'react'
import * as db from '../lib/store'
import { cover } from '../lib/covers'
import { speak } from '../lib/claude'
import { byCode } from '../lib/languages'
import { greet, type Npc, type Station } from '../lib/game/city'
import type { Gear } from '../lib/game/rpg'
import { missionById } from '../data/missions'
import { worldFor, placeNpcs, type Near, type SayCtx, type Look } from '../lib/world/worlds'
import { pilotRequest } from '../lib/world/pilot'
import CityMap, { goTo } from './CityMap'
import Missions from './Missions'
import type { Engine, EngineReady } from './world3d/engine'

type Avatar = Look['model']
const AVATARS: [Avatar, string][] = [['man', 'Ele'], ['woman', 'Ela'], ['adventurer', 'Viajante'], ['hooded', 'Capuz']]
const PREF = 'idiomas.campanha.vista'
const PILOT_ACTIONS = [
  ['idle', 'Parado'], ['walk', 'Andar'], ['run', 'Correr'],
  ['roll', 'Rolar'], ['wave', 'Acenar'], ['interact', 'Interagir'],
]

export interface World3DProps {
  code: string; stations: Station[]; npcs: Npc[]; gear: Gear[]; baseLv: number; title: string; ctx: SayCtx; beastAlive: boolean
}

function pref(): '3d' | '2d' {
  try { return localStorage.getItem(PREF) === '2d' ? '2d' : '3d' } catch { return '3d' }
}

export default function World3D(p: World3DProps) {
  const [mode, setMode] = useState<'3d' | '2d'>(pref)
  const [failed, setFailed] = useState<string | null>(null)
  const setPref = (m: '3d' | '2d') => { setMode(m); try { localStorage.setItem(PREF, m) } catch { /* sem storage */ } }
  const toggle = (
    <div className="seg" role="group" aria-label="Vista da cidade">
      <button aria-pressed={mode === '3d' && !failed} onClick={() => { setFailed(null); setPref('3d') }}>3D</button>
      <button aria-pressed={mode === '2d' || !!failed} onClick={() => setPref('2d')}>2.5D</button>
    </div>
  )
  if (mode === '2d' || failed) {
    return (
      <>
        <div className="flex justify-end items-center gap-2 mb-1">{failed && <span className="text-[12.5px] text-muted">{failed}</span>}{toggle}</div>
        <CityMap code={p.code} stations={p.stations} npcs={p.npcs} gear={p.gear} baseLv={p.baseLv} title={p.title} />
      </>
    )
  }
  return <Scene {...p} toggle={toggle} onFail={setFailed} />
}

function Scene(p: World3DProps & { toggle: React.ReactNode; onFail: (why: string) => void }) {
  const cv = useRef<HTMLCanvasElement | null>(null)
  const eng = useRef<Engine | null>(null)
  const accent = cover(p.code).light
  const world = useMemo(() => worldFor(p.code, greet(p.code), accent), [p.code, accent])
  const placed = useMemo(() => placeNpcs(world, p.npcs), [world, p.npcs])
  const pilot = useMemo(() => pilotRequest(p.code, window.location.search), [p.code])
  const [avatar, setAvatar] = useState<Avatar | null>(null)
  const [near, setNear] = useState<Near | null>(null)
  const [talk, setTalk] = useState<Near | null>(null)
  const [mission, setMission] = useState<string | null>(null)
  const [ready, setReady] = useState<EngineReady | null>(null)
  const [q, setQ] = useState<'alta' | 'leve'>('alta')
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  const lang = byCode(p.code)

  // aparência guardada por idioma (I-154)
  useEffect(() => {
    let live = true
    db.get<{ model: Avatar }>(`l-${p.code}/game/avatar`).then(r => live && setAvatar(r?.model || 'man')).catch(() => live && setAvatar('man'))
    return () => { live = false }
  }, [p.code])
  const pick = (m: Avatar) => { setAvatar(m); db.put(`l-${p.code}/game/avatar`, { model: m, t: Date.now() }, 0) }

  // o motor nasce uma vez por idioma/aparência
  const live = useRef({ p, placed })
  useEffect(() => { live.current = { p, placed } })
  useEffect(() => {
    if (!avatar || !cv.current) return
    let gone = false, e: Engine | null = null
    setReady(null)
    import('./world3d/engine').then(async m => {
      if (!m.hasWebGL()) { p.onFail('Este aparelho não abriu o 3D (sem WebGL). Mostrando a cidade 2.5D.'); return }
      e = await m.createEngine({
        canvas: cv.current!, world, stations: live.current.p.stations, placed: live.current.placed, avatar, accent, beastAlive: p.beastAlive,
        pilot: pilot ?? undefined,
        onNear: setNear,
        onInteract: n => { setTalk(n); if (n.kind === 'station') return },
        onReady: info => { if (!gone) setReady(info) },
        onQuality: next => { if (!gone) setQ(next) },
      })
      if (gone) { e.dispose(); return }
      eng.current = e; setQ(e.quality())
    }).catch(err => { console.error(err); if (!gone) p.onFail('O 3D não abriu neste aparelho. Mostrando a cidade 2.5D.') })
    return () => { gone = true; e?.dispose(); eng.current = null }
  }, [avatar, world, pilot])

  // desafios mudam (missão feita, fera caiu): só os moradores são refeitos
  const sig = p.npcs.map(n => n.id + (n.done ? '+' : '')).join(',') + '|' + p.stations.map(s => s.id + (s.badge || '')).join(',')
  useEffect(() => { eng.current?.setNpcs(placed, p.stations) }, [sig])

  const card = talk ? describe(talk) : near ? describe(near) : null
  function describe(n: Near) {
    if (n.kind === 'station') {
      const s = p.stations.find(x => x.id === n.id)
      const b = world.buildings.find(x => x.station === n.id) || world.props.find(x => x.station === n.id)
      const de = b && 'sign' in b && b.sign ? b.sign.text : (b && 'text' in b && b.text?.[0]) || s?.label || n.id
      return s ? { who: de, line: null, task: `${s.label} · ${s.sub}`, act: 'Entrar', go: () => goTo(s.go) } : null
    }
    if (n.kind === 'mission') {
      const m = world.missionNpcs.find(x => x.mission === n.id), def = missionById(n.id)
      return m && def ? { who: m.name, line: m.line, task: `Missão: ${def.title}. ${def.pt}`, act: 'Começar a missão', go: () => { setMission(n.id); setTalk(null); setTimeout(() => document.getElementById('missao-3d')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50) } } : null
    }
    const pl = placed.find(x => x.npc.id === n.id)
    if (!pl) return null
    const task = pl.npc.line.replace(/^\S+!?\s/, '')
    return { who: pl.name, line: world.say(pl.npc, p.ctx), task: pl.npc.done ? task : `Desafio: ${task}`, act: pl.npc.done ? null : 'Aceitar', go: () => goTo(pl.npc.go) }
  }

  // joystick na tela (celular)
  const stick = useRef<{ id: number; cx: number; cy: number } | null>(null)
  const [knob, setKnob] = useState<[number, number]>([0, 0])
  const R = 44
  const sDown = (e: React.PointerEvent<HTMLDivElement>) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId); stick.current = { id: e.pointerId, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; sMove(e) }
  const sMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = stick.current
    if (!s || s.id !== e.pointerId) return
    let dx = e.clientX - s.cx, dy = e.clientY - s.cy
    const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R }
    setKnob([dx, dy]); eng.current?.stick(dx / R, -dy / R)
  }
  const sUp = () => { stick.current = null; setKnob([0, 0]); eng.current?.stick(0, 0) }

  const say = (t: string) => { void speak([{ text: t }], p.code).catch(() => { /* sem voz: o texto está na tela */ }) }

  return (
    <section className="mb-10">
      <div className="flex justify-between items-baseline gap-3 flex-wrap mb-2">
        <h2 className="display text-[22px]">{world.full ? <span style={{ fontFamily: lang?.font }}>{world.title}</span> : p.title}</h2>
        <div className="flex gap-1.5 items-center flex-wrap">
          <button className="btn sm ghost" onClick={() => eng.current?.turn(Math.PI / 4)} title="Girar a câmera (Q)" aria-label="Girar a câmera para a esquerda">↺</button>
          <button className="btn sm ghost" onClick={() => eng.current?.turn(-Math.PI / 4)} title="Girar a câmera (E)" aria-label="Girar a câmera para a direita">↻</button>
          <button className="btn sm ghost" aria-pressed={q === 'leve'} title="Sem sombras e com menos pixels, para celular" onClick={() => { const n = q === 'alta' ? 'leve' : 'alta'; eng.current?.setQuality(n); setQ(n) }}>Leve</button>
          {p.toggle}
        </div>
      </div>
      {pilot && <div className="flex items-center flex-wrap gap-2 mb-2 text-sm" aria-live="polite">
        <span>Piloto {pilot.candidate}{ready?.pilot?.status === 'indisponível' ? ' · modelo indisponível' : ready?.pilot?.status === 'falha' ? ' · falha ao carregar o modelo' : ''}</span>
        {ready?.pilot?.status === 'carregado' && <>
          <label className="flex items-center gap-2">Animação dos moradores
            <select className="btn sm ghost" defaultValue="idle" onChange={e => eng.current?.playPilot(e.target.value)}>
              {PILOT_ACTIONS.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {ready.pilot.canSwap && <button className="btn sm ghost" onClick={() => eng.current?.swapPilot()}>Trocar peças</button>}
        </>}
      </div>}
      <div className="relative rounded-lg border border-line overflow-hidden select-none" style={{ background: world.sky }}>
        <canvas ref={cv} className="block w-full touch-none cursor-grab active:cursor-grabbing" style={{ height: 'clamp(340px, 62vw, 560px)' }}
          data-candidata={pilot?.candidate} data-piloto-status={ready?.pilot?.status} data-glb={ready?.pilot?.url}
          role="img" aria-label={`${world.title}: cidade em 3D. Arraste para girar a câmera, toque no chão para andar, WASD ou setas para andar, Shift para caminhar, Espaço para rolar, Enter para falar.`} />
        {!ready && <div className="absolute inset-0 grid place-items-center text-sm" style={{ color: '#1f2937' }}><span className="panel">Montando a cidade…</span></div>}
        {ready && !ready.kit && <div className="absolute top-2 left-2 text-[11.5px] px-2 py-1 rounded" style={{ background: 'rgba(255,255,255,.85)', color: '#1f2937' }}>Modelos 3D indisponíveis aqui: bonecos simples.</div>}

        {card && (
          <div className="absolute left-2 right-2 bottom-2 sm:left-auto sm:w-[420px] rounded-lg p-3 shadow-sm" style={{ background: 'color-mix(in oklab, var(--bg) 94%, transparent)', border: '1px solid var(--line)' }} aria-live="polite">
            <div className="flex justify-between gap-2 items-baseline">
              <b className="font-semibold text-[14px]">{card.who}</b>
              {talk && <button className="btn sm ghost" onClick={() => setTalk(null)} aria-label="Fechar">✕</button>}
            </div>
            {talk && card.line && (
              <p className="display text-[17px] leading-snug mt-1" lang={p.code} style={{ fontFamily: lang?.font }}>
                {card.line} <button className="btn sm ghost align-middle" onClick={() => say(card.line!)} aria-label="Ouvir a fala">🔊</button>
              </p>
            )}
            {talk && <p className="text-[12.5px] text-muted mt-1">{card.task}</p>}
            <div className="flex gap-2 mt-2 flex-wrap">
              {!talk && <button className="btn sm" onClick={() => setTalk(near)}>{near?.kind === 'station' ? 'Olhar (Enter)' : 'Falar (Enter)'}</button>}
              {talk && card.act && <button className="btn sm y" onClick={card.go}>{card.act}</button>}
            </div>
          </div>
        )}

        {coarse && (
          <>
            <div className="absolute left-3 bottom-3 rounded-full touch-none" style={{ width: R * 2 + 24, height: R * 2 + 24, background: 'rgba(255,255,255,.28)', border: '1px solid rgba(0,0,0,.15)', display: card && talk ? 'none' : undefined }}
              onPointerDown={sDown} onPointerMove={sMove} onPointerUp={sUp} onPointerCancel={sUp} aria-label="Controle de movimento">
              <i className="absolute rounded-full" style={{ width: 44, height: 44, left: '50%', top: '50%', marginLeft: -22 + knob[0], marginTop: -22 + knob[1], background: 'rgba(255,255,255,.85)', border: '1px solid rgba(0,0,0,.2)' }} />
            </div>
            {!card && <button className="btn sm absolute right-3 bottom-3" onClick={() => eng.current?.roll()} aria-label="Rolar">Rolar</button>}
          </>
        )}
      </div>
      <div className="mt-2 flex justify-between gap-3 flex-wrap text-[12.5px] text-muted">
        <span>{coarse ? 'Joystick para andar (empurre tudo para correr), arraste a tela para girar, pinça para aproximar, toque num morador para ir até ele.' : 'WASD ou setas para andar, Shift para caminhar, Espaço para rolar, arraste para girar a câmera, roda para aproximar, Enter para falar.'} Moradores com ! têm um desafio; ✦ é uma missão.{!(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT && <> <a href="world/CREDITS.md" target="_blank" rel="noreferrer" className="underline">Créditos dos modelos 3D</a></>}</span>
        <span className="flex gap-1.5 items-center">Você:
          <span className="seg" role="group" aria-label="Aparência">
            {AVATARS.map(([k, l]) => <button key={k} aria-pressed={avatar === k} onClick={() => pick(k)}>{l}</button>)}
          </span>
        </span>
      </div>
      {mission && (
        <div id="missao-3d" className="mt-4" style={{ scrollMarginTop: 80 }}>
          <div className="flex justify-between items-baseline mb-2"><span className="kicker">Missão aberta na cidade</span><button className="btn sm ghost" onClick={() => setMission(null)}>Fechar a missão</button></div>
          <Missions initial={mission} embedded />
        </div>
      )}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Lista de prédios e desafios</summary>
        <ul className="grid gap-1.5 mt-2">
          {p.stations.map(s => <li key={s.id} className="flex justify-between gap-3"><span><b className="font-semibold">{s.label}</b> <span className="text-muted">· {s.sub}</span></span><button className="btn sm ghost" onClick={() => goTo(s.go)}>Ir</button></li>)}
          {p.npcs.map(n => <li key={n.id} className="flex justify-between gap-3"><span><b className="font-semibold">{n.done ? '✓ ' : '! '}{n.role}:</b> <span className="text-muted">{n.line}</span></span>{!n.done && <button className="btn sm ghost flex-none" onClick={() => goTo(n.go)}>Ir</button>}</li>)}
          {world.missionNpcs.filter(m => missionById(m.mission)).map(m => <li key={m.mission} className="flex justify-between gap-3"><span><b className="font-semibold">✦ {m.name}:</b> <span className="text-muted">{missionById(m.mission)!.title}</span></span><button className="btn sm ghost flex-none" onClick={() => setMission(m.mission)}>Abrir</button></li>)}
        </ul>
      </details>
    </section>
  )
}
