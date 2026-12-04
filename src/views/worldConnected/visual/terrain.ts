import * as T from 'three'
import { heightAt, type Point, type RegionDef } from '../../../lib/world/region'

const smooth = T.MathUtils.smoothstep
export function landscapeHeight(region: RegionDef, x: number, z: number) {
  const { width, depth } = region.size
  const edge = Math.max(Math.abs(x) - width / 2, Math.abs(z) - depth / 2)
  const base = heightAt(region, { x, z })
  if (edge <= 0) return base
  const rolling = 2.0 + 4.6 * Math.cos(x * 0.086 - 0.2) * Math.sin(z * 0.088 - 0.61)
    + 3 * Math.sin(x * 0.039 + z * 0.074 + 1)
  return base + rolling * smooth(edge, 0, 14)
}

function groundMesh(region: RegionDef, material: T.Material, width: number, depth: number,
  stepX: number, stepZ: number, x = 0, z = 0) {
  const geometry = new T.PlaneGeometry(width, depth, Math.ceil(width / stepX), Math.ceil(depth / stepZ))
    .rotateX(-Math.PI / 2).translate(x, 0, z)
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setY(i, landscapeHeight(region, p.getX(i), p.getZ(i)))
  geometry.computeVertexNormals()
  const mesh = new T.Mesh(geometry, material)
  mesh.receiveShadow = true
  return mesh
}

export function terrain(region: RegionDef) {
  const town = region.terrain.ground.light === 'ground/painted-plaza'
  const segments: T.Vector4[] = []
  for (const path of region.terrain.paths) {
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1], b = path.points[i]
      segments.push(new T.Vector4(a.x, a.z, b.x, b.z))
      if (town && i === path.points.length - 1 && Math.abs(b.x) >= region.size.width / 2) {
        segments.push(new T.Vector4(b.x, b.z, b.x + (b.x - a.x) * 1.8, b.z + (b.z - a.z) * 2.2))
        segments.push(new T.Vector4(b.x + (b.x - a.x) * 1.8, b.z + (b.z - a.z) * 2.2, -76, b.z - 12))
      }
    }
  }
  const material = new T.MeshStandardMaterial({ roughness: 0.94 })
  material.customProgramCacheKey = () => `landscape-${town}-${segments.length}`
  material.onBeforeCompile = shader => {
    shader.uniforms.pathSegments = { value: segments }
    shader.uniforms.pathHalfWidth = { value: (region.terrain.paths[0]?.width || 4) / 2 }
    shader.uniforms.grassBase = { value: new T.Color(region.palette.vegetation) }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 terrainXZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nterrainXZ = position.xz;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec2 terrainXZ;
      uniform vec3 grassBase;
      uniform float pathHalfWidth;
      ${segments.length ? `uniform vec4 pathSegments[${segments.length}];` : ''}
      float terrainHash(vec2 cell) {
        vec3 p = fract(vec3(cell.xyx) * 0.1031);
        p += dot(p, p.yzx + 33.33);
        return fract((p.x + p.y) * p.z);
      }
      float distanceToRoad(vec2 p, vec4 segment) {
        vec2 a = segment.xy, ab = segment.zw - a;
        float t = clamp(dot(p-a, ab) / max(0.0001, dot(ab,ab)), 0.0, 1.0);
        return length(p - (a + t * ab));
      }
    `).replace('#include <color_fragment>', `
      #include <color_fragment>
      vec2 p = terrainXZ;
      float drift = cos(p.x * .58 + cos(p.y * .36) * 1.5) * sin(p.y * .54) * .46
        + cos(p.x * .19 - p.y * .25) * .54;
      float mottle = cos(p.x * 1.77 - sin(p.y * 2.1)) * sin(p.y * 2.7) * .38
        + cos(p.x * 5.8 + p.y * 6.2) * sin(p.y * 4.2 - p.x * 7.1) * .15;
      vec3 grass = grassBase * (0.90 + drift * .15 + mottle * .12);
      float road = 999.0;
      ${segments.map((_, i) => `road = min(road, distanceToRoad(p, pathSegments[${i}]));`).join('\n')}
      float ruts = cos(road / max(pathHalfWidth, 0.1) * 13.0);
      vec3 gravel = vec3(.46, .315, .18) * (1.04 + drift * .15 + mottle * .21 - ruts * .055);
      float meadow = smoothstep(pathHalfWidth * .72, pathHalfWidth * 1.30, road + drift * .4);
      ${town ? `
        // Talhões de contorno irregular. O ângulo do sulco muda entre os dois campos.
        float fieldWest = 1.0 - smoothstep(0.85, 1.05, length((p-vec2(-42.,-15.))/vec2(16.,10.)) + .06 * drift);
        float fieldNorth = 1.0 - smoothstep(.83, 1.07, length((p-vec2(-9.,-33.))/vec2(24.,9.)) + .07 * drift);
        float fieldSouth = 1.0 - smoothstep(.83, 1.03, length((p-vec2(-45.,15.))/vec2(19.,12.)) + .08 * drift);
        float stripe = .5 + .5 * cos(p.x * 3.35 + p.y * 2.45 + (p.y * p.y) * .026);
        grass = mix(grass, vec3(.38,.29,.095) * (.86 + stripe * .23 + mottle * .18), fieldWest * .86);
        grass = mix(grass, vec3(.29,.31,.116) * (.85 + stripe * .24 + drift * .15), fieldNorth * .8);
        grass = mix(grass, vec3(.32,.23,.12) * (.94 + cos(p.x * 2.2 - p.y * 2.7) * .13 + mottle * .15), fieldSouth * .65);

        // Fiadas deslocadas, tonalidade por pedra e escala ampla independente da malha.
        vec2 cobble = vec2(p.x * 2.7 + p.y * .22, p.y * 3.9 - p.x * .31);
        cobble += vec2(sin(p.y * 1.37) + sin(p.x * .62 + p.y * .31), cos(p.x * .91)) * .15;
        cobble.x += mod(floor(cobble.y), 2.0) * 0.5 + terrainHash(vec2(0.0, floor(cobble.y))) * 0.7;
        vec2 brick = floor(cobble);
        float piece = terrainHash(brick);
        vec2 fac = abs(fract(cobble) - 0.5);
        float border = max(fac.x, fac.y) + pow(min(fac.x, fac.y), 3.0) * .85;
        float distanceFade = smoothstep(13.0, 34.0, length(vViewPosition));
        float mortar = smoothstep(.412, .505, border + piece * .026) * (1.0 - distanceFade * .65);
        float beveled = smoothstep(.18, .45, -fract(cobble.y) + .55) * (1.0 - mortar);
        vec3 flagstone = mix(vec3(.36,.31,.242), vec3(.48,.409,.304), piece);
        float weather = cos(p.x * .79 + sin(p.y * .83) * 2.0) * sin(p.y * .71 - p.x * .34);
        flagstone *= 1.0 + drift * .13 + mottle * .11 + beveled * .11 + weather * .115;
        vec3 stone = mix(flagstone, vec3(.215,.192,.158), mortar * .66);
        float townLimit = max(abs(p.x) - 22., abs(p.y) - 18.5);
        float plaza = 1.0 - smoothstep(-.1, 2.2, townLimit + drift * 1.22);
        float courtyard = length(vec2(p.x * .83, p.y));
        float band = smoothstep(6.8, 7.05, courtyard) * (1.0 - smoothstep(7.63, 7.9, courtyard));
        float smallBand = smoothstep(7.17, 7.22, courtyard) * (1.0 - smoothstep(7.47, 7.55, courtyard));
        stone *= 1.0 - band * .34 + smallBand * .22;
        stone = mix(stone, vec3(.40,.335,.244) * (1.0+drift*.16), smoothstep(-2.4, .2, townLimit + drift) * .37);
        diffuseColor.rgb *= mix(mix(gravel, grass, meadow), stone, plaza);
      ` : 'diffuseColor.rgb *= mix(gravel, grass, meadow);'}
    `)
  }

  const { width, depth } = region.size
  const core = groundMesh(region, material, width, depth, 2, 2)
  // Todas as tiras compartilham a mesma borda de 2 m da malha navegável.
  const reach = 72
  const sides = [-1, 1].flatMap(side => [
    groundMesh(region, material, reach, depth, 4, 2, side * (width + reach) / 2, 0),
    groundMesh(region, material, width + 2 * reach, reach, 2, 4, 0, side * (depth + reach) / 2),
  ])
  return { core, sides }
}

export function skyTexture(color: string) {
  const w = 64, h = 32, data = new Uint8Array(w * h * 4)
  const horizon = new T.Color('#e4e5cc'), zenith = new T.Color(color)
  const floor = new T.Color('#7b835f'), mix = new T.Color()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = y / (h - 1), u = x / (w - 1)
    mix.copy(horizon).lerp(v > 0.5 ? zenith : floor, Math.min(1, Math.abs(v - 0.5) * 2.2))
    const glow = Math.exp(-Math.pow((v - 0.67) * 8, 2) - Math.pow((u - 0.62) * 7, 2)) * 0.16
    mix.r += glow; mix.g += glow * 0.66; mix.b += glow * 0.36
    mix.convertLinearToSRGB()
    const i = (y * w + x) * 4
    data[i] = Math.min(255, Math.round(mix.r * 255)); data[i + 1] = Math.min(255, Math.round(mix.g * 255))
    data[i + 2] = Math.min(255, Math.round(mix.b * 255)); data[i + 3] = 255
  }
  const map = new T.DataTexture(data, w, h)
  map.mapping = T.EquirectangularReflectionMapping
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export function contactTexture() {
  const size = 32, data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.hypot((x + 0.5) / size * 2 - 1, (y + 0.5) / size * 2 - 1)
    const i = (y * size + x) * 4
    data[i] = data[i + 1] = data[i + 2] = 255
    data[i + 3] = (1 - smooth(d, 0.08, 1)) * 226
  }
  const map = new T.DataTexture(data, size, size)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

export type Contact = { at: Point; x: number; z: number; lifted?: number }
export function contacts(region: RegionDef, footprints: Contact[], map: T.Texture) {
  const geometry = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  const material = new T.MeshBasicMaterial({ color: '#3e3528', map, transparent: true, opacity: 0.66, depthWrite: false })
  const mesh = new T.InstancedMesh(geometry, material, footprints.length)
  const pose = new T.Matrix4()
  for (const [i, { at, x, z, lifted }] of footprints.entries()) {
    pose.makeScale(x, 1, z).setPosition(at.x, heightAt(region, at) + (lifted || 0.022), at.z)
    mesh.setMatrixAt(i, pose)
  }
  return mesh
}
