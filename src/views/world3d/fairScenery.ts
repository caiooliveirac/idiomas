// Peças originais, agrupadas por objeto do mundo, sem imagens, modelos ou fontes externas.
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { BRANDT_STALL, MEIER_STALL, FAIR_ANCHORS } from '../../lib/world/fair'
import type { Prop } from '../../lib/world/worlds'

// Cor por vértice permite desenhar pedra, madeira, papel e metal numa mesma chamada.
class Parts {
  private readonly parts: THREE.BufferGeometry[] = []

  shape(geometry: THREE.BufferGeometry, color: string, x: number, y: number, z: number, rotation = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    if (g !== geometry) geometry.dispose()
    g.deleteAttribute('uv')
    g.rotateY(rotation)
    g.translate(x, y, z)
    const rgb = new THREE.Color(color)
    const colors = new Float32Array(g.getAttribute('position').count * 3)
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i)
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    this.parts.push(g)
  }

  box(color: string, x: number, y: number, z: number, w: number, h: number, d: number, rotation = 0) {
    this.shape(new THREE.BoxGeometry(w, h, d), color, x, y, z, rotation)
  }

  finish(name: string) {
    const mesh = new THREE.Mesh(mergeGeometries(this.parts), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.84 }))
    this.parts.forEach(p => p.dispose())
    mesh.name = name
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
}

export function fairStall(p: Prop): THREE.Group | undefined {
  if (p.station !== BRANDT_STALL && p.station !== MEIER_STALL) return undefined
  const brandt = p.station === BRANDT_STALL
  const pieces = new Parts()
  const wood = '#785337', brass = '#b89455'
  pieces.box(wood, 0, 0.87, 0, 2.55, 0.16, 1.15)
  for (const x of [-1.08, 1.08]) for (const z of [-0.43, 0.43]) {
    pieces.box(wood, x, 0.44, z, 0.12, 0.88, 0.12)
    if (brandt) pieces.box(wood, x, 1.69, z, 0.07, 1.55, 0.07)
  }
  pieces.box(brandt ? '#384f49' : '#47617a', 0, 0.76, 0.59, 2.45, 0.39, 0.045)
  if (brandt) {
    // Lona de listras coloridas, a máquina fotográfica de fole e a almofada circular vazia.
    for (let i = 0; i < 9; i++) {
      const stripe = i % 2 ? '#f0d8a6' : '#97463f'
      const x = (i - 4) * 0.31
      const canopy = new THREE.BoxGeometry(0.311, 0.08, 1.72)
      canopy.rotateX(0.12)
      pieces.shape(canopy, stripe, x, 2.55, 0)
      pieces.box(stripe, x, 2.36, 0.83, 0.311, 0.18, 0.045)
    }
    pieces.box('#472f25', -0.62, 1.16, -0.03, 0.56, 0.42, 0.38)
    for (let j = 0; j < 4; j++) pieces.box('#332d29', -0.62, 1.19, 0.17 + j * 0.055, 0.32 - j * 0.02, 0.27 - j * 0.02, 0.045)
    pieces.box(brass, -0.62, 1.2, 0.37, 0.20, 0.15, 0.05)
    pieces.shape(new THREE.CylinderGeometry(0.26, 0.27, 0.06, 20), '#41605b', 0.6, 0.98, 0)
    for (let i = 0; i < 3; i++) {
      const x = -0.08 + i * 0.03, z = 0.03 * i
      pieces.box('#e2cfaa', x, 0.96 + i * 0.013, z, 0.31, 0.012, 0.4, i * 0.12)
    }
  } else {
    for (let j = 0; j < 3; j++) {
      const x = (j - 1) * 0.72
      pieces.box('#ad8653', x, 1.0, 0, 0.67, 0.12, 0.76)
      pieces.box('#403931', x, 1.065, 0, 0.59, 0.02, 0.67)
      pieces.shape(new THREE.CylinderGeometry(0.17, 0.18, 0.025 + 0.015 * j, 16), '#adbcb8', x, 1.1, 0)
      pieces.box('#eee2bf', x, 1.085, 0.25, 0.27, 0.012, 0.09)
    }
  }
  const group = new THREE.Group()
  group.name = p.station!
  group.position.set(p.x, 0, p.z)
  group.add(pieces.finish(p.text![0]))
  if (brandt) {
    const dial = new Parts()
    dial.shape(new THREE.CylinderGeometry(0.215, 0.20, 0.08, 24), brass, 0.6, 1.06, 0)
    dial.shape(new THREE.CylinderGeometry(0.177, 0.177, 0.02, 24), '#f0ddb2', 0.6, 1.11, 0)
    dial.box('#9b3a36', 0.59, 1.13, -0.05, 0.038, 0.015, 0.14, 0.14)
    dial.box('#353e45', 0.61, 1.13, 0.085, 0.038, 0.015, 0.14, 0.14)
    // Cavalete inclinado para que se veja o mostrador mesmo à altura de um visitante.
    const compass = dial.finish('B 17')
    compass.geometry.translate(-0.6, -1.015, 0)
    compass.rotation.x = 0.72
    const exhibit = FAIR_ANCHORS.exhibit
    compass.userData.anchorId = exhibit.id
    compass.position.set(exhibit.x - FAIR_ANCHORS.brandtStall.x, exhibit.y, exhibit.z - FAIR_ANCHORS.brandtStall.z)
    compass.visible = false
    group.add(compass)
  }
  return group
}

export function fairSquare() {
  const pieces = new Parts()
  // Bächle raso contornado por arenito e interrompido por passagens niveladas.
  for (const [left, right] of [[-22, -11], [-9.7, 1.6], [3, 16], [17.5, 22]]) {
    const x = (left + right) / 2, length = right - left
    pieces.box('#668e93', x, 0.034, -3.25, length, 0.018, 0.43)
    pieces.box('#b9a48c', x, 0.05, -3.55, length, 0.053, 0.17)
    pieces.box('#b9a48c', x, 0.05, -2.95, length, 0.053, 0.17)
    for (let i = 0.5; i < length; i += 1.55) pieces.box('#a2c0be', left + i, 0.048, -3.23, 0.36, 0.01, 0.037, -0.08)
  }
  // Massa quadrada de arenito, piso octogonal e flecha vazada: silhueta inspirada no Münster.
  // Landmark cênico além dos limites caminháveis; nenhuma porta ou endereço inventado.
  const x = 38, z = -43
  const stone = '#a36552', trim = '#bf8568'
  pieces.box(stone, x, 5, z, 5.4, 10, 5.4)
  for (const dx of [-2.62, 2.62]) for (const dz of [-2.62, 2.62]) {
    pieces.box(trim, x + dx, 5, z + dz, 0.55, 10.2, 0.55)
    pieces.shape(new THREE.ConeGeometry(0.45, 2.0, 4), trim, x + dx, 11.25, z + dz, Math.PI / 4)
  }
  pieces.box(trim, x, 10, z, 5.9, 0.46, 5.9)
  pieces.shape(new THREE.CylinderGeometry(2.24, 2.72, 1.1, 8), stone, x, 10.78, z)
  pieces.shape(new THREE.CylinderGeometry(2.16, 2.24, 3.1, 8), stone, x, 12.8, z)
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * Math.PI / 4, nx = Math.sin(angle), nz = Math.cos(angle)
    pieces.box('#603d37', x + nx * 2.04, 12.9, z + nz * 2.04, 0.67, 1.98, 0.12, angle)
    const rib = new THREE.CylinderGeometry(0.065, 0.17, 7.06, 5)
    rib.rotateZ(Math.atan2(1.99, 6.72))
    rib.rotateY(-angle)
    pieces.shape(rib, trim, x + Math.cos(angle) * 1.015, 17.68, z + Math.sin(angle) * 1.015)
  }
  for (let i = 0; i < 4; i++) {
    const radius = 1.96 - i * 0.45, y = 14.5 + i * 1.5
    const ring = new THREE.TorusGeometry(radius, 0.085, 4, 8)
    ring.rotateX(Math.PI / 2)
    ring.rotateY(Math.PI / 8)
    pieces.shape(ring, stone, x, y, z)
  }
  pieces.shape(new THREE.ConeGeometry(0.25, 1.15, 8), trim, x, 21.38, z)
  return pieces.finish('Münsterplatz')
}
