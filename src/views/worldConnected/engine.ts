// W22 · Renderizador por sessão, movimento e câmera independentes da fábrica visual.
import * as THREE from 'three'
import { arrive, destinationForExit, locationPoint, notebookDestination, type LocationContext, type WorldLocation } from '../../lib/world/location'
import { initialRail, railDestination, railRoutes, reduceRail, type RailEvent } from '../../lib/world/travel/rail'
import { createNavigation } from '../../lib/world/navigation'
import { distance, heightAt, type Point, type RegionDef, type RegionExit } from '../../lib/world/region'
import { outsideExits } from '../../lib/world/regionValidation'
import { frameStep, inViewport, observeCanvas, occludesView } from '../world3d/viewport'
import { bindInput } from './input'
import { createStreaming, type Destination, type RegionFactory, type RegionVariant, type StreamState } from './streaming'

const SPEED = 4.8
const REACH = 2.6
const FADE_MS = 150
const DEFAULT_VIEW = { yaw: Math.PI / 4, pitch: 0.72, distance: 18, targetHeight: 1.25 }

type Quality = 'alta' | 'leve'
type Actor = Point & { y: number; yaw: number; speed: number }
export type Target = { kind: 'station' | 'resident' | 'door' | 'prop'; id: string; label: string; at: Point }
export type Interaction = { region: RegionDef; visit: number; target: Target }
type Pick = { kind: Target['kind'] | 'exit'; id: string; object: THREE.Object3D }

export interface RegionVisual {
  scene: THREE.Scene
  ground: THREE.Object3D[]
  picks: readonly Pick[]
  cameraBlocks: readonly THREE.Box3[]
  occluders?: readonly { object: THREE.Object3D; at: Point; radius: number }[]
  groundHeight?(x: number, z: number): number
  update(actor: Actor, marker: Point | null, dt: number): void
  render?(camera: THREE.PerspectiveCamera, quality: Quality, reduced: boolean): void
  dispose(): void
}

export type EngineState =
  | Extract<StreamState, { phase: 'fatal' }>
  | { phase: 'covering' | 'loading'; destination: RegionDef }
  | { phase: 'ready'; region: RegionDef; visit: number; retry?: Destination }

interface Options<Bytes> {
  antialias?: boolean
  canvas: HTMLCanvasElement
  regions: ReadonlyMap<string, RegionDef>
  locationContext: LocationContext
  initialLocation: WorldLocation
  onLocation(location: WorldLocation): void
  createFactory(renderer: THREE.WebGLRenderer): RegionFactory<Bytes, RegionVisual>
  variant?: (quality: Quality) => RegionVariant
  onState(state: EngineState): void
  onNear?(interaction: Interaction | null): void
  onInteract?(interaction: Interaction): void
  /** A apresentação e os alvos vivos compartilham a mesma projeção de história/rotina. */
  targetAvailable?(region: RegionDef, target: Target): boolean
  /** Portas especiais podem apresentar uma ação antes de autorizar a transição. */
  onDoor?(interaction: Interaction, exit: RegionExit): boolean
  canTravel?(from: RegionDef, to: Destination): boolean
  onPath?(available: boolean): void
  onQuality?(quality: Quality): void
  onSlow?(slow: boolean): void
  onMarkChange?(exitId: string | null): void
}

function cover(signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return }
    const abort = () => { clearTimeout(timer); reject(signal.reason) }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : FADE_MS)
    signal.addEventListener('abort', abort, { once: true })
  })
}

function targetsFor(region: RegionDef): Target[] {
  return [
    ...region.lots.flatMap(lot => lot.station && lot.door && !region.exits.some(e => e.kind === 'door' && e.lotId === lot.id) ? [{ kind: 'station' as const, id: lot.station, label: lot.sign || '', at: lot.door }] : []),
    ...region.props.flatMap(prop => prop.station && prop.access ? [{ kind: 'station' as const, id: prop.station, label: prop.sign || '', at: prop.access }] : []),
    ...region.props.flatMap(prop => !prop.station && prop.access ? [{ kind: 'prop' as const, id: prop.id, label: prop.sign || '', at: prop.access }] : []),
    ...region.exits.flatMap(exit => exit.kind === 'door' ? [{ kind: 'door' as const, id: exit.id, label: exit.sign || '', at: exit.at }] : []),
    ...region.residents.map(resident => ({ kind: 'resident' as const, id: resident.id, label: resident.name, at: resident.at })),
  ]
}

export function createConnectedEngine<Bytes>(options: Options<Bytes>) {
  const { canvas } = options
  const coarse = matchMedia('(pointer: coarse)').matches
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: options.antialias ?? true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.AgXToneMapping
  renderer.info.autoReset = false
  let factory: RegionFactory<Bytes, RegionVisual>
  try { factory = options.createFactory(renderer) }
  catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 125)
  const sphere = { ...DEFAULT_VIEW, arm: 1 }
  const actor: Actor = { x: 0, y: 0, z: 0, yaw: Math.PI, speed: 0 }
  const target3 = new THREE.Vector3(), direction = new THREE.Vector3(), hit3 = new THREE.Vector3()
  const raycaster = new THREE.Raycaster(), armRay = new THREE.Ray(), ndc = new THREE.Vector2()
  const mountPicks = new Map<THREE.Object3D, Pick>()
  let focus: Point = actor, safe: Point = actor
  let checkpoint = options.initialLocation
  let mounted = false, locationDirty = false, lastSave = 0
  let nav: ReturnType<typeof createNavigation> | null = null
  let targets: Target[] = []
  let route: Point[] = [], waypoint = 0, marker: Point | null = null, then: Target | null = null
  let near: Interaction | null = null, retry: Destination | undefined, visit = 0
  let locked = true, running = true, paused = !!checkpoint.rail?.trip
  let raf = 0, last = 0, sampleTime = 0, sampleFrames = 0
  let visible = inViewport(canvas)
  let quality: Quality = coarse ? 'leve' : 'alta'
  let reduced = false, slow = false
  let markedExitId: string | null = null
  let canvasWidth = 0, canvasHeight = 0, canvasInterior = false, drawnVisit = 0

  function setQuality(next: Quality) {
    quality = next
    sampleTime = sampleFrames = 0
    reduced = false
    if (slow) { slow = false; options.onSlow?.(false) }
    // celular no leve ainda desenha a 1,5x (a 1x numa tela 3x a imagem fica borrada); o alto vai a 2x
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, next === 'alta' ? 2 : coarse ? 1.5 : 1))
    options.onQuality?.(next)
  }

  function cancelPath() {
    route = []
    waypoint = 0
    marker = then = null
    if (markedExitId !== null) {
      markedExitId = null
      options.onMarkChange?.(null)
    }
    options.onPath?.(true)
  }

  function clearInteraction() {
    near = null
    options.onNear?.(null)
  }

  function emit(state: StreamState) {
    if (state.phase === 'fatal') { fail(state.error); return }
    if (state.phase === 'covering' || state.phase === 'loading') {
      locked = true
      input.reset()
      cancelPath()
      clearInteraction()
      if (state.phase === 'loading') {
        nav = null
        targets = []
        mountPicks.clear()
      }
      options.onState({ phase: state.phase, destination: state.destination })
    }
    if (state.phase === 'ready') {
      const { region, at, yaw = Math.PI } = state.location
      if (!state.retry) {
        Object.assign(sphere, region.view || DEFAULT_VIEW)
        if (region.kind === 'interior' && canvas.clientWidth < canvas.clientHeight)
          sphere.distance = Math.min(24, sphere.distance * 1.1)
      }
      nav = createNavigation(region)
      targets = targetsFor(region)
      mountPicks.clear()
      for (const pick of stream.current().visual.picks) mountPicks.set(pick.object, pick)
      Object.assign(actor, at, { y: heightAt(region, at), yaw, speed: 0 })
      safe = focus = { ...at }
      checkpoint = mounted && !state.retry ? arrive(checkpoint, region, at, yaw, options.locationContext)
        : { ...checkpoint, ...locationPoint(region, at, yaw) }
      mounted = locationDirty = true
      flushLocation()
      sphere.arm = 1
      retry = state.retry
      visit++
      sampleTime = sampleFrames = 0
      reduced = false
      if (slow) { slow = false; options.onSlow?.(false) }
      locked = false
      options.onState({ phase: 'ready', region, visit, retry })
      const trip = checkpoint.rail?.trip
      if (trip) stream.prefetchTo(railDestination(trip.route).id)
      else stream.prefetch(actor)
    }
  }

  const stream = createStreaming({ regions: options.regions, factory, variant: () => options.variant?.(quality) || 'local', cover, onState: emit })
  const active = () => stream.current()?.location.region
  function flushLocation() {
    if (!mounted || !locationDirty) return
    locationDirty = false
    lastSave = performance.now()
    options.onLocation(checkpoint)
  }

  function travel(to: Destination) {
    if (!running || (active() && options.canTravel?.(active(), to) === false)) return Promise.resolve(false)
    const trip = checkpoint.rail?.trip
    if (active() && trip) {
      const dest = railDestination(trip.route)
      if (trip.phase !== 'arriving' || to.id !== dest.id || to.spawn !== dest.spawn || to.position) return Promise.resolve(false)
    }
    // Conserva a origem durante o fade e só grava o destino depois do mount.
    flushLocation()
    return stream.travel(to, safe, checkpoint.yaw)
  }

  /** Só o palco da plataforma pode iniciar a viagem; confirma proximidade
   * independentemente do painel React e grava a intenção antes da ponte. */
  function railEvent(event: RailEvent) {
    if (!running || !mounted || locked || stream.busy()) return false
    if (event.type === 'board') {
      const platform = targets.find(t => t.id === railRoutes[event.route]?.from.target)
      if (active()?.id !== event.regionId || !platform || !nav ||
        distance(actor, platform.at) > REACH || !nav.clear(actor, platform.at)) return false
    }
    const current = checkpoint.rail || initialRail
    const rail = reduceRail(current, event)
    if (rail === current) return false
    checkpoint = { ...checkpoint, rail }
    locationDirty = true
    flushLocation()
    if (rail.trip) stream.prefetchTo(railDestination(rail.trip.route).id)
    else stream.prefetch(safe)
    // Abortar após rollback devolve a plataforma normal. A aresta que já
    // foi confirmada continua no save; a próxima partida pode ser livre.
    if (event.type === 'cancel' && current.trip?.phase === 'arriving' && retry && active()) {
      retry = undefined
      options.onState({ phase: 'ready', region: active(), visit })
    }
    return true
  }

  async function returnToNotebook() {
    const { code, homeId, regions } = options.locationContext
    if (locked || checkpoint.rail?.trip || active()?.lang === code || regions.get(homeId)?.lang !== code) return false
    const to = notebookDestination(checkpoint, options.locationContext)
    const room = active()
    if (room?.kind === 'interior') {
      const exit = room.exits.find(e => e.kind === 'door' && e.toRegion === room.parent)
      if (!exit || !await travel(destinationForExit(exit))) return false
    }
    return travel(to)
  }

  function beginPath(point: Point, target?: Target) {
    if (locked || paused || !nav) return false
    cancelPath()
    const plan = target?.kind === 'resident' ? approach(target.at) : nav.path(actor, point, target ? 0 : undefined)
    if (!plan) { options.onPath?.(false); return false }
    route = plan
    marker = plan.at(-1)
    then = target || null
    return true
  }

  function approach(point: Point) {
    if (!nav) return null
    if (distance(actor, point) <= REACH && nav.clear(actor, point)) return [{ x: actor.x, z: actor.z }]
    const bearing = Math.atan2(actor.x - point.x, actor.z - point.z)
    for (const turn of [0, -1, 1, -2, 2, -3, 3, 4]) {
      const angle = bearing + turn * Math.PI / 4
      const at = { x: point.x + 1.35 * Math.sin(angle), z: point.z + 1.35 * Math.cos(angle) }
      if (!nav.clear(at, point)) continue
      const path = nav.path(actor, at, 0)
      if (path) return path
    }
    return nav.path(actor, point, 0)
  }

  function goToExit(id: string) {
    const exit = active()?.exits.find(e => e.id === id)
    return !!exit && beginPath(exit.at)
  }

  function markExit(id: string) {
    const exit = active()?.exits.find(e => e.id === id)
    if (exit && !locked) {
      cancelPath()
      marker = exit.at
      markedExitId = exit.id
      options.onMarkChange?.(exit.id)
    }
  }

  function available(target: Target) {
    return !active() || options.targetAvailable?.(active(), target) !== false
  }

  function goToTarget(id: string) {
    const target = targets.find(t => t.id === id && available(t))
    return !!target && beginPath(target.at, target.kind === 'door' ? undefined : target)
  }

  function tap(x: number, y: number) {
    const visual = stream.current()?.visual
    if (!visual || drawnVisit !== visit) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    ndc.set(2 * (x - rect.left) / rect.width - 1, 1 - 2 * (y - rect.top) / rect.height)
    raycaster.setFromCamera(ndc, camera)
    const ground = raycaster.intersectObjects(visual.ground, false)[0]
    for (const hit of raycaster.intersectObjects([...mountPicks.keys()], true)) {
      if (ground && hit.distance > ground.distance + 0.05) break
      let object: THREE.Object3D | null = hit.object
      let pick: Pick | undefined
      while (object && !pick && object.visible) { pick = mountPicks.get(object); object = object.parent }
      if (!pick) continue
      if (pick.kind === 'exit') { goToExit(pick.id); return }
      const target = targets.find(t => t.kind === pick.kind && t.id === pick.id)
      if (target && available(target)) { beginPath(target.at, target.kind === 'door' ? undefined : target); return }
    }
    if (ground) beginPath({ x: ground.point.x, z: ground.point.z })
    else { cancelPath(); options.onPath?.(false) }
  }

  function interact(target = near?.target) {
    const region = active()
    if (!target || !available(target) || locked || paused || !region || !nav || distance(actor, target.at) > REACH || !nav.clear(actor, target.at)) return
    if (target.kind === 'door') {
      const exit = region.exits.find(e => e.id === target.id && e.kind === 'door')
      if (exit && !options.onDoor?.({ region, visit, target }, exit)) enter(exit)
    } else options.onInteract?.({ region, visit, target })
  }

  function orbit(radians: number) { sphere.yaw += radians }
  function zoom(factor: number) { sphere.distance = THREE.MathUtils.clamp(sphere.distance * factor, 12, 24) }
  const input = bindInput(canvas, { enabled: () => !locked && !paused && running, cancelPath, tap, orbit, zoom, interact })

  function move(dt: number, region: RegionDef) {
    if (!nav) return
    const before = { x: actor.x, z: actor.z }
    const motion = input.direction(), manual = Math.hypot(motion.x, motion.z) > 0.08
    const pathPoint = route[waypoint]
    if (manual) {
      const sin = Math.sin(sphere.yaw), cos = Math.cos(sphere.yaw)
      Object.assign(actor, nav.move(actor, {
        x: (motion.x * cos - motion.z * sin) * SPEED * dt,
        z: (-motion.x * sin - motion.z * cos) * SPEED * dt,
      }))
    } else if (pathPoint) {
      const d = distance(actor, pathPoint), step = Math.min(SPEED * dt, d)
      if (d > 0) Object.assign(actor, nav.move(actor, { x: (pathPoint.x - actor.x) * step / d, z: (pathPoint.z - actor.z) * step / d }))
      if (distance(actor, pathPoint) < 1e-6) waypoint++
      if (waypoint === route.length) {
        const target = then
        cancelPath()
        if (target) interact(target)
      } else if (dt && distance(actor, before) < step * 0.2) cancelPath()
    }

    const dx = actor.x - before.x, dz = actor.z - before.z
    actor.speed = dt ? Math.hypot(dx, dz) / dt : 0
    actor.y = heightAt(region, actor)
    if (actor.speed > 0.1) {
      const turn = Math.atan2(dx, dz) - actor.yaw
      actor.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 16))
    }

    // Guarda o último ponto com folga antes de qualquer gatilho, sem custo de
    // armazenamento por frame. Ao sair/ocultar/recarregar, descarrega o checkpoint.
    if (outsideExits(region, actor) && (actor.x !== safe.x || actor.z !== safe.z)) {
      safe = { x: actor.x, z: actor.z }
      checkpoint = { ...checkpoint, ...locationPoint(region, safe, actor.yaw) }
      locationDirty = true
    }
    if (locationDirty && performance.now() - lastSave >= 750) flushLocation()
    stream.prefetch(actor)
    // Estradas/portais mantêm a travessia a pé. Portas exigem F/Enter ou o botão.
    const exit = region.exits.find(e => e.kind !== 'door' && distance(actor, e.at) <= e.radius)
    if (exit) { enter(exit); return }

    const closest = targets.reduce<Target | null>((candidate, target) =>
      available(target) && distance(actor, target.at) <= (candidate ? distance(actor, candidate.at) : REACH) && nav.clear(actor, target.at) ? target : candidate, null)
    if (closest !== near?.target && (closest || near)) {
      near = closest && { region, visit, target: closest }
      options.onNear?.(near)
    }
  }

  function enter(exit: RegionExit) { void travel(destinationForExit(exit)) }

  function resize(region: RegionDef) {
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, interior = region.kind === 'interior'
    if (w === canvasWidth && h === canvasHeight && interior === canvasInterior) return
    canvasWidth = w; canvasHeight = h; canvasInterior = interior
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    // No celular a sala precisa de abertura horizontal um pouco maior que a rua.
    camera.fov = w < h ? interior ? Math.min(55, Math.max(38, 2 * Math.atan(Math.tan(Math.PI / 10) / camera.aspect) * 180 / Math.PI)) : 38 : 34
    camera.updateProjectionMatrix()
  }

  function updateCamera(dt: number, region: RegionDef, visual: RegionVisual) {
    const k = 1 - Math.exp(-dt * 11)
    const follow = { x: focus.x + (actor.x - focus.x) * k, z: focus.z + (actor.z - focus.z) * k }
    focus = nav?.clear(actor, follow) ? follow : { x: actor.x, z: actor.z }
    target3.set(focus.x, heightAt(region, focus) + sphere.targetHeight, focus.z)
    const horizontal = Math.cos(sphere.pitch)
    direction.set(Math.sin(sphere.yaw) * horizontal, Math.sin(sphere.pitch), Math.cos(sphere.yaw) * horizontal)
    armRay.set(target3, direction)
    let dist = sphere.distance
    for (const box of visual.cameraBlocks) {
      const intersection = armRay.intersectBox(box, hit3)
      if (intersection) {
        const limit = box.containsPoint(target3) ? camera.near : target3.distanceTo(intersection)
        dist = Math.min(dist, limit)
      }
    }
    for (let s = 0.5; s <= dist; s += 0.5) {
      armRay.at(s, hit3)
      const groundY = visual.groundHeight ? visual.groundHeight(hit3.x, hit3.z) : heightAt(region, hit3)
      if (hit3.y < groundY + 0.25) { dist = s - 0.25; break }
    }
    const arm = Math.max(0.025, dist / sphere.distance)
    sphere.arm += (arm - sphere.arm) * (arm < sphere.arm ? 1 : k)
    armRay.at(sphere.distance * sphere.arm, camera.position)
    camera.lookAt(target3)
    for (const { object, at, radius } of visual.occluders || []) {
      object.visible = !occludesView(camera.position.x, camera.position.z, actor.x, actor.z, at.x, at.z, radius)
    }
  }

  function frame(now: number) {
    raf = 0
    if (!running || !visible || document.hidden) return
    try { renderFrame(now) }
    catch (error) { fail(error); return }
    schedule()
  }

  function renderFrame(now: number) {
    const elapsed = last ? (now - last) / 1000 : 0
    const dt = frameStep(elapsed)
    last = now
    const current = stream.current()
    if (current) {
      const { location: { region }, visual } = current
      if (!locked) {
        if (!slow && elapsed > 0) {
          sampleTime += elapsed; sampleFrames++
          if (sampleTime >= 3) {
            if (sampleFrames / sampleTime < 30) {
              if (quality === 'alta') setQuality('leve')
              else if (!reduced) reduced = true
              else { slow = true; options.onSlow?.(true) }
            }
            sampleTime = sampleFrames = 0
          }
        }
        move(dt, region)
      } else actor.speed = 0
      resize(region)
      updateCamera(dt, region, visual)
      visual.update(actor, marker, dt)
      renderer.info.reset()
      if (visual.render) visual.render(camera, quality, reduced)
      else renderer.render(visual.scene, camera)
      drawnVisit = visit
    }
  }

  function schedule() {
    if (running && !paused && visible && !document.hidden && !raf) raf = requestAnimationFrame(frame)
  }

  function pause() {
    cancelAnimationFrame(raf)
    raf = last = sampleTime = sampleFrames = 0
    input.reset()
  }

  function setPaused(next: boolean) {
    paused = next
    if (paused) { flushLocation(); pause(); cancelPath() }
    else schedule()
  }

  function visibility() {
    if (visible && !document.hidden) schedule()
    else { flushLocation(); pause() }
  }

  const listeners = new AbortController()
  const unobserve = observeCanvas(canvas, inView => {
    visible = inView
    visibility()
  })
  document.addEventListener('visibilitychange', visibility, { signal: listeners.signal })
  window.addEventListener('pagehide', flushLocation, { signal: listeners.signal })
  canvas.addEventListener('webglcontextlost', () => fail(new Error('Contexto WebGL perdido')), { signal: listeners.signal })

  function dispose() {
    if (!running) return
    running = false
    flushLocation()
    pause()
    unobserve()
    listeners.abort()
    input.dispose()
    stream.dispose()
    mountPicks.clear()
    renderer.dispose()
    renderer.forceContextLoss()
    if (import.meta.env.DEV) Reflect.deleteProperty(canvas, '__worldConnected')
  }

  function fail(error: unknown) {
    dispose()
    options.onState({ phase: 'fatal', error })
  }

  if (import.meta.env.DEV) Object.defineProperty(canvas, '__worldConnected', {
    configurable: true,
    value: {
      drawnVisit: () => drawnVisit, info: renderer.info, camera, point: () => ({ x: actor.x, y: actor.y, z: actor.z }),
      // Captura diagnóstica do próprio WebGL, com a câmera e cena atuais.
      // Não avança a simulação nem muda o checkpoint. Em Chromium software
      // o compositor de screenshot da página pode travar; só em DEV.
      captureScene() {
        const current = stream.current()
        if (!current || locked) return null
        renderer.info.reset()
        if (current.visual.render) current.visual.render(camera, quality, reduced)
        else renderer.render(current.visual.scene, camera)
        return canvas.toDataURL('image/jpeg', .88)
      },
      region: active, yaw: () => actor.yaw, checkpoint: () => checkpoint, path: () => route.slice(waypoint), quality: () => quality, reduced: () => reduced,
    },
  })
  setQuality(quality)
  schedule()
  void travel({ id: checkpoint.regionId, spawn: 'home', position: checkpoint.point, yaw: checkpoint.yaw })
  return {
    dispose, travel, railEvent, returnToNotebook, goToExit, goToTarget, markExit, setPaused,
    // O prompt de toque representa um alvo específico. Uma nova prop de
    // memória pode se tornar a mais próxima entre o quadro e o toque
    // (ex.: cadeira após reencontro); não trocar o alvo que o jogador leu.
    interact: (selected?: { kind: Target['kind']; id: string }) => {
      if (!selected) return interact()
      const target = targets.find(t => t.kind === selected.kind && t.id === selected.id)
      if (target) interact(target)
    }, orbit, zoom, setQuality, stick: input.stick,
    retry: () => retry && travel(retry),
  }
}

export type ConnectedEngine = ReturnType<typeof createConnectedEngine>
