// W23: a interface de jogo por cima do mundo 3D (ficha, minimapa, rastreador, barra de skills, balão, janelas).
// Tudo aqui só mostra números que já existem (W08, D-81, D-84) e abre as abas onde a evidência acontece; nada paga XP.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { TRACKS, TRACK_PT, type Track } from '../../../lib/game/economy'
import { CLASS_PT, JOB_MAX, type Sheet, type Skill } from '../../../lib/game/levels'
import type { BeastView, Gear } from '../../../lib/game/rpg'
import type { QuestCheck } from '../../../lib/game/quests'
import type { World } from '../../../lib/world/worlds'
import { Icon, TRACK_ICON, STATION_ICON, iconPath, type IconName } from './icons'
import { bounds, fit, lots, pickMark, screenAngle, type Mark } from './marks'

export interface HudData {
  sheet: Sheet
  beast: BeastView
  quests: QuestCheck[] | null
  week: { credited: number; goal: number }
  focus: Track | null
  cls: string
  gear: Gear[]
  /** Cards vencidos agora (badge do slot de Vocabulário). */
  due: number
}
export type Pose = { x: number; z: number; yaw: number; cam: number }

const fmt = (n: number) => (Math.round(n) === n ? String(n) : n.toFixed(1).replace('.', ','))
export const markIcon = (m: Mark): IconName => (m.kind === 'station' ? STATION_ICON[m.id] || 'door' : m.kind === 'mission' ? 'diamond' : m.state === 'done' ? 'check' : 'quest')

function Bar({ frac, tone, label, h = 6 }: { frac: number; tone: string; label: string; h?: number }) {
  return (
    <div className="hud-bar" style={{ height: h }} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(frac * 100)} aria-label={label}>
      <i style={{ width: `${Math.max(0, Math.min(1, frac)) * 100}%`, background: tone }} />
    </div>
  )
}

/** Canto superior esquerdo: retrato, Base/Job Lv, XP até o próximo nível e a semana. */
export function PlayerFrame({ d, name, onOpen }: { d: HudData; name: string; onOpen: () => void }) {
  const b = d.sheet.base
  return (
    <button className="hud-panel hud-player" onClick={onOpen} aria-label={`Ficha: Base Lv ${b.level}, Job Lv ${d.sheet.job}. Abrir (C)`}>
      <span className="hud-portrait"><Icon n={d.focus ? TRACK_ICON[d.focus] : 'person'} size={24} /><b className="num">{b.level}</b></span>
      <span className="grid gap-[3px] min-w-0 text-left">
        <span className="flex gap-2 items-baseline justify-between"><b className="truncate text-[13.5px]">{name}</b><span className="num text-[11.5px] opacity-80 flex-none">Job {d.sheet.job}</span></span>
        <span className="text-[11px] opacity-75 truncate">{d.cls}{d.focus ? ` · foco ${TRACK_PT[d.focus]}` : ''}</span>
        <Bar frac={b.frac} tone="var(--y)" label="XP de maestria até o próximo Base Lv" />
        <span className="flex gap-[3px] mt-[1px]" aria-label={`${d.week.credited} de ${d.week.goal} dias de estudo na semana`}>
          {Array.from({ length: 7 }, (_, i) => <i key={i} className="hud-pip" data-on={i < d.week.credited} data-goal={i < d.week.goal} />)}
        </span>
      </span>
    </button>
  )
}

/** Minimapa preso ao jogador, com o norte para cima. */
export function Minimap({ world, marks, pose, accent, size, onOpen }: { world: World; marks: Mark[]; pose: () => Pose | null; accent: string; size: number; onOpen: () => void }) {
  const cv = useRef<HTMLCanvasElement | null>(null)
  const live = useRef({ marks, accent })
  useEffect(() => { live.current = { marks, accent } })
  useEffect(() => {
    const c = cv.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    c.width = size * dpr; c.height = size * dpr
    const L = lots(world), R = 24, s = size / (2 * R)
    const paths = new Map<IconName, Path2D>()
    const path = (n: IconName) => { let p = paths.get(n); if (!p) { p = new Path2D(iconPath(n)); paths.set(n, p) } return p }
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const p = pose()
      if (!p) return
      const to = (x: number, z: number): [number, number] => [size / 2 + (x - p.x) * s, size / 2 + (z - p.z) * s]
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, size, size)
      ctx.save()
      ctx.beginPath(); ctx.arc(size / 2, size / 2, size / 2 - 1, 0, Math.PI * 2); ctx.clip()
      ctx.fillStyle = 'rgba(28,30,26,.78)'; ctx.fillRect(0, 0, size, size)
      // praça
      ctx.fillStyle = 'rgba(214,204,184,.16)'
      const [px0, pz0] = to(world.spawn.x - 13, world.spawn.z - 11); ctx.fillRect(px0, pz0, 26 * s, 22 * s)
      for (const l of L) {
        const [x0, z0] = to(l.x0, l.z0)
        ctx.fillStyle = l.station ? live.current.accent : 'rgba(236,230,214,.5)'
        ctx.globalAlpha = l.station ? 0.75 : 0.55
        ctx.fillRect(x0, z0, (l.x1 - l.x0) * s, (l.z1 - l.z0) * s)
      }
      ctx.globalAlpha = 1
      ctx.fillStyle = 'rgba(255,255,255,.13)'
      // cone da câmera: a câmera fica em (sin cam, cos cam) atrás de você e olha no sentido oposto; no canvas, ângulo = atan2(z, x)
      ctx.beginPath(); const ca = Math.atan2(-Math.cos(p.cam), -Math.sin(p.cam)); ctx.moveTo(size / 2, size / 2); ctx.arc(size / 2, size / 2, size * 0.42, ca - 0.55, ca + 0.55); ctx.closePath(); ctx.fill()
      for (const m of live.current.marks) {
        const [x, y] = to(m.x, m.z)
        const out = Math.hypot(x - size / 2, y - size / 2) > size / 2 - 9
        const k = out ? (size / 2 - 9) / Math.hypot(x - size / 2, y - size / 2) : 1
        const cx = size / 2 + (x - size / 2) * k, cy = size / 2 + (y - size / 2) * k
        if (out && m.state !== 'todo') continue
        const col = m.quest ? '#ffb02e' : m.kind === 'mission' ? '#7cb4ff' : m.state === 'todo' ? '#ffd23f' : m.state === 'done' ? '#9aa39a' : '#f4efe4'
        ctx.fillStyle = 'rgba(20,20,18,.85)'; ctx.beginPath(); ctx.arc(cx, cy, 7.5, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke()
        ctx.save(); ctx.translate(cx - 5.5, cy - 5.5); ctx.scale(11 / 24, 11 / 24); ctx.lineWidth = m.kind === 'npc' && m.state === 'todo' ? 4 : 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.stroke(path(markIcon(m))); ctx.restore()
      }
      // você
      ctx.save(); ctx.translate(size / 2, size / 2); ctx.rotate(screenAngle(p.yaw))
      ctx.fillStyle = '#fff'; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1.2
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath(); ctx.fill(); ctx.stroke()
      ctx.restore()
      ctx.restore()
      // norte
      ctx.fillStyle = '#f4efe4'; ctx.font = '600 10px "Schibsted Grotesk", system-ui'; ctx.textAlign = 'center'; ctx.fillText('N', size / 2, 11)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [world, size])
  return (
    <button className="hud-mini" onClick={onOpen} aria-label="Minimapa. Abrir o mapa da cidade (M)" style={{ width: size, height: size }}>
      <canvas ref={cv} style={{ width: size, height: size }} aria-hidden />
    </button>
  )
}

/** Rastreador do lado direito: fera da semana, missões do dia e desafios dos moradores. */
export function Tracker({ d, marks, open, setOpen, onBeast, onQuest, onMark, adv, onAdv, invites = [], onInvite }: {
  d: HudData; marks: Mark[]; open: boolean; setOpen: (b: boolean) => void
  onBeast: () => void; onQuest: (q: QuestCheck) => void; onMark: (m: Mark) => void
  /** Aventura ativa (RPG-18): título e próximo passo. */
  adv?: { title: string; step: string; done: boolean } | null; onAdv?: () => void
  /** Convites de vínculo pendentes (RPG-23): abrem a aba Vizinhos. */
  invites?: { npc: string; nome: string; titulo: string }[]; onInvite?: () => void
}) {
  const v = d.beast, qs = d.quests || []
  const npcTodo = marks.filter(m => m.kind === 'npc' && m.state === 'todo')
  const done = qs.filter(q => q.done).length
  return (
    <div className="hud-panel hud-tracker">
      <button className="hud-tracker-h" onClick={() => setOpen(!open)} aria-expanded={open}>
        <Icon n="scroll" size={16} /><b>Missões</b><span className="num opacity-75">{done}/{qs.length}</span>{npcTodo.length > 0 && <span className="hud-badge">{npcTodo.length}!</span>}
        <span className="ml-auto opacity-70 text-[11px]">{open ? '▾' : '▸'}</span>
      </button>
      {!open && adv && !adv.done && (
        <button className="text-left flex gap-2 items-start text-[12.5px] leading-snug hud-adv-row mt-1.5" onClick={onAdv}>
          <span className="hud-check quest">★</span><span className="min-w-0"><b className="block truncate">{adv.title}</b><span className="opacity-80 line-clamp-2">{adv.step}</span></span>
        </button>
      )}
      {invites.slice(0, open ? 3 : 1).map(i => (
        <button key={i.npc + i.titulo} className="text-left flex gap-2 items-start text-[12.5px] leading-snug hud-adv-row mt-1.5" onClick={onInvite}>
          <span className="hud-check quest">✉</span><span className="min-w-0"><b className="block truncate">{i.nome}</b><span className="opacity-80 line-clamp-2">convida: {i.titulo}</span></span>
        </button>
      ))}
      {open && (
        <div className="grid gap-2 mt-2">
          {adv && (
            <button className="text-left flex gap-2 items-start text-[12.5px] leading-snug hud-adv-row" onClick={onAdv}>
              <span className={'hud-check ' + (adv.done ? 'on' : 'quest')}>{adv.done ? <Icon n="check" size={11} /> : '★'}</span>
              <span><b>{adv.title}</b> <span className="opacity-80">{adv.done ? 'concluída' : adv.step}</span></span>
            </button>
          )}
          {qs.map((q, i) => (
            <button key={i} className="text-left flex gap-2 items-start text-[12.5px] leading-snug" onClick={() => onQuest(q)} data-done={q.done}>
              <span className={'hud-check ' + (q.done ? 'on' : '')}>{q.done && <Icon n="check" size={11} />}</span>
              <span className={q.done ? 'line-through opacity-60' : ''}>{q.label} <span className="num opacity-70">{Math.min(q.have, q.need)}/{q.need}</span></span>
            </button>
          ))}
          {npcTodo.slice(0, 3).map(m => (
            <button key={m.id} className="text-left flex gap-2 items-start text-[12.5px] leading-snug" onClick={() => onMark(m)}>
              <span className="hud-check todo">!</span><span><b>{m.name}</b> <span className="opacity-75">tem um desafio</span></span>
            </button>
          ))}
          <button className="text-left grid gap-1 opacity-85" title="Fera da semana" onClick={onBeast}>
            <span className="flex justify-between gap-2 text-[12.5px]"><b className="truncate">{v.def.name}</b><span className="num opacity-80 flex-none">{v.defeated ? 'caiu' : `${fmt(v.left)}/${fmt(v.hp)}`}</span></span>
            <Bar frac={v.hp ? v.left / v.hp : 0} tone={v.defeated ? 'var(--ok)' : '#e5484d'} label="HP da fera" h={5} />
          </button>
        </div>
      )}
    </div>
  )
}

export interface Slot { track: Track; key: string; badge?: number }
/** Barra de skills: uma por trilha, abre a atividade sem sair do mundo. */
export function ActionBar({ slots, focus, vertical, onSlot, children }: { slots: Slot[]; focus: Track | null; vertical?: boolean; onSlot: (t: Track) => void; children?: ReactNode }) {
  return (
    <nav className={'hud-actionbar ' + (vertical ? 'vertical' : '')} aria-label="Skills e menus">
      {slots.map(s => (
        <button key={s.track} className="hud-slot" data-focus={focus === s.track} onClick={() => onSlot(s.track)} aria-label={`${TRACK_PT[s.track]} (${s.key})`} title={`${TRACK_PT[s.track]} · tecla ${s.key}`}>
          <Icon n={TRACK_ICON[s.track]} size={22} />
          {!vertical && <kbd>{s.key}</kbd>}
          {!!s.badge && <span className="hud-badge">{s.badge > 99 ? '99+' : s.badge}</span>}
        </button>
      ))}
      {children}
    </nav>
  )
}

export function MenuButton({ icon, label, k, onClick, badge }: { icon: IconName; label: string; k?: string; onClick: () => void; badge?: string }) {
  return (
    <button className="hud-slot sm" onClick={onClick} aria-label={k ? `${label} (${k})` : label} title={k ? `${label} · tecla ${k}` : label}>
      <Icon n={icon} size={19} />{k && <kbd>{k}</kbd>}{badge && <span className="hud-badge">{badge}</span>}
    </button>
  )
}

/** Janela de jogo (caderno aberto sobre a cena). */
export function GameWindow({ title, icon, sub, onClose, wide, children, actions }: { title: ReactNode; icon: IconName; sub?: ReactNode; onClose: () => void; wide?: boolean; children: ReactNode; actions?: ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null)
  useEffect(() => { ref.current?.focus() }, [])
  return (
    <div className="hud-scrim" onPointerDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className={'hud-win ' + (wide ? 'wide' : '')}>
        <header className="hud-win-h">
          <span className="hud-win-ic"><Icon n={icon} size={20} /></span>
          <span className="min-w-0"><b className="display text-[19px] leading-tight block truncate">{title}</b>{sub && <span className="text-[12.5px] text-muted block truncate">{sub}</span>}</span>
          <span className="ml-auto flex gap-1.5 items-center">{actions}<button className="btn sm ghost" onClick={onClose} aria-label="Fechar (Esc)"><Icon n="close" size={16} /></button></span>
        </header>
        <div className="hud-win-b">{children}</div>
      </div>
    </div>
  )
}

/** Ficha: Base Lv, Job Lv, stats 1–99 e equipamento. */
export function SheetWin({ d, onClose, onSkills }: { d: HudData; onClose: () => void; onSkills: () => void }) {
  const s = d.sheet
  return (
    <GameWindow title="Ficha" icon="person" sub={`${d.cls} · Base Lv ${s.base.level} · Job Lv ${s.job}/${JOB_MAX}`} onClose={onClose}
      actions={<button className="btn sm ghost" onClick={onSkills}>Skills (K)</button>}>
      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="panel !p-3"><div className="kicker">Base Lv</div><div className="display text-[28px]">{s.base.level}</div>
          <div className="h-1.5 rounded-full bg-c0 overflow-hidden mt-1"><i className="block h-full rounded-full bg-ink" style={{ width: `${s.base.frac * 100}%` }} /></div>
          <p className="text-[12px] text-muted mt-1">{s.base.need === null ? 'Nível máximo.' : `${fmt(s.base.xp)} XP · faltam ${s.base.need}`}</p></div>
        <div className="panel !p-3"><div className="kicker">Semana</div><div className="display text-[28px]">{d.week.credited}<span className="text-muted text-[15px]">/{d.week.goal} dias</span></div>
          <p className="text-[12px] text-muted mt-1">Só evidência sobe nível: 1ª tentativa, pesada pela dificuldade.</p></div>
      </div>
      <div className="grid grid-cols-2 max-[480px]:grid-cols-1 gap-2 mb-4">
        {s.stats.map(x => (
          <div key={x.id} className="rounded-lg border border-line p-2.5 text-sm">
            <div className="flex justify-between items-baseline"><b className="font-semibold">{x.name} <span className="text-muted text-[11.5px]">{x.id}</span></b><span className="num text-[18px]">{x.level}</span></div>
            <div className="h-1.5 rounded-full bg-c0 overflow-hidden mt-1"><i className="block h-full rounded-full bg-ink" style={{ width: `${x.frac * 100}%` }} /></div>
            <p className="text-[11.5px] text-muted mt-1">{x.rule}.{x.next !== null ? ` Faltam ${x.next}.` : ''}</p>
          </div>
        ))}
      </div>
      <div className="kicker mb-2">Equipamento</div>
      <ul className="grid grid-cols-2 max-[480px]:grid-cols-1 gap-2">
        {d.gear.map(g => (
          <li key={g.track} className={'rounded-lg border p-2.5 text-sm flex gap-2.5 items-start ' + (g.tier === 3 ? 'border-ink' : 'border-line')}>
            <span className="hud-gear" data-tier={g.tier}><Icon n={TRACK_ICON[g.track]} size={18} /></span>
            <span><b className="font-semibold">{g.name}</b>{g.rusty && <span className="text-red"> · enferrujado</span>}<span className="block text-[11.5px] text-muted">{TRACK_PT[g.track]} · {g.rarity}{g.next ? ` · faltam ${g.next.need} territ.` : ''}</span></span>
          </li>
        ))}
      </ul>
    </GameWindow>
  )
}

/** Skills: árvore por classe, com o que falta para abrir cada uma. */
export function SkillsWin({ d, onClose, onTrain }: { d: HudData; onClose: () => void; onTrain: (t: Track) => void }) {
  const [tab, setTab] = useState<Track>(d.focus || 'vocab')
  const tree: Skill[] = d.sheet.tree[tab]
  return (
    <GameWindow title="Skills" icon="star" sub={`Job Lv ${d.sheet.job}/${JOB_MAX} · skill só abre com a evidência pedida`} onClose={onClose}>
      <div className="flex flex-wrap gap-1.5 mb-3" role="tablist" aria-label="Classes">
        {TRACKS.map(t => <button key={t} role="tab" aria-selected={tab === t} className={'btn sm ' + (tab === t ? '' : 'ghost')} onClick={() => setTab(t)}><Icon n={TRACK_ICON[t]} size={16} />{CLASS_PT[t]}{d.focus === t ? ' ●' : ''}</button>)}
      </div>
      <ol className="hud-tree">
        {tree.map(k => (
          <li key={k.id} data-state={k.state}>
            <span className="hud-skill" data-state={k.state}>{k.state === 'locked' ? <Icon n="lock" size={18} /> : <b className="num">{k.level}</b>}</span>
            <div className="min-w-0">
              <div className="flex justify-between gap-2 flex-wrap"><b className="font-semibold">{k.name} <span className="text-muted font-normal text-[12.5px]">· tier {k.tier} · {k.kind}</span></b><span className="num text-sm">{k.level}/{k.max}</span></div>
              <p className="text-[12.5px] mt-0.5">{k.effect}</p>
              {k.state === 'locked' && <p className="text-[12px] text-muted mt-0.5">Precisa de: {[k.after ? `${k.after} aberta` : '', ...k.reqs.map(r => `${r.label} ${r.have}/${r.need}${r.ok ? ' ✓' : ''}`)].filter(Boolean).join(' · ')}</p>}
            </div>
          </li>
        ))}
      </ol>
      <button className="btn sm y mt-3" onClick={() => onTrain(tab)}><Icon n={TRACK_ICON[tab]} size={16} />Treinar {TRACK_PT[tab]}</button>
    </GameWindow>
  )
}

/** Fera da semana em janela. */
export function BeastWin({ d, onClose, onTrain }: { d: HudData; onClose: () => void; onTrain: (t: Track) => void }) {
  const v = d.beast
  return (
    <GameWindow title={v.def.name} icon="swords" sub={`Fraca contra ${TRACK_PT[v.def.weak]}${v.defeated ? ' · derrubada' : ''}`} onClose={onClose}>
      <p className="text-[13.5px] text-muted mb-3">{v.def.lore}</p>
      <div className="flex justify-between text-sm mb-1"><span>HP</span><span className="num">{fmt(v.left)} / {fmt(v.hp)}</span></div>
      <div className="h-3 rounded-full bg-c0 overflow-hidden"><i className="block h-full rounded-full" style={{ width: `${v.hp ? v.left / v.hp * 100 : 0}%`, background: v.defeated ? 'var(--ok)' : 'var(--red)' }} /></div>
      <p className="text-[12.5px] text-muted mt-2">{v.defeated ? 'Você bateu o seu próprio ritmo nesta semana.' : v.pace >= 0 ? `À frente do seu ritmo em ${fmt(v.pace)}.` : `Atrás do seu ritmo em ${fmt(-v.pace)}.`} O dano é o XP de maestria que você já ganhou.</p>
      {v.log.length > 0 && <ul className="grid gap-1 mt-3 text-sm">{v.log.map(l => <li key={l.label} className="flex justify-between gap-3"><span>{l.label}</span><span className="num">−{fmt(l.dmg)}</span></li>)}</ul>}
      {!v.defeated && <button className="btn sm y mt-4" onClick={() => onTrain(v.def.weak)}><Icon n={TRACK_ICON[v.def.weak]} size={16} />Atacar com {TRACK_PT[v.def.weak]}</button>}
    </GameWindow>
  )
}

/** Mapa grande: a cidade inteira, toque num lugar para andar até lá. */
export function MapWin({ world, title, marks, pose, accent, onClose, onGo }: { world: World; title: string; marks: Mark[]; pose: Pose | null; accent: string; onClose: () => void; onGo: (x: number, z: number, m: Mark | null) => void }) {
  const box = useRef<HTMLDivElement | null>(null)
  const [dim, setDim] = useState<[number, number]>([600, 420])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const f = () => setDim([el.clientWidth, el.clientHeight])
    f()
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(f) : null
    ro?.observe(el)
    return () => ro?.disconnect()
  }, [])
  const r = bounds(world, marks), F = fit(r, dim[0], dim[1])
  const tap = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    const b = e.currentTarget.getBoundingClientRect()
    const [x, z] = F.from(e.clientX - b.left, e.clientY - b.top)
    onGo(x, z, pickMark(marks, x, z, 2.5))
  }
  const me = pose ? F.to(pose.x, pose.z) : null
  return (
    <GameWindow title={title} icon="map" sub="Toque num lugar para andar até lá" onClose={onClose} wide>
      <div ref={box} className="hud-map" onPointerUp={tap} style={{ ['--acc' as string]: accent }}>
        {(() => { const [x, y] = F.to(world.spawn.x - 13, world.spawn.z - 11); return <i className="hud-map-plaza" style={{ left: x, top: y, width: 26 * F.s, height: 22 * F.s }} /> })()}
        {lots(world).map((l, i) => { const [x, y] = F.to(l.x0, l.z0); return <i key={i} className="hud-map-lot" data-st={!!l.station} style={{ left: x, top: y, width: (l.x1 - l.x0) * F.s, height: (l.z1 - l.z0) * F.s }} /> })}
        {placeLabels(marks.map(m => ({ m, at: F.to(m.x, m.z) }))).map(({ m, at: [x, y], show }) => (
          <button key={m.kind + m.id} className="hud-map-mark" data-kind={m.kind} data-state={m.state} data-quest={!!m.quest} style={{ left: x, top: y, zIndex: show ? 2 : 1 }} onClick={() => onGo(m.x, m.z, m)} title={`${m.name} · ${m.label}`} aria-label={`${m.name} · ${m.label}`}>
            <Icon n={markIcon(m)} size={14} />{show && <span>{m.name}</span>}
          </button>
        ))}
        {me && pose && <i className="hud-map-me" style={{ left: me[0], top: me[1], transform: `translate(-50%,-50%) rotate(${screenAngle(pose.yaw)}rad)` }} aria-label="Você" />}
      </div>
      <p className="flex gap-4 flex-wrap text-[12px] text-muted mt-2">
        <span className="flex gap-1 items-center"><span className="hud-key-dot" data-k="todo" />desafio aberto</span>
        <span className="flex gap-1 items-center"><span className="hud-key-dot" data-k="mission" />missão</span>
        <span className="flex gap-1 items-center"><span className="hud-key-dot" data-k="done" />feito</span>
        <span className="flex gap-1 items-center"><span className="hud-key-dot" data-k="idle" />prédio</span>
      </p>
    </GameWindow>
  )
}

/** Rótulos do mapa sem sobreposição: prédios primeiro, depois desafios; quem não cabe fica só com o ícone (nome no toque). */
function placeLabels(input: { m: Mark; at: [number, number] }[]) {
  let list = input
  const pri = (m: Mark) => (m.kind === 'station' ? 0 : m.state === 'todo' ? 1 : 2)
  // marcas que caem uma em cima da outra se afastam até dar para tocar em cada uma (24 px)
  list = list.map(it => ({ ...it, at: [it.at[0], it.at[1]] as [number, number] }))
  for (let k = 0; k < 12; k++) for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i].at, b = list[j].at, dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy)
    if (d >= 24) continue
    const ux = d ? dx / d : 1, uy = d ? dy / d : 0, push = (24 - d) / 2
    a[0] -= ux * push; a[1] -= uy * push; b[0] += ux * push; b[1] += uy * push
  }
  type Box = [number, number, number, number]
  const hit = (a: Box, b: Box) => a[0] < b[2] + 3 && a[2] > b[0] - 3 && a[1] < b[3] + 2 && a[3] > b[1] - 2
  // o ícone de cada marca nunca fica coberto pelo rótulo de outra
  const icons = list.map(it => ({ m: it.m, b: [it.at[0] - 11, it.at[1] - 11, it.at[0] + 11, it.at[1] + 11] as Box }))
  const boxes: Box[] = []
  const shown = new Set<Mark>()
  for (const it of [...list].sort((a, b) => pri(a.m) - pri(b.m))) {
    const w = 26 + it.m.name.length * 6.6, h = 22, [x, y] = it.at
    const bx: Box = [x - w / 2, y - h / 2, x + w / 2, y + h / 2]
    if (boxes.some(b => hit(bx, b)) || icons.some(i => i.m !== it.m && hit(bx, i.b))) continue
    boxes.push(bx); shown.add(it.m)
  }
  return list.map(it => ({ ...it, show: shown.has(it.m) }))
}

/** Diário: tudo que dá para fazer agora, com um botão para ir até lá. */
export function JournalWin({ d, marks, onClose, onQuest, onMark }: { d: HudData; marks: Mark[]; onClose: () => void; onQuest: (q: QuestCheck) => void; onMark: (m: Mark) => void }) {
  const qs = d.quests || []
  return (
    <GameWindow title="Diário de missões" icon="scroll" sub="Nada aqui paga XP: o XP nasce da evidência na atividade" onClose={onClose}>
      <div className="kicker mb-2">Missões do dia</div>
      {qs.length === 0 ? <p className="text-sm text-muted mb-4">Sem missões do dia ainda.</p> : (
        <ul className="grid gap-2 mb-5">{qs.map((q, i) => (
          <li key={i} className={'rounded-lg border p-2.5 text-sm ' + (q.done ? 'border-ok' : 'border-line')}>
            <div className="flex justify-between gap-2"><b className="font-semibold">{q.done ? '✓ ' : ''}{q.label}</b><span className="num text-muted flex-none">{Math.min(q.have, q.need)}/{q.need}</span></div>
            <p className="text-[12.5px] text-muted mt-0.5">{q.why}</p>
            {!q.done && <button className="btn sm ghost mt-2" onClick={() => onQuest(q)}>Fazer agora</button>}
          </li>
        ))}</ul>
      )}
      <div className="kicker mb-2">Na cidade</div>
      <ul className="grid gap-1.5">{marks.filter(m => m.kind !== 'station' || m.state === 'todo').map(m => (
        <li key={m.kind + m.id} className="flex justify-between gap-3 items-center text-sm">
          <span className="flex gap-2 items-center min-w-0"><span className="hud-key-dot" data-k={m.kind === 'mission' ? 'mission' : m.state} /><span className="truncate"><b className="font-semibold">{m.name}</b> <span className="text-muted">· {m.label}</span></span></span>
          <button className="btn sm ghost flex-none" onClick={() => onMark(m)}>Ir</button>
        </li>
      ))}</ul>
    </GameWindow>
  )
}

/** Transição de porta: escurece e mostra a placa antes de abrir o interior. */
export function DoorFade({ name, sub }: { name: string; sub: string }) {
  return <div className="hud-door" role="status"><b className="display text-[28px]">{name}</b><span className="text-[13px] opacity-80">{sub}</span></div>
}
