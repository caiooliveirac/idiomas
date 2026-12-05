// Sistema de sprites pré-renderizados de 8 direções (Protótipo B · HD-2D).
// Cada personagem é um plano vertical billboard cilíndrico (rotação apenas em Y)
// com alpha-cutout + depthWrite=true: garante oclusão perfeita no Z-buffer atrás e
// na frente da fonte, árvores e fachadas em qualquer ângulo de câmera.
import * as T from 'three'
import type { DayPhase } from '../../visual/render'
import type { SpriteSheetMeta } from './manifest'

const IDLE_SEQUENCE = [0, 1, 0, 3, 0, 1, 2, 3] as const
const WALK_FRAMES = [4, 5, 6, 7] as const

/**
 * Converte a orientação mundial do personagem e o vetor até a câmera na linha (0..7)
 * correspondente da folha de sprites:
 * 0=S (frente), 1=SW (frente-dir), 2=W (dir), 3=NW (costas-dir),
 * 4=N (costas), 5=NE (costas-esq), 6=E (esq), 7=SE (frente-esq).
 */
export function directionRowFromRelativeYaw(actorYaw: number, toCameraYaw: number): number {
  const twoPi = Math.PI * 2
  const norm = ((actorYaw - toCameraYaw) % twoPi + twoPi) % twoPi
  return Math.round(norm / (Math.PI / 4)) % 8
}

/** Calcula o índice de coluna (0..7) a partir da velocidade e da fase acumulada. */
export function frameColForMotion(speed: number, walkPhase: number, idlePhase: number): number {
  if (speed > 0.15) {
    return WALK_FRAMES[Math.floor(Math.max(0, walkPhase)) % WALK_FRAMES.length]
  }
  return IDLE_SEQUENCE[Math.floor(Math.max(0, idlePhase)) % IDLE_SEQUENCE.length]
}

const PHASE_TINT: Record<DayPhase, { tint: T.Color; rim: T.Color; rimPower: number }> = {
  manha: { tint: new T.Color('#fff9ee'), rim: new T.Color('#ffe8be'), rimPower: 0.14 },
  tarde: { tint: new T.Color('#fff5e6'), rim: new T.Color('#ffdca4'), rimPower: 0.18 },
  entardecer: { tint: new T.Color('#f6cca8'), rim: new T.Color('#ffb974'), rimPower: 0.24 },
  noite: { tint: new T.Color('#8ea5d4'), rim: new T.Color('#ffda92'), rimPower: 0.26 },
}

const sharedQuadGeometry = new T.PlaneGeometry(1, 1)
// Pivô exatamente na sola dos pés (pequeno offset -0.06 compensa margem inferior da célula)
sharedQuadGeometry.translate(0, 0.44, 0)

export interface CharacterSpriteOptions {
  texture: T.Texture
  meta: SpriteSheetMeta
  worldHeight?: number
  hueShift?: number
  saturation?: number
  seed?: number
}

export class CharacterSprite {
  readonly group: T.Group
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  readonly shadow: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
  private readonly uniforms: {
    uMap: { value: T.Texture }
    uGrid: { value: T.Vector2 }
    uCell: { value: T.Vector2 }
    uTint: { value: T.Color }
    uRim: { value: T.Color }
    uRimPower: { value: number }
    uHueShift: { value: number }
    uSat: { value: number }
    uHighlight: { value: number }
    fogColor: { value: T.Color }
    fogNear: { value: number }
    fogFar: { value: number }
  }
  private walkPhase = 0
  private idlePhase: number
  private worldYaw = 0
  private lastSpeed = 0
  private currentRow = 0
  private currentCol = 0

  constructor(options: CharacterSpriteOptions, contactTex: T.Texture) {
    const height = options.worldHeight ?? 2.15
    this.idlePhase = (options.seed ?? 0) * 3.7

    this.uniforms = {
      uMap: { value: options.texture },
      uGrid: { value: new T.Vector2(options.meta.cols, options.meta.rows) },
      uCell: { value: new T.Vector2(0, 0) },
      uTint: { value: new T.Color('#fff5e6') },
      uRim: { value: new T.Color('#ffdca4') },
      uRimPower: { value: 0.16 },
      uHueShift: { value: options.hueShift ?? 0 },
      uSat: { value: options.saturation ?? 1.0 },
      uHighlight: { value: 0.0 },
      fogColor: { value: new T.Color('#c3d8ce') },
      fogNear: { value: 30 },
      fogFar: { value: 95 },
    }

    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      side: T.DoubleSide,
      transparent: false,
      depthWrite: true,
      depthTest: true,
      fog: true,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying float vFogDepth;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          vFogDepth = -mvPosition.z;
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap;
        uniform vec2 uGrid;
        uniform vec2 uCell;
        uniform vec3 uTint;
        uniform vec3 uRim;
        uniform float uRimPower;
        uniform float uHueShift;
        uniform float uSat;
        uniform float uHighlight;
        uniform vec3 fogColor;
        uniform float fogNear;
        uniform float fogFar;
        varying vec2 vUv;
        varying float vFogDepth;

        vec3 shiftHue(vec3 c, float angle) {
          if (abs(angle) < 0.001) return c;
          const vec3 k = vec3(0.57735, 0.57735, 0.57735);
          float cosA = cos(angle);
          return c * cosA + cross(k, c) * sin(angle) + k * dot(k, c) * (1.0 - cosA);
        }

        void main() {
          // Margem de 0.75 texel por célula para eliminar sangramento de células vizinhas
          vec2 cellSize = 1.0 / uGrid;
          vec2 inset = cellSize * 0.012;
          // Linha 0 fica no topo da imagem (UV.y = 1 - cellSize.y .. 1)
          vec2 uvMin = vec2(uCell.x * cellSize.x, 1.0 - (uCell.y + 1.0) * cellSize.y) + inset;
          vec2 uvMax = uvMin + cellSize - inset * 2.0;
          vec2 sampleUv = mix(uvMin, uvMax, vUv);

          vec4 tex = texture2D(uMap, sampleUv);
          if (tex.a < 0.42) discard;

          vec3 col = tex.rgb;
          // Variação sutil restrita às roupas (metade inferior vUv.y < 0.48), preservando 100% rosto, cabelo e chapéu!
          float luma = dot(col, vec3(0.299, 0.587, 0.114));
          float maxC = max(col.r, max(col.g, col.b));
          float minC = min(col.r, min(col.g, col.b));
          float sat = maxC - minC;
          if (abs(uHueShift) > 0.001 && vUv.y < 0.48 && luma > 0.14 && sat > 0.10) {
            col = mix(col, clamp(shiftHue(col, uHueShift * 0.55), 0.0, 1.0), 0.72);
          }
          col = mix(vec3(luma), col, uSat);
          col *= uTint;

          // Leve aquecimento de borda superior (sol de fim de tarde)
          float topGlow = smoothstep(0.55, 0.96, vUv.y) * uRimPower;
          col += uRim * topGlow * (0.35 + 0.65 * luma);

          // Realce sutil quando o jogador está perto para conversar
          col = mix(col, col * 1.12 + vec3(0.06, 0.045, 0.02), uHighlight);

          // Névoa atmosférica coerente com a cena 3D
          float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          col = mix(col, fogColor, fogFactor * 0.85);

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    })

    this.mesh = new T.Mesh(sharedQuadGeometry, material)
    this.mesh.scale.set(height, height, 1)
    this.mesh.frustumCulled = true

    const shadowGeo = new T.PlaneGeometry(1.18, 0.92).rotateX(-Math.PI / 2)
    const shadowMat = new T.MeshBasicMaterial({
      map: contactTex,
      color: '#463858',
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    })
    this.shadow = new T.Mesh(shadowGeo, shadowMat)
    this.shadow.position.y = 0.026

    this.group = new T.Group()
    this.group.add(this.shadow, this.mesh)
  }

  setPosition(x: number, y: number, z: number) {
    this.group.position.set(x, y, z)
  }

  setHighlight(amount: number) {
    this.uniforms.uHighlight.value = amount
  }

  setPhase(phase: DayPhase, fogColor: T.Color, fogNear: number, fogFar: number) {
    const p = PHASE_TINT[phase]
    this.uniforms.uTint.value.copy(p.tint)
    this.uniforms.uRim.value.copy(p.rim)
    this.uniforms.uRimPower.value = p.rimPower
    this.uniforms.fogColor.value.copy(fogColor)
    this.uniforms.fogNear.value = fogNear
    this.uniforms.fogFar.value = fogFar
  }

  updateMotion(yaw: number, speed: number, dt: number) {
    this.worldYaw = yaw
    this.lastSpeed = speed
    if (speed > 0.15) {
      // Avança o ciclo de caminhada proporcional à distância real (zero deslizamento!)
      this.walkPhase += speed * dt * 2.15
    } else {
      this.idlePhase += dt * 2.2
    }
    this.currentCol = frameColForMotion(speed, this.walkPhase, this.idlePhase)
    this.uniforms.uCell.value.x = this.currentCol

    // Pulso sutil da sombra de contato nos quadros de passagem da caminhada
    const bounce = speed > 0.15 && (this.currentCol === 5 || this.currentCol === 7) ? 0.88 : 1.0
    this.shadow.scale.set(bounce, 1, bounce)
  }

  orientToCamera(camera: T.PerspectiveCamera) {
    const pos = this.group.position
    const toCam = Math.atan2(camera.position.x - pos.x, camera.position.z - pos.z)
    this.mesh.rotation.y = toCam
    this.currentRow = directionRowFromRelativeYaw(this.worldYaw, toCam)
    this.uniforms.uCell.value.y = this.currentRow
  }

  debugState() {
    return { row: this.currentRow, col: this.currentCol, yaw: this.worldYaw, speed: this.lastSpeed }
  }

  dispose() {
    this.mesh.material.dispose()
    this.shadow.geometry.dispose()
    this.shadow.material.dispose()
  }
}

/** Escolhe a folha de sprite certa para cada residente fixo ou morador de rotina de Freiburg. */
export function spriteIdForResident(residentId: string, role?: string, name?: string): { id: string; hueShift?: number } {
  const key = residentId.toLowerCase()
  const label = (name || '').toLowerCase()
  if (key === 'hug' || label.includes('frau hug')) return { id: 'frau_hug' }
  if (key === 'mercado' || key === 'frau-yilmaz' || label.includes('yilmaz')) return { id: 'frau_yilmaz' }
  if (key === 'consulta' || label.includes('weber')) return { id: 'dr_weber' }
  if (key === 'pitch' || label.includes('lena')) return { id: 'lena' }
  if (key === 'keller' || key === 'frau-keller' || label.includes('keller')) return { id: 'frau_keller' }
  if (role === 'Bibliotecária' || label.includes('lindner')) return { id: 'frau_lindner' }
  if (role === 'Radialista' || label.includes('jonas')) return { id: 'jonas' }
  if (role === 'Arquivista' || label.includes('albers') || label.includes('kranz') || label.includes('dompteurin')) {
    return { id: 'townsfolk_f', hueShift: 0.42 }
  }
  if (role === 'Pregoeiro' || role === 'Mestre de Combos' || role === 'Guarda da Arena') {
    return { id: 'townsfolk_m', hueShift: role === 'Pregoeiro' ? -0.35 : 0.55 }
  }
  return { id: label.includes('frau') || label.includes('inès') || label.includes('camille') || label.includes('lucie') ? 'townsfolk_f' : 'townsfolk_m' }
}

/** Mapeamento determinístico de um morador de rotina para sprite + leve variação de matiz. */
export function spriteIdForTownsfolk(id: string, name: string): { id: string; hueShift: number } {
  const lower = name.toLowerCase()
  if (id === 'frau-hug' || lower.includes('frau hug')) return { id: 'frau_hug', hueShift: 0 }
  if (id === 'frau-yilmaz' || lower.includes('yilmaz')) return { id: 'frau_yilmaz', hueShift: 0 }
  if (id === 'frau-keller' || lower.includes('keller')) return { id: 'frau_keller', hueShift: 0 }
  if (id === 'frau-lindner' || lower.includes('lindner')) return { id: 'frau_lindner', hueShift: 0 }
  if (lower.includes('weber')) return { id: 'dr_weber', hueShift: 0 }
  if (lower.includes('lena')) return { id: 'lena', hueShift: 0 }
  if (lower.includes('jonas')) return { id: 'jonas', hueShift: 0 }

  let h = 2166136261
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619)
  const fem = /\b(frau|anna|mia|klara|sofia|hannah|sabine|petra|nina|elena|clara|marie|lisa|heike|ursula|susanne|katrin|sommer|maier|becker)\b/i.test(lower)
  const pool = fem ? ['townsfolk_f', 'frau_keller', 'frau_lindner', 'lena'] : ['townsfolk_m', 'jonas']
  const picked = pool[(h >>> 0) % pool.length]
  const hueShift = (((h >>> 8) % 9) - 4) * 0.24
  return { id: picked, hueShift }
}
