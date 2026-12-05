# Pesquisa Técnica — Render, Navegação e Compressão para Three.js no Celular (Issue #123 / Missão #122)

> **Escopo:** Levantar, com evidência empírica e fontes/licenças verificadas, o que traz o maior salto visual por custo no navegador e no celular sobre o motor `three.js` do repositório (`three@0.187.0`, sem `react-three-fiber`), e quais técnicas/bibliotecas de compressão, terreno, água, navegação e colisão cabem no orçamento do mundo conectado (meta: **≥ 30 fps no modo leve num Android médio**, I-171; **`dist/artifact.html` < 16 MB**, hoje **7,35 MB**).
>
> **Dados brutos das medições:** [issue-122-medidas.json](issue-122-medidas.json) · **Protótipo descartável:** [scripts/world/proto-122/bench.mjs](../../scripts/world/proto-122/bench.mjs) · **Capturas:** [docs/evidencias/issue-123/](../evidencias/issue-123/).

---

## 1. Diagnóstico do Estado Atual do Motor e do Build

Auditoria direta do código em `src/views/world3d/{engine,build,textures}.ts`, `vite.config.ts`, `scripts/artifact.mjs` e `server/static.mjs`:

1. **Orçamento do Artifact (`vite-plugin-singlefile` + `assetsInlineLimit: 100_000_000`):**
   - Build atual (`npm run build`, medido em 2026-12-04): `dist/index.html` = **2.133 KB (2,03 MB raw / 0,62 MB gzip)**; kit base (`src/lib/world/kit.json`, 32 arquivos CC0) = **3,99 MB raw (5,31 MB em base64)**; `dist/artifact.html` = **7.525 KB (7,35 MB raw / 3,12 MB gzip)**.
   - **Folga restante no Artifact:** **8,65 MB** até o teto de 16 MB.
   - **Pegadinha crítica do bundler:** por causa de `vite-plugin-singlefile` com `assetsInlineLimit: 100_000_000`, qualquer módulo que use `new URL('...wasm', import.meta.url)` — como `KTX2Loader.js` (linhas 106–107) e `DRACOLoader.js` (linhas 17–23) no `three@0.187.0` — tem o WASM embutido em base64 dentro de `dist/index.html` e `dist/artifact.html` **mesmo que `setTranscoderPath()` aponte para uma URL externa**.
   - **Servidor de produção (`server/static.mjs`, linha 161):** hoje `/world/` só aceita extensões `\.(glb|png|jpg|hdr|json|md)$`. Para servir `.ktx2`, `.wasm` ou `.bin` (navmesh/heightmap) a partir de `IDIOMAS_WORLD_DIR`, a regex e a tabela `types` precisam incluir `.ktx2` (`image/ktx2`), `.wasm` (`application/wasm`) e `.bin` (`application/octet-stream`).

2. **Por que a cena atual ainda "parece Minecraft" mesmo com HDRI + GTAO + Bloom:**
   - **Modo leve (celular) fica sem nenhuma sombra** (`renderer.shadowMap.enabled = q === 'alta'`), fazendo prédios, árvores, chafariz e personagens parecerem colados/flutuando sobre o chão.
   - **Explosão de materiais e texturas dinâmicas:** a cena da Altstadt cria **229 instâncias de `MeshStandardMaterial`** (contadas no protótipo `cand-csm`) porque `std()` e `pbrMat()` instanciam um material novo a cada chamada e cada prédio procedural gera 8 `CanvasTexture` únicas (4 cores + 4 rugosidades).
   - **Geometria plana vs 3D real:** nas capturas comparativas ([altstadt-baseline-leve-desktop.jpg](../evidencias/issue-123/altstadt-baseline-leve-desktop.jpg)), o `Stadtarchiv` (GLB 3D estilizado de 71 KB com vigas em relevo, beirais e janelas recuadas) tem uma ordem de grandeza mais profundidade que `Stadtbibliothek`, `Apotheke` e `Bäckerei` (caixas `BoxGeometry` pintadas em canvas) — e o pós-processamento pesado (`baseline-alta`) **não conserta caixas planas, tiling uniforme de paralelepípedo, água como disco azul liso nem horizonte vazio**.
   - **Pós-processamento atual do modo alto custa 5,76× o modo leve** (MSAA 4× em `HalfFloatType` + `GTAOPass` 12 samples full-res + `UnrealBloomPass` + `OutputPass`), enquanto no celular o `baseline-alta` custa **5,22×** principalmente por subir o pixel ratio para **1,75** (`682×1120` = 3,06× mais pixels) + shadow map de **2048×2048**.

---

## 2. Medições Empíricas no Chromium Headless (Protótipo `proto-122`)

> **Aviso de ambiente:** todas as medições abaixo rodaram no **Chromium 159.0.8154.6 (Ubuntu 24.04)** usando **WebGL por software via ANGLE/SwiftShader (sem GPU)**, com sincronização explícita (`gl.finish()` + `readPixels` 1×1) após cada quadro para eliminar o enfileiramento assíncrono falso de 60 fps em headless. **FPS absoluto em SwiftShader não representa um celular nem desktop com GPU**; use os **ratios relativos de ms/quadro, draw calls, triângulos, texturas e bytes**. Medições executadas sobre a Altstadt (`DE_WORLD`, kit base sem `/world/hd`), na mesma câmera panorâmica aberta dentro da praça (`(7.8, 4.4, 10.6) → (-3.2, 2.0, -5.0)`).

### 2.1 Custo de quadro: Desktop (960×600) e Celular Emulado (390×640, DPR 2)

| Cenário | Perfil | Canvas (px) | Frame mediano (ms) | p95 (ms) | Ratio vs Leve | Draws | Triângulos | Texturas | Geometrias |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `baseline-leve` (sem sombra, sem pós, ACES, DPR 1) | Desktop | 960×600 | 1.017,9 | 1.158,3 | 1,00× | 133 | 39.246 | 94 | 101 |
| `baseline-alta` (PCFSoft 2048 + MSAA 4× + GTAO 12 + Bloom) | Desktop | 960×600 | 5.862,8 | 6.453,2 | **5,76×** | 394 | 89.370 | 119 | 201 |
| `cand-agx-shadow1024` (AgX + PCFSoft 1024, sem pós) | Desktop | 960×600 | 2.411,6 | 2.660,0 | 2,37× | 360 | 88.976 | 101 | 198 |
| `cand-csm` (AgX + CSM 3×1024, sem pós) | Desktop | 960×600 | 1.484,5 | 1.981,5 | 1,46×* | **708** | **167.446** | 125 | 210 |
| `cand-agx-smaa` (AgX + PCFSoft 1024 + SMAA, sem GTAO/MSAA) | Desktop | 960×600 | 1.565,7 | 1.662,1 | **1,54×** | 380 | 89.356 | 125 | 202 |
| `cand-ktx2` (piso KTX2 ETC1S+UASTC, modo leve) | Desktop | 960×600 | 864,2 | 1.029,7 | **0,85×** | 133 | 39.246 | 119 | 201 |
| `cand-instancing` (merge estático por material, modo leve) | Desktop | 960×600 | 871,5 | 954,8 | **0,86×** | **111** | 42.428 | 119 | 225 |
| `baseline-leve` (sem sombra, sem pós, ACES, DPR 1) | Mobile | 390×640 | 678,6 | 871,2 | 1,00× | 70 | 37.715 | 70 | 54 |
| `baseline-alta` (PCFSoft 2048, sem pós, DPR 1,75) | Mobile | 682×1120 | 3.544,6 | 4.651,8 | **5,22×** | 313 | 87.821 | 77 | 198 |
| `cand-agx-shadow1024` (AgX + PCFSoft 1024, DPR 1, sem pós) | Mobile | 390×640 | **731,7** | 840,7 | **1,08×** | 296 | 87.265 | 77 | 196 |
| `cand-csm` (AgX + CSM 3×1024, DPR 1, sem pós) | Mobile | 390×640 | 765,9 | 892,1 | 1,13× | **427** | **152.543** | 76 | 119 |
| `cand-agx-smaa` (AgX + PCFSoft 1024 + SMAA, DPR 1) | Mobile | 390×640 | 722,0 | 847,2 | 1,06× | 317 | 87.825 | 83 | 197 |
| `cand-ktx2` (piso KTX2 ETC1S+UASTC, DPR 1) | Mobile | 390×640 | **480,9** | 599,5 | **0,71×** | 70 | 37.715 | 70 | 54 |
| `cand-instancing` (merge estático global, DPR 1) | Mobile | 390×640 | 910,8 | 1.077,5 | 1,34×† | 76† | 41.118 | 70 | 71 |

*\*Em `cand-csm` desktop, o número de draw calls quase dobrou (360 → 708) e triângulos subiram +88% (89k → 167k), com compilação inicial de 229 materiais patcheados; em GPUs mobile limitadas por vertex/draw overhead, +348 draws e 3 shadow passes degradam mais severamente do que no SwiftShader (que é fill-rate bound).*
*†Em `cand-instancing` mobile, mesclar 151 meshes espalhados pela cidade inteira em 30 mega-meshes destruiu o frustum culling por objeto no viewport estreito (390×640), fazendo os draws subirem de 70 → 76 e triângulos de 37,7k → 41,1k. No desktop (frustum largo), os draws caíram de 133 → 111 (-16,5%) e o tempo de quadro caiu -14,4%. Lição: mesclar apenas por célula espacial (chunks ~20×20 m) ou usar `BatchedMesh`/`InstancedMesh` com frustum culling por instância.*

### 2.2 Pesos reais medidos de bibliotecas e transcoders (npm / `node_modules`)

Todos os valores foram medidos localmente a partir dos arquivos reais publicados no npm (`three@0.187.0` e instalação limpa em diretório temporário fora do repositório):

| Biblioteca / Módulo | Versão | Licença | Raw (KB) | Gzip (KB) | Base64 / Artifact (KB) | Peer `three@0.187` |
| --- | --- | --- | ---: | ---: | ---: | --- |
| `three` (`three.module.js` + `three.core.js`) | 0.187.0 | MIT | 2.083,7 | 410,3 | — (já no bundle) | nativo |
| `three/webgpu` (`three.webgpu.js` + `three.tsl.js`) | 0.187.0 | MIT | 2.359,8 | 465,5 | — (+~1,4 MB se somar/trocar) | nativo |
| `meshopt_decoder.module.js` (já em uso) | 0.187.0 | MIT | **28,6** | **7,6** | 38,1 | nativo |
| `KTX2Loader` + `basis_transcoder.{js,wasm}` | 0.187.0 | Apache-2.0 | **607,8** | **265,5** | **810,3** | nativo |
| `DRACOLoader` + `draco_decoder` (wasm+wrapper) | 0.187.0 | Apache-2.0 | **264,0** | **78,0** | 352,0 (+667 KB se fallback JS) | nativo |
| `CSM` (`CSM.js` + `CSMFrustum.js` + `CSMShader.js`) | 0.187.0 | MIT | 31,8 | 8,2 | 42,4 | nativo |
| `SMAAPass.js` / `FXAAPass.js` | 0.187.0 | MIT | 49,2 / 0,7 | 34,6 / 0,4 | 65,6 / 1,0 | nativo |
| `postprocessing` (`pmndrs/postprocessing`) | 6.39.6 | Zlib | 323,6 (min) | 111,9 | 431,4 | `>=0.168 <0.188` (ok, frágil) |
| `n8ao` (`N8AO.js`) | 2.1.0 | ISC | 291,0 | 117,0 | 388,0 | `three>=0.137`, `postprocessing>=6.30` |
| `three-mesh-bvh` (`index.module.js`) | 0.10.0 | MIT | **289,0** | **62,3** | 385,4 | `>=0.159.0` (ok) |
| `recast-navigation` (`core` + `wasm` separado) | 0.44.0 | MIT / Zlib* | 979,4 | 207,2 | 1.305,8 | independente |
| `recast-navigation` (`core` + `wasm-compat` inline) | 0.44.0 | MIT / Zlib* | **1.090,1** | **250,8** | 1.453,4 | independente |
| `@dimforge/rapier3d-compat` (`rapier.mjs` inline) | 0.21.0 | Apache-2.0 | **4.238,6** | **1.605,6** | **5.651,4** | independente |
| `@dimforge/rapier3d-compat` (`rapier_wasm3d_bg.wasm`) | 0.21.0 | Apache-2.0 | 3.009,9 | 1.148,1 | 4.013,2 | independente |
| **A* 2D em grade própria** (medido no `bench.mjs`) | próprio | — | **~2–3** | **~1** | ~3 | zero deps |

*\*`recast-navigation-js` é MIT; o motor C++ subjacente Recast & Detour é Zlib.*

---

## 3. Análise Técnica Detalhada por Categoria

### 3.1 Iluminação

#### 1. HDRI + PMREM (`HDRLoader` + `PMREMGenerator`) — *já presente*
- **O que é:** Converte um panorama HDR equiretangular (hoje `sky-env.hdr` 256×128, 129 KB, Kloppenheim 06) em mapa mipmapped PMREM (`scene.environment`) para iluminação difusa e reflexões especulares fisicamente plausíveis.
- **Ganho visual esperado:** Alto em materiais PBR (metais, vidros, telhas, água, pele); já está ativo no motor, mas subaproveitado onde `metalness = 0` e fachadas são chapadas em canvas. Calibrar `environmentIntensity` por região/bioma (ex.: 0,65–0,95) e rotacionar `environmentRotation` alinhado ao sol garante harmonia sem custo extra.
- **Custo:** ~0,3–0,8 ms/quadro no shader PBR (lookup no `envMap` pré-filtrado); geração única no load (~15–40 ms). Peso: 129 KB por céu HDRI 256×128 (fora do git em `IDIOMAS_WORLD_DIR` para novas regiões; 1 céu base fica no kit).
- **Suporte em `three.js` r187:** Nativo (`THREE.PMREMGenerator`, `three/addons/loaders/HDRLoader.js`).
- **Risco no celular e Artifact:** Baixo. Manter HDRIs de ambiente em **256×128** (suficiente para PMREM) e fundo visível em JPG/KTX2 **1024×512** (ou sky dome procedural leve para economizar bytes).
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js), [docs](https://threejs.org/docs/)); HDRIs Poly Haven em CC0 1.0 ([polyhaven.com/license](https://polyhaven.com/license)).

#### 2. Sombras: `PCFSoftShadowMap`, `VSMShadowMap` e `CSM` (Cascaded Shadow Maps)
- **`PCFSoftShadowMap` (1024 px modo leve / 2048 px modo alto com texel snapping):**
  - **O que é:** Shadow map único de uma `DirectionalLight` ortográfica com filtragem Percentage-Closer Filtering suave.
  - **Ganho visual esperado:** **Enorme no modo leve** — ver comparação [baseline-leve-mobile](../evidencias/issue-123/altstadt-baseline-leve-mobile.jpg) vs [cand-agx-shadow1024-mobile](../evidencias/issue-123/altstadt-cand-agx-shadow1024-mobile.jpg). Sombra no chão "ancora" o jogador, NPCs, chafariz, árvores e telhados imediatamente.
  - **Custo:** Medido no mobile: **+8%** (`678,6 → 731,7 ms` em software, 1024×1024, DPR 1); em GPU mobile real (Adreno/Mali), 1024 px com frustum de 36×36 m e shadow casters filtrados custa **~1,5–3 ms/quadro** e 0 KB de JS. **Otimização crucial:** hoje `shadowAll` ativa `castShadow = true` em props minúsculos e vegetação distante; limitar `castShadow` a prédios, árvores principais, personagens e móveis médios (desligando em flores, tampas de bueiro, placas planas) corta 30–50% dos draw calls de sombra. Adicionar **texel snapping** na posição da luz elimina cintilação (*shadow swimming*) ao andar.
  - **Suporte r187:** Nativo (`THREE.PCFSoftShadowMap`).
  - **Risco celular/Artifact:** Zero risco no Artifact; no celular, manter **1024×1024** no modo leve (com auto-fallback desligando sombra só se cair <28 fps por 3 s).
  - **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).
- **`VSMShadowMap` (Variance Shadow Map):**
  - **O que é:** Armazena profundidade e profundidade ao quadrado para aplicar blur separável em 2 passes (sombras muito macias e sem aliasing duro).
  - **Ganho visual esperado:** Médio (bordas mais macias que PCFSoft), mas sofre de **light bleeding** (vazamento de luz atrás de muros/beirais finos, comum em fachadas enxaimel).
  - **Custo:** +2 passes fullscreen de blur no shadow map + render target de 2 canais float/half-float (~2× banda de memória vs PCFSoft).
  - **Suporte r187:** Nativo (`THREE.VSMShadowMap`).
  - **Risco celular/Artifact:** **Alto no celular.** GPUs Android médias frequentemente têm desempenho ruim em `HalfFloat` render targets para shadow blur e exibem artefatos de precisão/light-bleeding. **Descartado.**
  - **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).
- **`CSM` (`three/addons/csm/CSM.js`):**
  - **O que é:** Divide o frustum da câmera em N cascatas (tipicamente 3–4), cada uma com seu próprio `DirectionalLight` e shadow map.
  - **Ganho visual esperado:** Médio-alto em mundos abertos com câmera rasa olhando >80 m ao horizonte; **baixo na câmera isométrica/3ª pessoa elevada** (distância 5–18 m, olhar inclinado para o chão), onde quase toda a tela cabe num único frustum de 36–44 m centrado à frente do jogador.
  - **Custo:** Medido: **+348 draw calls** no desktop (`360 → 708`, +97%) e **+131 draws** no mobile (`296 → 427`, +44%), quase dobrando os triângulos renderizados (`89k → 167k`). Peso de código: 31,8 KB raw (8,2 KB gzip).
  - **Suporte r187:** Addon `three/addons/csm/CSM.js` (para `WebGLRenderer`; `CSMShadowNode.js` para WebGPU). **Risco de código:** `CSM.js` muta globalmente `ShaderChunk.lights_fragment_begin` e sobrescreve `material.onBeforeCompile`, exigindo `csm.setupMaterial(mat)` em todo material novo (229 materiais na Altstadt atual!) e conflitando com shaders customizados via `onBeforeCompile` (ex.: splatmap de terreno ou vento em folhas).
  - **Risco celular/Artifact:** **Alto no celular** (3× passes de sombra destroem o orçamento de draw calls/vertex em Android médio). No desktop modo alto, só vale se o mundo conectado adotar vista de horizonte aberto >60 m — e mesmo assim com no máximo 2 cascatas.
  - **Licença e fonte:** MIT ([three.js `CSM.js`](https://github.com/mrdoob/three.js)).

#### 3. Light Probes / Irradiance (`LightProbe` + `LightProbeGenerator`)
- **O que é:** Aproxima a luz difusa de um cubemap/HDRI com 9 coeficientes de Harmônicos Esféricos (`SphericalHarmonics3`, 108 bytes!), iluminando a cena com cor direcional do céu e do solo sem amostrar o envMap em modo difuso pesado.
- **Ganho visual esperado:** Médio-baixo quando `scene.environment` (PMREM) já está ativo (PMREM já inclui irradiância difusa); **ganho real de performance** se usado no modo leve no lugar de `scene.environment` completo em objetos foscos (ou para transições suaves de cor de ambiente ao cruzar de uma região/bioma para outra: interpolar 9 vetores SH é instantâneo e não trava a GPU como regenerar um PMREM!).
- **Custo:** <0,1 ms/quadro; `LightProbeGenerator.js` = 7,5 KB raw (1,9 KB gzip) — ou 0 KB em runtime se os 9 coeficientes SH forem pré-computados no build da região e serializados no JSON da região!
- **Suporte r187:** Nativo (`THREE.LightProbe`, `three/addons/lights/LightProbeGenerator.js`).
- **Risco celular/Artifact:** Praticamente zero (ótimo para transições entre regiões no mundo conectado!).
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).

#### 4. Oclusão de Ambiente: AO Assada (`aoMap` / glTF `occlusionTexture`) vs `GTAOPass`, `SAOPass` e `N8AO`
- **AO Assada (`aoMap` / glTF `occlusionTexture` + contact shadow blob sob pés):**
  - **O que é:** Oclusão de ambiente pré-calculada no Blender (Cycles AO bake) empacotada no canal **R** da textura ARM (já suportado no `pbrMat` atual e no glTF 2.0 `occlusionTexture`), complementada por um disco radial multiplicativo ("blob shadow") sob NPCs e jogador.
  - **Ganho visual esperado:** **Altíssimo em ambos os modos (celular e desktop).** Dá profundidade imediata em cantos de fachada, sob beirais, arcos, janelas e onde paredes tocam o chão — sem cintilação temporal e sem artefatos em `SkinnedMesh`.
  - **Custo:** **~0 ms/quadro extra** (apenas 1 multiplicação no fragment shader do `MeshStandardMaterial`, reusando o mesmo sampler ARM já carregado!). 0 KB de JS.
  - **Suporte r187:** Nativo (`material.aoMap`, glTF `occlusionTexture`, suporta `aoMap.channel = 1` em `TEXCOORD_1`).
  - **Risco celular/Artifact:** Zero.
  - **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).
- **`GTAOPass` (já em uso no modo alto desktop) vs `SAOPass`:**
  - **O que é:** Passes de tela inteira que estimam AO a partir do depth buffer (e normais reconstruídas).
  - **Ganho visual esperado:** Médio em cantos e contatos dinâmicos, mas na prática (ver [altstadt-baseline-alta-desktop.jpg](../evidencias/issue-123/altstadt-baseline-alta-desktop.jpg) vs [altstadt-cand-agx-smaa-desktop.jpg](../evidencias/issue-123/altstadt-cand-agx-smaa-desktop.jpg)) o ganho visual é sutil pelo custo pago. `SAOPass` tem ruído mais grosseiro que `GTAOPass` e está sendo substituído por GTAO.
  - **Custo:** Pesadíssimo: `baseline-alta` (MSAA 4× + GTAO 12 samples full-res + Bloom) subiu o frame time em **5,76×** vs leve (e **3,74×** vs `cand-agx-smaa`!). Em GPU desktop média, GTAO full-res consome ~2–4 ms; em mobile, **8–18 ms** (inviável). Peso: `GTAOPass.js` + `GTAOShader.js` = 31,7 KB raw.
  - **Suporte r187:** Addon `three/addons/postprocessing/GTAOPass.js` / `SAOPass.js`.
  - **Risco celular/Artifact:** Inviável no celular (já rejeitado em `W21-mundo-3d.md`).
  - **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).
- **`N8AO` (`n8ao@2.1.0`):**
  - **O que é:** Implementação otimizada de AO em screen-space com `halfRes: true` + *depth-aware upsampling* e denoiser bilateral superior ao `GTAOPass`.
  - **Ganho visual esperado:** Alto em desktop (menos halos em bordas e melhor estabilidade temporal que `GTAOPass`), com **2×–4× menos custo de fragment** usando `halfRes: true`.
  - **Custo:** ~0,8–1,8 ms em desktop GPU com `halfRes: true`; peso **291 KB raw (117 KB gzip / 388 KB base64)** + exige `postprocessing` (mais 324 KB min / 112 KB gzip) quando integrado ao pipeline `pmndrs` (também suporta `EffectComposer` do three via `N8AOPass`).
  - **Suporte r187:** `n8ao@2.1.0` declara `peerDependencies: { three: ">=0.137", postprocessing: ">=6.30.0" }`.
  - **Risco celular/Artifact:** Continua pesado demais para Android médio (não usar no modo leve); no Artifact, soma **~388–820 KB** ao singlefile para um efeito desligado no celular. Só vale considerar no desktop se o motor migrar para `pmndrs/postprocessing` e se o AO assado não bastar.
  - **Licença e fonte:** **ISC** ([github.com/N8python/n8ao](https://github.com/N8python/n8ao)).

#### 5. Lightmaps Assados no Blender / glTF (`lightMap` em `TEXCOORD_1`)
- **O que é:** Pré-cálculo offline no Blender (Cycles) de luz indireta (*global illumination* + bounce colorido + sombras estáticas macias) num atlas de luz mapeado no segundo canal UV (`uv1` / `TEXCOORD_1`).
- **Ganho visual esperado:** **O maior salto de "cara de jogo profissional" em cenas estáticas** (especialmente interiores como a Notaufnahme, arcadas, becos, pátios e sob toldos/varandas): dá luz rebatida quente das paredes de pedra/madeira impossível em tempo real no celular.
- **Custo:** **~0,1 ms/quadro** (1 lookup de textura adicional no `MeshStandardMaterial` ou `MeshBasicMaterial`/`MeshLambertMaterial`). Peso em disco: ~150–400 KB por região/interior (em KTX2 ETC1S ou JPG 512–1024 px, guardado em `IDIOMAS_WORLD_DIR`).
- **Suporte r187:** Nativo via `material.lightMap = tex; tex.channel = 1; tex.flipY = false`. **Atenção:** o glTF 2.0 padrão **não tem extensão oficial para `lightMap`** (só `occlusionTexture`), portanto o pipeline precisa carregar o arquivo de lightmap junto ao manifesto da região e atribuí-lo em runtime (`material.lightMap` no `uv1`). Requer UVs não sobrepostas no canal 2 (incompatível com instâncias repetidas que compartilham o mesmo `lightMap`, mas excelente para o terreno/praça única e interiores!).
- **Risco celular/Artifact:** Baixíssimo em GPU mobile (é a técnica clássica que faz jogos mobile parecerem de console!); só não deve ir embutido no Artifact (fica no pacote HD de cada região em `IDIOMAS_WORLD_DIR`, e para prédios modulares reutilizados prefira `aoMap` local).
- **Licença e fonte:** MIT ([three.js `MeshStandardMaterial.lightMap`](https://threejs.org/docs/)); Blender 4 (já no container, GPL só na ferramenta de build, saída é livre).

---

### 3.2 Pós-Processamento e Pipeline de Render

#### 1. Tone Mapping: `AgXToneMapping` vs `NeutralToneMapping` vs `ACESFilmicToneMapping`
- **O que é:** Curva que comprime radiância HDR para sRGB (0..1) na tela. Hoje o motor usa `ACESFilmicToneMapping` (que desloca azuis para roxo, vermelhos/laranjas fortes para amarelo e escurece tons médios saturados).
- **Ganho visual esperado:** **Médio-alto com custo zero!**
  - **`AgXToneMapping`** (padrão do Blender 4): dessatura altas-luzes graciosamente para o branco (sem virar amarelo/magenta), mantendo cores ricas, céus naturais e pele humana mais natural — excelente para estilo semi-realista / RPG estilizado europeu.
  - **`NeutralToneMapping`** (Khronos PBR Neutral): mapeia cores 1:1 abaixo do limiar de destaque; ótimo quando fidelidade exata de cor de placas/bandeiras/albedo importa acima de contraste cinematográfico.
- **Custo:** **0 ms/quadro** (substitui a função inline de ACES no fragment shader; **0 KB** de bundle).
- **Suporte r187:** Nativo (`THREE.AgXToneMapping = 6`, `THREE.NeutralToneMapping = 7` — ambos confirmados no `three@0.187.0` instalado).
- **Risco celular/Artifact:** **Zero.** Roda igual em celular, desktop e Artifact.
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)); especificação Khronos PBR Neutral sob **Apache-2.0** ([github.com/KhronosGroup/ToneMapping](https://github.com/KhronosGroup/ToneMapping)).

#### 2. Antialiasing: WebGL2 MSAA vs `SMAAPass` vs `FXAAPass`
- **WebGL2 MSAA (`antialias: true` no canvas sem composer, ou `WebGLRenderTarget({ samples: 4 })` com composer):**
  - **Ganho visual:** Melhor nitidez em bordas geométricas (telhados, vigas enxaimel, postes) sem borrar texto de placas.
  - **Custo:** Em celular sem pós-processamento (`antialias: true` direto no framebuffer default com GPUs tile-based Adreno/Mali/Apple), **MSAA 2×–4× tem custo muito baixo (~0,5–1,5 ms)** porque o resolve acontece na memória *on-chip* do tile! Já **MSAA em `WebGLRenderTarget` com `EffectComposer` no celular** força resolve para RAM externa e derruba o framerate.
- **`SMAAPass` (`three/addons/postprocessing/SMAAPass.js`):**
  - **O que é:** Subpixel Morphological Anti-Aliasing (3 passes: detecção de bordas, pesos de blend, composição).
  - **Ganho visual:** Muito próximo de MSAA 4× em bordas finas, preservando legibilidade de placas melhor que FXAA.
  - **Custo:** Medido no protótipo `cand-agx-smaa` vs `baseline-alta`: **3,74× mais rápido** que o composer atual (`1.565,7 ms` vs `5.862,8 ms` no desktop; apenas **+20 draws** e **+3,9%** vs shadow-only em resolução baixa). Peso: 49,2 KB raw (34,6 KB gzip, inclui lookup textures).
- **`FXAAPass` (`FXAAShader`):**
  - **O que é:** Filtro de 1 passo pós-processado.
  - **Ganho visual:** Médio, mas **borra placas com texto** (problema direto num app de idiomas com placas alemãs/francesas/japonesas!).
  - **Custo:** ~0,3–0,6 ms; 7,4 KB raw.
- **Recomendação:** Modo leve (celular): **sem `EffectComposer`**, usar MSAA nativo do canvas (`antialias: true` se DPR = 1, ou `false` se DPR ≥ 1,5). Modo alto (desktop): `SMAA` (ou MSAA 4× só se o composer estiver enxuto) e **descartar FXAA** por borrar texto.
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).

#### 3. Bloom e Color Grading / LUT
- **Bloom (`UnrealBloomPass` vs `pmndrs` `BloomEffect` com `mipmapBlur`):**
  - **Ganho visual:** Baixo-médio em cenas diurnas (na Altstadt de dia, só postes e a antena do Funkhaus ultrapassam `threshold: 0.92`, visível na comparação de capturas); **alto em cenas noturnas/entardecer, portais mágicos entre regiões e lanternas**.
  - **Custo:** `UnrealBloomPass` executa 5 níveis de blur separável (10+ passes fullscreen; caro em mobile). `BloomEffect` do `pmndrs/postprocessing` com `mipmapBlur: true` em meia resolução custa ~0,4–0,8 ms em desktop (2–3× menos que `UnrealBloomPass`).
  - **Risco celular:** Desligar no modo leve (como já decidido em `W21-mundo-3d.md`).
- **Color Grading / LUT (`LUTPass` + `LUTCubeLoader` / `LUT3DEffect`):**
  - **O que é:** Tabela 3D (16³ ou 32³) que transforma cores finais para dar identidade visual própria a cada país/região (ex.: Alemanha âmbar/fresco, Espanha terracota quente, Japão suave primaveril).
  - **Ganho visual:** **Alto na identidade artística por região** quando sutil (intensidade 0,25–0,45).
  - **Custo:** ~0,15 ms em 1 lookup 3D dentro de um `EffectPass` fundido (ou 0 passes extras se fundido no `OutputPass` / shader final!). Peso: LUT 16³ em `.cube` ou PNG strip = ~8–15 KB; `LUTPass.js` + `LUTCubeLoader.js` = 7 KB raw.
  - **Risco celular:** Sem composer no celular, pode-se obter 80% do efeito de paleta por região com **fog colorida + cor do sol + hemisférica + `AgXToneMapping` + ajuste de exposição**, com **0 ms de custo**.
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)); Zlib ([pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)).

#### 4. `pmndrs/postprocessing` vs `EffectComposer` nativo do `three.js`
- **O que é:** `pmndrs/postprocessing@6.39.6` funde múltiplos efeitos compatíveis (Bloom + ToneMapping AgX + SMAA + LUT + Vignette) em um **único `EffectPass` (uber-shader)**, eliminando trocas de framebuffer e banda de memória.
- **Ganho visual/performance:** Mesmo resultado visual (ou superior no Bloom mipmapBlur) com **30–50% menos tempo de pós-processamento** do que encadear `GTAOPass + UnrealBloomPass + LUTPass + OutputPass` no `EffectComposer` do three.
- **Custo em KB:** `postprocessing.min.js` = **323,6 KB raw (111,9 KB gzip / 431,4 KB base64)** — em tree-shaking típico de `EffectComposer + RenderPass + EffectPass + BloomEffect + SMAAEffect + ToneMappingEffect`, ~110–150 KB raw (~35–45 KB gzip).
- **Suporte r187 e risco:** **ATENÇÃO:** `postprocessing@6.39.6` tem `peerDependencies: { "three": ">= 0.168.0 < 0.188.0" }`. Funciona hoje no `0.187.0`, mas **quebra na próxima atualização do `three` (`0.188`)** e não é necessário no modo leve (que não roda pós-processamento). Além disso, no desktop com o novo pipeline enxuto (`AgX` nativo + `SMAAPass` + opcional `UnrealBloomPass` em half-res ou `LUTPass`), o `EffectComposer` nativo já é zero-dependência e sempre compatível com `three`.
- **Veredito:** Manter `EffectComposer` nativo (enxuto: **tirar GTAO full-res + MSAA 4× do composer**, usar só `SMAAPass` + `Bloom` opcional + `OutputPass` no modo alto desktop), **OU** adotar `pmndrs/postprocessing` apenas se o modo alto desktop precisar combinar ≥3 efeitos (Bloom + LUT + SMAA + N8AO) ao mesmo tempo.
- **Licença e fonte:** **Zlib** ([github.com/pmndrs/postprocessing](https://github.com/pmndrs/postprocessing)).

#### 5. Pipeline TSL / `WebGPURenderer` do `three.js` r187 — Vale ou não agora?
- **O que é:** Novo renderizador unificado (`three/webgpu` + Three Shading Language `three/tsl`) com backend WebGPU e fallback automático para WebGL2, incluindo nós de pós-processamento em TSL (`BloomNode`, `GTAONode`, `SMAANode`, `Lut3DNode`, `CSMShadowNode`).
- **Status real de suporte em 2026:** Chrome/Edge desktop (v113+), Chrome Android 12+ (v121+ em GPUs Qualcomm/ARM), Safari macOS/iOS modernos e Firefox Windows/macOS Apple Silicon já entregam WebGPU por padrão, mas **Firefox Android/Linux, Androids médios abaixo do Android 12 / drivers bloqueados, WebViews embutidos (como o iframe do Artifact no claude.ai) e Chromium headless em CI ainda caem frequentemente em WebGL2 ou software** ([W3C GPUWeb Implementation Status](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status), [caniuse.com/webgpu](https://caniuse.com/webgpu)).
- **Custo em KB (medido no `three@0.187.0`):** `three.webgpu.js` = **1.319 KB raw (259 KB gzip)** + `three.tsl.js` = **1.041 KB raw (206 KB gzip)** — mais pesado que `three.module.js` (644 KB) e ainda exige `renderer.init()` assíncrono, reescrita de todo shader/material e do composer atual, além de imaturidade de APIs que ainda mudam entre releases do `three` (r170→r187).
- **Veredito: NÃO agora.** O ganho do salto visual pedido (materiais, geometria, sombras no celular, iluminação coerente, terreno/água, navegação) é 100% atingível em **WebGL2** com risco zero de regressão em Android médio, Safari antigo e Artifact. Reavaliar WebGPU/TSL apenas quando `WebGPURenderer` substituir o `WebGLRenderer` como padrão estável no three.js e quando o app precisar de compute shaders (ex.: dezenas de milhares de gramas/partículas na GPU).
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js), [MDN WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)).

---

### 3.3 Texturas PBR e Compressão (Malhas e Texturas)

#### 1. Fontes PBR: Poly Haven e ambientCG
- **O que são:** Bibliotecas abertas de texturas PBR (Albedo, Normal GL, Roughness/AO/Displacement) até 4K–8K e HDRIs.
- **Ganho visual esperado:** Alto para quebrar a aparência plástica/canvas (pedras de calçada, reboco, madeira de enxaimel, telha francesa/espanhola/japonesa, grama, areia, terra de estrada).
- **Licença e fontes verificadas:**
  - **Poly Haven:** **CC0 1.0** ([polyhaven.com/license](https://polyhaven.com/license)).
  - **ambientCG:** **CC0 1.0** ([docs.ambientcg.com/license/](https://docs.ambientcg.com/license/)).
- **Custo em VRAM (o gargalo invisível no celular):** Uma única textura PNG/JPG de `1024×1024` descompacta na GPU em **4 MB + 1,33 MB (mipmaps) = 5,33 MB de VRAM**; 3 mapas PBR (cor + normal + ARM) de 1K custam **16 MB de VRAM** por material! Com 10 materiais 1K em JPG numa região conectada, são **160 MB só de texturas**, causando *tab crash* (OOM) em iOS Safari e Android de 4 GB RAM.

#### 2. KTX2 / Basis Universal (`KTX2Loader`, `toktx`, `gltf-transform`)
- **O que é:** Contêiner GPU-ready (`.ktx2`) supercomprimido com Basis Universal (**ETC1S** para cor/ARM, **UASTC + Zstd** para normal maps), transcodificado em WebAssembly diretamente para o formato nativo comprimido da GPU (ASTC em iOS/Android moderno, ETC2 em Android antigo, BC7/DXT em desktop) — **permanecendo comprimido na VRAM**.
- **Medição real nas 14 texturas de 512 px do nosso kit (`public/world/tex/*.jpg`):**

| Formato | Disco total (14× 512 px) | VRAM estimada (com mipmaps) | Redução de VRAM |
| --- | ---: | ---: | ---: |
| **JPG atual** | **690,8 KB** | ~18,67 MB (RGBA8) | 1,0× (base) |
| **KTX2 ETC1S** (q=128, mipmaps embutidos) | **711,9 KB** (+3%) | ~2,38 MB (ETC2/BC1 0,5 BPP) | **7,8× menos VRAM** |
| **KTX2 UASTC** (RDO sem Zstd; com `--zcmp` ~2,5 MB) | 3.844,8 KB | ~4,77 MB (ASTC 4×4 / BC7 1 BPP) | **3,9× menos VRAM** |
| **Híbrido recomendado** (ETC1S cor/ARM + UASTC+Zstd normal) | ~1.200 KB (est. c/ Zstd; 1.776 KB s/ Zstd) | ~3,20 MB | **5,8× menos VRAM** |

- **Medição no Chromium (`cand-ktx2`):** Transcodificação das 3 texturas de `cobble` levou **429,9 ms** no mobile / **1.089,3 ms** no desktop em software (em Web Worker real com GPU/CPU nativa: ~30–90 ms) para DXT/S3TC (`format 36492`), e o tempo de quadro até **melhorou** (`-15%` desktop, `-29%` mobile) pela menor largura de banda de textura e mipmaps já prontos no arquivo.
- **Suporte r187 e risco CRÍTICO no Artifact:**
  - `KTX2Loader` está em `three/addons/loaders/KTX2Loader.js` (36,6 KB) e usa `basis_transcoder.wasm` (**515,0 KB raw / 241,7 KB gzip / 686,6 KB base64**) + `basis_transcoder.js` (**56,2 KB raw / 14,8 KB gzip**).
  - **Risco no `vite-plugin-singlefile`:** como `KTX2Loader.js` (linhas 106–107) contém `new URL('../libs/basis/basis_transcoder.wasm', import.meta.url)`, o Vite embutirá **~810 KB em base64** em `dist/index.html` e `dist/artifact.html` se for importado diretamente!
  - **Solução recomendada:**
    1. **Kit base (Artifact):** continuar com **JPG 512 px** (evita +810 KB de transcoder no singlefile e só usa 14 texturas leves).
    2. **Pacote HD / Regiões conectadas no site (`IDIOMAS_WORLD_DIR`):** usar **KTX2 (ETC1S cor/ARM + UASTC+Zstd normal)** via `gltf-transform etc1s` / `uastc` ou `toktx`! Para não engordar `dist/artifact.html`, servir `basis_transcoder.{js,wasm}` em `/world/basis/` (liberando `.ktx2` e `.wasm` no `server/static.mjs`) e usar um loader KTX2 leve (ou patch de build/alias que não resolva `import.meta.url` em inline, ou aceitar +0,79 MB no Artifact apenas se o kit passar a usar KTX2 também — ainda cabendo nos 8,65 MB livres).
- **Licença e fontes:** Basis Universal **Apache-2.0** ([github.com/BinomialLLC/basis_universal](https://github.com/BinomialLLC/basis_universal)); Khronos KTX-Software (`toktx`) **Apache-2.0** ([github.com/KhronosGroup/KTX-Software](https://github.com/KhronosGroup/KTX-Software)); `gltf-transform` **MIT** ([github.com/donmccurdy/glTF-Transform](https://github.com/donmccurdy/glTF-Transform)).

#### 3. Compressão de Malhas: Meshopt (`gltfpack`) vs Draco (`DRACOLoader`)
- **Meshopt (`EXT_meshopt_compression` via `gltfpack -cc`) — *já em uso no repo*:**
  - **O que é:** Reordena vértices/índices para cache da GPU, quantiza atributos e aplica compressão rápida em WASM SIMD; **comprime também animações (keyframes) e `SkinnedMesh`**.
  - **Custo:** `meshopt_decoder.module.js` = **28,6 KB raw (7,6 KB gzip)** — já está no bundle! Decodificação em **1–5 ms** (5–10× mais rápida que Draco).
  - **Suporte r187:** Nativo (`three/addons/libs/meshopt_decoder.module.js` + `GLTFLoader.setMeshoptDecoder`).
  - **Licença e fonte:** **MIT** ([github.com/zeux/meshoptimizer](https://github.com/zeux/meshoptimizer)).
- **Draco (`KHR_draco_mesh_compression` via `DRACOLoader`):**
  - **O que é:** Compressão de geometria estática com taxa ~10–25% menor em disco que Meshopt em malhas densas (fotogrametria), **mas NÃO comprime animações nem morph targets**.
  - **Custo:** `draco_decoder.wasm` (**187,9 KB**) + wrapper (**57,1 KB**) + fallback JS (**500,5 KB**) — e `DRACOLoader.js` tem **5 referências `new URL(..., import.meta.url)`**, embutindo **>1,6 MB** no `vite-plugin-singlefile`! Além disso, decodificação é mais lenta no celular (causando *hitch* ao fazer streaming de regiões).
  - **Veredito:** **Permanecer 100% em Meshopt (`gltfpack -cc`)** e **descartar Draco**. A diferença de tamanho em disco sobre malhas já quantizadas + gzip/brotli é pequena (~10–15%), enquanto Meshopt custa 28 KB, decodifica instantaneamente no streaming de regiões e suporta animações dos personagens.
  - **Licença e fonte:** **Apache-2.0** ([github.com/google/draco](https://github.com/google/draco)).

---

### 3.4 Geometria, Instancing, LOD e Culling

#### 1. `InstancedMesh` e `BatchedMesh`
- **`THREE.InstancedMesh`:**
  - **O que é:** Desenha N cópias da mesma geometria + material (ex.: 20 árvores, 15 postes, 12 bancos, cercas, tufos de grama, barris, caixotes) em **1 único draw call**.
  - **Ganho:** Reduz drasticamente o overhead de CPU/driver no celular (principal gargalo em mundos maiores com vegetação e mobília urbana).
  - **Custo:** 0 KB (nativo no `three`), memória = 64 bytes/instância (`Matrix4`). **Pegadinha:** `InstancedMesh` tem frustum culling apenas no bounding volume total (não por instância) — agrupar por região/chunk (~40×40 m) ou usar `BatchedMesh`.
- **`THREE.BatchedMesh`:**
  - **O que é:** Empacota **múltiplas geometrias diferentes** que compartilham o mesmo material (ex.: um atlas PBR de props ou casas estilizadas com vertex color/atlas único) em 1 buffer e desenha tudo com `WEBGL_multi_draw` (1 draw call), **com frustum culling por instância (`perObjectFrustumCulled = true`)**!
  - **Ganho:** Em uma região com 40 props diferentes usando 1 atlas de textura, cai de 40 draw calls para **1 draw call** mantendo frustum culling individual.
  - **Suporte r187 e risco celular:** Nativo no `three@0.187.0`. `WEBGL_multi_draw` está presente em WebGL2 moderno (Chrome Android, Safari iOS, desktop), e o `BatchedMesh` faz fallback automático se a extensão faltar. Exige pré-alocar `maxInstanceCount`, `maxVertexCount` e `maxIndexCount` sob medida para não desperdiçar RAM mobile.
- **Licença e fonte:** MIT ([three.js `BatchedMesh` / `InstancedMesh`](https://threejs.org/docs/)).

#### 2. Merge Estático por Chunk (`BufferGeometryUtils.mergeGeometries`)
- **O que é:** Combina malhas estáticas que compartilham material num único buffer de geometria no carregamento da região.
- **Lição empírica da medição (`cand-instancing`):** Na Altstadt, colapsar 151 malhas em 30 grupos reduziu draws de `133 → 111` (-16,5%) e frame time em **-14,4%** no desktop, mas **piorou o mobile** (`70 → 76` draws, `+34%` ms) porque o merge global destruiu o frustum culling no viewport estreito!
- **Regra arquitetural:** Fazer merge estático **apenas dentro de quadrantes/blocos de ~20×20 m** (ou por prédio/quarteirão) e **compartilhar materiais** (hoje há 229 materiais na Altstadt; um cache de materiais por `(style, color, roughness)` cai de 229 para ~25 materiais!).
- **Suporte r187:** `three/addons/utils/BufferGeometryUtils.js` (39 KB raw, tree-shaken ~6 KB). Licença: MIT.

#### 3. `THREE.LOD` e Impostores (Billboard / Octahedral)
- **`THREE.LOD`:**
  - **O que é:** Troca automaticamente a malha de um objeto conforme a distância da câmera (ex.: árvore HD de 30k triângulos a <25 m → árvore low-poly de 500 triângulos a 25–60 m → billboard/impostor a >60 m).
  - **Ganho visual/performance:** Permite usar árvores e prédios detalhados na praça ativa **e** manter as cidades vizinhas visíveis ao longe (no mundo conectado!) sem estourar o orçamento de triângulos no celular (meta ≤60–90k triângulos no modo leve).
  - **Custo:** ~0,05 ms/quadro (checa distância ao quadrado); 0 KB extra (nativo no `three`).
- **Impostores (Billboard simples / Octahedral):**
  - **O que é:** Substitui árvores e silhuetas de cidades distantes (>50–70 m) por um quad (2 triângulos) com snapshot pré-renderizado (1 ângulo para billboard de árvore ou grade 8×8 de ângulos para impostor octaédrico).
  - **Ganho:** Fundamental para **horizonte rico** (acabar com o "plano vazio cortado pela névoa" visto nas capturas da Altstadt!) custando quase zero triângulos.
  - **Custo:** 2 triângulos + 1 atlas 512–1024 px; para nosso uso (câmera isométrica 3ª pessoa com névoa suave a 55–110 m), **cards/billboards de árvores ao redor da praça + silhuetas low-poly (LOD2)** bastam e são muito mais simples de produzir que impostores octaédricos completos.
- **Licença e fonte:** MIT ([three.js `LOD`](https://threejs.org/docs/)).

#### 4. Frustum Culling e Occlusion Culling
- **Frustum Culling:** Já é nativo no `three.js` (`object.frustumCulled = true`). **Atenção no código atual:** `build.ts` linha 457 define `mesh.frustumCulled = false` nos bonecos (`SkinnedMesh`) para evitar sumiço por bounding box desatualizada; em um mundo grande com dezenas de NPCs em várias regiões, vale usar culling manual por distância/região (`npc.rig.root.visible = dist < 55`) para não animar nem desenhar `SkinnedMesh` fora da região ativa!
- **Occlusion Culling:** WebGL2 tem `ANY_SAMPLES_PASSED_CONSERVATIVE`, mas ler queries assíncronas gera latência de 1–2 quadros (*pop-in*) e overhead de CPU em mobile. **Alternativa muito superior para o nosso mundo conectado:** **Zone/Region Culling determinístico** — só a região atual e as regiões adjacentes conectadas por portal/estrada (em LOD2/silhueta) ficam montadas na cena; interiores são cenas separadas. Custo: ~0 ms, 0 KB.

---

### 3.5 Terreno e Água (Orçamento de Celular)

#### 1. Terreno: Heightmap + Texture Splatting (e Anti-Tiling)
- **O que é:**
  - **Heightmap:** malha subdividida (ex.: `PlaneGeometry(W, D, 64, 64)` = 8.192 triângulos por região, ou 48×48 = 4.608 triângulos no modo leve) com alturas lidas de uma imagem grayscale 8/16-bit (ou função declarativa de colinas/caminhos/margens de rio). A mesma matriz de altura em CPU (`Float32Array`) devolve `heightAt(x, z)` em O(1) (interpolação bilinear) para posicionar jogador, NPCs, prédios e árvores sem precisar de raycast!
  - **Texture Splatting:** 1 textura de controle RGBA (`splatmap`, 256×256 ou 512×512) mistura até 4 materiais de solo em **1 único draw call** (ex.: R = paralelepípedo da praça, G = estrada de terra/pedra, B = grama, A = areia/margem de água), usando `onBeforeCompile` no `MeshStandardMaterial` (compatível com sombras, fog e PMREM).
  - **Anti-tiling:** misturar uma variação de macro-ruído (ou 2 escalas da mesma textura / rotação por célula Voronoi) no shader do terreno **elimina imediatamente o padrão quadriculado repetitivo** visível hoje no paralelepípedo e na grama da Altstadt!
- **Ganho visual esperado:** **Altíssimo.** Acaba com o "chão plano com retângulo de paralelepípedo colado sobre grama", cria transições orgânicas entre praça, estrada entre países, colinas ao fundo e margens de rio.
- **Custo:**
  - Modo leve (celular): **3 canais no splatmap (RGB, sem normal map ou só 1 normal map compartilhado)** → +0,4–0,8 ms/quadro, **1 draw call**, ~4.600 triângulos; `splatmap` 256×256 PNG/KTX2 = ~15–30 KB.
  - Modo alto (desktop): **4 canais (RGBA) com albedo + normal + roughness + macro-ruído** → +1,0–1,8 ms/quadro.
- **Suporte r187:** Nativo (`PlaneGeometry` + `MeshStandardMaterial.onBeforeCompile`; atenção: se usar `onBeforeCompile`, não combinar com `CSM.js` sem compor o hook).
- **Risco celular/Artifact:** Baixo, desde que o fragment shader não passe de **6–8 texture lookups** no celular (ex.: 1 splatmap + 3 albedos + 1 macro/normal = 5 lookups — seguro em qualquer Adreno/Mali!).
- **Licença e fonte:** MIT ([three.js](https://github.com/mrdoob/three.js)).

#### 2. Água: `Water.js` vs `Water2.js` vs Shader Simples Customizado
- **`Water.js` (`three/addons/objects/Water.js`, 12,6 KB):**
  - **O que é:** Plano reflexivo com `Reflector` — **renderiza a cena inteira uma segunda vez** em espelho (512×512) a cada quadro!
  - **Custo:** **+60% a +100% de draw calls e vertex processing por quadro** (inviável no celular!).
- **`Water2.js` (`three/addons/objects/Water2.js`, 10,2 KB):**
  - **O que é:** Usa `Reflector` **E** `Refractor` + flow maps — **renderiza a cena 3 vezes por quadro**!
  - **Custo:** **+150% a +200% no tempo de quadro** (totalmente inviável no celular e pesado até em notebooks integrados).
- **Shader Simples de Água (RECOMENDADO — `ShaderMaterial` ou `MeshStandardMaterial` com `onBeforeCompile`):**
  - **O que é:** 1 plano subdividido leve usando:
    1. **Duas camadas de normal map de água rolando em direções opostas** (`uv + time * v1` e `uv * 1.4 - time * v2`) para ondulação contínua;
    2. **Aproximação de Fresnel** (`pow(1.0 - max(dot(N, V), 0.0), 4.0)`) misturando cor de água funda (azul-esverdeado) com a cor do céu/PMREM já carregado (`scene.environment`);
    3. **Espuma de borda barata** usando a altura do terreno (`waterY - terrainHeight` via vertex color ou textura de máscara — sem precisar de depth pre-pass!).
  - **Ganho visual esperado:** **Alto** (transforma completamente o chafariz da praça, canais, rios entre regiões e lagos com brilho especular do sol e movimento vivo) por **uma fração ínfima do custo**.
  - **Custo:** **~0,15–0,35 ms/quadro**, **1 draw call**, **0 passes extras de cena**, ~3 KB de código + 1 normal map de água 256 px (~20 KB CC0).
  - **Suporte r187:** Nativo (`MeshStandardMaterial` com `onBeforeCompile` ou `ShaderMaterial`).
  - **Risco celular/Artifact:** Mínimo.
- **Licença e fonte:** MIT ([three.js `Water.js` / `Water2.js`](https://github.com/mrdoob/three.js)).

---

### 3.6 Navegação Clique-para-Andar e Colisão Leve

Hoje (`src/views/world3d/engine.ts` linhas 252–256 e 393–406), o clique-para-andar caminha em **linha reta** até o ponto clicado e simplesmente cancela (`P.target = null`) se bater num prédio ou no chafariz! Num mundo estilo MMORPG com praças, estradas e portais entre regiões, o personagem precisa **contornar obstáculos automaticamente**.

#### 1. A* em Grade 2D Própria + Suavização (*Line-of-Sight / String Pulling*) — **MÍNIMO QUE FUNCIONA**
- **O que é:** Discretiza a área caminhável de cada região em uma grade `Uint8Array` (ex.: **0,5 m/célula**, gerada automaticamente a partir dos `colliders(world)` + declive do heightmap + água), executa A* com 8 direções + binary heap e aplica *line-of-sight smoothing* (pula waypoints intermediários em linha reta livre) para o boneco andar suavemente em vez de "ziguezague de grade".
- **Medição real na Altstadt (`56×46 m` → `112×92 = 10.304 células`, medida no `bench.mjs`):**
  - Memória: **10,1 KB** (`Uint8Array`).
  - Construção da grade ao carregar a região: **23,6 ms** (uma única vez; numa região de `100×100 m` a 0,5 m = 40.000 células → ~40 KB RAM, ~60–80 ms, ou pré-gerado no build em <5 KB gzip!).
  - Consulta A* (atravessando a cidade inteira e contornando o chafariz): **mediana 0,4 ms** (p95 **1,9 ms**)!
- **Custo em KB:** **~2–3 KB de TypeScript puro**, **0 dependências**, **0 WASM**.
- **Limitação conhecida:** Só cobre mundos **2.5D** (uma única altura `y = heightAt(x, z)` por coordenada `(x, z)` — não suporta pontes onde o jogador passa tanto *por cima* quanto *por baixo* no mesmo `(x, z)`). Para a arquitetura de cidades conectadas por estradas/portais e terreno com colinas suaves, isso cobre **100% dos casos**.
- **Risco celular/Artifact:** **Zero.** Roda idêntico no site e no Artifact, funciona até em testes unitários Vitest (como `worlds.ts` hoje!).

#### 2. `recast-navigation-js` (`@recast-navigation/core` + `@recast-navigation/wasm`, v0.44.0)
- **O que é:** Port WebAssembly do padrão da indústria **Recast & Detour** (geração de NavMesh 3D + pathfinding poligonal + `Crowd` com desvio entre agentes).
- **NavMesh em build vs tempo real:**
  - **Tempo real no cliente:** exige `@recast-navigation/generators` (+43 KB) e leva **150–600 ms de CPU** para voxelizar a malha de uma cidade no celular — **não recomendado** em runtime.
  - **Pré-gerada em build (`exportNavMesh` → `.bin` + `importNavMesh` em runtime):** o carregamento do `.bin` (~10–40 KB por região) leva **<5 ms** e consultas `findPath` levam **<0,2 ms** com caminhos suaves (funnel algorithm nativo) e suporte a pontes/andares sobrepostos.
- **Custo em KB (medido):**
  - Site (wasm separado em `/world/`): `recast-navigation.wasm.wasm` (**332,1 KB raw / 128,7 KB gzip**) + `recast-navigation.wasm.js` (**547,0 KB raw / 58,9 KB gzip**) + `@recast-navigation/core` (**100,3 KB raw / 19,6 KB gzip**) = **979 KB raw (207 KB gzip)**.
  - Singlefile / Artifact (`wasm-compat.js`): **1.090 KB raw (251 KB gzip / 1.453 KB base64)**.
- **Veredito:** **Não usar na 1ª fatia (t4–t6)** — A* 2D sobre `colliders` + heightmap resolve 100% da navegação clique-para-andar por **2 KB** (500× menor que Recast!). Guardar `recast-navigation-js` (com navmesh pré-gerada em build) como plano B caso no futuro entrem cidades com pontes de dois níveis ou castelos com andares sobrepostos.
- **Licença e fontes:** Wrapper **MIT** ([github.com/isaac-mason/recast-navigation-js](https://github.com/isaac-mason/recast-navigation-js)); engine C++ Recast & Detour **Zlib** ([github.com/recastnavigation/recastnavigation](https://github.com/recastnavigation/recastnavigation)).

#### 3. Colisão Leve: Analítica + Heightmap vs `three-mesh-bvh` vs `@dimforge/rapier3d-compat`
- **Colisão Analítica 2D (`resolve` atual em `worlds.ts`) + `heightAt(x, z)`:**
  - **O que é:** Círculo contra AABBs (prédios) e círculos (props/árvores) + amostragem bilinear do heightmap para `y`.
  - **Custo:** **<0,05 ms/quadro**, **0 KB extra**, puro e testável em Vitest.
  - **Quando basta:** Praças, estradas, colinas suaves, portais e prédios em lotes retangulares/circulares.
- **`three-mesh-bvh` (`v0.10.0`):**
  - **O que é:** Árvore BVH sobre `BufferGeometry` que acelera raycasting (clique-para-andar em terreno 3D complexo e oclusão de câmera contra malhas reais) em **10×–50×** e permite colisão de cápsula (`shapecast` / `capsuleIntersect`) contra escadas, pontes, arcos e rochas irregulares.
  - **Custo:** **289,0 KB raw (62,3 KB gzip)**, puro JS/TS (zero WASM!); consulta de cápsula ou raycast em **0,05–0,2 ms/quadro**; build da BVH em ~15–40 ms por região.
  - **Suporte r187:** `peerDependencies: { three: ">= 0.159.0" }` — 100% compatível.
  - **Quando usar:** **Recomendado como próximo degrau opcional** assim que o mundo tiver terreno com desníveis/escadarias/pontes irregulares ou raycast sobre geometrias HD densas (para a câmera não atravessar telhados/muros irregulares e o clique no chão ser instantâneo em terrenos de >10k triângulos).
  - **Licença e fonte:** **MIT** ([github.com/gkjohnson/three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh)).
- **`@dimforge/rapier3d-compat` (`v0.21.0`):**
  - **O que é:** Motor completo de física rígida 3D em Rust/WASM (gravidade, impulsos, joints, character controller, colisores convexos).
  - **Custo (medido):** `rapier_wasm3d_bg.wasm` = **3.009,9 KB raw (1.148,1 KB gzip)**; `rapier.mjs` (compat inline) = **4.238,6 KB raw (4,14 MB! / 1.605,6 KB gzip)** — consumiria **metade da folga restante do Artifact** só de biblioteca de física! Além de +1–3 ms/quadro de step de simulação.
  - **Veredito:** **Rejeitado.** Um mundo de aprendizagem de idiomas estilo MMORPG clássico não precisa de simulação de corpos rígidos, empilhamento físico nem ragdolls.
  - **Licença e fonte:** **Apache-2.0** ([github.com/dimforge/rapier](https://github.com/dimforge/rapier)).

#### Recomendação Consolidada: O Mínimo que Funciona para Navegação e Colisão
1. **Navegação clique-para-andar:** **A* em grade 2D própria (0,5 m/célula)** derivada dos colisores declarativos da região + máscara de declive/água, com **line-of-sight smoothing** e marcador visual no chão (anel pulsante no ponto clicado). Custo: ~2 KB JS, **0,4 ms/clique**, 0 WASM, 100% compatível com Artifact e Vitest.
2. **Colisão de movimento e terreno:** **`resolve()` 2D existente + `heightAt(x, z)` bilinear** para o chão (0 KB). Adicionar **`three-mesh-bvh` (+62 KB gzip)** somente se/quando as regiões introduzirem escadarias, pontes ou colisores de malha arbitrária que não caibam em AABB/círculo + heightmap.
3. **Fora do escopo:** `Rapier` (4,24 MB desnecessários) e `recast-navigation-js` (~1,09 MB WASM desnecessário sem andares sobrepostos).

---

## 4. Ranking Final — As 5 Mudanças de Maior Ganho Visual por Custo

### 4.1 Modo Leve (Celular — Meta ≥ 30 fps em Android médio, I-171)

| # | Mudança | Ganho visual | Custo medido / estimado | Risco celular & Artifact |
| :-: | --- | --- | --- | --- |
| **1** | **Substituir caixas procedurais por modelos 3D estilizados/modulares + AO assada (`aoMap`) + sombra de contato** (mesmo padrão do `Stadtarchiv` 71 KB / packs CC0 de t2 + `aoMap` no canal R + blob shadow sob NPCs) | **Máximo** — ataca diretamente a "cara de Minecraft": silhueta real, beirais, profundidade de janelas/portas e oclusão de contato sem pós-processamento | **~0 ms** no `aoMap` (reusa canal R do ARM); +0,1 ms nos blobs; mantém 40–70k triângulos com LOD; modelos pesados em `IDIOMAS_WORLD_DIR` | Zero risco no Artifact (kit leve continua <10 MB) |
| **2** | **Ligar sombra real `PCFSoftShadowMap` 1024 px com frustum justo (36 m) + texel snapping + `castShadow` seletivo** (em vez de desligar sombra no modo leve!) | **Altíssimo** — ver [antes](../evidencias/issue-123/altstadt-baseline-leve-mobile.jpg) vs [depois](../evidencias/issue-123/altstadt-cand-agx-shadow1024-mobile.jpg): objetos deixam de flutuar; mantendo DPR = 1 (em vez de 1,75!) | **+8%** medido no mobile (`678,6 → 731,7 ms` em software; ~1,5–3 ms em GPU Android), **0 KB** de JS | Baixo (manter fallback automático que desliga sombra se <28 fps por 3 s) |
| **3** | **Terreno com heightmap + splatmap 3 canais + anti-tiling + horizonte com anel de vegetação/colinas (LOD/billboards)** | **Alto** — elimina o "retângulo de paralelepípedo repetitivo no meio do nada" e cria estradas/bordas naturais entre regiões | **+0,4–0,8 ms**, 1 draw call para o chão (~4.600 triângulos), ~20–30 KB por região | Baixo (máx. 5–6 texture lookups no fragment shader) |
| **4** | **Trocar `ACESFilmicToneMapping` por `AgXToneMapping` + direção de sol mais dramática (35°–45°) + paleta/névoa atmosférica por região** | **Médio-alto** — cores mais limpas sem distorção amarela/roxa do ACES, leitura imediata da identidade de cada país | **0 ms/quadro**, **0 KB** de bundle | Zero |
| **5** | **Água com shader leve (2 normal maps rolando + Fresnel com `scene.environment` + espuma de borda por altura) + compartilhamento de materiais + `InstancedMesh`/merge por chunk 20×20 m** | **Alto** (água viva no chafariz/rios) **+ ganho de FPS** (corta de 229 para ~25 materiais e economiza 30–50% dos draw calls sem quebrar frustum culling!) | **+0,2 ms** na água; **-15% a -30% CPU** no batching por chunk; ~5 KB de código | Baixo (no site/HD, somar **KTX2 ETC1S+UASTC** para cortar **5,8×–7,8× de VRAM** e evitar OOM no celular) |

### 4.2 Modo Alto (Desktop — Foco em Salto Real sem Desperdiçar 5,76× de GPU)

| # | Mudança | Ganho visual | Custo medido / estimado | Observação |
| :-: | --- | --- | --- | --- |
| **1** | **Todas as 5 melhorias do Modo Leve, com sombra `PCFSoftShadowMap` 2048 px + texturas HD KTX2 (1K–2K) + terreno splatmap 4 canais com normal/roughness** | **Máximo** — salto real na cena base antes de qualquer pós-processamento | **~2× mais rápido** que o `baseline-alta` atual, com qualidade visual muito superior | KTX2 corta VRAM de ~160 MB para ~25–30 MB em regiões HD |
| **2** | **Substituir o `EffectComposer` pesado atual (MSAA 4× + GTAO 12 full-res) por pipeline enxuto: `AgX` + `SMAAPass` + `Bloom` seletivo/half-res (ou `pmndrs` mipmapBlur) + `LUT` sutil por região** | **Alto** — bordas limpas sem borrar placas, brilho em lanternas/portais e gradação cinematográfica por país | **3,74× mais rápido** que `baseline-alta` (`1.565,7 ms` vs `5.862,8 ms` em software no `cand-agx-smaa`) | Elimina o maior gargalo do motor atual |
| **3** | **AO em tela somente em `halfRes` (N8AO `halfRes: true` ou `GTAOPass` em meia resolução com 6–8 samples) complementando AO assada** | **Médio-alto** — reforça contato dinâmico de personagens e móveis HD | ~1–2 ms em GPU desktop (vs 4–8 ms do GTAO full-res) | Opcional; desligar automaticamente se <45 fps |
| **4** | **Lightmaps assados no Blender (`TEXCOORD_1` / `uv1`) para interiores (Notaufnahme, cafés) e pátios/arcadas emblemáticas** | **Altíssimo** em interiores/arcadas (luz indireta real com bounce de cor) | **~0,1 ms/quadro**, ~150–400 KB por cena em `IDIOMAS_WORLD_DIR` | Só no site (fora do Artifact) |
| **5** | **`BatchedMesh` + `THREE.LOD` (3 níveis) com distância de visão estendida (120–180 m) para enxergar silhuetas das regiões vizinhas conectadas** | **Alto** — dá sensação real de "mundo contínuo" estilo MMORPG olhando pela estrada até a próxima região | ~0,5–1,5 ms (20–40k triângulos extras em LOD2/billboards), **0 KB** de dependência externa | Só carrega LOD2 das regiões vizinhas até o portal/fronteira |

---

## 5. O Que Fica de Fora (com Motivo Verificado)

| Técnica / Biblioteca | Motivo da Exclusão | Evidência |
| --- | --- | --- |
| **`@dimforge/rapier3d-compat`** | Excesso absurdo de peso para um RPG sem simulação física rígida; consumiria metade da folga do Artifact. | **4.238,6 KB** (`rapier.mjs` inline) / **3.010 KB** `.wasm` medidos no npm (`v0.21.0`). |
| **`recast-navigation-js`** (na 1ª fatia) | Overkill sem andares sobrepostos/pontes 3D; A* 2D sobre colisores já entrega 0,4 ms/clique em 2 KB. | **1.090 KB** (`core + wasm-compat`) vs **~2 KB** e **0,4 ms** medidos no A* 2D próprio. |
| **`CSM` (3 cascatas) no celular** | Triplica passes de sombra, quase dobra draw calls e triângulos, recompila centenas de materiais e conflita com `onBeforeCompile`. | Medido: `360 → 708` draws (+97%) desktop; `296 → 427` (+44%) mobile; `229` shaders patcheados. |
| **`VSMShadowMap`** | Exige 2 passes de blur em target float/half-float e gera *light bleeding* em fachadas finas; ruim em GPU mobile. | Documentação e arquitetura do `WebGLShadowMap` no `three@0.187.0`. |
| **`Water.js` / `Water2.js`** | Renderizam a cena inteira 2× (`Water`) ou 3× (`Water2`) por quadro — destroem o orçamento de 30 fps no celular. | Inspeção direta de `node_modules/three/examples/jsm/objects/Water{,2}.js` (`Reflector` + `Refractor`). |
| **`WebGPURenderer` / TSL (agora)** | +2,36 MB brutos de runtime, reescrita total de shaders/composer, suporte ainda irregular em Androids antigos/WebViews/CI e APIs em evolução. | Medido em `node_modules/three/build/three.{webgpu,tsl}.js` + W3C GPUWeb Status. |
| **`DRACOLoader` (Draco)** | Não comprime animações/skinning, decodifica mais devagar no streaming e `DRACOLoader.js` embute >1,6 MB via `new URL` no `vite-plugin-singlefile`. | Inspeção direta de `DRACOLoader.js` + comparação com `meshopt_decoder.module.js` (28,6 KB, já em uso). |
| **Pós-processamento (`GTAOPass`, `UnrealBloomPass`, `N8AO`) no celular** | Fill-rate insuficiente em Android médio; `baseline-alta` custou 5,76× o leve. | Medido no `proto-122` + regra já registrada em `docs/specs/W21-mundo-3d.md`. |
| **`FXAAPass`** | Borra texto nítido em placas no idioma-alvo (leitura ambiental i+1, I-170). | Substituído por MSAA nativo (sem composer no celular) ou `SMAAPass` (desktop). |
| **Merge estático global da cidade inteira** | Quebra o frustum culling em telas estreitas (celular), aumentando triângulos e tempo de quadro. | Medido em `cand-instancing` mobile (`37,7k → 41,1k` triângulos, `+34%` ms). Usar merge por chunk 20×20 m ou `BatchedMesh`. |

---

## 6. Referências Verificadas (Links e Licenças)

| Fonte | URL Verificada (HTTP 200) | Licença |
| --- | --- | --- |
| Three.js (r187.0) | https://github.com/mrdoob/three.js · https://threejs.org/docs/ | MIT |
| Khronos PBR Neutral Tone Mapping | https://github.com/KhronosGroup/ToneMapping | Apache-2.0 |
| Basis Universal (KTX2 transcoder) | https://github.com/BinomialLLC/basis_universal | Apache-2.0 |
| Khronos KTX-Software (`toktx`) | https://github.com/KhronosGroup/KTX-Software | Apache-2.0 |
| glTF-Transform | https://github.com/donmccurdy/glTF-Transform | MIT |
| meshoptimizer (`gltfpack`) | https://github.com/zeux/meshoptimizer | MIT |
| Google Draco | https://github.com/google/draco | Apache-2.0 |
| pmndrs/postprocessing (v6.39.6) | https://github.com/pmndrs/postprocessing | Zlib |
| N8AO (v2.1.0) | https://github.com/N8python/n8ao | ISC |
| recast-navigation-js (v0.44.0) | https://github.com/isaac-mason/recast-navigation-js | MIT |
| Recast & Detour (C++ upstream) | https://github.com/recastnavigation/recastnavigation | Zlib |
| three-mesh-bvh (v0.10.0) | https://github.com/gkjohnson/three-mesh-bvh | MIT |
| Rapier (`@dimforge/rapier3d-compat` v0.21.0) | https://github.com/dimforge/rapier | Apache-2.0 |
| Poly Haven (texturas PBR, HDRIs, modelos) | https://polyhaven.com/license | CC0 1.0 |
| ambientCG (texturas PBR) | https://docs.ambientcg.com/license/ | CC0 1.0 |
| W3C GPUWeb Implementation Status / Can I Use | https://github.com/gpuweb/gpuweb/wiki/Implementation-Status · https://caniuse.com/webgpu | W3C / informativo |
