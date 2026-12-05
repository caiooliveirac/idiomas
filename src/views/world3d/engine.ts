// W21 (D-85): o motor do mundo 3D. three.js puro (sem react-three-fiber, para o Artifact continuar um arquivo só e leve).
// Terceira pessoa: andar e correr relativos à câmera, rolar, girar a câmera arrastando, aproximar com a roda ou pinça,
// tocar no chão para ir até lá. A cena pausa fora da tela e a qualidade cai sozinha se o celular não der conta.
import { buildBaechle } from './baechle'
import * as THREE from 'three'
import { colliders, decorColliders, resolve, nearest, doorOf, HD_FOR, type World, type Placed, type Near } from '../../lib/world/worlds'
import type { Station } from '../../lib/game/city'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import type { Look } from '../../lib/world/worlds'
import { building, floorHeight, prop, person, play, label, preloadPbr, pbrMat, hasPbr, kitAsset, loadKit, hdManifest, hdRegions, hdObject, signMesh, type Rig } from './build'
import { extrasFor, along, reverseT, BASES, KIDS, type Extra } from '../../lib/world/variants'
import { startCompanion, followStep, lunaFollows, type CompanionState } from '../../lib/world/companion'
import { KELLER_HOME } from '../../lib/world/worlds'
import { cobble, grass } from './textures'
import { createHdGround } from './hdGround'
import { createHdSkyline } from './hdSkyline'
import { DIORAMA, feetAim, armClear, cutAtBottom, behind, clampDist, damp, dampAngle, dioramaDist, followRate, fovFor, inForeground, lens, lookAhead, stepArm, talkShot, type Shot } from './camera'
import { frameStep, inViewport, observeCanvas, occludesView } from './viewport'
import { renderProfile, startDynRes, stepDynRes, clampDynRes } from './renderProfile'
import { addContactShadow, resetContactShadows } from './contactShadow'
import { gradePass, dofPass, installDioramaToneMapping, installTintedShadows } from './grade'
import { glowBuilding, glowLamp } from './glow'

/** Teto de figurantes por cidade (issue #156). No celular, só adultos: sem aparelho para medir, o critério é o orçamento
 *  de ~20 mil triângulos e 1 draw call por figurante (3 ≈ 60 mil a mais); 0 desliga. */
export const EXTRAS_MOBILE = 7 // igual ao computador desde 05/12 (Caio: roda bem no celular)
export const EXTRAS_DESKTOP = 7

export interface EngineOpts {
  canvas: HTMLCanvasElement
  world: World
  stations: Station[]
  placed: Placed[]
  avatar: Look['model']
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
  /** HUD (minimapa): posição e direção do jogador e da câmera no chão. */
  pose(): { x: number; z: number; yaw: number; cam: number }
  /** HUD (mapa): andar até um ponto, respeitando as colisões; `then` abre a conversa ao chegar. */
  walkTo(x: number, z: number, then?: Near): void
  /** HUD (balão de fala): ponto do mundo em pixels do canvas, ou null se estiver atrás da câmera ou fora da tela. */
  project(x: number, y: number, z: number): { x: number; y: number } | null
  /** HUD: com uma janela de jogo aberta, o teclado é dela (Espaço não rola, 1–4 não andam). */
  setInput(on: boolean): void
  /** Modo foto (W23): esconde marcadores, nomes e pontos sobre a cena. */
  setTags(on: boolean): void
  /** Conversa: enquadra o jogador e o morador por cima do ombro; null devolve a câmera de seguir. */
  focus(n: Near | null): void
}

const tmpV = new THREE.Vector3(), tmpDir = new THREE.Vector3()
/** Brilho do sol no céu (pixel 627 de 1024 no equiretangular). Antes o sol vinha do noroeste, de frente para a câmera
 *  inicial (que olha para o norte): tudo o que se via estava na própria sombra e a do jogador ficava escondida atrás
 *  dele. Céu e luz giram meia volta juntos: o sol vem de trás e do lado da câmera (luz de três quartos), ilumina a
 *  frente das casas do norte e a sombra cai na diagonal, visível. */
const SKY_YAW = Math.PI
/** Luz do conceito A, "diorama pintado" (docs/arte/ART-BIBLE.md §3 e §4). sunRise = tan(elevação): 0,62 ≈ 32°. */
export const ART = { sun: '#FFD9A0', sky: '#BFD8E8', ground: '#8A6A50', sunRise: 0.62, fog: '#E8C893', fogNear: 42, fogFar: 190, sunHd: 3.6, hemiHd: 0.35, envHd: 0.45 }
const SUN_AZ = -((627 / 1024) - 0.5) * Math.PI * 2 - Math.PI / 2 + SKY_YAW
// Pico do HDR de Kloppenheim em x=155 de 256. O sol do HD é o mesmo da cena base (SUN_AZ, três quartos por trás da
// câmera); o céu gira para o brilho dele ficar do lado do sol (HD_SUN_AZ = pico − HD_SKY_YAW = SUN_AZ).
const HD_SKY_YAW = ((155.5 / 256) - 0.5) * Math.PI * 2 - SUN_AZ
// No entorno HD, o brilho fica só nos highlights: não apaga o detalhe das fachadas claras.
const HD_BLOOM = { strength: 0.10, threshold: 1.6 }

export async function createEngine(o: EngineOpts): Promise<Engine> {
  const t0 = performance.now()
  const base = o.base || ''
  const w = o.world
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches
  // celular também começa no alto (2x, MSAA, sombra curta): a resolução dinâmica baixa antes de desligar efeitos
  let q: 'alta' | 'leve' = 'alta'
  const dpr = () => window.devicePixelRatio || 1
  let prof = renderProfile(q, coarse, dpr())
  let dyn = startDynRes(prof)

  // MSAA no próprio canvas também no celular: em GPU de ladrilho (todo celular) custa quase nada e tira o serrilhado
  const renderer = new THREE.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  installDioramaToneMapping()
  installTintedShadows()
  renderer.toneMapping = THREE.CustomToneMapping // ACES + calor + saturação (grade.ts)
  renderer.toneMappingExposure = 1.0
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // pós-processamento (oclusão de ambiente, brilho, MSAA) só no perfil que pede e enquanto o quadro aguentar
  let post = prof.post
  let composer: EffectComposer | null = null
  let bloom: UnrealBloomPass | undefined
  let dof: ReturnType<typeof dofPass> | undefined
  let hdGround: ReturnType<typeof createHdGround> | undefined
  let shadowOn: boolean | null = null
  const applyQ = () => {
    prof = renderProfile(q, coarse, dpr())
    dyn = clampDynRes(dyn, prof)
    if (!prof.post) post = false
    renderer.setPixelRatio(dyn.pr)
    renderer.shadowMap.type = hdGround ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap
    if (sun.shadow.mapSize.x !== prof.shadowSize) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(prof.shadowSize, prof.shadowSize) }
    Object.assign(sun.shadow.camera, { left: -prof.shadowSpan, right: prof.shadowSpan, top: prof.shadowSpan, bottom: -prof.shadowSpan })
    sun.shadow.camera.updateProjectionMatrix()
    hdGround?.setHigh(q === 'alta')
    if (composer) { const v = new THREE.Vector2(); renderer.getSize(v); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(v.x, v.y) }
    treeLod()
    if (shadowOn !== prof.shadow) {
      shadowOn = prof.shadow
      renderer.shadowMap.enabled = prof.shadow
      sun.castShadow = prof.shadow
      scene.traverse(x => { const m = x as THREE.Mesh; if (m.isMesh && m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach(mt => { mt.needsUpdate = true }) })
    }
  }
  /** Resolução dinâmica: muda só o pixel ratio (sem recompilar nada). */
  const setPr = (pr: number) => {
    if (Math.abs(pr - renderer.getPixelRatio()) < 1e-3) return
    renderer.setPixelRatio(pr)
    if (composer) composer.setPixelRatio(pr)
  }

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(w.sky)
  scene.fog = new THREE.Fog(w.fog, ART.fogNear, ART.fogFar)
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400)
  // etiquetas e marcas numa cena à parte, desenhada por cima depois do pós-processamento (sem sombra de AO nelas)
  const overlay = new THREE.Scene()
  let tagsOn = true

  // céu do Poly Haven (CC0): fundo em jpg e luz de ambiente em HDR pequeno; sem eles, cor lisa e luz hemisférica
  async function loadSky() {
    const bgU = kitAsset('sky', base), envU = kitAsset('sky-env', base)
    const [bg, env] = await Promise.all([
      bgU ? new THREE.TextureLoader().loadAsync(bgU).catch(() => null) : null,
      envU ? new HDRLoader().loadAsync(envU).catch(() => null) : null,
    ])
    if (bg) { bg.mapping = THREE.EquirectangularReflectionMapping; bg.colorSpace = THREE.SRGBColorSpace; scene.background = bg; scene.backgroundRotation.y = SKY_YAW }
    if (env) {
      env.mapping = THREE.EquirectangularReflectionMapping
      const pm = new THREE.PMREMGenerator(renderer)
      scene.environment = pm.fromEquirectangular(env).texture
      scene.environmentRotation.y = SKY_YAW
      // menos luz de preenchimento e sol mais forte: a sombra e o lado escuro aparecem (antes tudo saía com o mesmo brilho)
      scene.environmentIntensity = 0.6
      env.dispose(); pm.dispose()
      hemi.intensity = 0.3
    }
    if (bg || env) (scene.fog as THREE.Fog).color.set(ART.fog) // névoa quente e longe (ART-BIBLE §4)
  }

  const hemi = new THREE.HemisphereLight(ART.sky, ART.ground, 1.7)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(ART.sun, 3.8)
  // o sol vem do mesmo lado do brilho no céu, a ~44° (sombra longa o bastante para dar volume; a das casas cai para trás delas)
  const SUN = new THREE.Vector3(Math.cos(SUN_AZ), ART.sunRise, Math.sin(SUN_AZ)).normalize().multiplyScalar(40)
  sun.position.copy(SUN)
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 100 })
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.035
  sun.shadow.radius = 3
  scene.add(sun)
  const archiveIndex = w.code === 'de' ? w.buildings.findIndex(b => b.id === 'arquivo') : -1
  const [, pbrOk, archive] = await Promise.all([
    loadSky(),
    preloadPbr(base),
    archiveIndex >= 0 ? loadKit('stadtarchiv', base).catch(() => null) : null,
  ])

  // chão: grama nas bordas, praça de paralelepípedo no meio (fotos PBR do Poly Haven; sem elas, canvas)
  const gW = w.W + 160, gD = w.D + 160
  const g0 = new THREE.Mesh(new THREE.PlaneGeometry(gW, gD), pbrOk && hasPbr('grass') ? pbrMat('grass', gW / 4, gD / 4, { color: w.code === 'de' ? '#ffffff' : w.ground }) : new THREE.MeshStandardMaterial({ map: grass(w.ground), roughness: 1 }))
  g0.rotation.x = -Math.PI / 2; g0.receiveShadow = true; scene.add(g0)
  const pW = w.W - 2, pD = w.D - 6
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(pW, pD), pbrOk && hasPbr('cobble') ? pbrMat('cobble', pW / 1.4, pD / 1.4, { color: w.code === 'de' ? '#f2ede4' : w.plaza }) : new THREE.MeshStandardMaterial({ map: cobble(w.plaza), roughness: 0.95 }))
  plaza.rotation.x = -Math.PI / 2; plaza.position.y = 0.01; plaza.receiveShadow = true; scene.add(plaza)
  const ground = [g0, plaza]

  // prédios e objetos
  const bGroups = w.buildings.map((b, i) => {
    const model = i === archiveIndex ? archive?.scene.clone(true) : undefined
    const g = building(b, o.accent, i + 1, model)
    scene.add(g)
    // fim de tarde: vitrines e janelas acesas (o prédio de vidro não, ficaria todo laranja)
    if (b.style !== 'glass') glowBuilding(g, 'mask')
    return g
  })
  const mixers: THREE.AnimationMixer[] = []
  let beastObj: THREE.Object3D | null = null
  const props = await Promise.all(w.props.map(p => prop(w.paintedProps?.includes(p.kind) ? { ...p, painted: true } : p, base, p.kind === 'arena' && o.beastAlive ? (b) => {
    beastObj = b
    const clips = (b.userData.clips || []) as THREE.AnimationClip[]
    const c = clips.find(x => /Flying_Idle/.test(x.name)) || clips[0]
    if (c) { const m = new THREE.AnimationMixer(b.userData.root || b); m.clipAction(c).play(); mixers.push(m) }
  } : undefined)))
  props.forEach(x => scene.add(x))
  props.forEach((x, i) => { if (w.props[i].kind === 'lamp') glowLamp(x) })
  const baechle = w.baechle ? buildBaechle(w.baechle) : null
  if (baechle) scene.add(baechle.group)

  const col = colliders(w)
  // para a câmera não entrar em prédio nem ficar dentro de copa de árvore
  const tall = w.buildings.map((b, i) => ({ ...col.boxes[i], h: b.floors * floorHeight(b) + (b.style === 'fachwerk' || b.style === 'plain' ? b.d * 0.55 : 0.4) }))
  // objeto de cada caixa (prédio do mapa ou casa de fundo do pacote HD) que o diorama pode esconder; quarteirão do horizonte não tem
  const tallObj: (THREE.Object3D | undefined)[] = []
  const fadeable = props.map((x, i) => ({ o: x, p: w.props[i] })).filter(x => ['tree', 'pine', 'lamp', 'litfass'].includes(x.p.kind))

  // jogador
  const me = await person({ model: o.avatar }, base)
  addContactShadow(me.root)
  scene.add(me.root)
  const P = { x: w.spawn.x, z: w.spawn.z, yaw: Math.PI, vx: 0, vz: 0, roll: 0, target: null as null | { x: number; z: number; then?: Near } }
  me.root.position.set(P.x, 0, P.z)

  // moradores
  type NpcRig = { rig: Rig; x: number; z: number; yaw: number; id: string; kind: 'npc' | 'mission'; mark: THREE.Sprite | null; name: THREE.Sprite; greeted: boolean }
  /** Etiquetas sobre a cena (W23, direção de arte): de perto marcador e nome, um sobre o outro na tela; de longe só um ponto. */
  type Tag = { x: number; z: number; near: THREE.Sprite[]; name?: THREE.Sprite; dot: THREE.Sprite | null; reach: number; o?: THREE.Object3D }
  const tags: Tag[] = []
  const TAG_NEAR = 8
  const dotOf = (bg: string, x: number, y: number, z: number) => { const d = label(' ', 0.17, bg, bg); d.center.set(0.5, 0); d.position.set(x, y, z); d.material.opacity = 0.85; overlay.add(d); marks.push(d); return d }
  let npcs: NpcRig[] = []
  const marks: THREE.Object3D[] = []
  let stationsNow = o.stations
  async function buildNpcs(placed: Placed[], stations: Station[]) {
    stationsNow = stations
    for (const n of npcs) scene.remove(n.rig.root)
    for (const m of marks) overlay.remove(m)
    marks.length = 0
    tags.length = 0
    const list: NpcRig[] = []
    const mk = async (look: Placed['look'], x: number, z: number, id: string, kind: 'npc' | 'mission', name: string, mark: string | null, markBg: string) => {
      const rig = await person({ ...look, seed: look.seed || `${w.code}:${id}` }, base)
      const yaw = Math.atan2(w.spawn.x - x, w.spawn.z - z)
      rig.root.position.set(x, 0, z); rig.root.rotation.y = yaw
      addContactShadow(rig.root)
      scene.add(rig.root)
      // nome com a base no ponto e marcador logo acima dele na tela (âncora do sprite), para não se sobreporem a nenhuma distância
      const nm = label(name, 0.3); nm.center.set(0.5, 0); nm.position.set(x, 2.3, z); nm.visible = false; overlay.add(nm); marks.push(nm)
      let mk2: THREE.Sprite | null = null
      if (mark) { mk2 = label(mark, 0.4, markBg, '#111'); mk2.center.set(0.5, -0.8); mk2.position.set(x, 2.3, z); mk2.visible = false; overlay.add(mk2); marks.push(mk2) }
      tags.push({ x, z, near: mk2 ? [mk2] : [], name: nm, dot: mark ? dotOf(markBg, x, 2.3, z) : null, reach: TAG_NEAR, o: rig.root })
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
      const y = b ? 4.2 : 3.4
      const sp = label(s.badge, 0.48, '#ef4444', '#fff'); sp.center.set(0.5, 0); sp.position.set(at.x, y, at.z); sp.visible = false; overlay.add(sp); marks.push(sp)
      tags.push({ x: at.x, z: at.z, near: [sp], dot: dotOf('#ef4444', at.x, y, at.z), reach: TAG_NEAR + 4 })
    }
    npcs = list
    sharpen()
  }
  await buildNpcs(o.placed, o.stations)
  let placedNow = o.placed

  // figurantes sem nome (issue #156): só no site com o pacote HD e a máscara de regiões. No Artifact e sem a máscara
  // a cidade fica como era. No celular, só adultos e no máximo EXTRAS_MOBILE (≈20 mil triângulos e 1 draw call cada,
  // com skinning na GPU); no computador, 7 adultos + até 2 famílias (adulto e criança) + até 2 cães com dono.
  const extras: { e: Extra; rig: Rig; t: number; stop: number; turn: number }[] = []
  async function addExtras() {
    const n = coarse ? EXTRAS_MOBILE : EXTRAS_DESKTOP
    if (n <= 0) return
    const reg = await hdRegions(base)
    const bases = BASES.filter(b => reg?.has(b))
    if (!bases.length || !alive) return
    const comp = { kids: KIDS.filter(k => reg?.has(k)), dog: !!reg?.has('dog'), families: 2, dogs: 2 }
    for (const e of extrasFor(w, n, bases, placedNow, comp)) {
      // acompanhante só entra se o adulto entrou (criança nunca anda sozinha)
      if (e.follow && !extras.some(x => x.e.id === e.follow!.leader)) continue
      const rig = await person({ model: e.variant.base, scale: e.variant.height }, base, e.variant)
      if (!alive) return
      if (rig.fake || !rig.root.userData.variant) continue // sem máscara ou sem modelo: não entra figurante repetido
      const p = along(e, 0)
      rig.root.position.set(p.x, 0, p.z); rig.root.rotation.y = p.yaw
      if (e.kind === 'cao') addContactShadow(rig.root, 0.5, 1.0); else addContactShadow(rig.root)
      scene.add(rig.root); play(rig, 'walk', 0, e.speed / 1.25)
      extras.push({ e, rig, t: 0, stop: 0, turn: 0 })
    }
  }

  // a cachorra Luna (RPG-23, PR #239): só na Altstadt e com o pacote HD. Pelagem original (sem máscara), fora do
  // sorteio de cães dos figurantes. Segue o jogador quando a Aventura avisa ('idiomas:rpg-companheiros' com 'luna').
  const LUNA_HOME = { x: KELLER_HOME.x - 1.0, z: KELLER_HOME.z + 0.9 }
  let luna: { rig: Rig; s: CompanionState } | null = null
  let lunaWith = false
  const onCompanions = (ev: Event) => { lunaWith = lunaFollows((ev as CustomEvent).detail) }
  addEventListener('idiomas:rpg-companheiros', onCompanions)
  async function addLuna() {
    if (w.code !== 'de') return
    const rig = await person({ model: 'dog' }, base)
    if (!alive || rig.fake) return
    luna = { rig, s: startCompanion(LUNA_HOME.x, LUNA_HOME.z) }
    rig.root.position.set(LUNA_HOME.x, 0, LUNA_HOME.z); rig.root.userData.model = 'luna'
    addContactShadow(rig.root, 0.5, 1.0)
    scene.add(rig.root)
  }
  let lastP = { x: P.x, z: P.z }

  // câmera em órbita atrás do jogador
  // zoom = alvo do zoom (pinça/roda), dist = valor suavizado; spin = giro de Q/E ainda por fazer;
  // manual = segundos desde o último giro à mão (a câmera só volta sozinha para trás do jogador depois disso)
  // tilt = ajuste vertical do dedo/mouse sobre a lente; zoomed = o jogador já mexeu no zoom (senão segue o diorama da tela)
  // padrão: diorama semi-isométrico (Art Bible §9); aproximar com pinça/roda leva à câmera de ombro
  const C = { yaw: 0, tilt: 0, dist: 20, zoom: 20, zoomed: false, tx: P.x, tz: P.z, arm: 1, spin: 0, manual: 9, fov: 50, aspect: 1 }
  // prédios escondidos pelo corte do diorama (os que ficam entre a câmera e o jogador)
  const cut = new Set<THREE.Object3D>(), hideNow = new Set<THREE.Object3D>(), peopleCut = new Set<THREE.Object3D>()
  let free: typeof tall = [], freeN = -1
  const objOf = (i: number) => (i < w.buildings.length ? bGroups[i] : tallObj[i])
  // conversa: alvo fixo do enquadramento e mistura 0..1 entre a câmera de seguir e ele
  // (o último enquadramento fica guardado para a volta ser suave; `talking` diz se ainda vale)
  let shot: (Shot & { nx: number; nz: number }) | null = null
  let talking = false
  let blend = 0
  const keys = new Set<string>()
  const stickV = { x: 0, y: 0 }

  // ---------------------------------------------------------------- entrada
  let inputOn = true
  const inView = () => inViewport(o.canvas)
  const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === 'INPUT' || e.tagName === 'TEXTAREA' || e.tagName === 'SELECT' || e.isContentEditable) }
  const onKey = (e: KeyboardEvent) => {
    if (!inputOn || typing(e.target) || !inView()) return
    const k = e.key.toLowerCase()
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'].includes(k)) { if (k.startsWith('arrow')) e.preventDefault(); keys.add(k); P.target = null }
    else if (k === ' ' && !(e.target as HTMLElement)?.closest?.('button, a, summary')) { e.preventDefault(); api.roll() }
    else if (k === 'q') { C.spin += Math.PI / 4; C.manual = 0 }
    else if (k === 'e' && !e.repeat) { C.spin -= Math.PI / 4; C.manual = 0 }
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
      // pinça: metade da razão dos dedos, para não saltar do longe ao perto num gesto curto
      if (pinch && d > 0) { C.zoom = clampDist(C.zoom * Math.pow(pinch / d, 0.6)); C.zoomed = true }
      pinch = d
      return
    }
    // mexer o dedo alguns pixels ainda conta como toque (andar até lá), não como giro
    if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6 && performance.now() - p.t < 250) return
    C.yaw -= dx * (coarse ? 0.008 : 0.006)
    C.tilt = Math.max(-0.2, Math.min(0.5, C.tilt + dy * 0.004))
    C.manual = 0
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
  // roda e trackpad: proporcional ao quanto rolou (trackpad manda passos pequenos), sempre suavizado no laço
  const wheel = (e: WheelEvent) => { if (!e.ctrlKey) { e.preventDefault(); C.zoom = clampDist(C.zoom * Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.0025)); C.zoomed = true } }
  o.canvas.addEventListener('pointerdown', down)
  o.canvas.addEventListener('pointermove', move)
  o.canvas.addEventListener('pointerup', up)
  o.canvas.addEventListener('pointercancel', up)
  o.canvas.addEventListener('wheel', wheel, { passive: false })

  // ---------------------------------------------------------------- laço
  let near: Near | null = null, nearKey = ''
  let raf = 0, last = performance.now(), visible = true, alive = true
  const unobserve = observeCanvas(o.canvas, inView => {
    visible = inView
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(frame) }
  })
  let lockQ = false

  function size() {
    const cw = o.canvas.clientWidth || 720, ch = o.canvas.clientHeight || 420
    const c = renderer.domElement
    const pr = renderer.getPixelRatio()
    if (c.width !== Math.round(cw * pr) || c.height !== Math.round(ch * pr)) {
      renderer.setSize(cw, ch, false); camera.aspect = cw / ch
      C.aspect = camera.aspect; camera.updateProjectionMatrix()
      if (!C.zoomed) { C.zoom = dioramaDist(C.aspect); if (C.dist === 20) C.dist = C.zoom }
      composer?.setPixelRatio(pr); composer?.setSize(cw, ch)
    }
  }

  /** Site com /world/hd: troca postes, bancos e árvores pelos modelos fotoescaneados e espalha os objetos da praça.
   *  Carrega depois do primeiro quadro, para a cena abrir rápido; árvores HD (300 mil triângulos) só fora do perfil leve. */
  async function applyHd() {
    const hd = await hdManifest(base)
    if (!hd || !alive) return
    let skylineReady: Promise<void> | undefined
    if (!coarse && (w.code === 'de' || w.code === 'es')) {
      const skyline = createHdSkyline(w, base, () => alive)
      skylineReady = skyline.ready
      tall.push(...skyline.blockers)
      hdGround = createHdGround(w, hd, base)
      hdGround.setHigh(q === 'alta')
      scene.add(skyline.group, hdGround.group)
      g0.visible = plaza.visible = false

      scene.backgroundRotation.y = scene.environmentRotation.y = HD_SKY_YAW
      // névoa longe e fina: a 16 m ela lavava a praça e o fundo parecia de baixa resolução (print do Caio, 05/12)
      scene.fog = new THREE.Fog(scene.background instanceof THREE.Texture ? ART.fog : w.fog, ART.fogNear, ART.fogFar)
      // Luz do conceito A também no pacote HD (revisão da vitrine 2, 05/12: "luz plana no site"). Antes este bloco
      // trocava a luz inteira: preenchimento alto (ambiente 0,68 + hemisfério 0,86), sol fraco (2,22), sombra a 74% e o
      // sol vindo de trás das casas do norte, de frente para a câmera. Agora vale a mesma luz da cena base:
      // sol de três quartos por trás da câmera, baixo e quente, sombra cheia (a tinta violeta vem do shader).
      scene.environmentIntensity = ART.envHd
      hemi.color.set(ART.sky); hemi.groundColor.set(ART.ground)
      hemi.intensity = scene.environment ? ART.hemiHd : 1.2
      renderer.toneMappingExposure = 1.0
      if (bloom) Object.assign(bloom, HD_BLOOM)
      sun.color.set(ART.sun)
      sun.intensity = ART.sunHd
      sun.shadow.intensity = 1
      sun.shadow.radius = 3
      SUN.set(Math.cos(SUN_AZ), ART.sunRise, Math.sin(SUN_AZ)).normalize().multiplyScalar(40)
    }
    // casa fotográfica: largura da fachada = largura do prédio, frente alinhada à frente dele; some o volume desenhado, fica a placa
    const fitHouse = (x: THREE.Object3D, width: number, center = false, lot?: { height: number; depth: number }) => {
      const bb = new THREE.Box3().setFromObject(x, !!lot), sz = bb.getSize(new THREE.Vector3())
      const scaleX = width / (sz.x || 1)
      const scaleY = lot ? lot.height / (sz.y || 1) : scaleX
      const scaleZ = lot ? lot.depth / (sz.z || 1) : scaleX
      // Escala nos eixos do lote, inclusive quando o modelo vem girado.
      const fitted = new THREE.Group()
      fitted.add(x)
      fitted.scale.set(scaleX, scaleY, scaleZ)
      fitted.position.set(
        -((bb.min.x + bb.max.x) / 2) * scaleX,
        -bb.min.y * scaleY,
        (center ? -(bb.min.z + bb.max.z) / 2 : -bb.max.z) * scaleZ,
      )
      const g = new THREE.Group(); g.add(fitted); return g
    }
    const swaps = w.props.map(async (p, i) => {
      const m = HD_FOR[p.kind]
      if (!m || (w.hdProps && !w.hdProps.includes(p.kind)) || w.paintedProps?.includes(p.kind) || !hd.has(m.id) || (m.tree && q === 'leve')) return
      const x0 = await hdObject(m.id, base, undefined, m.house)
      if (!x0 || !alive) return
      const x = m.house ? fitHouse(x0, m.scale, true) : x0
      x.position.set(p.x, 0, p.z); x.rotation.y = p.rot || 0; if (!m.house) x.scale.setScalar(m.scale * (p.scale || 1))
      // Art Bible §3/§6: a fonte de Freiburg é de arenito vermelho, não de pedra cinza (tinge o modelo do pacote)
      if (w.code === 'de' && p.kind === 'fountain' && !m.id.startsWith('pintado-')) x.traverse(o => { const mm = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (mm?.color) { o.userData.tinted = true; (o as THREE.Mesh).material = mm.clone(); ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set('#e09a86') } })
      scene.add(x); props[i].visible = false
      const f = fadeable.find(e => e.p === p); if (f) f.o = x
      if (p.kind === 'lamp') glowLamp(x)
      if (m.tree) { x.userData.hdTree = true; hdTrees.push({ x, i, f }); treeLod() }
    })
    const houses = w.buildings.map(async (b, i) => {
      if ((i === archiveIndex && archive) || !b.hd || !hd.has(b.hd.id)) return
      const x = await hdObject(b.hd.id, base, undefined, true)
      if (!x || !alive) return
      x.rotation.y = b.hd.rotation ?? 0
      const lot = b.hd.fitLot ? { height: b.floors * floorHeight(b), depth: b.d } : undefined
      const h = fitHouse(x, b.w * (b.hd.scale || 1), false, lot); h.position.z = b.d / 2
      const g = bGroups[i]
      for (const c of g.children) if (!c.userData.keep) c.visible = false; else c.position.z += 0.25
      g.add(h)
      if (b.style !== 'glass') glowBuilding(h, 'photo')
    })
    const extras = (w.decor || []).filter(d => hd.has(d.id)).map(async d => {
      const x0 = await hdObject(d.id, base, d.pick, !!d.house)
      if (!x0 || !alive) return
      const x = d.house ? fitHouse(x0, d.house.w) : x0
      x.position.set(d.x, d.y || 0, d.z); x.rotation.y = d.rot || 0; if (!d.house) x.scale.setScalar(d.scale || 1)
      if (d.house && d.sign) { // placa do lugar do RPG sobre a porta da casa de fundo
        const s = signMesh(d.sign, d.sign.sub ? 1.05 : 0.8), sw = (s.geometry as THREE.PlaneGeometry).parameters.width
        if (sw > d.house.w * 0.85) s.scale.setScalar(d.house.w * 0.85 / sw)
        s.position.set(0, 3.5, 0.3); x.add(s)
      }
      scene.add(x)
      if (d.house) glowBuilding(x, 'photo')
      // o obstáculo só existe se o modelo apareceu
      const c = decorColliders(d); col.boxes.push(...c.boxes); col.circles.push(...c.circles)
      // casa de fundo também barra a câmera, com a altura real do modelo encaixado
      if (d.house) { const hgt = new THREE.Box3().setFromObject(x).max.y; for (const b of c.boxes) { tallObj[tall.length] = x; tall.push({ ...b, h: hgt }) } }
    })
    await Promise.all([skylineReady, ...swaps, ...houses, ...extras])
    hdCount = (w.decor || []).length
    sharpen()
  }
  let hdCount = 0
  /** Anisotropia no máximo da placa (em geral 16) em toda textura com mipmap: chão e fachadas vistos de lado
   *  ficam nítidos em vez de borrar a poucos metros. Custo de GPU desprezível. */
  function sharpen() {
    // lido aqui (não numa const fora): a primeira chamada vem do buildNpcs inicial, antes desta linha do arquivo
    const maxAniso = renderer.capabilities.getMaxAnisotropy()
    scene.traverse(x => {
      const m = x as THREE.Mesh
      if (!m.isMesh || !m.material) return
      for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
        for (const t of [mt.map, mt.normalMap, mt.roughnessMap, mt.aoMap, mt.metalnessMap]) {
          if (t && t.anisotropy < maxAniso && t.generateMipmaps !== false && t.minFilter !== THREE.NearestFilter) { t.anisotropy = maxAniso; t.needsUpdate = true }
        }
      }
    })
  }
  /** Árvores HD (300 mil triângulos): no perfil leve voltam a ser a árvore simples, inclusive se ele vier depois. */
  const hdTrees: { x: THREE.Object3D; i: number; f?: { o: THREE.Object3D } }[] = []
  function treeLod() {
    const lo = q === 'leve'
    for (const t of hdTrees) { t.x.visible = !lo; props[t.i].visible = lo; if (t.f) t.f.o = lo ? props[t.i] : t.x }
  }

  function makeComposer() {
    const v = new THREE.Vector2(); renderer.getSize(v)
    // a AO lê a profundidade da própria cena (sem segundo desenho: o desenho de normais do GTAO põe boneco com esqueleto na pose
    // de origem e mancha o chão); os dois buffers do compositor dividem a mesma textura de profundidade
    const depth = new THREE.DepthTexture(v.x, v.y)
    const rt = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples: 4, depthTexture: depth })
    const c = new EffectComposer(renderer, rt)
    c.renderTarget2.depthTexture = depth
    c.setPixelRatio(renderer.getPixelRatio()); c.setSize(v.x, v.y)
    c.addPass(new RenderPass(scene, camera))
    const ao = new GTAOPass(scene, camera, v.x, v.y, { depthTexture: depth })
    // AO forte nos cantos e sob objetos (ART-BIBLE §4)
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.6, thickness: 1.4, scale: 1.25, samples: 12 })
    ao.blendIntensity = 1
    c.addPass(ao)
    dof = dofPass(depth, camera); c.addPass(dof)
    // brilho só no que passa de 1 (janelas acesas, lanternas, reflexo da água), nunca no reboco claro
    bloom = new UnrealBloomPass(new THREE.Vector2(v.x, v.y), 0.22, 0.5, 1.4)
    if (hdGround) Object.assign(bloom, HD_BLOOM)
    c.addPass(bloom)
    c.addPass(gradePass())
    c.addPass(new OutputPass())
    return c
  }

  // Medição opt-in no Vite dev. Conta todos os passes, inclusive a sobreposição.
  const debug = {
    scene, me, npcs: () => npcs, extras: () => extras, luna: () => luna, setLuna: (v: boolean) => { lunaWith = v }, P, C, THREE, renderer, hd: () => hdCount,
    post: (v?: boolean) => (v === undefined ? post : (post = v)),
    /** Teste: congela a qualidade (a resolução dinâmica não mexe) e lê o estado. */
    lock: (v: boolean) => { lockQ = v },
    res: () => ({ q, pr: renderer.getPixelRatio(), avg: dyn.avg, post, shadow: !!shadowOn, prof }),
    info: renderer.info,
    view: undefined as ((camera: THREE.PerspectiveCamera) => void) | undefined,
  }

  function frame(now: number) {
    raf = 0
    if (!alive) return
    if (!visible || document.hidden) return
    raf = requestAnimationFrame(frame)
    const ms = now - last
    const dt = frameStep(ms / 1000); last = now
    // qualidade automática: primeiro a resolução desce em passos de 0,125 até o piso do perfil; se no piso o quadro
    // continuar lento por duas janelas, sai o pós-processamento e depois o perfil cai para o leve
    if (!lockQ) {
      dyn = stepDynRes(dyn, ms, prof)
      setPr(dyn.pr)
      if (dyn.floorSlow >= 2) { dyn = { ...dyn, floorSlow: 0 }; if (post) post = false; else if (q === 'alta') { q = 'leve'; applyQ() } }
    }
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
    // para a câmera: quanto da entrada aponta para a frente dela (null = andando sozinho até um ponto)
    let forward: number | null = 0
    if (mag > 0.08) {
      forward = iz / Math.hypot(ix, iz)
      const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw) // frente da câmera no chão
      const rx = -fz, rz = fx
      dirX = fx * iz + rx * ix; dirZ = fz * iz + rz * ix
      const l = Math.hypot(dirX, dirZ) || 1; dirX /= l; dirZ /= l
      P.target = null
    } else if (P.target) {
      const dx = P.target.x - P.x, dz = P.target.z - P.z, d = Math.hypot(dx, dz)
      if (d < 0.25) { const then = P.target.then; P.target = null; if (then) o.onInteract(then) }
      else { dirX = dx / d; dirZ = dz / d; mag = d > 2.5 ? 1 : 0.5; forward = null }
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
    // passo que de fato aconteceu (encostado na parede é ~0): a câmera olha à frente por ele, não pela vontade
    const mvx = dt > 0 ? (nx - P.x) / dt : 0, mvz = dt > 0 ? (nz - P.z) / dt : 0
    P.x = nx; P.z = nz
    if (sp > 0.3 && P.roll <= 0) {
      const want = Math.atan2(P.vx, P.vz)
      let d = want - P.yaw; d = Math.atan2(Math.sin(d), Math.cos(d))
      P.yaw += d * (1 - Math.exp(-dt * 14))
    }
    if (talking && shot && sp < 0.3) P.yaw = dampAngle(P.yaw, Math.atan2(shot.nx - P.x, shot.nz - P.z), 8, dt) // olha para quem fala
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
      if (n.mark) n.mark.position.y = 2.3 + Math.sin(now / 350 + n.x) * 0.05
      n.rig.mixer?.update(dt)
    }
    // nome só do morador mais próximo ao alcance (o que você está mirando); os outros perto mostram só o marcador
    let closest: Tag | null = null, cd = Infinity
    for (const t of tags) {
      // morador escondido pela câmera (cortado na borda de baixo) leva junto nome e marcador
      if (t.o && !t.o.visible) { for (const sp of t.near) sp.visible = false; if (t.dot) t.dot.visible = false; if (t.name) t.name.visible = false; continue }
      const d = Math.hypot(t.x - P.x, t.z - P.z), near = d < t.reach
      for (const sp of t.near) sp.visible = near
      if (t.dot) t.dot.visible = !near
      if (t.name) { t.name.visible = false; if (near && d < cd) { cd = d; closest = t } }
    }
    if (closest?.name) closest.name.visible = true
    // figurantes: andam no percurso; param um instante se você ficar na frente
    for (const x of extras) {
      const r = x.rig.root
      if (x.e.follow) {
        // acompanhante: o relógio é o do adulto (para quando ele para, dá meia-volta junto)
        const lead = extras.find(y => y.e.id === x.e.follow!.leader)
        if (!lead) continue
        x.t = lead.t
        const p = along(x.e, x.t)
        r.position.set(p.x, 0, p.z)
        let dy = p.yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
        r.rotation.y += dy * (1 - Math.exp(-dt * 6))
        if (lead.stop > 0) play(x.rig, 'idle', 0.3)
        else if (x.e.kind === 'cao' && x.e.speed > 1.3) play(x.rig, 'run', 0.3, x.e.speed / 2.4)
        else play(x.rig, 'walk', 0.3, x.e.speed / (x.e.kind === 'cao' ? 1.1 : 1.0))
        x.rig.mixer?.update(dt)
        continue
      }
      const d = Math.hypot(r.position.x - P.x, r.position.z - P.z)
      const ahead = d < 1.3 && Math.sin(r.rotation.y) * (P.x - r.position.x) + Math.cos(r.rotation.y) * (P.z - r.position.z) > 0
      if (ahead) x.stop = 0.6; else x.stop = Math.max(0, x.stop - dt)
      // morador da Campanha na frente (a lista muda com setNpcs): dá meia-volta em vez de atravessar
      x.turn = Math.max(0, x.turn - dt)
      if (!ahead && x.turn <= 0 && placedNow.some(n => {
        const dx = n.x - r.position.x, dz = n.z - r.position.z
        return Math.hypot(dx, dz) < 1.2 && Math.sin(r.rotation.y) * dx + Math.cos(r.rotation.y) * dz > 0
      })) { x.t = reverseT(x.e, x.t); x.turn = 2 }
      if (x.stop > 0) play(x.rig, 'idle', 0.3)
      else {
        x.t += dt
        const p = along(x.e, x.t)
        r.position.set(p.x, 0, p.z)
        let dy = p.yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
        r.rotation.y += dy * (1 - Math.exp(-dt * 6))
        play(x.rig, 'walk', 0.3, x.e.speed / 1.25)
      }
      x.rig.mixer?.update(dt)
    }
    if (luna) {
      const moving = Math.hypot(P.x - lastP.x, P.z - lastP.z) > 0.01
      luna.s = followStep(luna.s, { target: lunaWith ? { x: P.x, z: P.z } : LUNA_HOME, following: lunaWith, playerMoving: moving, dt, resolve: (x, z) => resolve(w, col, x, z, 0.4) as [number, number] })
      const r = luna.rig.root
      r.position.set(luna.s.x, 0, luna.s.z)
      let dy = luna.s.yaw - r.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy))
      r.rotation.y += dy * (1 - Math.exp(-dt * 8))
      play(luna.rig, luna.s.mode, 0.25)
      luna.rig.mixer?.update(dt)
    }
    lastP = { x: P.x, z: P.z }
    if (beastObj) { beastObj.position.y = 0.9 + Math.sin(now / 600) * 0.25; beastObj.rotation.y += dt * 0.25 }
    me.mixer?.update(dt)
    for (const m of mixers) m.update(dt)
    baechle?.tick(dt)

    // perto de algo?
    const nn = nearest(w, placedNow, stationsNow, P.x, P.z)
    const key = nn ? nn.kind + ':' + nn.id : ''
    if (key !== nearKey) { nearKey = key; near = nn; o.onNear(nn) }

    // câmera (regras puras em camera.ts)
    C.manual += dt
    const L = lens(C.dist, C.aspect, C.tilt)
    if (C.spin) { const st = C.spin * (1 - Math.exp(-dt * 12)); C.yaw += st; C.spin = Math.abs(C.spin - st) < 0.002 ? 0 : C.spin - st }
    // saiu andando da conversa: a câmera volta a seguir
    if (talking && shot && Math.hypot(shot.nx - P.x, shot.nz - P.z) > 3.8) talking = false
    blend = damp(blend, talking ? 1 : 0, talking ? 4 : 3, dt)
    if (talking && shot) C.yaw = dampAngle(C.yaw, shot.yaw, 4, dt)
    else {
      // no diorama a direção fica parada (o mundo não gira sob o jogador); de perto ela volta para trás dele
      const rate = P.roll > 0 ? 0 : followRate({ forward, speed: sp, sinceManual: C.manual }) * (1 - L.s)
      if (rate) C.yaw = dampAngle(C.yaw, behind(P.yaw), rate, dt)
    }
    // segue com um pouco de atraso e olha à frente de quem corre; na conversa, o ponto entre os dois
    const ahead = lookAhead(mvx, mvz)
    const b = shot ? blend : 0
    const fx = P.x + ahead.x + ((shot?.tx ?? 0) - P.x - ahead.x) * b, fz = P.z + ahead.z + ((shot?.tz ?? 0) - P.z - ahead.z) * b
    C.tx = damp(C.tx, fx, 7, dt); C.tz = damp(C.tz, fz, 7, dt)
    C.dist = damp(C.dist, C.zoom, 10, dt)
    const dist = C.dist + ((shot?.dist ?? 0) - C.dist) * b
    const pitch = L.pitch + ((shot?.pitch ?? 0) - L.pitch) * b
    const fov = L.fov + (fovFor(C.aspect) - L.fov) * b
    if (Math.abs(fov - camera.fov) > 0.01) { camera.fov = fov; C.fov = fov; camera.updateProjectionMatrix() }
    const h = Math.sin(pitch) * dist, r = Math.cos(pitch) * dist
    // diorama (de longe): corta o prédio da frente em vez de puxar a câmera para dentro da rua;
    // de perto: encurta o braço se ele atravessar um prédio (na hora) e devolve devagar
    const dio = L.s * (1 - b) > 0.5
    if (freeN !== tall.length) { freeN = tall.length; free = tall.filter((_, i) => !objOf(i)) }
    C.arm = stepArm(C.arm, armClear(C.tx, C.tz, C.yaw, r, h, dio ? free : tall), dt)
    camera.position.set(C.tx + Math.sin(C.yaw) * r * C.arm, 1.4 + h * C.arm, C.tz + Math.cos(C.yaw) * r * C.arm)
    const cx = camera.position.x, cz = camera.position.z
    const pDepth = (P.x - cx) * -Math.sin(C.yaw) + (P.z - cz) * -Math.cos(C.yaw)
    const hfov = 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * C.aspect) * 180 / Math.PI
    // diorama: some o prédio do primeiro plano (entre a câmera e o jogador, dentro do quadro); uma casa de fundo
    // pode ter mais de uma caixa, então decide por objeto
    hideNow.clear()
    if (dio) for (let i = 0; i < tall.length; i++) { const obj = objOf(i); if (obj && inForeground(cx, cz, C.yaw, hfov, tall[i], pDepth)) hideNow.add(obj) }
    for (const obj of cut) if (!hideNow.has(obj)) { obj.visible = true; cut.delete(obj) }
    for (const obj of hideNow) if (!cut.has(obj)) { obj.visible = false; cut.add(obj) }
    // árvore ou poste entre a câmera e você some enquanto atrapalha
    for (const f of fadeable) {
      const ax = camera.position.x, az = camera.position.z, bx = P.x, bz = P.z
      const radius = (f.p.kind === 'lamp' ? 0.6 : f.o.userData.hdTree ? 3.2 : 1.8) * (f.p.scale || 1)
      f.o.visible = !occludesView(ax, az, bx, bz, f.p.x, f.p.z, radius)
    }
    // pivô: acima do ombro de perto (jogador abaixo do meio da tela), no chão no diorama
    camera.lookAt(C.tx, L.lookY + (1.3 - L.lookY) * b, C.tz)
    // diorama: os pés do jogador logo acima da barra do HUD (ele inteiro no terço de baixo), o resto do quadro para
    // fachadas, telhados e céu; parte da posição real da câmera, então vale com o braço encurtado
    const ft = L.feet * (1 - b)
    if (ft < -0.01) {
      camera.getWorldDirection(tmpDir)
      const hl = Math.hypot(tmpDir.x, tmpDir.z) || 1
      const aim = feetAim(camera.position.y, Math.hypot(P.x - cx, P.z - cz), fov, ft)
      // aproximando com a pinça (ft pequeno) mistura com o olhar de ombro
      const cur = Math.asin(Math.max(-1, Math.min(1, -tmpDir.y)))
      const k = Math.min(1, -ft / Math.abs(C.aspect < 1 ? DIORAMA.feetPortrait : DIORAMA.feet))
      const dep = cur + (aim - cur) * k
      tmpV.set(cx + (tmpDir.x / hl) * Math.cos(dep), camera.position.y - Math.sin(dep), cz + (tmpDir.z / hl) * Math.cos(dep))
      camera.lookAt(tmpV)
    }
    // diorama: pessoa entre a câmera e você com o corpo cortado pela borda de baixo some, como o prédio da frente;
    // senão a cabeça solta na borda passa pelo jogador (vitrine 5, a Lena atrás do ponto de partida)
    camera.updateMatrixWorld()
    const sy = -Math.sin(C.yaw), cyw = -Math.cos(C.yaw)
    const edge = (o: THREE.Object3D) => {
      let hide = false
      if (dio) {
        const ox = o.position.x, oz = o.position.z, depth = (ox - cx) * sy + (oz - cz) * cyw
        if (depth < pDepth - 0.8) {
          const fy = tmpV.set(ox, 0, oz).project(camera).y, hy = tmpV.set(ox, 1.8, oz).project(camera).y
          hide = cutAtBottom(depth, pDepth, fy, hy)
        }
      }
      if (hide && !peopleCut.has(o)) { o.visible = false; peopleCut.add(o) }
      else if (!hide && peopleCut.has(o)) { o.visible = true; peopleCut.delete(o) }
    }
    for (const n of npcs) edge(n.rig.root)
    for (const x of extras) edge(x.rig.root)
    if (dof) {
      const u = dof.uniforms
      u.focus.value = camera.position.distanceTo(tmpV.set(P.x, 1.0, P.z)) + 3
      u.cameraNear.value = camera.near; u.cameraFar.value = camera.far
      renderer.getDrawingBufferSize(u.resolution.value)
    }
    // sombra presa à grade de texels (não tremula ao andar)
    if (shadowOn) {
      const step = (prof.shadowSpan * 2) / prof.shadowSize * 4
      const sx = Math.round(C.tx / step) * step, sz = Math.round(C.tz / step) * step
      sun.position.set(sx + SUN.x, SUN.y, sz + SUN.z); sun.target.position.set(sx, 0, sz); sun.target.updateMatrixWorld()
      sun.shadow.autoUpdate = true
    }

    if (import.meta.env?.DEV) {
      debug.view?.(camera)
      if (!renderer.info.autoReset) renderer.info.reset()
    }
    if (post) { if (!composer) composer = makeComposer(); composer.render(dt) }
    else renderer.render(scene, camera)
    if (tagsOn) { renderer.autoClear = false; renderer.render(overlay, camera); renderer.autoClear = true }
  }

  applyQ()
  size()
  // gancho para o teste de navegador (só no vite dev)
  if (import.meta.env?.DEV) (o.canvas as HTMLCanvasElement & { __w3d?: unknown }).__w3d = debug
  renderer.compile(scene, camera)
  raf = requestAnimationFrame(frame)
  void applyHd()
  void addExtras()
  void addLuna()
  o.onReady?.({ kit: !me.fake, ms: Math.round(performance.now() - t0) })

  const api: Engine = {
    stick(x, y) { stickV.x = x; stickV.y = y; if (x || y) P.target = null },
    roll() { if (P.roll <= 0) { P.roll = 0.62; if (Math.hypot(P.vx, P.vz) < 0.5) { P.vx = Math.sin(P.yaw) * 3; P.vz = Math.cos(P.yaw) * 3 } } },
    turn(d) { C.yaw += d; C.manual = 0 },
    interact() { if (near) o.onInteract(near) },
    setNpcs(placed, stations) { placedNow = placed; void buildNpcs(placed, stations) },
    setQuality(x) { q = x; post = renderProfile(x, coarse, dpr()).post; dyn = { ...dyn, pr: renderProfile(x, coarse, dpr()).maxPr }; applyQ() },
    quality: () => q,
    pose: () => ({ x: P.x, z: P.z, yaw: P.yaw, cam: C.yaw }),
    setTags(on) { tagsOn = on },
    setInput(on) { inputOn = on; if (!on) { keys.clear(); stickV.x = 0; stickV.y = 0 } },
    focus(n) {
      const t = n && n.kind !== 'station' ? npcs.find(x => x.kind === n.kind && x.id === n.id) : null
      talking = !!t
      if (!t) return
      shot = { ...talkShot(P.x, P.z, t.x, t.z, C.yaw), nx: t.x, nz: t.z }
    },
    walkTo(x, z, then) { const [rx, rz] = resolve(w, col, x, z); stickV.x = 0; stickV.y = 0; P.target = { x: rx, z: rz, then } },
    project(x, y, z) {
      const v = tmpV.set(x, y, z).project(camera)
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return null
      return { x: (v.x + 1) / 2 * o.canvas.clientWidth, y: (1 - v.y) / 2 * o.canvas.clientHeight }
    },
    dispose() {
      alive = false
      cancelAnimationFrame(raf); unobserve()
      removeEventListener('idiomas:rpg-companheiros', onCompanions)
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKeyUp); removeEventListener('blur', onBlur)
      o.canvas.removeEventListener('pointerdown', down); o.canvas.removeEventListener('pointermove', move)
      o.canvas.removeEventListener('pointerup', up); o.canvas.removeEventListener('pointercancel', up); o.canvas.removeEventListener('wheel', wheel)
      hdGround?.dispose()
      for (const sc of [scene, overlay]) sc.traverse(x => {
        const m = x as THREE.Mesh
        if (m.geometry) m.geometry.dispose()
        const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
        for (const mt of mats) { for (const v of Object.values(mt)) if (v && (v as THREE.Texture).isTexture) (v as THREE.Texture).dispose(); mt.dispose() }
      })
      composer?.passes.forEach(x => x.dispose()); composer?.dispose(); scene.environment?.dispose(); (scene.background as THREE.Texture | null)?.isTexture && (scene.background as THREE.Texture).dispose()
      resetContactShadows()
      renderer.dispose()
    },
  }
  return api
}

/** WebGL disponível? (sem ele, a Campanha volta para a cidade 2.5D). */
export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')) } catch { return false }
}
