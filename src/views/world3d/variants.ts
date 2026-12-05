// W21 (issue #156): figurante recolorido em tempo real. A máscara de regiões (`<id>.regions.png`, um índice por
// pixel) entra no material por onBeforeCompile; a cor de cada região vem da semente (src/lib/world/variants.ts).
// Um material por pessoa, a mesma textura e o mesmo programa para todas (só os uniformes mudam).
import * as THREE from 'three'
import { tints, REGIONS, type Variant } from '../../lib/world/variants'

export interface RegionInfo { file: string; means: (number[] | null)[] }

const masks = new Map<string, Promise<THREE.Texture | null>>()
/** Máscara de índices: sem filtro, sem mipmap e sem conversão de cor (o valor do pixel é o número da região). */
export function loadMask(url: string): Promise<THREE.Texture | null> {
  if (!masks.has(url)) {
    masks.set(url, new THREE.TextureLoader().loadAsync(url).then(t => {
      t.magFilter = t.minFilter = THREE.NearestFilter
      t.generateMipmaps = false
      t.colorSpace = THREE.NoColorSpace
      t.flipY = false // mesmo UV da textura do glTF
      t.needsUpdate = true
      return t
    }).catch(() => null))
  }
  return masks.get(url)!
}

const HEAD = /* glsl */`
uniform sampler2D uRegions;
uniform vec4 uTint[${REGIONS}];
uniform vec3 uInv[${REGIONS}];
`
// depois do map_fragment a cor já está em linear. Pele: razão por canal; resto: luminância relativa vezes a cor nova.
const BODY = /* glsl */`
#ifdef USE_MAP
{
  int ri = int( texture2D( uRegions, vMapUv ).r * 255.0 + 0.5 );
  if ( ri > 0 && ri < ${REGIONS} ) {
    vec4 t = uTint[ ri ];
    if ( t.a > 0.0 ) {
      vec3 c = diffuseColor.rgb;
      vec3 rel = ri == 1 ? c * uInv[ ri ] : vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) * uInv[ ri ].r );
      diffuseColor.rgb = min( t.rgb * pow( max( rel, vec3( 1e-4 ) ), vec3( t.a ) ), vec3( 1.0 ) );
    }
  }
}
#endif
`

/** Clona o material para esta pessoa e liga a máscara e as cores. As texturas do original continuam compartilhadas. */
export function tintMaterial(src: THREE.Material, mask: THREE.Texture, v: Variant, means: (number[] | null)[]): THREE.Material {
  const sm = src as THREE.MeshStandardMaterial
  if (!sm.isMeshStandardMaterial || !sm.map) return src
  const m = sm.clone()
  const ts = tints(v, means)
  const uniforms = {
    uRegions: { value: mask },
    uTint: { value: ts.map(t => new THREE.Vector4(...t.color)) },
    uInv: { value: ts.map(t => new THREE.Vector3(...t.inv)) },
  }
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + HEAD)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + BODY)
  }
  // o mesmo programa serve a todos os figurantes
  m.customProgramCacheKey = () => 'regions-tint-1'
  m.userData.variant = v.seed
  return m
}

/**
 * Ombro e quadril mais largos ou estreitos, só nos vértices dos ossos Hips e Spine2: a escala lateral entra na
 * matriz inversa do osso (bind), então os ossos filhos não herdam nada e a animação não entorta.
 */
export function widen(root: THREE.Object3D, w: number) {
  if (Math.abs(w - 1) < 1e-3) return
  root.traverse(x => {
    const sm = x as THREE.SkinnedMesh
    if (!sm.isSkinnedMesh) return
    const sk = sm.skeleton
    // o clone divide as matrizes com o original: copia antes de mexer
    sk.boneInverses = sk.boneInverses.map(m => m.clone())
    sk.bones.forEach((b, i) => {
      if (!/(Hips|Spine2)$/.test(b.name)) return
      const inv = sk.boneInverses[i]
      // eixo lateral do modelo (x do espaço da malha) visto do osso
      const d = new THREE.Vector3(1, 0, 0).transformDirection(inv)
      const k = w - 1
      const s = new THREE.Matrix4().set(
        1 + k * d.x * d.x, k * d.x * d.y, k * d.x * d.z, 0,
        k * d.y * d.x, 1 + k * d.y * d.y, k * d.y * d.z, 0,
        k * d.z * d.x, k * d.z * d.y, 1 + k * d.z * d.z, 0,
        0, 0, 0, 1,
      )
      inv.premultiply(s)
    })
  })
}
