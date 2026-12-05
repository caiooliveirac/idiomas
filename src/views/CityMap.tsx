// W08 fatia 6 (UI): cidade do idioma em 2.5D (canvas isométrico) com prédios e NPCs 2D que entregam desafios.
// [INSPIRADO EM: mentor-residencia, src/components/HospitalHub.tsx: projeção isométrica com rotação Q/E, clique para
//  andar, WASD/setas, bonecos "billboard" e balão de fala] Código próprio, sem dependência. A lógica (prédios, NPCs,
//  desafios) fica em src/lib/game/city.ts; aqui só se desenha e se anda. Nada aqui paga XP.
import { useEffect, useRef, useState } from 'react'
import { go } from '../state'
import { cover } from '../lib/covers'
import { GRID_W, GRID_H, type Station, type Npc } from '../lib/game/city'
import { FAIR_ANCHORS, fairMapAnchors, fairResident, fairResidentName } from '../lib/world/fair'
import type { Gear } from '../lib/game/rpg'

const TW = 54, TH = 27, ZS = 26
type V2 = [number, number]

function rot2(x: number, y: number, r: number): V2 {
  const cx = x - GRID_W / 2, cy = y - GRID_H / 2
  return r === 1 ? [-cy, cx] : r === 2 ? [-cx, -cy] : r === 3 ? [cy, -cx] : [cx, cy]
}
function unrot2(rx: number, ry: number, r: number): V2 {
  const [cx, cy] = r === 1 ? [ry, -rx] : r === 2 ? [-rx, -ry] : r === 3 ? [-ry, rx] : [rx, ry]
  return [cx + GRID_W / 2, cy + GRID_H / 2]
}
const proj = (x: number, y: number, z: number, r: number, ox: number, oy: number): V2 => {
  const [rx, ry] = rot2(x, y, r)
  return [ox + (rx - ry) * TW / 2, oy + (rx + ry) * TH / 2 - z * ZS]
}
const unproj = (sx: number, sy: number, r: number, ox: number, oy: number): V2 => {
  const dx = (sx - ox) / (TW / 2), dy = (sy - oy) / (TH / 2)
  return unrot2((dx + dy) / 2, (dy - dx) / 2, r)
}
const depth = (x: number, y: number, r: number) => { const [rx, ry] = rot2(x, y, r); return rx + ry }

/** Cores do tema resolvidas (o CSS usa light-dark(), que o canvas não entende). */
function themeColors() {
  const el = document.createElement('i')
  el.style.display = 'none'; document.body.appendChild(el)
  const read = (v: string) => { el.style.color = `var(${v})`; return getComputedStyle(el).color }
  const c = { ink: read('--ink'), bg: read('--bg'), muted: read('--muted'), line: read('--line'), red: read('--red'), ok: read('--ok') }
  el.remove()
  return c
}
type Theme = ReturnType<typeof themeColors>

function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const f = (v: number) => Math.round(Math.min(255, Math.max(0, k >= 0 ? v + (255 - v) * k : v * (1 + k))))
  return `rgb(${f(r)},${f(g)},${f(b)})`
}

function prism(ctx: CanvasRenderingContext2D, x: number, y: number, z: number, w: number, d: number, h: number, top: string, left: string, right: string, stroke: string, r: number, ox: number, oy: number) {
  const cs: V2[] = [[x, y], [x + w, y], [x + w, y + d], [x, y + d]]
  const b = cs.map(([a, c]) => proj(a, c, z, r, ox, oy)), t = cs.map(([a, c]) => proj(a, c, z + h, r, ox, oy))
  let f = 0
  for (let i = 1; i < 4; i++) if (b[i][1] > b[f][1]) f = i
  const p = (f + 3) % 4, n = (f + 1) % 4
  const face = (pts: V2[], fill: string) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (const q of pts.slice(1)) ctx.lineTo(...q); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = stroke; ctx.lineWidth = 0.8; ctx.stroke() }
  face([b[p], b[f], t[f], t[p]], left)
  face([b[f], b[n], t[n], t[f]], right)
  face(t, top)
}

interface Look { shirt: string; hair: string; skin: string; facingLeft: boolean; phase: number; label?: string; mark?: string; aura?: string; gear?: { phones?: boolean; book?: boolean; quill?: boolean; mic?: boolean } }

function person(ctx: CanvasRenderingContext2D, sx: number, sy: number, o: Look, th: Theme) {
  const bob = Math.abs(Math.sin(o.phase)) * 3, sw = Math.sin(o.phase) * 3
  ctx.save(); ctx.translate(sx, sy)
  if (o.aura) { ctx.beginPath(); ctx.ellipse(0, 1, 17, 8.5, 0, 0, Math.PI * 2); ctx.strokeStyle = o.aura; ctx.lineWidth = 2; ctx.globalAlpha = 0.7; ctx.stroke(); ctx.globalAlpha = 1 }
  ctx.beginPath(); ctx.ellipse(0, 1, 10, 5, 0, 0, Math.PI * 2); ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fill()
  ctx.translate(0, -bob)
  ctx.fillStyle = '#2b2824'; ctx.beginPath(); ctx.ellipse(-4, -1 + sw * 0.4, 3.2, 2, 0, 0, Math.PI * 2); ctx.ellipse(4, -1 - sw * 0.4, 3.2, 2, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = o.shirt; ctx.strokeStyle = 'rgba(20,20,20,.45)'; ctx.lineWidth = 1.1
  ctx.beginPath(); ctx.roundRect(-8.5, -18, 17, 16, 5); ctx.fill(); ctx.stroke()
  if (o.gear?.book) { ctx.fillStyle = '#7a4b2a'; ctx.fillRect(o.facingLeft ? 5 : -11, -14, 6, 8); ctx.fillStyle = '#f1e7d0'; ctx.fillRect(o.facingLeft ? 6 : -10, -13, 4, 6) }
  if (o.gear?.quill) { ctx.strokeStyle = '#d9a514'; ctx.lineWidth = 1.6; ctx.beginPath(); const qx = o.facingLeft ? -9 : 9; ctx.moveTo(qx, -8); ctx.lineTo(qx + (o.facingLeft ? -4 : 4), -20); ctx.stroke() }
  ctx.fillStyle = o.skin; ctx.strokeStyle = 'rgba(20,20,20,.4)'; ctx.beginPath(); ctx.arc(0, -25, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.fillStyle = o.hair; ctx.beginPath(); ctx.arc(0, -27, 9.8, Math.PI, Math.PI * 2); ctx.fill()
  if (o.gear?.phones) { ctx.strokeStyle = '#222'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, -26, 11, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.fillStyle = '#222'; ctx.fillRect(-12, -27, 4, 6); ctx.fillRect(8, -27, 4, 6) }
  if (o.gear?.mic) { ctx.strokeStyle = '#555'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(o.facingLeft ? -8 : 8, -23); ctx.lineTo(o.facingLeft ? -4 : 4, -19); ctx.stroke() }
  const eo = o.facingLeft ? -1.5 : 1.5
  ctx.fillStyle = '#1b1a17'; ctx.beginPath(); ctx.arc(-3 + eo, -24.5, 1.3, 0, Math.PI * 2); ctx.arc(3 + eo, -24.5, 1.3, 0, Math.PI * 2); ctx.fill()
  if (o.mark) {
    ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'center'
    ctx.fillStyle = o.mark === '!' ? '#e3a008' : th.ok; ctx.fillText(o.mark, 0, -40 + Math.sin(o.phase * 0.5) * 1.5)
  }
  if (o.label) {
    ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'
    const w = ctx.measureText(o.label).width + 8
    ctx.fillStyle = 'rgba(27,26,23,.72)'; ctx.beginPath(); ctx.roundRect(-w / 2, 7, w, 14, 4); ctx.fill()
    ctx.fillStyle = '#fdfcf9'; ctx.fillText(o.label, 0, 17)
  }
  ctx.restore()
}

const SHIRTS = ['#3d6f8e', '#8e4b3d', '#4b7d4f', '#7a5a9c', '#9c7a2e', '#2e7f7a', '#a14a6b']
const HAIRS = ['#2b1d18', '#4a2c1d', '#1f1d1a', '#6b4a2a', '#8a8580', '#3c2e22', '#b07a3a']
const SKINS = ['#efd0b2', '#d8a882', '#a8744f', '#e5ba95', '#7a5236', '#f0c9a5', '#c4926a']

export interface CityProps {
  code: string; stations: Station[]; npcs: Npc[]; gear: Gear[]; baseLv: number; title: string
  fair?: { open: boolean; exposed: boolean; brandtMemory?: string; onOpen: (id: string) => void }
}

/** Rola até uma seção da página (`#id`) ou troca de aba. */
export function goTo(target: string) {
  if (target.startsWith('#')) { document.getElementById(target.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
  go(target)
}

const npcLabel = (npc: Npc) => fairResidentName(npc.id) || npc.role
function enterNpc(p: CityProps, npc: Npc) {
  if (p.fair && fairResident(npc.id) && npc.go === '#feira') p.fair.onOpen(npc.id)
  else goTo(npc.go)
}

export default function CityMap(props: CityProps) {
  const anchors = fairMapAnchors(props.fair ? props.code : '', props.npcs, props.fair?.brandtMemory)
  const p = { ...props, npcs: anchors.npcs, anchors }
  const cv = useRef<HTMLCanvasElement | null>(null)
  const [rot, setRot] = useState(0)
  const [nearSt, setNearSt] = useState<Station | null>(null)
  const [nearNpc, setNearNpc] = useState<Npc | null>(null)
  const [pad, setPad] = useState(false)
  const S = useRef({ px: 6, py: 3.9, tx: null as number | null, ty: null as number | null, left: false, phase: 0, keys: new Set<string>(), dp: [0, 0] as V2, rot: 0, st: '', npc: '', k: 1 })
  const data = useRef(p)
  useEffect(() => { data.current = p })
  useEffect(() => { S.current.rot = rot }, [rot])

  const blocked = (x: number, y: number) => x < 0.4 || y < 0.4 || x > GRID_W - 0.4 || y > GRID_H - 0.4 ||
    data.current.stations.some(s => x > s.x - 0.25 && x < s.x + s.w + 0.25 && y > s.y - 0.25 && y < s.y + s.d + 0.25)
  const distSt = (s: Station, x: number, y: number) => Math.hypot(Math.max(s.x - x, 0, x - (s.x + s.w)), Math.max(s.y - y, 0, y - (s.y + s.d)))

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (data.current.fair?.open) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      const c = cv.current
      if (!c) return
      const r = c.getBoundingClientRect()
      if (r.bottom < 0 || r.top > window.innerHeight) return       // só quando o mapa está na tela
      const k = e.key.toLowerCase()
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd'].includes(k)) { e.preventDefault(); S.current.keys.add(k); S.current.tx = S.current.ty = null }
      else if (k === 'q') setRot(x => (x + 3) % 4)
      else if (k === 'e') setRot(x => (x + 1) % 4)
      else if (k === 'enter' && !t?.closest('button, a, summary')) {
        const st = data.current.stations.find(s => s.id === S.current.st), np = data.current.npcs.find(n => n.id === S.current.npc)
        if (st) { e.preventDefault(); goTo(st.go) } else if (np) { e.preventDefault(); enterNpc(data.current, np) }
      }
    }
    const up = (e: KeyboardEvent) => { S.current.keys.delete(e.key.toLowerCase()) }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
  }, [])

  useEffect(() => {
    const c = cv.current, ctx = c?.getContext('2d')
    if (!c || !ctx) return
    let th = themeColors(), raf = 0, last = performance.now(), visible = true
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)')
    const onMq = () => { th = themeColors() }
    mq?.addEventListener?.('change', onMq)
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(es => { visible = es.some(x => x.isIntersecting) }) : null
    io?.observe(c)
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      if (!visible) { last = now; return }
      const dt = Math.min(0.05, (now - last) / 1000); last = now
      const st = S.current, r = st.rot, d = data.current
      const dpr = window.devicePixelRatio || 1, CW = c.clientWidth || 720, CH = c.clientHeight || 340
      if (c.width !== Math.round(CW * dpr) || c.height !== Math.round(CH * dpr)) { c.width = Math.round(CW * dpr); c.height = Math.round(CH * dpr) }
      // zoom: o piso (≈ 600 × 330 px lógicos) ocupa o quadro em qualquer largura
      const z = Math.max(0.55, Math.min(1.6, Math.min(CW / 600, CH / 330)))
      st.k = z
      ctx.setTransform(dpr * z, 0, 0, dpr * z, 0, 0)
      const W = CW / z, H = CH / z
      const ox = W / 2, oy = H * 0.5 - 8

      // movimento: teclas em direção de tela, convertidas para o piso
      let sx = 0, sy = 0
      if (d.fair?.open) { st.keys.clear(); st.dp = [0, 0]; st.tx = st.ty = null }
      const k = st.keys
      if (k.has('arrowleft') || k.has('a')) sx -= 1
      if (k.has('arrowright') || k.has('d')) sx += 1
      if (k.has('arrowup') || k.has('w')) sy -= 1
      if (k.has('arrowdown') || k.has('s')) sy += 1
      sx += st.dp[0]; sy += st.dp[1]
      let vx = 0, vy = 0
      if (sx || sy) {
        const [ax, ay] = unproj(ox + sx * 20, oy + sy * 10, r, ox, oy), [bx, by] = unproj(ox, oy, r, ox, oy)
        vx = ax - bx; vy = ay - by
      } else if (st.tx !== null && st.ty !== null) {
        vx = st.tx - st.px; vy = st.ty - st.py
        if (Math.hypot(vx, vy) < 0.08) { st.tx = st.ty = null; vx = vy = 0 }
      }
      const len = Math.hypot(vx, vy), moving = len > 0
      if (moving) {
        const sp = 3.4 * dt, nx = st.px + vx / len * sp, ny = st.py + vy / len * sp
        if (!blocked(nx, ny)) { st.px = nx; st.py = ny } else if (!blocked(nx, st.py)) st.px = nx; else if (!blocked(st.px, ny)) st.py = ny; else st.tx = st.ty = null
        const [a] = proj(st.px, st.py, 0, r, ox, oy), [b] = proj(st.px - vx, st.py - vy, 0, r, ox, oy)
        st.left = a < b
        st.phase += dt * 12
      } else st.phase *= 0.85

      const ns = d.stations.find(s => distSt(s, st.px, st.py) < 0.75) || null
      if ((ns?.id || '') !== st.st) { st.st = ns?.id || ''; setNearSt(ns) }
      const nn = ns ? null : !d.fair ? d.npcs.find(n => Math.hypot(n.x - st.px, n.y - st.py) < 1.1) || null : d.npcs.reduce<Npc | null>((best, n) => {
        const dist = Math.hypot(n.x - st.px, n.y - st.py)
        if (dist < 1.1 && (!best || dist < Math.hypot(best.x - st.px, best.y - st.py))) return n
        return best
      }, null)
      if ((nn?.id || '') !== st.npc) { st.npc = nn?.id || ''; setNearNpc(nn) }

      // desenho
      ctx.clearRect(0, 0, W, H)
      const cv0 = cover(d.code).light
      prism(ctx, 0, 0, -0.3, GRID_W, GRID_H, 0.3, shade(cv0, 0.86), shade(cv0, -0.15), shade(cv0, -0.3), th.line, r, ox, oy)
      ctx.strokeStyle = th.line; ctx.lineWidth = 0.5; ctx.globalAlpha = 0.6
      for (let i = 1; i < GRID_W; i++) { ctx.beginPath(); ctx.moveTo(...proj(i, 0, 0, r, ox, oy)); ctx.lineTo(...proj(i, GRID_H, 0, r, ox, oy)); ctx.stroke() }
      for (let j = 1; j < GRID_H; j++) { ctx.beginPath(); ctx.moveTo(...proj(0, j, 0, r, ox, oy)); ctx.lineTo(...proj(GRID_W, j, 0, r, ox, oy)); ctx.stroke() }
      ctx.globalAlpha = 1
      // rua em cruz
      const road = (x: number, y: number, w: number, h: number) => { const pts = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => proj(a, b, 0.01, r, ox, oy)); ctx.beginPath(); ctx.moveTo(...pts[0]); pts.slice(1).forEach(q => ctx.lineTo(...q)); ctx.closePath(); ctx.fillStyle = shade(cv0, 0.7); ctx.fill() }
      road(0.4, 3.3, GRID_W - 0.8, 1.4); road(5.3, 0.4, 1.4, GRID_H - 0.8)

      type Item = { z: number; draw: () => void }
      const items: Item[] = []
      for (const s of d.stations) {
        items.push({
          z: depth(s.x + s.w / 2, s.y + s.d / 2, r) + 0.5, draw: () => {
            const base = s.id === 'arena' ? '#8e2b2b' : cv0, on = st.st === s.id
            prism(ctx, s.x, s.y, 0, s.w, s.d, s.h, shade(base, on ? 0.35 : 0.15), shade(base, -0.2), shade(base, -0.38), 'rgba(20,20,20,.35)', r, ox, oy)
            prism(ctx, s.x + 0.15, s.y + 0.15, s.h, s.w - 0.3, s.d - 0.3, 0.25, shade(base, 0.5), shade(base, 0.05), shade(base, -0.1), 'rgba(20,20,20,.25)', r, ox, oy)
            const [lx, ly] = proj(s.x + s.w / 2, s.y + s.d / 2, s.h + 0.7, r, ox, oy)
            ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center'
            const txt = s.label + (s.badge ? `  ${s.badge}` : ''), w = ctx.measureText(txt).width + 12
            ctx.fillStyle = on ? th.ink : th.bg; ctx.strokeStyle = s.badge ? '#e3a008' : th.line; ctx.lineWidth = 1.2
            ctx.beginPath(); ctx.roundRect(lx - w / 2, ly - 12, w, 18, 5); ctx.fill(); ctx.stroke()
            ctx.fillStyle = on ? th.bg : th.ink; ctx.fillText(txt, lx, ly + 1)
          },
        })
      }
      for (const stall of d.anchors.stalls) {
        items.push({ z: depth(stall.x, stall.y, r), draw: () => {
          prism(ctx, stall.x - 0.32, stall.y - 0.145, 0, 0.64, 0.29, 0.235,
            '#785337', '#5c3e29', '#384f49', th.line, r, ox, oy)
          const exhibit = d.anchors.exhibit
          if (stall.id === FAIR_ANCHORS.brandtStall.id && exhibit) {
            const [vx, vy] = proj(exhibit.x, exhibit.y, exhibit.h, r, ox, oy)
            ctx.beginPath(); ctx.ellipse(vx, vy, 4, 3, 0, 0, Math.PI * 2)
            ctx.fillStyle = d.fair?.exposed ? '#b89455' : '#41605b'; ctx.fill()
            if (d.fair?.exposed) {
              ctx.strokeStyle = '#9b3a36'; ctx.beginPath(); ctx.moveTo(vx, vy - 3); ctx.lineTo(vx, vy + 3); ctx.stroke()
            }
          }
          const [lx, ly] = proj(stall.x, stall.y, 1.6, r, ox, oy)
          ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'
          ctx.fillStyle = th.ink; ctx.fillText(stall.name, lx, ly)
        } })
      }
      d.npcs.forEach((n, i) => {
        items.push({
          z: depth(n.x, n.y, r), draw: () => {
            const [nx, ny] = proj(n.x, n.y, 0, r, ox, oy)
            person(ctx, nx, ny, { shirt: SHIRTS[(n.tint + i) % SHIRTS.length], hair: HAIRS[(n.tint * 3 + i) % HAIRS.length], skin: SKINS[(n.tint * 5 + i) % SKINS.length], facingLeft: n.x > GRID_W / 2, phase: now / 400 + i, label: st.npc === n.id ? npcLabel(n) : undefined, mark: n.done ? '✓' : '!' }, th)
          },
        })
      })
      const g = (t: string) => d.gear.find(x => x.track === t)?.tier || 1
      const aura = d.baseLv >= 60 ? '#e3b552' : d.baseLv >= 30 ? '#b8c2cc' : d.baseLv >= 10 ? '#c28a4a' : undefined
      items.push({
        z: depth(st.px, st.py, r), draw: () => {
          const [x, y] = proj(st.px, st.py, 0, r, ox, oy)
          person(ctx, x, y, { shirt: cv0, hair: '#24201c', skin: '#e8c29e', facingLeft: st.left, phase: st.phase, label: `Você · Lv ${d.baseLv}`, aura, gear: { phones: g('ouvir') >= 2, book: g('ler') >= 2, quill: g('escrever') >= 2, mic: g('falar') >= 2 } }, th)
        },
      })
      items.sort((a, b) => a.z - b.z).forEach(it => it.draw())

      // balão do NPC
      const talk = d.npcs.find(n => n.id === st.npc)
      if (talk) {
        const [nx, ny] = proj(talk.x, talk.y, 2.2, r, ox, oy)
        ctx.font = '500 11px system-ui, sans-serif'; ctx.textAlign = 'center'
        const msg = talk.line.length > 70 ? talk.line.slice(0, 68) + '…' : talk.line
        const w = Math.min(W - 16, ctx.measureText(msg).width + 16), bx = Math.max(w / 2 + 8, Math.min(W - w / 2 - 8, nx))
        ctx.fillStyle = th.bg; ctx.strokeStyle = th.ink; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.roundRect(bx - w / 2, Math.max(6, ny - 20), w, 22, 6); ctx.fill(); ctx.stroke()
        ctx.fillStyle = th.ink; ctx.fillText(msg, bx, Math.max(21, ny - 5))
      }
    }
    raf = requestAnimationFrame(frame)
    return () => { cancelAnimationFrame(raf); io?.disconnect(); mq?.removeEventListener?.('change', onMq) }
  }, [])

  function tap(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = cv.current
    if (!c) return
    const r = c.getBoundingClientRect(), z = S.current.k, ox = r.width / z / 2, oy = r.height / z * 0.5 - 8
    const [wx, wy] = unproj((e.clientX - r.left) / z, (e.clientY - r.top) / z, S.current.rot, ox, oy)
    // tocar num prédio leva até a porta (o ponto livre mais próximo)
    const s = p.stations.find(q => wx >= q.x && wx <= q.x + q.w && wy >= q.y && wy <= q.y + q.d)
    let tx = wx, ty = wy
    if (s) { const cands: V2[] = [[s.x + s.w / 2, s.y + s.d + 0.5], [s.x + s.w / 2, s.y - 0.5], [s.x - 0.5, s.y + s.d / 2], [s.x + s.w + 0.5, s.y + s.d / 2]]; [tx, ty] = cands.filter(([a, b]) => !blocked(a, b)).sort((a, b) => Math.hypot(a[0] - S.current.px, a[1] - S.current.py) - Math.hypot(b[0] - S.current.px, b[1] - S.current.py))[0] || [wx, wy] }
    S.current.tx = Math.max(0.5, Math.min(GRID_W - 0.5, tx)); S.current.ty = Math.max(0.5, Math.min(GRID_H - 0.5, ty))
  }
  const currentNpc = nearNpc && (p.npcs.find(n => n.id === nearNpc.id) || nearNpc)
  const dp = (x: number, y: number) => { S.current.dp = [x, y]; if (x || y) S.current.tx = S.current.ty = null }
  const padBtn = (x: number, y: number, l: string, aria: string) => <button type="button" className="btn sm ghost" style={{ minHeight: 36, padding: 0, width: 38 }} aria-label={aria} onPointerDown={() => dp(x, y)} onPointerUp={() => dp(0, 0)} onPointerLeave={() => dp(0, 0)}>{l}</button>

  return (
    <section className="mb-10">
      <div className="flex justify-between items-baseline gap-3 flex-wrap mb-2">
        <h2 className="display text-[22px]">{p.title}</h2>
        <div className="flex gap-1.5">
          <button className="btn sm ghost" onClick={() => setRot(x => (x + 3) % 4)} title="Girar (Q)" aria-label="Girar o mapa para a esquerda">↺</button>
          <button className="btn sm ghost" onClick={() => setRot(x => (x + 1) % 4)} title="Girar (E)" aria-label="Girar o mapa para a direita">↻</button>
          <button className="btn sm ghost" aria-pressed={pad} onClick={() => setPad(v => !v)}>Controle</button>
        </div>
      </div>
      <div className="relative rounded-lg border border-line overflow-hidden">
        <canvas ref={cv} onPointerDown={tap} className="block w-full touch-none cursor-pointer" style={{ height: 'clamp(260px, 52vw, 420px)' }} role="img" aria-label="Cidade do idioma: toque no piso ou use as setas para andar até um prédio ou um morador" />
        {pad && (
          <div className="absolute right-2 bottom-2 grid grid-cols-3 gap-1 p-1.5 rounded-lg" style={{ background: 'color-mix(in oklab, var(--bg) 88%, transparent)' }}>
            <span />{padBtn(0, -1, '▲', 'Andar para cima')}<span />
            {padBtn(-1, 0, '◀', 'Andar para a esquerda')}{padBtn(0, 1, '▼', 'Andar para baixo')}{padBtn(1, 0, '▶', 'Andar para a direita')}
          </div>
        )}
      </div>
      <div className="mt-2 min-h-[44px] flex items-center justify-between gap-3 flex-wrap text-sm">
        {nearSt ? (<><span><b className="font-semibold">{nearSt.label}</b> <span className="text-muted">· {nearSt.sub}</span></span><button className="btn sm" onClick={() => goTo(nearSt.go)}>Entrar (Enter)</button></>)
          : currentNpc ? (<><span className="max-w-[60ch]"><b className="font-semibold">{npcLabel(currentNpc)}:</b> {currentNpc.line}</span>{!currentNpc.done && <button className="btn sm" onClick={() => enterNpc(p, currentNpc)}>{fairResident(currentNpc.id) ? 'Visitar a feira (Enter)' : 'Aceitar (Enter)'}</button>}</>)
            : <span className="text-muted">Toque no piso ou use as setas / WASD para andar. Q e E giram o mapa. Moradores com ! têm um desafio para você.</span>}
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer text-muted">Lista de prédios e desafios</summary>
        <ul className="grid gap-1.5 mt-2">
          {p.stations.map(s => <li key={s.id} className="flex justify-between gap-3"><span><b className="font-semibold">{s.label}</b> <span className="text-muted">· {s.sub}</span></span><button className="btn sm ghost" onClick={() => goTo(s.go)}>Ir</button></li>)}
          {p.npcs.map(n => <li key={n.id} className="flex justify-between gap-3"><span><b className="font-semibold">{n.done ? '✓ ' : '! '}{npcLabel(n)}:</b> <span className="text-muted">{n.line}</span></span>{!n.done && <button className="btn sm ghost flex-none" onClick={() => enterNpc(p, n)}>Ir</button>}</li>)}
        </ul>
      </details>
    </section>
  )
}
