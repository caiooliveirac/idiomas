// Correção de cor do pós-processamento do desktop (luz e render, 05/12/2026). Roda no buffer linear, antes do
// OutputPass (que aplica o ACES e o sRGB): um pouco mais de saturação (o ACES lava as cores) e vinheta leve
// para o olho ir ao centro, onde está o jogador.
import * as THREE from 'three'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

/** Direção "Stylized Diorama RPG" (Caio, 05/12): luz quente e cor viva. Saturação e calor moram no tone mapping
 *  (custo zero, vale no celular sem pós); o passe do desktop só põe a vinheta. */
export const GRADE = { saturation: 1.0, vignette: 0.28 }
// ART-BIBLE §3/§4 (conceito A, "diorama pintado"): saturação média, luz quente e sombra violeta; o calor vem do sol
// #FFD9A0, então o tone mapping só puxa de leve
export const LOOK = { saturation: 1.1, warm: [1.02, 1.0, 0.97] as const }
/** Sombra tingida #5B5277 (ART-BIBLE §3): na sombra o sol não zera, deixa esta fração colorida (linear). */
export const SHADOW_TINT = { hex: '#5B5277', strength: 0.32 }

let installed = false
let shadowsTinted = false
/** Troca o "sol × sombra" do three por "sol × mix(tinta, 1, sombra)": a sombra fica violeta em vez de cinza-preto. */
export function installTintedShadows() {
  if (shadowsTinted) return
  shadowsTinted = true
  const c = new THREE.Color(SHADOW_TINT.hex).multiplyScalar(SHADOW_TINT.strength) // Color() já converte para linear
  const tint = `vec3( ${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)} )`
  const from = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;'
  const chunk = THREE.ShaderChunk.lights_fragment_begin
  if (!chunk.includes(from)) return // outra versão do three: fica a sombra padrão
  THREE.ShaderChunk.lights_fragment_begin = chunk.replace(from,
    `directLight.color *= mix( ${tint}, vec3( 1.0 ), ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0 );`)
}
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
