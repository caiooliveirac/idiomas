// Sala procedural do W22. A receita define o piso, a abertura e os móveis; os
// mesmos bounds são usados pelo motor de navegação. Não há assets novos.
import * as T from 'three'
import { distance, type InteriorFurniture, type InteriorRecipe, type RegionDef, type RegionProp } from '../../../lib/world/region'
import { label, person, play, type KitLoader } from '../../world3d/build'
import type { RegionVisual } from '../engine'
import type { RegionResources } from '../resources'
import { box, geometry, model, round } from './paint'

import { mountStoryProp, storyResidentLook, type StoryViewSource } from './story'

const STOCK = ['#c6c9ac', '#eacda1', '#c89d8c', '#8fa9a0', '#f0e6d5', '#a4b3b2']
type Part = ReturnType<typeof model>['body']

function furniture(item: InteriorFurniture, recipe: InteriorRecipe, material: T.Material) {
  const { width: w, depth: d, center, yaw } = item.bounds, h = item.height
  const parts: Part = [], wood = item.color || recipe.wood, trim = recipe.trim
  if (item.kind === 'shelves') {
    box(parts, [0, h / 2, -d / 2 + 0.04], [w, h, 0.08], wood)
    for (const x of [-w / 2 + 0.04, w / 2 - 0.04]) box(parts, [x, h / 2, 0], [0.08, h, d], trim)
    const rows = Math.max(2, Math.floor(h / 0.48)), slots = Math.max(1, Math.floor(w / 0.31))
    for (let row = 0; row <= rows; row++) {
      const y = 0.06 + row * (h - 0.1) / rows
      box(parts, [0, y, 0], [w, 0.08, d], wood)
      if (row === rows) break
      for (let i = 0; i < slots; i++) {
        const x = -w / 2 + (i + 0.5) * w / slots
        const height = 0.18 + (i * 7 + row * 3) % 5 * 0.025
        const color = STOCK[(i * 3 + row) % STOCK.length]
        if ((i + row) % 5 === 0) {
          round(parts, [x, y + 0.04 + height / 2, 0.01], [0.16, height, 0.16], '#785b48')
          round(parts, [x, y + 0.055 + height, 0.01], [0.12, 0.045, 0.12], color)
        } else {
          box(parts, [x, y + 0.04 + height / 2, 0.03], [0.22, height, Math.min(d * 0.6, 0.23)], color)
          box(parts, [x, y + 0.085, 0.03 + Math.min(d * 0.6, 0.23) / 2 + 0.003], [0.15, 0.04, 0.008], '#f5ece0')
        }
      }
    }
  } else if (item.kind === 'chair') {
    box(parts,[0,.46,0],[w,.10,d],wood)
    for(const x of [-1,1]) for(const z of [-1,1]) box(parts,[x*(w/2-.07),.23,z*(d/2-.07)],[.09,.45,.09],trim)
    for(const x of [-1,1]) box(parts,[x*(w/2-.06),.74,-d/2+.06],[.09,.52,.09],wood)
    box(parts,[0,.88,-d/2+.06],[w,.16,.095],wood)
  } else if (item.kind === 'table') {
    box(parts, [0, h - 0.06, 0], [w, 0.12, d], wood)
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      box(parts, [sx * (w / 2 - 0.12), h / 2, sz * (d / 2 - 0.12)], [0.12, h, 0.12], trim)
  } else {
    const top = item.kind === 'counter' ? '#f6ecd9' : wood
    box(parts, [0, h / 2, 0], [w - 0.06, h, d - 0.06], trim)
    box(parts, [0, h - 0.055, 0], [w, 0.11, d], top)
    box(parts, [0, 0.09, d / 2 - 0.02], [w, 0.18, 0.08], wood)
    const panels = Math.max(1, Math.floor(w / 0.66))
    for (let i = 0; i < panels; i++) {
      const x = -w / 2 + (i + 0.5) * w / panels
      box(parts, [x, h * 0.51, d / 2 - 0.005], [w / panels - 0.12, h * 0.66, 0.035], wood)
      box(parts, [x, h * 0.51, d / 2 + 0.02], [w / panels - 0.22, h * 0.53, 0.025], top)
      if (item.kind === 'cabinet') box(parts, [x, h * 0.73, d / 2 + 0.05], [0.13, 0.035, 0.05], '#b69350')
    }
    if (item.kind === 'counter') {
      // Registradora e bandeja de atendimento, ambas sobre o balcão.
      const x = -w / 2 + Math.min(0.5, w / 4)
      box(parts, [x, h + 0.07, 0], [0.35, 0.14, 0.33], '#424c4c')
      box(parts, [x, h + 0.24, -0.08], [0.34, 0.21, 0.09], '#334b4a')
      box(parts, [x, h + 0.245, -0.025], [0.26, 0.14, 0.015], '#b0c5b2')
      box(parts, [w / 2 - 0.42, h + 0.025, 0], [0.47, 0.05, 0.31], '#a8ada0')
    }
  }
  const mesh = new T.Mesh(geometry(parts), material)
  mesh.position.set(center.x, 0, center.z); mesh.rotation.y = yaw
  return mesh
}

function notice(prop: RegionProp) {
  const root = new T.Group()
  const canvas = document.createElement('canvas')
  canvas.width = 512; canvas.height = 512
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#f1e8ce'; ctx.fillRect(0, 0, 512, 512)
  ctx.fillStyle = '#32645a'; ctx.fillRect(0, 0, 512, 102)
  ctx.textAlign = 'center'; ctx.fillStyle = '#fff2db'; ctx.font = 'bold 34px sans-serif'
  ctx.fillText(prop.sign || '', 256, 62, 476)
  ctx.fillStyle = '#394742'; ctx.font = '32px sans-serif'
  for (const [i, line] of (prop.signLines || []).entries()) ctx.fillText(line, 256, 165 + i * 71, 470)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  const plank = new T.Mesh(new T.BoxGeometry(1.05, 1.05, 0.1), new T.MeshStandardMaterial({ color: '#597f73' }))
  plank.position.y = 1.02
  root.add(plank)
  const panel = new T.Mesh(new T.PlaneGeometry(0.94, 0.94), new T.MeshBasicMaterial({ map: texture, side: T.DoubleSide }))
  panel.position.set(0, 1.02, 0.06); root.add(panel)
  for (const x of [-0.4, 0.4]) {
    const stand = new T.Mesh(new T.BoxGeometry(0.09, 0.56, 0.4), new T.MeshStandardMaterial({ color: '#795e44' }))
    stand.position.set(x, 0.28, 0); root.add(stand)
  }
  root.position.set(prop.at.x, 0, prop.at.z); root.rotation.y = prop.yaw || 0
  return root
}

export async function mountInterior(region: RegionDef, kit: KitLoader, scene: T.Scene, owned: RegionResources, signal: AbortSignal, getStory: StoryViewSource): Promise<RegionVisual> {
  const recipe = region.interior!
  const { width: w, depth: d } = region.size
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
  scene.background = new T.Color(region.palette.sky)
  scene.add(new T.HemisphereLight('#fff6e3', '#958974', 2.1))
  const sun = new T.DirectionalLight(region.palette.sun, 2.3)
  sun.position.set(3, 10, 6); scene.add(sun)
  const parts: Part = []
  box(parts, [0, -0.19, 0], [w + 0.22, 0.36, d + 0.22], recipe.trim)
  // Ladrilho em duas cores com juntas pequenas, em uma malha estática.
  const nx = Math.ceil(w / 0.65), nz = Math.ceil(d / 0.65)
  for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
    box(parts, [(x + 0.5) * w / nx - w / 2, -0.025, (z + 0.5) * d / nz - d / 2],
      [w / nx - 0.016, 0.05, d / nz - 0.016], (x + z) % 2 ? recipe.floor : recipe.floorAccent)
  }
  const floor = new T.Mesh(geometry(parts), material)
  scene.add(floor)
  const walls: Part = []
  // Fundo e lado esquerdo acima do rodapé; recorta também ao orbitar por trás.
  // As paredes baixas sempre delimitam a superfície de navegação.
  const north: Part = [], west: Part = []
  box(walls, [0, 0.17, -d / 2 + 0.09], [w, 0.34, 0.18], recipe.trim)
  box(walls, [-w / 2 + 0.09, 0.17, 0], [0.18, 0.34, d], recipe.trim)
  box(north, [0, 1.42, -d / 2 + 0.09], [w, 2.16, 0.18], recipe.walls)
  box(west, [-w / 2 + 0.09, 1.07, 0], [0.18, 1.46, d], recipe.walls)
  box(north, [0, 2.5, -d / 2 + 0.09], [w, 0.09, 0.19], recipe.trim)
  box(west, [-w / 2 + 0.09, 1.8, 0], [0.19, 0.09, d], recipe.trim)
  const northWall = new T.Mesh(geometry(north), material), westWall = new T.Mesh(geometry(west), material)
  scene.add(northWall, westWall)
  box(walls, [w / 2 - 0.09, 0.17, 0], [0.18, 0.34, d], recipe.trim)
  const doorX = recipe.doorX, doorWidth = 1.4, z = d / 2 - 0.09
  const left = doorX - doorWidth / 2 + w / 2, right = w / 2 - doorX - doorWidth / 2
  box(walls, [-w / 2 + left / 2, 0.17, z], [left, 0.34, 0.18], recipe.trim)
  box(walls, [w / 2 - right / 2, 0.17, z], [right, 0.34, 0.18], recipe.trim)
  // A porta é de fato visível: soleira, batentes, verga e folha aberta.
  box(walls, [doorX, 0.035, z - 0.08], [doorWidth, 0.07, 0.42], '#ad946c')
  for (const sign of [-1, 1]) box(walls, [doorX + sign * doorWidth / 2, 1.12, z], [0.12, 2.24, 0.18], recipe.wood)
  box(walls, [doorX, 2.24, z], [doorWidth + 0.12, 0.13, 0.18], recipe.wood)
  const door = new T.Mesh(geometry(walls), material)
  scene.add(door)
  const leaf = new T.Group()
  const leafParts: Part = []
  box(leafParts, [0, 1.06, 0], [0.12, 2.12, 1.22], recipe.trim)
  box(leafParts, [-0.078, 1.52, 0], [0.04, 0.72, 0.84], '#d1ddd1')
  box(leafParts, [-0.13, 0.95, 0.43], [0.12, 0.08, 0.15], '#c5a45a')
  leaf.add(new T.Mesh(geometry(leafParts), material))
  // Folha abre para fora do recorte navegável, sem colisor dentro da sala.
  leaf.position.set(doorX - 0.63, 0, z + 0.62); scene.add(leaf)
  const exit = region.exits.find(e => e.kind === 'door')!
  const plaque = label(exit.sign || 'Ausgang', 0.24, '#416b5e', '#fff5dd')
  plaque.position.set(doorX, 2.46, z); scene.add(plaque)
  // Só o batente/soleira (não as demais paredes) recebe o hit de porta.
  const doorPick = new T.Mesh(new T.BoxGeometry(doorWidth, 2.25, 0.45), new T.MeshBasicMaterial({ visible: false }))
  doorPick.position.set(doorX, 1.125, z)
  scene.add(doorPick)
  const picks: RegionVisual['picks'][number][] = [{ kind: 'door', id: exit.id, object: doorPick }, { kind: 'door', id: exit.id, object: plaque }]
  const furnitureMesh = new Map(recipe.furniture.map(item => [item.id, furniture(item, recipe, material)]))
  scene.add(...furnitureMesh.values())
  const storyProps = []
  for (const prop of region.props) {
    if (prop.appearance.light.startsWith('story/')) {
      const entry = mountStoryProp(prop, region, material, getStory, picks)
      storyProps.push(entry); scene.add(entry.root)
      continue
    }
    if (prop.appearance.light !== 'interior/sign') continue
    const sign = notice(prop); scene.add(sign)
    if (prop.access) picks.push({ kind: 'prop', id: prop.id, object: sign })
  }
  const avatar = await person({ model: 'adventurer', colors: { Green: '#708053', LightGreen: '#9a9f62' } }, '', undefined, kit)
  scene.add(avatar.root); owned.animate(avatar.mixer)
  const residents = await Promise.all(region.residents.map(async resident => {
    const rig = await person(storyResidentLook(resident.id) || { model: resident.appearance.light === 'resident/woman' ? 'woman' : 'worker',
      colors: { Shirt: '#eee6d5', Pants: '#476b67', Skin: '#e0b48a', Hair: '#6e4d38' } }, '', undefined, kit)
    rig.root.position.set(resident.at.x, 0, resident.at.z)
    const badge = label(resident.name, 0.25, '#416b5e', '#fff5dd')
    badge.position.set(resident.at.x, 2.03, resident.at.z)
    scene.add(rig.root, badge); owned.animate(rig.mixer)
    picks.push({ kind: 'resident', id: resident.id, object: rig.root }, { kind: 'resident', id: resident.id, object: badge })
    return { resident, rig, badge }
  }))
  const marker = new T.Mesh(new T.RingGeometry(0.34, 0.43, 32).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ color: '#f6ce68', side: T.DoubleSide }))
  scene.add(marker)
  const shadowMaterial = new T.MeshBasicMaterial({ color: '#5e4d37', transparent: true, opacity: 0.18, depthWrite: false })
  const shadowGeometry = new T.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2)
  const shadow = new T.Mesh(shadowGeometry, shadowMaterial)
  scene.add(shadow)
  for (const entry of residents) {
    const { resident } = entry
    const contact = new T.Mesh(shadowGeometry, shadowMaterial)
    contact.position.set(resident.at.x, 0.012, resident.at.z); scene.add(contact)
    Object.assign(entry, { contact })
  }
  signal.throwIfAborted()
  return {
    scene, ground: [floor], picks, cameraBlocks: [],
    occluders: [
      { object: northWall, at: { x: 0, z: -d / 2 }, radius: w / 2 },
      { object: westWall, at: { x: -w / 2, z: 0 }, radius: d / 2 },
    ],
    update(actor, target, dt) {
      avatar.root.position.set(actor.x, actor.y, actor.z); avatar.root.rotation.y = actor.yaw
      play(avatar, actor.speed > 3 ? 'run' : actor.speed > 0.25 ? 'walk' : 'idle')
      avatar.mixer?.update(dt)
      shadow.position.set(actor.x, 0.012, actor.z)
      marker.visible = !!target
      if (target) marker.position.set(target.x, 0.026, target.z)
      for (const entry of storyProps) entry.tick(actor, dt)
      const view = getStory()
      const chair = furnitureMesh.get('zweiter-stuhl')
      if (chair) chair.rotation.y = view.prop(region.id, 'zweiter-stuhl') === 'convidado' ? Math.PI*.8 : 0
      for (const { resident, rig, badge, contact } of residents as (typeof residents[number] & { contact: T.Mesh })[]) {
        const live = view.visible(region.id, resident.id, 'resident')
        rig.root.visible = contact.visible = live
        badge.visible = live && distance(resident.at, actor) < 5
        rig.root.rotation.y = Math.atan2(actor.x - resident.at.x, actor.z - resident.at.z)
        rig.mixer?.update(dt)
      }
    },
    dispose: () => owned.dispose(),
  }
}
