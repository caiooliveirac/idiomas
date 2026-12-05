# Pesquisa #122 (t2) · Auditoria Visual, Mundos Conectados na Web e Packs de Arte CC0/CC BY

> **Escopo:** Design de mundo, direção de arte, auditoria visual da cena 3D atual e curadoria de assets abertos (CC0 / CC BY) para transformar o mundo do **Idiomas** em um mapa-múndi conectado estilo RPG online isométrico, escalável para 25 idiomas e fluido no celular (≥ 30 fps no modo leve). A parte técnica de render, compressão, navmesh e física corre em paralelo na parte **t1 (#123)**.
>
> **Conformidade:** Nenhuma arte, mapa, nome ou música de jogo existente é copiada. Todas as licenças abaixo foram conferidas na fonte oficial com link verificável. Ativos pesados ficam fora do git (`IDIOMAS_WORLD_DIR`); o Artifact continua abaixo de 16 MB sem quebrar FSRS, eventos ou estudo. O mundo continua sem pagar XP (D-03/D-84).

---

## Resumo Executivo (Decisões Recomendadas)

1. **Por que o mundo ainda parece "Minecraft / protótipo"**: O problema principal não é "falta de realismo" — é **choque de 4 a 5 estilos incompatíveis no mesmo quadro**, agravado por **câmera baixa que corta telhados e placas** (especialmente no celular 390 px), **prédios `BoxGeometry` planos sem profundidade**, **chão único repetido em grade**, **horizonte deserto sem terreno nem borda** e **ausência de sombra de contato (*blob shadow*) no modo Leve**. O pacote HD fotoescaneado (ciclo 4) piorou o problema: levou a `ES_WORLD` a **6,52 milhões de triângulos** só com árvores Poly Haven e provou na issue #115 que fotogrametria CC0/CC BY **não escala** para 25 idiomas.
2. **Linha de estilo única recomendada**: **Estilizado Pictórico PBR com *Trim Sheets* (*Stylized Painterly RPG*)**, ancorado nos **MegaKits 2024–2026 do Quaternius (100% CC0 1.0, glTF)** (`Medieval Village MegaKit`, `Stylized Nature MegaKit`, `Downtown City MegaKit`, `Fantasy Props MegaKit`, `Universal Base Characters` + `Universal Animation Library 1 & 2`) combinados com **módulos arquitetônicos gerados em Blender (CC0)** no pipeline já validado em `scripts/world/stadtarchiv.py` e **texturas/HDRIs do Poly Haven e ambientCG (CC0)** estilizadas no build. É o único caminho que entrega salto visual real (silhuetas ricas, folhagem em camadas estilo Ghibli/RPG, personagens expressivos e coerentes), cabe em **3–5 MB/região** no celular e escala para Europa, Mediterrâneo, Japão, China antiga e demais culturas sem depender de escaneamentos de 80 MB.
3. **Arquitetura de mundos conectados recomendada**: **Grafo de Regiões (Zonas) conectadas por Estradas/Portais com Pré-carga Assíncrona e Transição Curta (250–400 ms)** + **Mapa-Múndi interativo (Atlas declarativo)**, em vez de mundo aberto monolítico contínuo. Mantém apenas 1 região ativa na GPU (~40–80 draw calls, ≤ 50k triângulos no modo leve), isola dados por idioma (`l-<lang>/…`), permite andar a pé da Alemanha até a França atravessando uma estrada arborizada de fronteira e habilita viagem rápida no Mapa-Múndi para regiões distantes (ex.: Japão, China antiga).
4. **Câmera e controle estilo MMORPG isométrico**: Trocar a terceira pessoa baixa atual (`FOV 50°`, `pitch 0,42 rad`, `dist 7,5–8,5 m`) por **perspectiva isométrica/3/4 "telefoto"** (`FOV 34°–38°`, `pitch 0,68–0,82 rad` [39°–47°], `dist 15–20 m` com ajuste por proporção de tela) + órbita suave horizontal (Q/E/arraste), recorte/fade automático de obstáculos na linha de visão, **clique/toque para andar com marcador no chão + pathfinding**, e teclado (WASD) / joystick analógico cancelando o destino imediatamente.
5. **Segunda região (França — *Place du Marché · Quartier Saint-Claire*)**: Praça de calcário claro (*pierre de taille*), *Boulangerie-Pâtisserie*, *Café/Bistrô* com toldo bordô/verde e esplanada, *Colonne Morris*, *Kiosque à musique*, prédios com telhado de ardósia azul-cinza, conectados à *Altstadt* alemã por uma **Route des Champs** (ponte de pedra, alameda de plátanos, campos de lavanda e trigo, marco de fronteira bilíngue), montada 100% com assets CC0 verificados abaixo.

---

## 1. Auditoria Visual da Cena Atual

### Metodologia e medições

Rodamos o motor real atual (`src/views/world3d/engine.ts` + `src/lib/world/worlds.ts`) via Vite e Chromium headless (Playwright) em **Desktop 1280 × 720** (modo `alta`, sombras 2048 px ativas, pós-processamento desligado para estabilidade no software renderer) e **Celular 390 × 640** (emulação `isMobile`/`hasTouch`, modo `leve`, sombras desligadas, DPR 1), além de cruzar com as evidências reais do pacote HD já commitadas em `docs/evidencias/issue-112/`, `-113/`, `-114/` e `-115/`.

> **Nota de hardware:** Todas as capturas novas rodaram em **WebGL por software (ANGLE/SwiftShader, sem GPU)** no container Ubuntu 24.04. Por isso, **FPS não é reportado como métrica de aparelho real**; os contadores objetivos (`draw calls`, `triangles`, `geometries`, `textures` de `WebGLRenderer.info` com `autoReset = false`, somando shadow pass + cena + overlay) estão registrados em [medidas-auditoria.json](../evidencias/issue-122/auditoria/medidas-auditoria.json).

| Captura | Cena / Perfil | Qualidade | Draw calls/quadro* | Triângulos/quadro* | Geometrias | Texturas |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| `01-desktop-de-padrao` | `DE_WORLD` spawn (1280×720) | `alta` (sem pós) | 343 | 88.714 | 199 | 93 |
| `02-desktop-de-panoramica` | `DE_WORLD` panorâmica (1280×720) | `alta` (sem pós) | 512 | 101.574 | 216 | 130 |
| `03-desktop-de-sul` | `DE_WORLD` lado sul (1280×720) | `alta` (sem pós) | 381 | 87.146 | 199 | 82 |
| `04-mobile-de-padrao` | `DE_WORLD` spawn (390×640) | `leve` (sombras OFF) | 67 | 31.756 | 46 | 74 |
| `05-desktop-es-plaza` | `ES_WORLD` norte (1280×720) | `alta` (sem pós) | 435 | 79.188 | 203 | 122 |
| *(ref. issue #115)* | `ES_WORLD` + árvores HD Poly Haven | `leve` (960×600) | 130 | **6.521.826** | — | — |

*\* No modo `alta`, `calls` e `triangles` incluem o passe de sombra direcional + cena principal + overlay.*

### Capturas anotadas

![Auditoria 1 — Vista inicial Desktop 1280×720](../evidencias/issue-122/auditoria/01-desktop-de-padrao-anotado.jpg)
![Auditoria 2 — Vista panorâmica elevada Desktop 1280×720](../evidencias/issue-122/auditoria/02-desktop-de-panoramica-anotado.jpg)
![Auditoria 3 — Lado sul: escala, props primitivos e colisão de UI](../evidencias/issue-122/auditoria/03-desktop-de-sul-anotado.jpg)
![Auditoria 4 — Experiência real no celular 390×640](../evidencias/issue-122/auditoria/04-mobile-de-padrao-anotado.jpg)
![Auditoria 5 — Choque de estilos no pacote HD fotoescaneado](../evidencias/issue-122/auditoria/05-choque-estilos-hd-anotado.jpg)

### Os 9 problemas que mais pesam (causa raiz do "visual Minecraft / protótipo")

1. **Mistura brutal de 4 a 5 estilos incompatíveis no mesmo quadro (peso crítico)**
   - Na cena base (`01`, `03`), convivem lado a lado: árvores e carros ultra-low-poly facetados do **Kenney** (~50–300 tris, cara de brinquedo), humanos suaves do **Quaternius**, um único prédio 3D estilizado (`stadtarchiv.glb`), fachadas 2D pintadas em `<canvas>` sobre `BoxGeometry` (`Stadtbibliothek`, `Klinikum`, `Gründerzentrum`), e geometrias primitivas do código (`stage`, `bush`, `flower`, `ubahn`).
   - No pacote HD (`05`), o problema **piora**: fachadas fotogramétricas reais (Objaverse CC BY) e árvores fotoescaneadas de **300 mil triângulos** ficam coladas em caixas 2D lisas, chafariz de ~80 triângulos, placas UI retangulares e árvores pirulito de 50 triângulos. O cérebro percebe imediatamente a colagem como "amador", mesmo quando um objeto isolado tem alta resolução.

2. **Enquadramento da câmera sufocado — crítico no celular 390 px (peso crítico)**
   - Em `engine.ts:194`, a câmera inicia com `pitch: 0.42 rad` (~24°), `dist: 7.5` (celular) / `8.5` (desktop) e `FOV 50°`.
   - No desktop (`01`), essa câmera baixa **corta todos os telhados, todas as placas dos prédios e quase todo o céu**, deixando visíveis apenas térreos cinzentos.
   - No celular retrato (`04`, 390×640), o resultado é devastador: **zero placas, zero telhados, zero céu, zero NPCs** aparecem ao abrir a cidade — 55% da tela é ruído de paralelepípedo e o resto é o chafariz bege bloqueando três muros cinzas.

3. **Arquitetura em `BoxGeometry` plano sem silhueta nem profundidade (peso crítico)**
   - Com exceção do `stadtarchiv.glb` (`issue #105`), todos os prédios base (`build.ts:161–210`) são paralelepípedos perfeitos com janelas e portas pintadas em canvas (`textures.ts:46–121`), sem recuo de vão, peitoril, moldura, cornija, varanda ou variação de volumetria. `Klinikum` e `Gründerzentrum` (`02`, `03`) são literalmente cubos lisos com teto chapado — a definição exata da queixa "cara de Minecraft".

4. **Chão "tapete" único com repetição de grade (moiré) e sem hierarquia urbana (peso alto)**
   - Em `engine.ts:122–124`, toda a praça (54 × 40 m) é um único `PlaneGeometry` com `cobblestone_floor_08` repetido a cada 1,4 m (`38,5 × 28,5` repetições). Isso cria forte padrão repetitivo/moiré de alto contraste logo abaixo do jogador (`01`, `04`), sem calçadas elevadas junto às fachadas, sem meio-fio, sem caminhos direcionais ligando entradas e sem áreas de terra/grama/canteiros quebrando a monotonia.

5. **Falta de horizonte e terreno — efeito "ilha retangular num deserto vazio" (peso alto)**
   - Fora do retângulo da praça há apenas um `PlaneGeometry` perfeitamente plano de grama esmaecida (`engine.ts:119–121`) desaparecendo numa névoa cinza (`Fog(w.fog, 38, 90)`). Em ângulos elevados (`02`, `03`, `05`), o jogador vê claramente o "fim do mundo" vazio atrás dos prédios — sem colinas suaves, sem cinturão de árvores ou telhados ao fundo, sem rios, muros baixos ou estradas saindo para a região vizinha.

6. **Iluminação chapada e ausência de ancoragem no modo Leve / celular (peso alto)**
   - No modo `leve` (celular, `04`), `renderer.shadowMap.enabled = false`. Sem sombra projetada e **sem sombra de contato (*blob shadow* radial barata)** sob o jogador, NPCs, bancos, chafariz e árvores, tudo parece "flutuar" colado sobre o piso. Além disso, o céu atual (`kloppenheim_06_puresky`) tem tom nublado/cinzento que, somado à névoa fria `#c9d5e2`, lava as cores e tira o contraste quente-frio típico de mundos convidativos.

7. **Props primitivos do código e chafariz destruído visualmente (peso médio-alto)**
   - O `fountain` do Kenney teve o `colormap` removido em `build.ts:307` e virou um octógono bege de plástico com um círculo azul chapado no ponto focal exato da praça (`01`, `04`).
   - Outros objetos são primitivas cruas: `stage` = cilindro octogonal marrom (`03`), `ubahn` = retângulo preto sobre a calçada (`02`), `bush` = icosaedro verde, `flower` = caixa marrom com 10 esferas (`03`). O espaço entre os prédios tem baixa densidade de micro-detalhes coesos (calçadas, canteiros, mesas, toldos, postes ornamentais, pedras soltas, placas suspensas).

8. **Escala/proporção dissonante e excesso de draw calls no modo alto (peso médio)**
   - A ambulância Kenney (`ambulance.glb`, proporção cartoon/chibi) estacionada junto a um hospital de 3 andares e humanos realistas (`03`) quebra imediatamente a leitura de escala.
   - No desktop modo `alta`, a cena base sem HD já dispara **343 a 512 draw calls** (por criar materiais individuais por face de cada prédio e não usar *instancing* em árvores, postes, bancos e props repetidos). No pacote HD da Espanha (`issue #115`), apenas as árvores Poly Haven levaram a cena a **6,52 milhões de triângulos**.

9. **Vazamento e colisão de etiquetas UI + planta clonada entre idiomas (peso médio)**
   - Os sprites de nome e ícones (`!`, `✦`) usam `depthTest: false` e `sizeAttenuation: false` (`build.ts:127`). Resultado: ícones e nomes atravessam telhados de prédios à frente (`02`), flutuam em áreas vazias (`01`) e colidem uns sobre os outros (`03`, `"Lena · Gründerzentrum"` tampado pelo círculo `✦`).
   - Na `ES_WORLD` (`05`), a planta inteira é clone 1:1 da Alemanha — mantendo até a `Litfaßsäule` (coluna cilíndrica típica de Berlim) no meio de uma Plaza Mayor espanhola.

---

## 2. Como Jogos Web e Engines Montam Mundos Conectados

> Todos os padrões abaixo são **padrões arquiteturais de gênero** (RPG online isométrico / ação top-down). Nenhum nome, mapa, asset ou música de jogo comercial é aproveitado.

### 2.1 Comparativo de estratégias de streaming por região na web

| Estratégia | Como funciona | Prós no navegador/celular | Contras / Riscos | Veredito para o Idiomas |
| --- | --- | --- | --- | --- |
| **A. Mundo aberto contínuo por chunks (grid 64×64 / quadtree / 3D Tiles)** | Terreno infinito fatiado em células espaciais carregadas em background conforme `(x, z)` avança; requer *floating origin* para evitar tremor de precisão longe de `(0, 0)`. | Sensação contínua em mapas geográficos ou mundos homogêneos. | Exige 4–9 chunks simultâneos na VRAM, gera picos de GC/upload de textura ao cruzar borda, obriga distância geográfica real entre países (andar 20 min de vazio entre Alemanha e Japão não faz sentido pedagógico) e multiplica complexidade de navmesh. | **Descartada** como arquitetura principal (revisita o motivo real da rejeição em W21, mas sem desistir do mundo conectado!). |
| **B. Zonas isoladas com portal duro (fade preto)** | Cada cidade/região é uma cena independente (`region.json` + bundle GLB/KTX2). Ao entrar num portal, descarrega a região atual (`dispose`), carrega a próxima com barra/card cultural e reposiciona o avatar no ponto de chegada. | Orçamento rígido por região (1 região na GPU = ≤ 5 MB, VRAM previsível no celular); isolamento total por idioma (`l-<lang>/…`); zero conflito de iluminação/HDRI/névoa entre regiões distantes (ex.: Alemanha ensolarada → Japão ao entardecer). | Se for só "teleporte por menu", perde a sensação de jornada contínua entre regiões vizinhas. | **Base estrutural**, mas melhorada pela estratégia C abaixo. |
| **C. Híbrido: Grafo de Regiões + Estradas-Corredor com Pré-carga Assíncrona (RECOMENDADO)** | Regiões vizinhas (ex.: `de-altstadt` ↔ `route-de-fr` ↔ `fr-quartier`, ou portal direto na saída da estrada arborizada) ficam ligadas num **grafo declarativo**. Quando o jogador entra na zona de aproximação (~12–15 m antes do arco/ponte da estrada), o cliente **pré-carrega em background** o manifesto e os GLBs/KTX2 da região destino (HTTP cache + `createImageBitmap`/meshopt). Ao cruzar o pórtico/ponte, faz um **crossfade rápido (250–400 ms)** exibindo o nome da região no idioma-alvo (*"Bienvenue · Quartier Saint-Claire"*), executa `dispose()` estrito da região antiga e troca HDRI/paleta/NPCs/idioma. Para continentes distantes (Europa → Japão/China), o **Mapa-Múndi** faz viagem direta (barco/trem/atlas). | Combina o melhor dos dois mundos: sensação genuína de "andar de um país para outro" pela estrada + orçamento de celular impecável (sempre só 1 região ativa na GPU!) + cada idioma 100% isolado + transições quase instantâneas graças ao *prefetch* no corredor. | Exige gestão cuidadosa de cache LRU e `dispose()` de geometrias/texturas/materiais para não vazar VRAM após 5–10 trocas seguidas no Safari iOS. | **RECOMENDADO** (adotar na D-88/W22). |

### 2.2 Mapa-múndi navegável + minimapa

O padrão consolidado em RPGs isométricos de múltiplas regiões separa **dois níveis de navegação** a partir de um único grafo declarativo (`world-graph.json`):

1. **Minimapa local (opcional, colapsável no celular)**: vista ortográfica 2D simples (SVG/Canvas leve, zero segundo render 3D para não dobrar draw calls!) mostrando o contorno das ruas, o ponto do jogador, marcadores `!` / `✦` e as **saídas de estrada/portal** apontando para regiões vizinhas (ex.: placa `→ France` a oeste da Altstadt).
2. **Mapa-Múndi interativo (Atlas modal em SVG/Canvas)**:
   - Inspirado diretamente no formato `atlas` de `marginsystems/the-lost-storm` (`data/world.json`), o mapa-múndi é um grafo ilustrado leve (SVG estilizado ou mapa pictórico com nós por região e rotas tracejadas ligando vizinhos).
   - Clicar em uma região mostra nome no idioma-alvo, status de progresso real do aluno (sem XP extra, apenas leitura do estado do idioma) e permite **Viajar até lá** (para saltos de longa distância como Alemanha → Japão ou China antiga) ou **Ver a rota a pé** (para vizinhos conectados por estrada, como Alemanha ↔ França ↔ Espanha).
   - **Regra de ouro do repo**: viajar para outra região no Mapa-Múndi só troca a visualização/idioma ativo através do mesmo fluxo limpo de seleção de idioma — nunca mistura dados `l-<lang>/…` no banco.

### 2.3 Câmera isométrica/top-down em ângulo + clique para andar + teclado/joystick

Para substituir a sensação claustrofóbica de terceira pessoa atual pela leitura clara de um RPG online isométrico clássico tanto no desktop quanto no celular 390 px:

- **Perspectiva "telefoto / diorama" (pseudo-isométrica)** em vez de câmera ortográfica pura (que achata profundidade) ou grande-angular (`FOV 50°`, que distorce bordas):
  - **FOV:** `34°` (desktop) a `38°` (celular retrato) — reduz distorção e cria estética de maquete/RPG polida.
  - **Pitch (inclinação):** padrão `0,72 rad` (~41°), com faixa ajustável suave `0,55–0,95 rad` (32°–54°) para nunca mostrar o vazio do horizonte nem cortar telhados.
  - **Distância:** `16–20 m` (compensando o FOV menor, o enquadramento mostra simultaneamente o personagem, a praça, fachadas completas com placas e telhados, e pelo menos 2–3 NPCs/portas — mesmo em 390 px!).
  - **Rotação horizontal (yaw):** padrão isométrico em diagonal (`±30°` a `±45°`, mostrando duas faces dos prédios com profundidade 3D imediata!) + rotação livre ou em passos de 45° com `Q`/`E` ou arraste com 1 dedo/botão direito.
  - **Borda perimetral assimétrica + recorte de oclusão (*cutaway*)**: técnica excelente observada em `the-lost-storm`: manter os lados próximos à câmera (*south/nearSides*) com elementos baixos (muretas, cercas, canteiros) e os lados distantes (*north/west/east*) com fachadas, árvores e colinas em camadas para **fechar 100% do horizonte**; quando um prédio ou copa fica entre a câmera e o avatar, aplicar transparência/dither suave (não sumir bruscamente nem empurrar a câmera para dentro das costas do personagem!).
- **Controles híbridos sem atrito**:
  - **Clique / toque no chão**: raycast no plano navegável → consulta caminho contornando obstáculos (NavMesh ou grid A*, pesquisado na t1) → exibe **anel animado no ponto de destino** + avatar anda/corre até lá. Tocar em um NPC ou porta anda até o raio de interação e abre o diálogo automaticamente.
  - **Arraste × clique**: distinguir claramente (deslocamento `< 8 px` e `< 300 ms` = clique para andar; arraste = girar câmera; pinça/roda = zoom `12–24 m`).
  - **Teclado (WASD / setas) e Joystick virtual no celular**: assumem controle imediato e cancelam o `target` do clique.

### 2.4 Referências públicas open source verificadas (o que aproveitar de cada uma)

| Projeto (link oficial) | Licença | Stack | O que faz na prática (verificado no código) | O que aproveitar no Idiomas |
| --- | --- | --- | --- | --- |
| [`marginsystems/the-lost-storm`](https://github.com/marginsystems/the-lost-storm) | **MIT** | Three.js + TypeScript + Vite (sem engine!) | ARPG isométrico de navegador (desktop + touch) com **34 zonas** declarativas em `data/zones/*.json`, mapa-múndi (`data/world.json` → `atlas`), pisos variados (`floors`), desníveis/rampas (`terrain.levels`), anel externo assimétrico (`outside.barrier` com `nearSides` baixos e `exitClear` para saídas) e cutaway de câmera. | **Referência nº 1**: formato declarativo de grafo de zonas + atlas do mapa-múndi + truque de `outside.barrier` para eliminar o horizonte deserto + câmera isométrica pura em Three.js sem R3F. |
| [`orion3dgames/t5c`](https://github.com/orion3dgames/t5c) | **MIT** | Babylon.js + TypeScript + Colyseus | RPG 3D top-down com clique para andar, **NavMesh por zona** (`public/models/navmesh/lh_town.glb`, `lh_dungeon_01.glb`), transições entre cenas/mapas e *instancing* + VAT para desempenho. | Separação de malha visual × NavMesh leve por região, transição limpa entre zonas (cidade ↔ estrada ↔ região) e uso de instancing para props repetidos. |
| [`tech-leads-club/nj-mmo`](https://github.com/tech-leads-club/nj-mmo) | **MIT** | Three.js + TypeScript | MMORPG low-poly de navegador com câmera de acompanhamento em ângulo elevado (`DEFAULT_CAMERA_OFFSET = { x: 0, y: 9, z: 14 }` + órbita por `yaw`), `click-to-move` + pathfinding e manifestos declarativos de NPCs e zonas. | Fórmula limpa de câmera follow com órbita horizontal opcional e separação entre intenção de clique e estado do jogador. |
| [`NASA-AMMOS/3DTilesRendererJS`](https://github.com/NASA-AMMOS/3DTilesRendererJS) | **Apache-2.0** | Three.js / Babylon.js / PlayCanvas | Streaming hierárquico de tiles glTF baseado em erro em tela, fila de download com prioridade, cancelamento de requisições obsoletas (`AbortController`) e cache LRU com `dispose()` rigoroso de GPU. | Padrão de **cancelamento de prefetch** e **cache LRU com `dispose()` determinístico** ao trocar de região (não adotar 3D Tiles em si, que é para mapas geoespaciais pesados). |
| [`playcanvas/engine`](https://github.com/playcanvas/engine) | **MIT** | WebGL2 / WebGPU | Referência da indústria web para pipeline glTF 2.0 + compressão Basis/KTX2 + Meshopt e descarte de recursos por cena/template. | Boas práticas de pipeline de assets compactos por região (KTX2 + meshopt + trim sheets). |
| [`tentone/geo-three`](https://github.com/tentone/geo-three) | **MIT** | Three.js | Streaming em tiles de mapa geográfico com terreno por altura. | Referência de por que **não** usar mapa geográfico real aqui (peso/escala excessivos), e sim regiões estilizadas autorais em grafo. |
| [`aeml/eidolon`](https://github.com/aeml/eidolon) | **AGPL-3.0** | JS puro + Three.js | RPG isométrico de navegador em Three.js vanilla sem camadas pesadas. | **Apenas inspiração visual/conceitual** (não copiar código por ser AGPL-3.0). |

---

## 3. Auditoria de Packs de Arte (Licenças Conferidas na Fonte Oficial)

### 3.1 Tabela comparativa de packs e bibliotecas (CC0 / CC BY)

Toda licença abaixo foi verificada diretamente na página oficial em 2026-12-04.

| Pack / Fonte | Licença oficial (verificada) | Estilo | Formato / Peso típico | Cobertura cultural | Personagens + Animação | Veredito |
| --- | --- | --- | --- | --- | --- | --- |
| **Quaternius — MegaKits (2024–2026)**<br>• [Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit)<br>• [Stylized Nature MegaKit](https://quaternius.itch.io/stylized-nature-megakit)<br>• [Downtown City MegaKit](https://quaternius.itch.io/downtown-city-megakit)<br>• [Fantasy Props MegaKit](https://quaternius.itch.io/fantasy-props-megakit)<br>• [Sushi Restaurant Kit](https://quaternius.com/packs/sushirestaurantkit.html) | **CC0 1.0**<br>([quaternius.com](https://quaternius.com/), [itch.io](https://quaternius.itch.io/)) | **Estilizado pictórico PBR** (trim sheets, estilo Ghibli/RPG moderno — silhueta rica, janelas recuadas, folhagem em camadas) | **glTF/GLB**, FBX, OBJ.<br>Zips completos: 99–161 MB (300+ peças); **seleção otimizada por região com `gltfpack -cc` + KTX2: ~2–4 MB**. Árvores: 500–2.500 tris. | **Excelente** em Europa medieval/clássica (Alemanha, França, Reino Unido), urbano moderno (EUA/Europa/Ásia moderna), natureza (temperada, pinheiros, flores, rochas), mercado/props; cobertura inicial de interiores/props japoneses (`Sushi Restaurant Kit`). Falta arquitetura histórica japonesa/chinesa/árabe completa (suprida via Blender modular no mesmo trim sheet). | **Excelente (CC0):**<br>• [Universal Base Characters](https://quaternius.itch.io/universal-base-characters) (6 corpos estilizados + cabelos)<br>• [Universal Animation Library 1](https://quaternius.itch.io/universal-animation-library) (120+ clipes glTF) & [UAL 2](https://quaternius.com/packs/universalanimationlibrary2.html) (130+ clipes) | **BASE PRINCIPAL RECOMENDADA** |
| **Poly Haven** (HDRIs + Texturas PBR)<br>• [polyhaven.com/license](https://polyhaven.com/license)<br>• [Models](https://polyhaven.com/models) / Textures / HDRIs | **CC0 1.0** | **Fotoescaneado realista** (874 texturas PBR, 1.001 HDRIs, 522 modelos) | HDRI (EXR/HDR → 130 KB), Texturas (1K → 512 px KTX2 ~40–100 KB), Modelos glTF (pesados: 50k–300k tris em árvores). | Excelente para **céus/iluminação** de qualquer região do planeta e **superfícies base** (pedra, calcário, ardósia, terracota, cascalho, grama). Props de rua europeus (bistrô, postes, vasos, cestos, barris). | Nenhum | **ADOTAR HDRIs e Texturas (estilizadas no build); DESCARTAR árvores/modelos pesados sem retopologia.** |
| **ambientCG**<br>• [docs.ambientcg.com/license](https://docs.ambientcg.com/license/)<br>• [Catálogo PBR](https://ambientcg.com/list?type=Material) | **CC0 1.0** | **PBR realista / procedural limpo** (2.047 materiais + 440 HDRIs) | PNG/JPG (Color, NormalGL, Roughness, AO) 1K–8K → convertível para KTX2 512 px (~50 KB/canal). | **Universal** para os 25 idiomas: calcário francês (`Plaster001`, `PaintedPlaster017`), tijolo, ardósia, madeira japonesa, bambu, areia desértica, terracota mediterrânea, pavimentação de pedra. | Nenhum | **ADOTAR como biblioteca primária de materiais base (com filtro de estilização no build).** |
| **Kenney (3D Kits)**<br>• [Licença / Suporte](https://kenney.nl/support)<br>• [Fantasy Town Kit](https://kenney.nl/assets/fantasy-town-kit)<br>• [City Kit Suburban](https://kenney.nl/assets/city-kit-suburban) / [Commercial](https://kenney.nl/assets/city-kit-commercial) / [Roads](https://kenney.nl/assets/city-kit-roads)<br>• [Castle Kit](https://kenney.nl/assets/castle-kit) / [Nature Kit](https://kenney.nl/assets/nature-kit) / [Food Kit](https://kenney.nl/assets/food-kit) / [Furniture Kit](https://kenney.nl/assets/furniture-kit) | **CC0 1.0** | **Toy / Bloco ultra-low-poly** (cores chapadas, proporção de brinquedo) | **glTF/GLB**, FBX, OBJ.<br>Ultra leve: 5–80 KB por modelo (~50–400 tris). | Europa fantasia, subúrbio/comércio moderno, estradas, castelos, natureza básica, comida/mobília. **Zero** cobertura específica de Japão/China antiga/Mediterrâneo/Árabe. | [Mini Characters](https://kenney.nl/assets/mini-characters-1) (muito chibi/boneco de bloco). | **APENAS fallback ultraleve / props pequenos retexturizados** — retirar árvores, carros e chafariz Kenney da cena principal! |
| **KayKit (Kay Lousberg)**<br>• [kaylousberg.itch.io](https://kaylousberg.itch.io/)<br>• [Medieval Hexagon](https://kaylousberg.itch.io/kaykit-medieval-hexagon)<br>• [City Builder Bits](https://kaylousberg.itch.io/city-builder-bits)<br>• [Restaurant Bits](https://kaylousberg.itch.io/restaurant-bits)<br>• [Forest Nature](https://kaylousberg.itch.io/kaykit-forest)<br>• [Adventurers](https://kaylousberg.itch.io/kaykit-adventurers) + [Animations](https://kaylousberg.itch.io/kaykit-character-animations) | **CC0 1.0** | **Chunky / Boardgame estilizado** (atlas de gradiente único 1024 px, formas arredondadas e fofas) | **glTF/GLB**, FBX, OBJ.<br>Muito leve (1 atlas por pack; peças de 20–150 KB). | Europa medieval em escala de tabuleiro (hexágonos), cidade miniatura, **excelente cozinha/café/padaria** (`Restaurant Bits`: pães, mesas, cadeiras, balcões), floresta/rochas. Sem Ásia/Mediterrâneo/Oriente Médio. | Personagens *Adventurers* + *Character Animations* (rig próprio, proporção "cabeçuda" chibi — não combina com Quaternius UBC). | **APOIO PONTUAL**: props culinários (`Restaurant Bits` re-shadeados para boulangerie/café) e peças icônicas para um eventual Mapa-Múndi 3D. Não misturar com humanos Quaternius. |
| **Poly Pizza**<br>• [poly.pizza](https://poly.pizza/)<br>• [API / Docs](https://poly.pizza/docs) | **Misto: CC0 1.0 (~31%) e CC BY 3.0/4.0 (~69%)** — verificável por item via API (`License=1` = CC0; `License=0` = CC BY) | **Heterogêneo** (predomina low-poly estilizado + arquivo Google Poly) | **glTF/GLB** nativo; 20–400 KB por modelo. | Cobertura pontual de **objetos culturais icônicos**: torii, pagode, lanterna chinesa/japonesa, café, bicicleta, torre/ponte, instrumentos. | Alguns modelos animados (majoritariamente do próprio Quaternius). | **APOIO PONTUAL** para props/ícones culturais (filtrando estritamente `CC0` ou `CC BY` com crédito automático + harmonização de material). |
| **Objaverse (subconjunto Sketchfab CC0/CC BY)**<br>• [allenai/objaverse (HF)](https://huggingface.co/datasets/allenai/objaverse) | **Misto por UID** (exige filtro estrito para `cc0` ou `by` = CC BY 4.0 + registro de autor/link) | **Predominantemente fotogrametria / realista** (também há modelos estilizados esparsos) | GLB variável (**2 MB a 85 MB**); exige conversão `spec-gloss → metal-rough` e decimação. | Enorme no papel, mas na prática (issue #115) escaneamentos culturais livres costumam ser pesados demais (30–85 MB) ou NC/Editorial. | Raros humanos rigorosamente rigged CC0/CC BY (motivo da I-174 usar MakeHuman). | **RESTRITO**: apenas marcos isolados (*landmarks*) se forem estilizados ou decimados+retexturizados. Não usar como base de cidades. |
| **MakeHuman (System Assets)**<br>• [LICENSE.md](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md) | **CC0 1.0** (assets; gerador MPFB2 é GPL-3.0 e não vai no app) | **Humano realista** (já usado no pacote HD atual via `hd_people.mjs` + UAL) | GLB ~400–800 KB por corpo (com UAL retargetada). | 100% universal (etnias, idades, roupas ajustáveis). | **Sim** (retarget com Quaternius UAL já provado em `scripts/world/hd_people.mjs`). | **MANTER SÓ NO 3D LEGADO**: na linha estilizada nova, causa vale da estranheza junto a cenários pictóricos; usar **Quaternius UBC + roupas modulares**. |
| **kkyqr (Low Poly City Kit)**<br>• [kkyqr.itch.io/low-poly-city-kit](https://kkyqr.itch.io/low-poly-city-kit) | **CC0 1.0** | Low-poly plano (cores chapadas, < 1.500 tris) | **glTF/GLB** (129 modelos). | Cidade moderna genérica + kit Brasil. | Nenhum | **DESCARTADO** (estética ainda muito próxima de blocos lisos). |
| **OpenGameArt (3D CC0)**<br>• [opengameart.org/content/faq](https://opengameart.org/content/faq) | **Por item** (filtrar CC0 / CC BY) | Muito heterogêneo / legado | OBJ / BLEND (raramente glTF PBR pronto). | Esparsa (alguns props medievais e asiáticos antigos). | Fraca | **APOIO EXCEPCIONAL** (apenas se um prop específico faltar e for convertido/retexturizado). |

### 3.2 Packs explicitamente MARCADOS COMO FORA (licença incompatível ou incerta)

| Pack / Origem | Motivo da exclusão (conferido na fonte) |
| --- | --- |
| **Synty Studios (Polygon Series)** — [EULA oficial](https://syntystore.com/pages/end-user-licence-agreement) | Licença comercial proprietária **proíbe redistribuição** dos arquivos de modelo/textura (incompatível com D-85 e com a política CC0/CC BY da #122). |
| **Adobe Mixamo** | Termos da Adobe proíbem redistribuir arquivos `.fbx`/`.glb` standalone em repositórios/servidores abertos (já rejeitado na W21). |
| **Sketchfab Standard / Editorial / CC BY-NC / CC BY-ND** | Proibidos pela regra da #122 (só entram **CC0** ou **CC BY** com crédito; NC restringe uso futuro e ND impede otimização/retexturização com `gltfpack`). |
| **Packs "Free for commercial use" no itch.io sem licença CC0/CC BY explícita** (ex.: *Feudal Gardens*, *Japan 3D Stylized LowPoly* de Sam_mul, *Japanese Suburb Asset Pack*) | Licenças autorais customizadas com cláusulas ambíguas de redistribuição/hospedagem → **FORA** por incerteza jurídica. |

---

## 4. Recomendação de Linha de Estilo Única (Escalável para 25 Idiomas)

![Comparação visual das 3 linhas de estilo](../evidencias/issue-122/auditoria/06-comparacao-estilos-packs.jpg)

### Escolha única: **Estilizado Pictórico PBR com *Trim Sheets* (*Stylized Painterly RPG*)**

**Por que descartar o caminho "Realista / Fotoescaneado" (D-85 Adendo 3)?**
1. **Quebra no celular**: árvores Poly Haven chegam a 300k triângulos cada (6,52M tris na `ES_WORLD`); prédios fotoescaneados do Objaverse pesam 3–85 MB e exigem texturas 2K–4K.
2. **Não escala para 25 idiomas**: já no **segundo idioma (Espanha, issue #115)** foi impossível achar fachadas espanholas CC0/CC BY leves e coerentes. Para Japão tradicional, China antiga, Coreia, Tailândia, Mundo Árabe e Grécia, o bloqueio é ainda maior.
3. **Intolerante à mistura**: no realismo, qualquer placa gerada em canvas, grama procedural ou avatar de poligonagem média imediatamente parece "errado" (*uncanny valley*).

**Por que descartar "Toy / Bloco Low-Poly" (Kenney / KayKit como estilo principal)?**
1. Apesar de 100% CC0 e levíssimo, a estética de brinquedo/tabuleiro ainda gera a percepção de "Minecraft / Lego colorido" que o Caio pediu para superar.

**Por que "Estilizado Pictórico PBR" vence e escala para os 25 idiomas:**
1. **Salto visual imediato**: fachadas com volume 3D real (beirais, caibros, janelas recuadas, postigos, sacadas, telhados com inclinação), folhagem em camadas estilo Ghibli (`Stylized Nature MegaKit`), luz dourada quente + sombra azulada suave + **sombra de contato (*blob shadow*)** até no modo Leve do celular.
2. **Orçamento previsível no celular (≥ 30 fps)**: *trim sheets* compartilhados (1–3 texturas KTX2 de 512–1024 px por região) + *instancing* (`InstancedMesh`) para árvores, postes, canteiros, mesas e cercas → **< 60 draw calls e 35k–60k triângulos por região**, peso total de **3–5 MB por região** em `IDIOMAS_WORLD_DIR`.
3. **Coerência 100% blindada pela Regra de Harmonização**:
   - **Proibido misturar estilos**: remover definitivamente árvores/carros/chafariz Kenney da cena principal e não misturar fotogrametria crua com malhas estilizadas.
   - **Personagens únicos**: **Quaternius Universal Base Characters** (CC0) + variações de roupas/acessórios modulares + **Universal Animation Library 1 & 2** (250+ animações glTF CC0) → jogador e todos os NPCs têm a mesma proporção e shader das cidades.
   - **Texturas harmonizadas**: toda textura de chão/parede vinda de **ambientCG / Poly Haven (CC0)** passa por um script offline de estilização (filtro bilateral/kuwahara leve + normalização de contraste + paleta quente-fria da região) antes de virar KTX2 512 px — acabando com o "ruído fotográfico" que destoa das malhas.
4. **Escala concreta para os 25 idiomas em 5 famílias arquitetônicas modulares**:

| Família cultural | Idiomas cobertos | Base pronta (CC0) | Módulos Blender próprios CC0 (estilo `stadtarchiv.py` evoluído com *trim sheet*) | Vegetação (`Stylized Nature MegaKit` + tinting) |
| --- | --- | --- | --- | --- |
| **1. Europa Centro-Norte** | `de`, `nl`, `sv`, `da`, `no`, `pl`, `cs`, `hu`, `en` (histórico) | `Quaternius Medieval Village MegaKit` + `Fantasy Props MegaKit` + `Downtown City MegaKit` | Enxaimel (`stadtarchiv`), tijolo hanseático, *Litfaßsäule*, estação/portal | Tílias verde-esmeralda, pinheiros, arbustos floridos |
| **2. Europa Clássica / Francesa** | `fr`, `en` (urbano), `ru` (neoclássico) | `Medieval Village MegaKit` (alvenaria/arcos) + `Downtown City MegaKit` (lojas/toldos/calçadas) + `Fantasy Props` | Fachada calcário *pierre de taille* + mansarda de ardósia azul-cinza, *Boulangerie*, *Café* com toldo, *Colonne Morris*, *Kiosque* | Plátanos de copa ampla, canteiros de lavanda, ciprestes suaves, campos de trigo |
| **3. Mediterrâneo / Ibérico / LatAm** | `es`, `it`, `pt`, `el`, `tr` | `Medieval Village MegaKit` (troca de *trim sheet* para reboco ocre/cal + terracota) | *Soportales* (arcadas de Plaza Mayor), sacadas de ferro, chafariz de pedra/azulejo, pérgolas | Oliveiras (copa verde-prateada), ciprestes colunares, buganvílias |
| **4. Leste Asiático** | `ja`, `zh` (China antiga), `ko`, `vi`, `th` | `Quaternius Sushi Restaurant Kit` (props/interiores) + `Stylized Nature MegaKit` + props CC0/CC BY da Poly Pizza | Kit modular único de **telhado curvo** (*kawara* cinza para `ja` / *liuli* dourado-vermelho para `zh`), *machiya* / *siheyuan*, pórtico *Torii* / *Paifang*, ponte em arco, lanternas emissivas | Cerejeiras (*sakura* rosa-claro por tinting de copa), bambus, bordos vermelhos (*momiji*) |
| **5. Oriente Médio / Norte da África & Contemporâneo** | `ar`, `he`, `fa`, `hi`, `id` + bairros modernos | `Downtown City MegaKit` + `Stylized Nature MegaKit` (rochas/palmeiras) | Arcos apontados, *mashrabiya*, cúpulas de estuque claro, bazar coberto com tecidos suspensos | Palmeiras, oásis/canal d'água, vasos de terracota |

> **Observação para o Artifact (limite 16 MB):** O Artifact atual (`dist/artifact.html`, 7,4 MB) continua intacto como fallback 3D leve (ou recebe futuramente um subconjunto ultra-otimizado), enquanto o **Mundo Conectado (beta)** carrega regiões sob demanda de `/world/regions/<id>/` via `IDIOMAS_WORLD_DIR` no site — zero risco de estourar o limite de 16 MB do Artifact!

---

## 5. Proposta Concreta da Segunda Região: França (*Place du Marché · Quartier Saint-Claire*)

### 5.1 Conceito visual, atmosfera e conexão com a Alemanha

- **Identidade imediata (contraste claro com a Altstadt alemã)**:
  - Enquanto a **Altstadt (DE)** usa madeira escura de enxaimel, telhados vermelho-barro, tílias verde-escuro e céu fresco da manhã, o **Quartier Saint-Claire (FR)** abre em **pedra calcária creme-dourada (*pierre de taille*)**, **telhados de ardósia azul-ardósia com águas-furtadas (mansardas)**, **toldos listrados vinho-bordô e verde-garrafa**, **grades de ferro forjado**, **luz dourada suave de fim de tarde** e **calçadas elevadas em torno de uma praça central arborizada**.
- **Conexão a pé Alemanha ↔ França (*Route des Champs*)**:
  - Na borda oeste da **Altstadt (DE)** (`x = -28`), em vez do vazio deserto atual, abre-se uma **estrada de paralelepípedo virando cascalho** que cruza uma **ponte de pedra sobre um riacho** cercada por **plátanos, cercas baixas de madeira e campos levemente ondulados de trigo dourado e faixas de lavanda** (*Route des Champs*, ~35–45 m de percurso cênico).
  - Ao longo do trecho de aproximação (~15 m antes do pórtico/marco de fronteira com placa bilíngue `← Altstadt · Quartier Saint-Claire →`), o motor faz *prefetch* silencioso dos assets da região `fr`. Ao atravessar o pórtico/ponte, ocorre uma transição suave de 300 ms (*"Bienvenue · Quartier Saint-Claire"*) e o jogador entra pela alameda leste da praça francesa — podendo voltar a pé pelo mesmo caminho.
- **Horizonte 100% fechado (fim do "deserto vazio")**:
  - Seguindo o padrão `outside.barrier` de `marginsystems/the-lost-storm`: lados sul/frente da câmera recebem muretas baixas de calcário, bancos, vasos e canteiros (nunca tampando a câmera isométrica); lados norte/leste/oeste recebem uma **segunda fileira de fachadas/telhados de ardósia estilizados + colinas suaves + cinturão de árvores do `Stylized Nature MegaKit`** que se fundem na névoa quente `#e8dfd0`.

### 5.2 Mapa funcional (reuso dos contratos da Campanha, zero código novo por idioma)

| Função no app (`city.ts` / W06) | Elemento na França | Placa / Texto em francês | Morador (NPC) |
| --- | --- | --- | --- |
| Estação `arquivo` (Cards) | **Archives Municipales** (prédio de pedra calcária + mansarda) | `Archives · Fiches` | *Mme Moreau · Archives* |
| Estação `biblioteca` (Ler) | **Librairie & Bibliothèque** (vitrine de livros, toldo azul-marinho) | `Bibliothèque · Lire` | *M. Laurent · Bibliothèque* |
| Estação `radio` (Ouvir) | **Radio Quartier** (sobrado clássico + placa sonora) | `Radio Quartier · Écouter` | *Camille · Radio Quartier* |
| Estação `praca` (Falar) | **Kiosque à musique** (coreto octogonal de ferro forjado no lugar do palco marrom) | `Kiosque · Parler` | *Le Crieur du Marché* |
| Estação `ginasio` (Jogos/Treino) | **Salle d'Armes / Gymnase** (galpão de pedra e vidro em arco) | `Gymnase · Entraînement` | *Coach Diallo* |
| Estação `arena` (Fera da semana) | **Cour des Épreuves** (pátio murado de pedra com estandartes) | `Arène` | *Garde de la Cour* |
| Missão `mercado` | **Boulangerie-Pâtisserie & Étals** (toldo bordô, cestos de baguetes/croissants, barraca de feira) | `Boulangerie · Marché` | *Mme Dubois · Boulangère* |
| Missão `consulta` | **Clinique Saint-Claire · Urgences** (edifício claro com cruz verde/vermelha) | `Clinique · Urgences` | *Dr Bernard · Urgences* |
| Missão `pitch` | **Café-Bistrot "Le Petit Carrefour"** (toldo verde-garrafa, esplanada com mesas redondas e lousa) | `Café-Bistrot · Rencontres` | *Chloé · Café-Bistrot* |
| Marco ambiental (i+1) | **Colonne Morris** (verde-escuro com cúpula ornamentada e cartazes em francês) | Cartazes de eventos em FR | — |

### 5.3 Lista concreta de assets para a França (100% CC0 verificado + orçamento)

Todos os assets abaixo têm licença **CC0 1.0** conferida na fonte oficial e cabem em **~3,8 MB totais** (comprimidos em GLB `gltfpack -cc` + KTX2 512 px em `IDIOMAS_WORLD_DIR/regions/fr/`):

| Elemento da região França | Asset concreto + Fonte oficial (CC0 1.0) | Adaptação / Pipeline | Triângulos est. | Peso GLB/KTX2 est. |
| --- | --- | --- | ---: | ---: |
| **Prédios da Praça** (*Archives*, *Bibliothèque*, *Pharmacie*, *Boulangerie*, *Café-Bistrot*, *Radio*, *Clinique*, *Gymnase*) | Base modular do [Quaternius Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit) (paredes de pedra, arcos térreos, sacadas, janelas recuadas) + fachadas comerciais/toldos do [Quaternius Downtown City MegaKit](https://quaternius.itch.io/downtown-city-megakit) + **1 script paramétrico Blender CC0** (`scripts/world/france_facades.py`, padrão `stadtarchiv.py`) para telhados de mansarda em ardósia e vitrine de boulangerie | Compartilham **1 trim sheet estilizado** (calcário creme, ardósia azul-cinza, ferro forjado escuro, madeira de vitrine) | ~18.000 (8 lotes, instanciados onde possível) | ~1,1 MB |
| **Café com toldo & Esplanada do Bistrô** | Mesas redondas, cadeiras, balcões, pães/doces e xícaras do [KayKit Restaurant Bits](https://kaylousberg.itch.io/restaurant-bits) (re-shadeados no material estilizado do jogo) + prateleiras/caixas/cestos do [Quaternius Fantasy Props MegaKit](https://quaternius.itch.io/fantasy-props-megakit). *(Opcional: `outdoor_table_chair_set_01` e `wicker_basket_01` do [Poly Haven](https://polyhaven.com/a/outdoor_table_chair_set_01) apenas se decimados a < 1.500 tris e retexturizados)* | InstancedMesh para 6–8 conjuntos de mesa/cadeira + toldos listrados em geometria inclinada com babado | ~4.500 | ~320 KB |
| **Praça central: Fonte clássica, Kiosque à musique, Colonne Morris, Postes** | Postes, bancos, barris, placas suspensas e fonte de pedra do [Quaternius Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit) e [Fantasy Props MegaKit](https://quaternius.itch.io/fantasy-props-megakit) + *Colonne Morris* e *Kiosque* gerados em Blender CC0 (malha limpa de 800–1.500 tris, 1 draw call cada) | Postes e bancos em `InstancedMesh`; água da fonte com shader animado leve | ~5.500 | ~380 KB |
| **Estrada arborizada, Ponte de pedra, Plátanos e Campos (DE ↔ FR)** | Árvores frondosas, arbustos, flores (tintadas em roxo para lavanda e dourado para trigo), cercas de madeira, rochas e ponte de pedra do [Quaternius Stylized Nature MegaKit](https://quaternius.itch.io/stylized-nature-megakit) + [Medieval Village MegaKit](https://quaternius.itch.io/medieval-village-megakit) | **Instancing obrigatório** para árvores (15–25 instâncias), tufos de grama/lavanda e cercas; terreno suavemente ondulado fora da praça | ~12.000 | ~750 KB |
| **Piso da praça, calçadas, cascalho da estrada e campos** | Materiais PBR CC0 estilizados no build: `cobblestone_02` e `flower_scattered_gravel` ([Poly Haven](https://polyhaven.com/textures)) + `Plaster001` e `Grass004` ([ambientCG](https://ambientcg.com/view?id=Plaster001)) + `grey_roof_tiles_02` ([Poly Haven](https://polyhaven.com/textures)) | Splatmap simples / 3 camadas (calçada calcário + praça paralelepípedo + estrada cascalho/grama) sem repetição dura; KTX2 512 px | ~2.000 (terreno subdividido leve) | ~450 KB |
| **Céu e iluminação (fim de tarde europeu dourado)** | HDRI CC0 [autumn_field_puresky](https://polyhaven.com/a/autumn_field_puresky) ou [kloppenheim_06_puresky](https://polyhaven.com/a/kloppenheim_06_puresky) (Poly Haven) rotacionado para luz quente a 35° | Fundo 1024×512 + PMREM 256×128; névoa quente `#e8dfd0` alinhada ao horizonte | — | ~180 KB |
| **Personagens (Jogador + 9 NPCs franceses)** | [Quaternius Universal Base Characters](https://quaternius.itch.io/universal-base-characters) + [Universal Animation Library 1 & 2](https://quaternius.itch.io/universal-animation-library) (CC0, compartilhados globalmente entre todas as regiões!) | 1 esqueleto universal compartilhado; variação de paleta/roupa por NPC + *blob shadow* no modo Leve | ~14.000 (compartilhado) | ~650 KB *(global, não duplica por região)* |
| **TOTAL estimado da região França** | **100% CC0 1.0 verificável (com `manifest.json` + sha256 + `CREDITS.md`)** | **≤ 55–70 draw calls** (com instancing) | **~42.000 tris** (+14k personagens compartilhados) | **~3,2 MB região** (+650 KB global) |

---

## 6. Diretrizes Práticas para a Arquitetura (Entrada para t3 / t4 / t5 / t6)

1. **Uma planta de região declarativa (`RegionDef`)**: evoluir `World` (`src/lib/world/worlds.ts`) para suportar:
   - `terrain` (altura leve + máscaras de piso: praça, calçada elevada, estrada de saída, grama/campos);
   - `perimeter` (anel externo assimétrico inspirado em `the-lost-storm` para fechar o horizonte sem bloquear a câmera);
   - `portals` (`{ id, toRegion, toSpawn, x, z, radius, labelTarget, labelPt, preloadRadius }`);
   - `palette` (HDRI, cor do sol, cor da névoa, tinting de vegetação, trim sheet regional).
2. **Orçamento rígido de celular (modo Leve)**:
   - ≤ **60.000 triângulos** visíveis por região (nunca mais árvores de 300k tris!);
   - ≤ **80 draw calls** via `InstancedMesh` em árvores, postes, mesas, bancos, flores e cercas;
   - ≤ **5 MB** de download inicial por região (KTX2 + meshopt em `IDIOMAS_WORLD_DIR/regions/<id>/`);
   - **Blob shadow obrigatório** no modo Leve (plano circular com gradiente suave sob cada personagem, árvore e prop principal → 1 geometria + 1 material compartilhados, custo ~0,1 ms, elimina 90% da sensação de "flutuar").
3. **Corrigir imediatamente os bugs visuais de UI 3D**:
   - Ativar teste de profundidade nos rótulos de NPCs distantes ou mostrar nome/ícone apenas dentro de raio de visão desobstruído (sem ícones atravessando telhados);
   - Empilhar verticalmente `mark` e `name` em **um único sprite composto** (eliminando a colisão `Lena · Gründerzentrum` × `✦` vista na Auditoria 3).
4. **Coexistência segura com o app atual**:
   - O novo mundo entra atrás de uma opção explícita (**"Mundo (beta)"** na Campanha), mantendo o 3D atual (W21) e a cidade 2.5D (`CityMap`) intactos como fallback;
   - `dist/artifact.html` não incorpora nenhum asset das novas regiões (continua ~7,4 MB, longe do teto de 16 MB).

---

## 7. Fontes e Licenças Verificadas

- **Quaternius (CC0 1.0):** https://quaternius.com/ · https://quaternius.itch.io/medieval-village-megakit · https://quaternius.itch.io/stylized-nature-megakit · https://quaternius.itch.io/downtown-city-megakit · https://quaternius.itch.io/fantasy-props-megakit · https://quaternius.itch.io/universal-base-characters · https://quaternius.itch.io/universal-animation-library · https://quaternius.com/packs/universalanimationlibrary2.html · https://quaternius.com/packs/sushirestaurantkit.html
- **Kenney (CC0 1.0):** https://kenney.nl/support · https://kenney.nl/assets/fantasy-town-kit · https://kenney.nl/assets/castle-kit · https://kenney.nl/assets/city-kit-suburban · https://kenney.nl/assets/city-kit-commercial · https://kenney.nl/assets/city-kit-roads · https://kenney.nl/assets/nature-kit · https://kenney.nl/assets/food-kit · https://kenney.nl/assets/furniture-kit · https://kenney.nl/assets/mini-characters-1
- **KayKit / Kay Lousberg (CC0 1.0):** https://kaylousberg.itch.io/ · https://kaylousberg.itch.io/kaykit-medieval-hexagon · https://kaylousberg.itch.io/city-builder-bits · https://kaylousberg.itch.io/restaurant-bits · https://kaylousberg.itch.io/kaykit-forest · https://kaylousberg.itch.io/kaykit-adventurers · https://kaylousberg.itch.io/kaykit-character-animations
- **Poly Haven (CC0 1.0):** https://polyhaven.com/license · https://polyhaven.com/models · https://polyhaven.com/a/outdoor_table_chair_set_01 · https://polyhaven.com/a/street_lamp_01 · https://polyhaven.com/a/planter_box_01 · https://polyhaven.com/a/wicker_basket_01 · https://polyhaven.com/a/autumn_field_puresky
- **ambientCG (CC0 1.0):** https://docs.ambientcg.com/license/ · https://ambientcg.com/list?type=Material · https://ambientcg.com/view?id=Plaster001
- **Poly Pizza (CC0 1.0 / CC BY por modelo):** https://poly.pizza/ · https://poly.pizza/docs
- **Objaverse (CC0 / CC BY por UID):** https://huggingface.co/datasets/allenai/objaverse
- **MakeHuman (CC0 1.0 system assets):** https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md · https://github.com/J-Ponzo/gltf-universal-animation-library
- **kkyqr (CC0 1.0):** https://kkyqr.itch.io/low-poly-city-kit
- **OpenGameArt:** https://opengameart.org/content/faq
- **Licenças Creative Commons:** https://creativecommons.org/publicdomain/zero/1.0/ · https://creativecommons.org/licenses/by/4.0/
- **Excluídos por licença:** Synty EULA (https://syntystore.com/pages/end-user-licence-agreement), Adobe Mixamo ToS, Sketchfab Standard/Editorial/NC/ND.
- **Referências open source de mundos web:** https://github.com/marginsystems/the-lost-storm (MIT) · https://github.com/orion3dgames/t5c (MIT) · https://github.com/tech-leads-club/nj-mmo (MIT) · https://github.com/NASA-AMMOS/3DTilesRendererJS (Apache-2.0) · https://github.com/playcanvas/engine (MIT) · https://github.com/tentone/geo-three (MIT) · https://github.com/aeml/eidolon (AGPL-3.0, apenas referência conceitual).
