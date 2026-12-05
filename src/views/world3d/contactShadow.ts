// Sombra de contato (luz e render, 05/12/2026): um disco escuro e macio sob cada pessoa e bicho. Custa um quad
// transparente por boneco e ancora o pé no chão mesmo onde o mapa de sombra não chega (perfil leve, longe do jogador)
// ou onde ele é borrado demais para mostrar o contato. Junto com o mapa de sombra, escurece só o miolo sob o pé.
import * as THREE from 'three'

let tex: THREE.Texture | null = null
let geo: THREE.PlaneGeometry | null = null
let mat: THREE.MeshBasicMaterial | null = null

function texture() {
  if (tex) return tex
  const c = document.createElement('canvas'); c.width = c.height = 64
  const g = c.getContext('2d')!
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  r.addColorStop(0, 'rgba(0,0,0,0.7)'); r.addColorStop(0.4, 'rgba(0,0,0,0.42)'); r.addColorStop(1, 'rgba(0,0,0,0)')
  g.fillStyle = r; g.fillRect(0, 0, 64, 64)
  tex = new THREE.CanvasTexture(c)
  return tex
}

/** Põe o disco sob `root` (filho dele, segue posição e escala). `w` e `d` em metros, antes da escala do root. */
export function addContactShadow(root: THREE.Object3D, w = 0.9, d = 0.9) {
  geo ||= new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  mat ||= new THREE.MeshBasicMaterial({ map: texture(), transparent: true, depthWrite: false, toneMapped: false, fog: true })
  const m = new THREE.Mesh(geo, mat)
  m.scale.set(w, 1, d); m.position.y = 0.015; m.renderOrder = 1
  m.userData.contactShadow = true; m.userData.keep = true
  m.castShadow = false; m.receiveShadow = false
  root.add(m)
  return m
}

/** O dispose geral do motor percorre a cena; isto zera o cache para a próxima cena recriar. */
export function resetContactShadows() { tex = null; geo = null; mat = null }
