// W21 (D-85): o motor do mundo 3D. three.js puro (sem react-three-fiber, para o Artifact continuar um arquivo só e leve).
// Terceira pessoa: andar e correr relativos à câmera, rolar, girar a câmera arrastando, aproximar com a roda ou pinça,
// tocar no chão para ir até lá. A cena pausa fora da tela e a qualidade cai sozinha se o celular não der conta.
import * as THREE from 'three'
import { colliders, resolve, nearest, doorOf, type World, type Placed, type Near } from '../../lib/world/worlds'
import type { Station } from '../../lib/game/city'
import { building, prop, person, play, label, type Rig } from './build'
import { cobble, grass } from './textures'

export interface EngineOpts {
  canvas: HTMLCanvasElement
  world: World
  stations: Station[]
  placed: Placed[]
  avatar: 'adventurer' | 'hooded' | 'worker'
  accent: string
  base?: string
  beastAlive: boolean
  onNear: (n: Near | null) => void
  onInteract: (n: Near) => void
  onReady?: (info: { kit: boolean; ms: number }) => void
}

export interface Engine {
  /** Vetor do joystick (-1..1, y para cima = frente). */
  stick(x: number, y: number): void
  roll(): void
  turn(dYaw: number): void
  interact(): void
  setNpcs(placed: Placed[], stations: Station[]): void
  setQuality(q: 'alta' | 'leve'): void
  quality(): 'alta' | 'leve'
  dispose(): void
}

const tmpV = new THREE.Vector3()

export async function createEngine(o: EngineOpts): Promise<Engine> {
  const t0 = performance.now()
  const base = o.base || ''
  const w = o.world
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  let q: 'alta' | 'leve' = coarse && (navigator.hardwareConcurrency || 4) <= 4 ? 'leve' : 'alta'

  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: !coarse, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  renderer.shadowMap.type = THREE.PCFShadowMap
  const applyQ = () => {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q === 'alta' ? 1.75 : 1))
    renderer.shadowMap.enabled = q === 'alta'
    sun.castShadow = q === 'alta'
    scene.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh && m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(mt => { mt.needsUpdate = true }) })
  }

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(w.sky)
  scene.fog = new THREE.Fog(w.fog, 38, 90)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200)

  const hemi = new THREE.HemisphereLight('#fdf6e8', '#7a705c', 1.7)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#fff1d6', 2.4)
  sun.position.set(-18, 30, 14)
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 28, bottom: -28, near: 1, far: 80 })
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.03
  scene.add(sun)

  // chão: grama nas bordas, praça de paralelepípedo no meio
  const g0 = new THREE.Mesh(new THREE.PlaneGeometry(w.W + 60, w.D + 60), new THREE.MeshStandardMaterial({ map: grass(w.ground), roughness: 1 }))
  g0.rotation.x = -Math.PI / 2; g0.receiveShadow = true; scene.add(g0)
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(w.W - 2, w.D - 6), new THREE.MeshStandardMaterial({ map: cobble(w.plaza), roughness: 0.95 }))
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.01; plaza.receiveShadow = true; scene.add(plaza)
  const ground = [g0, plaza]

  // prédios e objetos
  w.buildings.forEach((b, i) => scene.add(building(b, o.accent, i + 1)))
  const mixers: THREE.AnimationMixer[] = []
  let beastObj: THREE.Object3D | null = null
  const props = await Promise.all(w.props.map(p => prop(p, base, p.kind === 'arena' && o.beastAlive ? (b) => {
    beastObj = b
    const clips = (b.userData.clips || []) as THREE.AnimationClip[]
    const c = clips.find(x => /Flying_Idle/.test(x.name)) || clips[0]
    if (c) { const m = new THREE.AnimationMixer(b.userData.root || b); m.clipAction(c).play(); mixers.push(m) }
  } : undefined)))
  props.forEach(x => scene.add(x))

  const col = colliders(w)
  // para a câmera não entrar em prédio nem ficar dentro de copa de árvore
  const tall = w.buildings.map((b, i) => ({ ...col.boxes[i], h: b.floors * (b.style === 'klinik' || b.style === 'glass' ? 3.4 : 3.1) + (b.style === 'fachwerk' || b.style === 'plain' ? b.d * 0.55 : 0.4) }))
  const fadeable = props.map((x, i) => ({ o: x, p: w.props[i] })).filter(x => ['tree', 'pine', 'lamp', 'litfass'].includes(x.p.kind))

  // jogador
  const me = await person({ model: o.avatar }, base)
  scene.add(me.root)
  const P = { x: w.spawn.x, z: w.spawn.z, yaw: Math.PI, vx: 0, vz: 0, roll: 0, target: null as null | { x: number; z: number; then?: Near } }
  me.root.position.set(P.x, 0, P.z)

  // moradores
  type NpcRig = { rig: Rig; x: number; z: number; yaw: number; id: string; kind: 'npc' | 'mission'; mark: THREE.Sprite | null; name: THREE.Sprite; greeted: boolean }
  let npcs: NpcRig[] = []
  const marks: THREE.Object3D[] = []
  let stationsNow = o.stations
  async function buildNpcs(placed: Placed[], stations: Station[]) {
    stationsNow = stations
    for (const n of npcs) scene.remove(n.rig.root)
    for (const m of marks) scene.remove(m)
    marks.length = 0
    const list: NpcRig[] = []
    const mk = async (look: Placed['look'], x: number, z: number, id: string, kind: 'npc' | 'mission', name: string, mark: string | null, markBg: string) => {
      const rig = await person(look, base)
      const yaw = Math.atan2(w.spawn.x - x, w.spawn.z - z)
      rig.root.position.set(x, 0, z); rig.root.rotation.y = yaw
      scene.add(rig.root)
      const nm = label(name, 0.3); nm.position.set(x, 2.35, z); nm.visible = false; scene.add(nm); marks.push(nm)
      let mk2: THREE.Sprite | null = null
      if (mark) { mk2 = label(mark, 0.5, markBg, '#111'); mk2.position.set(x, 2.75, z); scene.add(mk2); marks.push(mk2) }
      list.push({ rig, x, z, yaw, id, kind, mark: mk2, name: nm, greeted: false })
    }
    await Promise.all([
      ...placed.map(p => mk(p.look, p.x, p.z, p.npc.id, 'npc', p.name, p.npc.done ? '✓' : '!', p.npc.done ? '#86efac' : '#facc15')),
      ...w.missionNpcs.map(m => mk(m.look, m.x, m.z, m.mission, 'mission', m.name, '✦', '#7dd3fc')),
    ])
    // marcas de pendência nas portas
    for (const s of stations) {
      if (!s.badge) continue
      const b = w.buildings.find(x => x.station === s.id), p = w.props.find(x => x.station === s.id)
      const at = b ? doorOf(b) : p ? { x: p.x, z: p.z } : null
      if (!at) continue
      const sp = label(s.badge, 0.48, '#ef4444', '#fff'); sp.position.set(at.x, b ? 4.2 : 3.4, at.z); scene.add(sp); marks.push(sp)
    }
    npcs = list
  }
  await buildNpcs(o.placed, o.stations)
  let placedNow = o.placed

  // câmera em órbita atrás do jogador
  const C = { yaw: 0, pitch: 0.42, dist: coarse ? 7.5 : 8.5, tx: P.x, tz: P.z, arm: 1 }
  const keys = new Set<string>()
  const stickV = { x: 0, y: 0 }

  // ---------------------------------------------------------------- entrada
  const inView = () => { const r = o.canvas.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight }
  const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable) }
  const onKey = (e: KeyboardEvent) => {
    if (typing(e.target) || !inView()) return
    const k = e.key.toLowerCase()
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); P.target = null }
    else if (k === ' ' && !(e.target as HTMLElement)?.closest?.('button, a, summary')) { e.preventDefault(); api.roll() }
    else if (k === 'q') C.yaw += Math.PI / 4
    else if (k === 'e' && !e.repeat) C.yaw -= Math.PI / 4
    else if ((k === 'enter' || k === 'f') && !(e.target as HTMLElement)?.closest?.('button, a, summary, details')) { if (near) { e.preventDefault(); o.onInteract(near) } }
  }
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase())
  addEventListener('keydown', onKey); addEventListener('keyup', onKeyUp)
  const onBlur = () => keys.clear()
  addEventListener('blur', onBlur)

  const ptrs = new Map<number, { x: number; y: number; sx: number; sy: number; t: number }>()
  let pinch = 0
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2()
  const down = (e: PointerEvent) => {
    o.canvas.setPointerCapture(e.pointerId)
    ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() })
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y) }
  }
  const move = (e: PointerEvent) => {
    const p = ptrs.get(e.pointerId)
    if (!p) return
    const dx = e.clientX - p.x, dy = e.clientY - p.y
    p.x = e.clientX; p.y = e.clientY
    if (ptrs.size === 2) {
      const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y)
      if (pinch) C.dist = Math.max(5, Math.min(18, C.dist * pinch / d))
      pinch = d
      return
    }
    C.yaw -= dx * 0.006
    C.pitch = Math.max(0.18, Math.min(1.25, C.pitch + dy * 0.004))
  }
  const up = (e: PointerEvent) => {
    const p = ptrs.get(e.pointerId)
    ptrs.delete(e.pointerId)
    if (ptrs.size < 2) pinch = 0
    if (!p || Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8 || performance.now() - p.t > 450) return
    // toque curto: andar até o ponto, ou até o morador/porta tocado
    const r = o.canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hitN = npcs.map(n => ({ n, d: ray.ray.distanceToPoint(tmpV.set(n.x, 1, n.z)) })).filter(x => x.d < 0.9).sort((a, b) => a.d - b.d)[0]
    if (hitN) {
      const a = Math.atan2(P.x - hitN.n.x, P.z - hitN.n.z)
      P.target = { x: hitN.n.x + Math.sin(a) * 1.3, z: hitN.n.z + Math.cos(a) * 1.3, then: { kind: hitN.n.kind, id: hitN.n.id, d: 0 } }
      return
    }
    const hit = ray.intersectObjects(ground, false)[0]
    if (hit) {
      const [x, z] = resolve(w, col, hit.point.x, hit.point.z)
      P.target = { x, z }
    }
  }
  const wheel = (e: WheelEvent) => { if (!e.ctrlKey) { e.preventDefault(); C.dist = Math.max(5, Math.min(18, C.dist * (1 + Math.sign(e.deltaY) * 0.08))) } }
  o.canvas.addEventListener('pointerdown', down)
  o.canvas.addEventListener('pointermove', move)
  o.canvas.addEventListener('pointerup', up)
  o.canvas.addEventListener('pointercancel', up)
  o.canvas.addEventListener('wheel', wheel, { passive: false })

  // ---------------------------------------------------------------- laço
  let near: Near | null = null, nearKey = ''
  let raf = 0, last = performance.now(), visible = true, alive = true
  const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(es => { visible = es.some(x => x.isIntersecting); if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) } }) : null
  io?.observe(o.canvas)
  let slow = 0, samples = 0

  function size() {
    const cw = o.canvas.clientWidth || 720, ch = o.canvas.clientHeight || 420
    const c = renderer.domElement
    const pr = renderer.getPixelRatio()
    if (c.width !== Math.round(cw * pr) || c.height !== Math.round(ch * pr)) { renderer.setSize(cw, ch, false); camera.aspect = cw / ch; camera.updateProjectionMatrix() }
  }

  function frame(now: number) {
    raf = 0
    if (!alive) return
    if (!visible || document.hidden) return
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000); last = now
    // qualidade automática: 3 s seguidos abaixo de ~30 fps derrubam sombra e resolução
    if (q === 'alta') { samples++; if (dt > 0.034) slow++; if (samples > 180) { if (slow > 120) { q = 'leve'; applyQ() } samples = slow = 0 } }
    size()

    // entrada → direção relativa à câmera
    let ix = 0, iz = 0
    if (keys.has('a') || keys.has('arrowleft')) ix -= 1
    if (keys.has('d') || keys.has('arrowright')) ix += 1
    if (keys.has('w') || keys.has('arrowup')) iz += 1
    if (keys.has('s') || keys.has('arrowdown')) iz -= 1
    ix += stickV.x; iz += stickV.y
    let mag = Math.min(1, Math.hypot(ix, iz))
    let dirX = 0, dirZ = 0
    if (mag > 0.08) {
      const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw) // frente da câmera no chão
      const rx = -fz, rz = fx
      dirX = fx * iz + rx * ix; dirZ = fz * iz + rz * ix
      const l = Math.hypot(dirX, dirZ) || 1; dirX /= l; dirZ /= l
      P.target = null
    } else if (P.target) {
      const dx = P.target.x - P.x, dz = P.target.z - P.z, d = Math.hypot(dx, dz)
      if (d < 0.25) { const then = P.target.then; P.target = null; if (then) o.onInteract(then) }
      else { dirX = dx / d; dirZ = dz / d; mag = d > 2.5 ? 1 : 0.5 }
    } else mag = 0
    const walkOnly = keys.has('shift') || (stickV.x || stickV.y ? mag < 0.6 : false)
    let speed = mag > 0.08 ? (walkOnly ? 2.0 : 5.2) : 0
    if (P.roll > 0) { P.roll -= dt; speed = 6.4; dirX = Math.sin(P.yaw); dirZ = Math.cos(P.yaw) }
    // aceleração suave
    const k = 1 - Math.exp(-dt * 12)
    P.vx += (dirX * speed - P.vx) * k; P.vz += (dirZ * speed - P.vz) * k
    const sp = Math.hypot(P.vx, P.vz)
    const [nx, nz] = resolve(w, col, P.x + P.vx * dt, P.z + P.vz * dt)
    if (P.target && Math.hypot(nx - P.x, nz - P.z) < sp * dt * 0.2 && sp > 1) P.target = null // preso
    P.x = nx; P.z = nz
    if (sp > 0.3 && P.roll <= 0) {
      const want = Math.atan2(P.vx, P.vz)
      let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      P.yaw += d * (1 - Math.exp(-dt * 14))
    }
    me.root.position.set(P.x, 0, P.z); me.root.rotation.y = P.yaw
    if (P.roll > 0) play(me, 'roll', 0.08, 1.25)
    else if (sp > 3.2) play(me, 'run', 0.18, Math.max(0.8, sp / 5.2))
    else if (sp > 0.35) play(me, 'walk', 0.2, Math.max(0.7, sp / 2.0))
    else play(me, 'idle', 0.25)
    if (me.fake) me.root.position.y = sp > 0.35 ? Math.abs(Math.sin(now / 110)) * 0.08 : 0

    // moradores: viram para você quando chega perto e acenam uma vez
    for (const n of npcs) {
      const d = Math.hypot(n.x - P.x, n.z - P.z)
      const want = d < 5 ? Math.atan2(P.x - n.x, P.z - n.z) : n.yaw
      let dy = want - n.rig.root.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
      n.rig.root.rotation.y += dy * (1 - Math.exp(-dt * 5))
      if (d < 3.2 && !n.greeted) { n.greeted = true; if (play(n.rig, 'wave', 0.2)) setTimeout(() => n.rig.cur === 'wave' && play(n.rig, 'idle', 0.4), 1900) }
      if (d > 7) n.greeted = false
      n.name.visible = d < 7
      if (n.mark) n.mark.position.y = 2.75 + Math.sin(now / 350 + n.x) * 0.08
      n.rig.mixer?.update(dt)
    }
    if (beastObj) { beastObj.position.y = 0.9 + Math.sin(now / 600) * 0.25; beastObj.rotation.y += dt * 0.25 }
    me.mixer?.update(dt)
    for (const m of mixers) m.update(dt)

    // perto de algo?
    const nn = nearest(w, placedNow, stationsNow, P.x, P.z)
    const key = nn ? nn.kind + ':' + nn.id : ''
    if (key !== nearKey) { nearKey = key; near = nn; o.onNear(nn) }

    // câmera
    const ck = 1 - Math.exp(-dt * 8)
    C.tx += (P.x - C.tx) * ck; C.tz += (P.z - C.tz) * ck
    const h = Math.sin(C.pitch) * C.dist, r = Math.cos(C.pitch) * C.dist
    // encurta o braço da câmera se ele atravessar um prédio
    let t = 1
    for (let s2 = 0.12; s2 <= 1; s2 += 0.04) {
      const x = C.tx + Math.sin(C.yaw) * r * s2, z = C.tz + Math.cos(C.yaw) * r * s2, y = 1.4 + h * s2
      if (tall.some(b => x > b.x0 - 0.4 && x < b.x1 + 0.4 && z > b.z0 - 0.4 && z < b.z1 + 0.4 && y < b.h + 0.5)) { t = Math.max(0.2, s2 - 0.04); break }
    }
    C.arm += (t - C.arm) * (t < C.arm ? 1 : ck)
    camera.position.set(C.tx + Math.sin(C.yaw) * r * C.arm, 1.4 + h * C.arm, C.tz + Math.cos(C.yaw) * r * C.arm)
    // árvore ou poste entre a câmera e você some enquanto atrapalha
    for (const f of fadeable) {
      const ax = camera.position.x, az = camera.position.z, bx = P.x, bz = P.z
      const vx = bx - ax, vz = bz - az, l2 = vx * vx + vz * vz || 1
      const u = Math.max(0, Math.min(1, ((f.p.x - ax) * vx + (f.p.z - az) * vz) / l2))
      const d = Math.hypot(ax + vx * u - f.p.x, az + vz * u - f.p.z)
      f.o.visible = !(u < 0.9 && d < (f.p.kind === 'lamp' ? 0.6 : 1.8) * (f.p.scale || 1))
    }
    camera.lookAt(C.tx, 1.3, C.tz)
    sun.position.set(C.tx - 18, 30, C.tz + 14); sun.target.position.set(C.tx, 0, C.tz); sun.target.updateMatrixWorld()

    renderer.render(scene, camera)
  }

  applyQ()
  size()
  // gancho para o teste de navegador (só no vite dev)
  if (import.meta.env?.DEV) (o.canvas as HTMLCanvasElement & { __w3d?: unknown }).__w3d = { scene, me, P, C, THREE }
  renderer.compile(scene, camera)
  raf = requestAnimationFrame(frame)
  o.onReady?.({ kit: !me.fake, ms: Math.round(performance.now() - t0) })

  const api: Engine = {
    stick(x, y) { stickV.x = x; stickV.y = y; if (x || y) P.target = null },
    roll() { if (P.roll <= 0) { P.roll = 0.62; if (Math.hypot(P.vx, P.vz) < 0.5) { P.vx = Math.sin(P.yaw) * 3; P.vz = Math.cos(P.yaw) * 3 } } },
    turn(d) { C.yaw += d },
    interact() { if (near) o.onInteract(near) },
    setNpcs(placed, stations) { placedNow = placed; void buildNpcs(placed, stations) },
    setQuality(x) { q = x; applyQ() },
    quality: () => q,
    dispose() {
      alive = false
      cancelAnimationFrame(raf); io?.disconnect()
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp); removeEventListener('blur', onBlur)
      o.canvas.removeEventListener('pointerdown', down); o.canvas.removeEventListener('pointermove', move)
      o.canvas.removeEventListener('pointerup', up); o.canvas.removeEventListener('pointercancel', up); o.canvas.removeEventListener('wheel', wheel)
      scene.traverse(x => {
        const m = x as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
        for (const mt of mats) { for (const v of Object.values(mt)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose(); mt.dispose() }
      })
      renderer.dispose()
    },
  }
  return api
}

/** WebGL disponível? (sem ele, a Campanha volta para a cidade 2.5D). */
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}
