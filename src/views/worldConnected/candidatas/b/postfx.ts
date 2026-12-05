// Pós-processamento leve HD-2D (Protótipo B):
// 1 passagem única de shader com tilt-shift suave de diorama nas bordas superior e inferior,
// realce quente de fim de tarde e vinheta delicada. Ativo em perfil Alto (desktop);
// contornado em modo Leve (celular) para manter draw calls e custo no mínimo.
import * as T from 'three'
import type { Quality } from '../../visual/render'

export function createHd2dPostPass(renderer: T.WebGLRenderer, scene: T.Scene) {
  const canFilter = renderer.extensions.has('EXT_color_buffer_float')
  const bufferSize = new T.Vector2()
  let target: T.WebGLRenderTarget | null = null

  const postScene = new T.Scene()
  const postCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    tDiffuse: { value: null as T.Texture | null },
    uTexel: { value: new T.Vector2(1 / 1280, 1 / 720) },
    uNight: { value: 0.0 },
  }

  const quadMat = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform vec2 uTexel;
      uniform float uNight;
      varying vec2 vUv;

      void main() {
        // Banda central (18%..80% da altura) permanece 100% nítida (0 amostras extras de blur!).
        float edgeTop = smoothstep(0.78, 0.99, vUv.y);
        float edgeBot = smoothstep(0.18, 0.01, vUv.y);
        float blurAmt = max(edgeTop, edgeBot) * 2.0;

        vec3 col = texture2D(tDiffuse, vUv).rgb;
        if (blurAmt > 0.05) {
          vec2 off = uTexel * blurAmt;
          vec3 acc = col * 0.40;
          acc += texture2D(tDiffuse, vUv + vec2(off.x, off.y)).rgb * 0.15;
          acc += texture2D(tDiffuse, vUv + vec2(-off.x, off.y)).rgb * 0.15;
          acc += texture2D(tDiffuse, vUv + vec2(off.x, -off.y)).rgb * 0.15;
          acc += texture2D(tDiffuse, vUv + vec2(-off.x, -off.y)).rgb * 0.15;
          col = mix(col, acc, 0.72);
        }

        // Leve brilho dourado (soft bloom lift) em pontos luminosos (vitrines, Bächle, lanternas)
        float luma = dot(col, vec3(0.299, 0.587, 0.114));
        float hi = smoothstep(0.74, 1.08, luma);
        col += mix(vec3(0.08, 0.055, 0.02), vec3(0.05, 0.06, 0.09), uNight) * hi;

        // Vinheta quente e discreta de livro ilustrado
        vec2 dv = vUv - 0.5;
        float vig = 1.0 - dot(dv, dv) * 0.28;
        col *= mix(0.92, 1.02, clamp(vig, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  })

  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), quadMat)
  postScene.add(quad)

  return {
    render(camera: T.Camera, quality: Quality, directional: boolean, night: number, reduced = false) {
      renderer.shadowMap.enabled = directional
      renderer.shadowMap.type = T.PCFShadowMap

      if (quality === 'alta' && !reduced && canFilter) {
        renderer.getDrawingBufferSize(bufferSize)
        const w = Math.max(1, bufferSize.x)
        const h = Math.max(1, bufferSize.y)
        if (!target) {
          target = new T.WebGLRenderTarget(w, h, { type: T.UnsignedByteType, samples: 0 })
        } else if (target.width !== w || target.height !== h) {
          target.setSize(w, h)
        }
        uniforms.tDiffuse.value = target.texture
        uniforms.uTexel.value.set(1 / w, 1 / h)
        uniforms.uNight.value = night

        renderer.setRenderTarget(target)
        renderer.render(scene, camera)
        renderer.setRenderTarget(null)
        renderer.render(postScene, postCam)
      } else {
        if (target) {
          target.dispose()
          target = null
        }
        renderer.render(scene, camera)
      }
    },
    dispose() {
      target?.dispose()
      target = null
      quad.geometry.dispose()
      quadMat.dispose()
      renderer.shadowMap.enabled = false
    },
  }
}
