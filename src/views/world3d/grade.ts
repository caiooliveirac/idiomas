// Correção de cor do pós-processamento do desktop (luz e render, 05/12/2026). Roda no buffer linear, antes do
// OutputPass (que aplica o ACES e o sRGB): um pouco mais de saturação (o ACES lava as cores) e vinheta leve
// para o olho ir ao centro, onde está o jogador.
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'

export const GRADE = { saturation: 1.12, vignette: 0.28 }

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
