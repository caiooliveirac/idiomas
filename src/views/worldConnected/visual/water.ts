import * as T from 'three'

export function fountainWater() {
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    fog: true,
    uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), clock },
    vertexShader: `
      varying vec3 surface;
      varying vec3 world;
      #include <fog_pars_vertex>
      void main() {
        surface = position;
        world = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 surface;
      varying vec3 world;
      uniform float clock;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = surface.xz;
        float r = length(p);
        float waveA = sin(dot(p, vec2(13.2,6.1)) - clock*1.79);
        float waveB = sin(dot(p, vec2(-5.6,17.6)) + clock*1.26);
        vec3 normal = normalize(vec3(waveA*.10+waveB*.035, 1.0, waveB*.10-waveA*.04));
        vec3 view = normalize(cameraPosition - world);
        float fresnel = pow(1.0 - max(0.0,dot(normal,view)), 2.4);
        vec3 paint = mix(vec3(.055,.225,.231),vec3(.36,.56,.51),fresnel*.74);
        float wake = sin(r * 33.0 - clock * 3.05 + waveA * .16);
        float ripples = smoothstep(.81,.995,wake + waveB * .11) * exp(-r*1.08);
        float foam = smoothstep(1.50,1.61,r) * smoothstep(.38,.91,waveA*.6+waveB*.4);
        float glint = pow(max(0.0,dot(normal,normalize(view + normalize(vec3(-.66,.85,.54))))),38.0);
        gl_FragColor = vec4(paint + vec3(.34,.40,.32) * (.48*ripples + .58*foam + .49*glint),1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  })
  const root = new T.Group()
  for (const [radius, height] of [[1.66, 0.522], [0.47, 1.729]]) {
    const water = new T.Mesh(new T.CircleGeometry(radius, 32).rotateX(-Math.PI / 2), material)
    water.position.y = height
    root.add(water)
  }
  const vertices = []
  for (let spout = 0; spout < 4; spout++) {
    const a = (spout + 0.5) * Math.PI / 2
    for (let i = 0; i < 9; i++) {
      const r = 0.49 + i * 0.041
      const y = 1.70 - Math.pow(i / 8, 1.58) * 1.16
      vertices.push(Math.cos(a) * r, y, Math.sin(a) * r)
    }
  }
  const drops = new T.BufferGeometry()
  drops.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const spray = new T.Points(drops, new T.PointsMaterial({ color: '#c3dcd1', size: 0.033, opacity: 0.74, transparent: true, depthWrite: false }))
  root.add(spray)
  return { root, update: (dt: number) => { clock.value += dt } }
}
