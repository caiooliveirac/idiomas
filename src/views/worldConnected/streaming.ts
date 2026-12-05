import { distance, type Point, type RegionDef } from '../../lib/world/region'
import { isSafePoint, type Destination } from '../../lib/world/location'
export type { Destination } from '../../lib/world/location'

export type RegionVariant = 'high' | 'light' | 'local'
export type Location = { region: RegionDef; at: Point; yaw?: number }
export interface Disposable { dispose(): void }

export interface RegionFactory<Bytes, Visual extends Disposable> {
  // A pré-carga só resolve dados e bytes. A montagem recebe exclusividade sobre a cena.
  prepare(region: RegionDef, variant: RegionVariant, signal: AbortSignal): Promise<Bytes>
  mount(region: RegionDef, bytes: Bytes, signal: AbortSignal): Promise<Visual>
}

export type StreamState =
  | { phase: 'covering' | 'loading'; destination: RegionDef }
  | { phase: 'ready'; location: Location; retry?: Destination }
  | { phase: 'fatal'; error: unknown }

interface StreamingOptions<Bytes, Visual extends Disposable> {
  regions: ReadonlyMap<string, RegionDef>
  factory: RegionFactory<Bytes, Visual>
  variant: () => RegionVariant
  cover: (signal: AbortSignal) => Promise<void>
  onState: (state: StreamState) => void
}

const FALLBACKS: Record<RegionVariant, RegionVariant[]> = {
  high: ['high', 'light', 'local'], light: ['light', 'local'], local: ['local'],
}

export function createStreaming<Bytes, Visual extends Disposable>(options: StreamingOptions<Bytes, Visual>) {
  type Prepared = { ok: true; bytes: Bytes } | { ok: false; error: unknown }
  let neighbor: { region: RegionDef; variant: RegionVariant; controller: AbortController; result: Promise<Prepared> } | null = null
  let active: { location: Location; visual: Visual } | null = null
  let transition: AbortController | null = null
  let generation = 0, disposed = false

  function release() {
    const old = active
    active = null
    old?.visual.dispose()
  }

  function cancelPrefetch() {
    neighbor?.controller.abort()
    neighbor = null
  }

  function prefetch(at: Point) {
    if (!active || transition || disposed) return
    const { region } = active.location
    let nearest: RegionDef | undefined, best = Infinity
    for (const exit of region.exits) {
      const d = distance(at, exit.at)
      if (d > exit.preloadRadius || d >= best || exit.toRegion === region.id) continue
      const destination = options.regions.get(exit.toRegion)
      if (destination) { nearest = destination; best = d }
    }
    prepareNeighbor(nearest)
  }

  /** A viagem explícita pode antecipar só os bytes na cena do vagão;
   * não precisa criar um gatilho automático na plataforma. */
  function prefetchTo(id: string) {
    if (!active || transition || disposed) return false
    const destination = options.regions.get(id)
    if (!destination || destination === active.location.region || destination.kind === 'interior') return false
    prepareNeighbor(destination)
    return true
  }

  function prepareNeighbor(nearest?: RegionDef) {
    const variant = options.variant()
    if (neighbor?.region === nearest && neighbor?.variant === variant) return
    cancelPrefetch()
    if (!nearest) return
    const controller = new AbortController(), signal = controller.signal
    const request = async () => options.factory.prepare(nearest, variant, signal)
    const result = request().then<Prepared, Prepared>(
      bytes => ({ ok: true, bytes }),
      error => ({ ok: false, error }),
    )
    neighbor = { region: nearest, variant, controller, result }
  }

  async function travel(destination: Destination, safePoint?: Point, safeYaw?: number): Promise<boolean> {
    if (disposed || transition) return false
    const region = options.regions.get(destination.id)
    if (!region || !Object.hasOwn(region.spawns, destination.spawn)) return false
    const origin = active && { region: active.location.region, at: { ...(safePoint || active.location.at) }, yaw: safeYaw ?? active.location.yaw }
    const at = { ...(destination.position || region.spawns[destination.spawn]) }
    let yaw = destination.yaw
    if (destination.position && !isSafePoint(region, at)) return false
    // O primeiro mount pode ser um interior restaurado. Depois disso, somente as
    // portas declaradas ligam uma sala e seu pai (o atlas não é uma entrada).
    if (origin && (origin.region.kind === 'interior' || region.kind === 'interior')) {
      const exit = origin.region.exits.find(e => e.kind === 'door' && e.toRegion === region.id && e.toSpawn === destination.spawn)
      if (!exit || destination.position) return false
      yaw = exit.arrivalYaw
    }
    const variant = options.variant()
    const staged = neighbor?.region === region && neighbor.variant === variant ? neighbor : null
    if (staged) neighbor = null
    else cancelPrefetch()
    const controller = new AbortController(), signal = controller.signal
    transition = controller
    const ownGeneration = ++generation
    const stale = () => signal.aborted || generation !== ownGeneration
    const abortStaged = () => staged?.controller.abort()
    signal.addEventListener('abort', abortStaged, { once: true })

    async function mount(location: Location, variants: RegionVariant[], usePrefetch: boolean) {
      let failure: unknown
      for (const attempt of variants) {
        if (stale()) return false
        try {
          const prepared = usePrefetch && staged?.variant === attempt ? await staged.result : null
          if (prepared?.ok === false) throw prepared.error
          const bytes = prepared?.ok ? prepared.bytes : await options.factory.prepare(location.region, attempt, signal)
          if (stale()) return false
          const visual = await options.factory.mount(location.region, bytes, signal)
          if (stale()) { visual.dispose(); return false }
          active = { location, visual }
          return true
        } catch (error) { failure = error }
      }
      if (stale()) return false
      throw failure
    }

    function finish(state: StreamState) {
      transition = null
      options.onState(state)
    }

    try {
      if (origin) {
        options.onState({ phase: 'covering', destination: region })
        await options.cover(signal)
        if (stale()) return false
        release()
      }
      options.onState({ phase: 'loading', destination: region })
      if (!await mount({ region, at, yaw }, FALLBACKS[variant], true)) return false
      finish({ phase: 'ready', location: active.location })
      return true
    } catch (error) {
      if (stale()) return false
      let failure = error
      if (origin) {
        try {
          release()
          if (!await mount(origin, ['local'], false)) return false
          finish({ phase: 'ready', location: active.location, retry: destination })
          return false
        } catch (recoveryError) { failure = recoveryError }
      }
      if (!stale()) finish({ phase: 'fatal', error: failure })
      return false
    } finally {
      signal.removeEventListener('abort', abortStaged)
      if (transition === controller) transition = null
    }
  }

  return {
    travel,
    prefetch,
    prefetchTo,
    current: () => active,
    busy: () => !!transition,
    dispose() {
      if (disposed) return
      disposed = true
      generation++
      cancelPrefetch()
      transition?.abort()
      transition = null
      release()
    },
  }
}
