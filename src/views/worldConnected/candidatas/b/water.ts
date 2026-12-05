// Água animada de Freiburg (Protótipo B · HD-2D):
// 1) O icônico Bächle (canal de água cristalina de arenito atravessando a praça)
//    com pontinhas de madeira e um Bächleboot vermelho navegando suavemente.
// 2) Água da fonte octogonal de arenito + 4 jatos parabólicos cintilantes.
import * as T from 'three'
import { heightAt, type RegionDef } from '../../../../lib/world/region'

function createWaterShaderMaterial(clock: { value: number }, flowSpeed = 1.0) {
  return new T.ShaderMaterial({
    fog: true,
    uniforms: {
      ...T.UniformsUtils.clone(T.UniformsLib.fog),
      uClock: clock,
      uFlow: { value: flowSpeed },
      uNight: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorld;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uClock;
      uniform float uFlow;
      uniform float uNight;
      varying vec2 vUv;
      varying vec3 vWorld;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vWorld.xz;
        float flow = uClock * 1.45 * uFlow;
        float w1 = sin(p.y * 5.2 + p.x * 2.1 - flow * 2.2);
        float w2 = cos(p.x * 8.4 - p.y * 3.8 + flow * 1.6);
        float w3 = sin((p.x + p.y) * 11.0 - flow * 3.1);

        // Paleta Bächle da Art Bible: turquesa #4FA3A5 + reflexo quente #FFF4D6
        vec3 deep = mix(vec3(0.14, 0.44, 0.48), vec3(0.08, 0.19, 0.31), uNight);
        vec3 shallow = mix(vec3(0.34, 0.68, 0.69), vec3(0.18, 0.34, 0.48), uNight);
        vec3 glintCol = mix(vec3(1.0, 0.95, 0.82), vec3(0.84, 0.90, 1.0), uNight * 0.7);

        float edgeFade = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
        vec3 col = mix(shallow, deep, 0.45 + 0.35 * edgeFade);
        float ripples = smoothstep(0.55, 0.96, 0.5 + 0.32 * w1 + 0.25 * w2 + 0.15 * w3);
        float sparkle = pow(max(0.0, 0.5 + 0.5 * sin(p.y * 16.0 - flow * 4.5 + w2 * 2.2)), 14.0);
        float foam = (1.0 - edgeFade) * (0.28 + 0.22 * (0.5 + 0.5 * w1));

        col += glintCol * (ripples * 0.28 + sparkle * 0.65 + foam * 0.32);
        gl_FragColor = vec4(col, 1.0);
        #include <fog_fragment>
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  })
}

/** Curva suave do Bächle ao longo da praça de Freiburg (entre a fonte e os bancos, até a Bäckerei Hug). */
function baechleCurvePoints(): T.Vector2[] {
  return [
    new T.Vector2(3.55, -11.4),
    new T.Vector2(2.68, -8.4),
    new T.Vector2(2.34, -5.5),
    new T.Vector2(2.88, -1.2),
    new T.Vector2(3.12, 2.2),
    new T.Vector2(3.68, 6.2),
    new T.Vector2(4.45, 11.4),
  ]
}

export function createBaechleFeature(region: RegionDef, sandstoneTex: T.Texture) {
  const root = new T.Group()
  const clock = { value: 0 }
  const waterMat = createWaterShaderMaterial(clock, 1.15)
  const curve = new T.SplineCurve(baechleCurvePoints())
  const samples = 56
  const halfW = 0.30
  const curbW = 0.14

  const waterPos: number[] = []
  const waterUvs: number[] = []
  const waterIdx: number[] = []
  const curbPos: number[] = []
  const curbUvs: number[] = []
  const curbIdx: number[] = []

  const pts = curve.getPoints(samples)
  for (let i = 0; i <= samples; i++) {
    const p = pts[i]
    const prev = pts[Math.max(0, i - 1)]
    const next = pts[Math.min(samples, i + 1)]
    const tx = next.x - prev.x
    const tz = next.y - prev.y
    const len = Math.hypot(tx, tz) || 1
    // Normal lateral no plano XZ
    const nx = -tz / len
    const nz = tx / len
    const y = heightAt(region, { x: p.x, z: p.y }) + 0.032
    const v = i / samples

    // Faixa de água
    waterPos.push(p.x - nx * halfW, y, p.y - nz * halfW)
    waterPos.push(p.x + nx * halfW, y, p.y + nz * halfW)
    waterUvs.push(0, v * 10, 1, v * 10)

    // Dois meios-fios de arenito vermelho flanqueando o canal
    for (const side of [-1, 1]) {
      const inner = halfW * side
      const outer = (halfW + curbW) * side
      curbPos.push(p.x + nx * inner, y + 0.022, p.y + nz * inner)
      curbPos.push(p.x + nx * outer, y + 0.022, p.y + nz * outer)
      curbUvs.push(0, v * 16, 0.35, v * 16)
    }

    if (i < samples) {
      const b = i * 2
      waterIdx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2)
      // Cada amostra empurra 4 vértices de meio-fio (2 esquerda + 2 direita), logo a próxima amostra é +4!
      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const cb = i * 4 + sideIdx * 2
        if (sideIdx === 0) curbIdx.push(cb, cb + 4, cb + 1, cb + 1, cb + 4, cb + 5)
        else curbIdx.push(cb, cb + 1, cb + 4, cb + 1, cb + 5, cb + 4)
      }
    }
  }

  const waterGeo = new T.BufferGeometry()
  waterGeo.setAttribute('position', new T.Float32BufferAttribute(waterPos, 3))
  waterGeo.setAttribute('uv', new T.Float32BufferAttribute(waterUvs, 2))
  waterGeo.setIndex(waterIdx)
  waterGeo.computeVertexNormals()
  root.add(new T.Mesh(waterGeo, waterMat))

  const curbGeo = new T.BufferGeometry()
  curbGeo.setAttribute('position', new T.Float32BufferAttribute(curbPos, 3))
  curbGeo.setAttribute('uv', new T.Float32BufferAttribute(curbUvs, 2))
  curbGeo.setIndex(curbIdx)
  curbGeo.computeVertexNormals()
  const curbMat = new T.MeshStandardMaterial({
    map: sandstoneTex,
    color: '#c78c7d',
    roughness: 0.88,
    side: T.DoubleSide,
  })
  const curbs = new T.Mesh(curbGeo, curbMat)
  curbs.receiveShadow = true
  root.add(curbs)

  // Duas pequenas passadeiras planas de pedra/madeira sobre o Bächle (não bloqueiam navegação)
  const plankMat = new T.MeshStandardMaterial({ color: '#8d6245', roughness: 0.86 })
  for (const t of [0.22, 0.64]) {
    const pt = curve.getPoint(t)
    const tang = curve.getTangent(t)
    const bridge = new T.Mesh(new T.BoxGeometry(1.04, 0.055, 0.88), plankMat)
    bridge.position.set(pt.x, heightAt(region, { x: pt.x, z: pt.y }) + 0.052, pt.y)
    bridge.rotation.y = Math.atan2(tang.x, tang.y)
    bridge.receiveShadow = true
    root.add(bridge)
  }

  // Icônico Bächleboot vermelho de Freiburg navegando suavemente pela corrente!
  const boat = new T.Group()
  const hullMat = new T.MeshStandardMaterial({ color: '#d44536', roughness: 0.65 })
  const deckMat = new T.MeshStandardMaterial({ color: '#c48d56', roughness: 0.78 })
  const sailMat = new T.MeshStandardMaterial({ color: '#f7edd4', roughness: 0.82, side: T.DoubleSide })
  const hull = new T.Mesh(new T.BoxGeometry(0.24, 0.11, 0.44), hullMat)
  hull.position.y = 0.055
  const bow = new T.Mesh(new T.ConeGeometry(0.14, 0.20, 4).rotateX(Math.PI / 2).rotateZ(Math.PI / 4), hullMat)
  bow.position.set(0, 0.06, 0.30)
  const deck = new T.Mesh(new T.BoxGeometry(0.20, 0.03, 0.38), deckMat)
  deck.position.y = 0.115
  const mast = new T.Mesh(new T.CylinderGeometry(0.014, 0.016, 0.44, 6), deckMat)
  mast.position.set(0, 0.32, 0.02)
  const sailGeo = new T.BufferGeometry()
  sailGeo.setAttribute('position', new T.Float32BufferAttribute([
    0, 0.52, 0.02,
    0, 0.16, 0.02,
    0, 0.19, 0.28,
  ], 3))
  sailGeo.computeVertexNormals()
  const sail = new T.Mesh(sailGeo, sailMat)
  boat.add(hull, bow, deck, mast, sail)
  root.add(boat)

  let boatT = 0.12
  return {
    root,
    update(dt: number, night: number) {
      clock.value += dt
      waterMat.uniforms.uNight.value = night
      boatT = (boatT + dt * 0.032) % 1
      const p = curve.getPoint(boatT)
      const tang = curve.getTangent(boatT)
      const y = heightAt(region, { x: p.x, z: p.y }) + 0.036
      boat.position.set(p.x, y + Math.sin(clock.value * 4.2) * 0.012, p.y)
      boat.rotation.y = Math.atan2(tang.x, tang.y)
      boat.rotation.z = Math.sin(clock.value * 3.1) * 0.09
    },
  }
}

export function createFountainWater() {
  const root = new T.Group()
  const clock = { value: 0 }
  const waterMat = createWaterShaderMaterial(clock, 0.7)

  const mainPool = new T.Mesh(new T.CircleGeometry(1.58, 8).rotateX(-Math.PI / 2), waterMat)
  mainPool.position.y = 0.62
  const topPool = new T.Mesh(new T.CircleGeometry(0.42, 16).rotateX(-Math.PI / 2), waterMat)
  topPool.position.y = 1.78
  root.add(mainPool, topPool)

  // 4 arcos contínuos de água jorrando das bicas de bronze para a bacia + gotas instanciadas (1 draw call!)
  const jetMat = new T.MeshBasicMaterial({
    color: '#dff6f4',
    transparent: true,
    opacity: 0.78,
  })
  const droplets: { spout: number; phase: number }[] = []
  for (let spout = 0; spout < 4; spout++) {
    const a = (spout + 0.5) * (Math.PI / 2)
    const arcPts: T.Vector3[] = []
    for (let i = 0; i <= 10; i++) {
      const t = i / 10
      const r = 0.42 + t * 0.72
      const y = 1.62 + Math.sin(t * Math.PI * 0.55) * 0.14 - t * t * 1.12
      arcPts.push(new T.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))
    }
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3(arcPts), 12, 0.026, 6, false)
    root.add(new T.Mesh(tube, jetMat))
    for (let k = 0; k < 3; k++) {
      droplets.push({ spout, phase: k / 3 })
    }
  }
  const dropInst = new T.InstancedMesh(new T.SphereGeometry(0.038, 6, 5), jetMat, droplets.length)
  const dropMat4 = new T.Matrix4()
  root.add(dropInst)

  return {
    root,
    update(dt: number, night: number) {
      clock.value += dt
      waterMat.uniforms.uNight.value = night
      for (let idx = 0; idx < droplets.length; idx++) {
        const d = droplets[idx]
        const t = (d.phase + clock.value * 0.95) % 1
        const a = (d.spout + 0.5) * (Math.PI / 2)
        const r = 0.42 + t * 0.72
        const y = 1.62 + Math.sin(t * Math.PI * 0.55) * 0.14 - t * t * 1.12
        dropMat4.makeTranslation(Math.cos(a) * r, y, Math.sin(a) * r)
        dropInst.setMatrixAt(idx, dropMat4)
      }
      dropInst.instanceMatrix.needsUpdate = true
    },
  }
}
