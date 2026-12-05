// Correção de cor do pós-processamento do desktop (luz e render, 05/12/2026). Roda no buffer linear, antes do
// OutputPass (que aplica o ACES e o sRGB): um pouco mais de saturação (o ACES lava as cores) e vinheta leve
// para o olho ir ao centro, onde está o jogador.
import * as THREE from 'three'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

/** Direção "Stylized Diorama RPG" (Caio, 05/12): luz quente e cor viva. Saturação e calor moram no tone mapping
 *  (custo zero, vale no celular sem pós); o passe do desktop só põe a vinheta. */
export const GRADE = { saturation: 1.0, vignette: 0.28 }
export const LOOK = { saturation: 1.14, warm: [1.04, 1.0, 0.93] as const }

let installed = false
/** ACES + calor + saturação como CustomToneMapping do three (troca a função vazia do chunk uma vez por página). */
export function installDioramaToneMapping() {
  if (installed) return
  installed = true
  const [r, g, b] = LOOK.warm
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    `vec3 CustomToneMapping( vec3 color ) {
      color = ACESFilmicToneMapping( color * vec3( ${r.toFixed(3)}, ${g.toFixed(3)}, ${b.toFixed(3)} ) );
      float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
      return clamp( mix( vec3( l ), color, ${LOOK.saturation.toFixed(3)} ), 0.0, 1.0 );
    }`,
  )
}

export function gradePass() {
  return new ShaderPass({
    name: 'GradeShader',
    uniforms: { tDiffuse: { value: null }, saturation: { value: GRADE.saturation }, vignette: { value: GRADE.vignette } },
    vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse; uniform float saturation; uniform float vignette; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tDiffuse, vUv);
        float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        c.rgb = max(mix(vec3(l), c.rgb, saturation), 0.0);
        vec2 d = vUv - 0.5;
        c.rgb *= 1.0 - vignette * smoothstep(0.18, 0.72, dot(d, d) * 2.0);
        gl_FragColor = c;
      }`,
  })
}
