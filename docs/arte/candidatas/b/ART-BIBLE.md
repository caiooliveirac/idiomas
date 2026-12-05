# Art Bible Visual · Protótipo B: Freiburg Híbrido 2D/3D (HD-2D)

> **Linguagem de referência técnica:** *Octopath Traveler* (HD-2D: cenário 3D em maquete com profundidade real, luz quente de fim de tarde e tilt-shift suave) + *Ragnarok Online* (personagens em sprites pré-renderizados de 8 direções com silhueta carismática, contorno nítido e animação expressiva). **Zero cópia de IP, mapas, sprites ou arte de terceiros.**

---

## 1. Visão em uma frase e Conceito Principal

Uma **Münsterplatz de Freiburg** de fim de tarde como um livro ilustrado vivo: chão de paralelepípedos pintados à mão em guache, fachadas com térreo de arenito vermelho (`#A8564A`), enxaimel, telhados íngremes *Biberschwanz*, floreiras de gerânios vermelhos, o **Bächle** cintilando com um barquinho vermelho, a torre gótica do **Freiburger Münster** em paralaxe no horizonte e personagens de ~4 cabeças em **sprites 2D pré-renderizados com contorno a tinta sépia**, integrados com oclusão real no Z-buffer.

![Conceito principal HD-2D de Freiburg (Protótipo B)](img/conceito-freiburg-hd2d.jpg)

---

## 2. Paleta e Linguagem de Materiais (0 foto na praça)

![Paleta de Freiburg e amostra das texturas pintadas em WebP](img/paleta-e-texturas.jpg)

| Papel | Hex | Uso obrigatório |
|---|---|---|
| Arenito de Freiburg | `#A8564A` | térreos, arcos, pilastras, fonte octogonal, meio-fio do Bächle |
| Reboco ocre / creme / sálvia / rosa | `#ECC278` · `#F0DFBE` · `#B9C99E` · `#EBC6AC` | andares superiores pintados (nunca caixa lisa chapada) |
| Verde veneziana | `#4E6B4F` | venezianas abertas, toldo da feira de ervas, detalhes cívicos |
| Telha *Biberschwanz* | `#B5523B` (±10%) | telhados íngremes a ~45°–52° com empenas escalonadas (*Treppengiebel*) |
| Madeira de enxaimel | `#5A3B2B` | vigas verticais/diagonais, caixilhos, bancos, bancas |
| Água do Bächle | `#4FA3A5` + brilho `#FFF4D6` | canal cristalino animado + jatos da fonte |
| Acento | `#E04B3A` gerânio · `#E5B244` Brezel dourado | pontos de interesse, floreiras e placas |
| Sombra | `#5B5277` | sombras tingidas de azul-violeta (nunca preto puro) |
| Tinta de contorno (sprites) | `#2C1D18` | contorno sépia quente nos personagens e folhagens |

**Regras de textura e iluminação:**
1. **Nada fotográfico:** toda superfície (paralelepípedo, arenito, reboco, telha, vitrine, copa de tília, gerânio) usa pintura em guache estilizado em formato WebP.
2. **Luz coerente 2D + 3D:** sol quente de 3/4 (`#FFDCA2`) + preenchimento violeta (`#867EB8`) + shader dos sprites sincronizado com a fase do dia (`manhã`, `tarde`, `entardecer`, `noite`) e com a névoa atmosférica da cena.
3. **Vitrines que convidam a entrar:** cada estabelecimento tem vitrine própria (pães/Brezeln na **Bäckerei Hug**, estantes de livros na **Stadtbibliothek**, frascos de botica na **Apotheke**, luz quente no **Gasthaus**), que intensifica o brilho ao anoitecer.
4. **Profundidade HD-2D:** horizonte panorâmico curvo em paralaxe (`panorama-freiburg.webp` com o Münster e a Floresta Negra), poeira dourada em bokeh suave e passagem única de tilt-shift + brilho quente no perfil Alto (desktop).

---

## 3. Regras de Sprites (8 direções, quadros, contorno e oclusão)

![Elenco de 10 personagens de Freiburg em sprites 8 direções](img/sprites-elenco-8dir.jpg)

| Parâmetro | Especificação canônica (Protótipo B) |
|---|---|
| **Proporção** | ~4 cabeças de altura (cabeça e mãos expressivas, olhos grandes com brilho, silhueta lida de longe pela profissão/adereço) |
| **Ângulo de renderização** | Câmera ortográfica inclinada a **24°** (alinhada à câmera de diorama de `de-altstadt`, 22°–26°) |
| **Tamanho de célula / atlas** | **128×128 px** por quadro (renderizado a 192×192 px em Cycles CPU e reduzido por Lanczos por célula isolada) → folha **1024×1024 px** em WebP (~200–255 KB por personagem) |
| **Linhas (8 direções)** | `0: S` (frente), `1: SW` (3/4 dir.), `2: W` (perfil dir.), `3: NW` (3/4 costas dir.), `4: N` (costas), `5: NE` (3/4 costas esq.), `6: E` (perfil esq.), `7: SE` (3/4 esq.) — escolhidas pelo ângulo relativo `actor.yaw - cameraYaw` |
| **Colunas (8 quadros)** | `0..3` Parado (respiração suave + piscada natural na coluna 2, sem pose A/T rígida); `4..7` Caminhada (passo esq., passagem alta, passo dir., passagem alta), avançando proporcionalmente a `actor.speed * dt` (**zero deslizamento**) |
| **Contorno** | Contorno externo em tinta sépia `#2C1D18` (~1,5 px nítidos em 1×) gerado no pós-processamento alfa de `render_sprites.py` |
| **Oclusão e profundidade** | Billboard cilíndrico vertical (rotação apenas no eixo Y) com `alphaTest/discard` em `0.42` e `depthWrite: true`: grava no Z-buffer e oclui com precisão de pixel atrás e na frente da fonte, bancas, árvores e fachadas |
| **Sombra de contato** | Elipse macia violeta `#463858` (`y + 0,026`) sob os pés, pulsando levemente no ritmo da caminhada |

**Pipeline reprodutível da fábrica:**
```bash
blender -b --python scripts/world/candidatas/b/render_sprites.py -- --spec caminho/elenco-cidade.json
python3 scripts/world/candidatas/b/build_assets.py
```

---

## 4. Exemplos Certo × Errado (do próprio protótipo e contra a estética anterior)

![Comparativo Certo vs Errado no jogo real](img/certo-vs-errado.jpg)

### Iterações reais corrigidas dentro do Protótipo B
1. **Rosto sem UV no Blender (`create_uvsphere`) → corrigido:** na primeira rodada de sprites, `bmesh.ops.create_uvsphere` não criou camada UV sem `bm.loops.layers.uv.verify()`, escurecendo o rosto. Corrigimos com mapeamento esférico explícito voltado para `-Y`, devolvendo olhos brilhantes, bochechas rosadas e piscada legível.
2. **Triangulação do meio-fio do Bächle → corrigido:** na primeira captura ao vivo, o índice `+2` conectou o meio-fio esquerdo ao direito cruzando a água com faixas escuras. Corrigido para passo `+4`, deixando a água turquesa limpa e o Bächle desviado dos bancos.
3. **Folhagem em círculos duros → corrigido:** substituímos círculos sobrepostos com borda preta por centenas de pinceladas pontiagudas de folha com contorno sépia apenas na silhueta externa da copa.
4. **353 draw calls → mesclagem estática por material (`batch.ts`):** fachadas, mobiliário e árvores foram mesclados por material compartilhado, derrubando a cena para abaixo do orçamento de 80 draw calls no modo Leve e trazendo telhados, empenas e o horizonte do Münster para o enquadramento padrão.

---

## 5. Portabilidade pela Fábrica de Cidades (Saint-Claire e Kyoto)

A força do **Protótipo B (HD-2D)** na fábrica de 25 idiomas é separar **motor de cena + shader de sprites (100% reutilizável)** de **pacote cultural de dados (texturas + panorama + JSON de elenco)**:

| Camada do kit da cidade | Freiburg (`de-altstadt`) | Saint-Claire (`fr-saint-claire`) | Kyoto (`ja-kyoto`) |
|---|---|---|---|
| **Paleta e reboco** | Arenito `#A8564A`, ocre `#ECC278`, sálvia `#B9C99E` | Calcário creme `#E6D4B4`, telha ardósia `#46546A`, toldo bistrô | Cedro escuro `#4A3327`, *shikkui* creme `#EFE6D5`, telha *kawara* `#3C444E` |
| **Silhueta de fachada** | Arcos de arenito, enxaimel, *Treppengiebel*, gerânios | Cornija de calcário, varandas de ferro forjado, mansardas | *Machiya* com treliça *koushi*, cortinas *noren* índigo, lanternas *chochin* |
| **Água e marco local** | Fonte de arenito + **Bächle** + *Bächleboot* | Fonte de calcário + riacho sob ponte de pedra | Canal de pedra com musgo + ponte baixa de madeira |
| **Horizonte panorâmico** | `panorama-freiburg.webp` (**Freiburger Münster** + Floresta Negra) | `panorama-saint-claire.webp` (campos de lavanda e colinas) | `panorama-kyoto.webp` (pagode de 5 andares + morros de Higashiyama) |
| **Elenco de sprites** | `render_sprites.py` (padeira com Brezel, feirante, médico…) | Mesmo script com `--spec fr-saint-claire.json` (padeiro com baguete, garçom, florista…) | Mesmo script com `--spec ja-kyoto.json` (traje *kimono/samue*, casa de chá, estudante…) |

### Conceito HD-2D · Quartier Saint-Claire (França)
![Conceito HD-2D de Quartier Saint-Claire](img/conceito-saint-claire-hd2d.jpg)

### Conceito HD-2D · Distrito Machiya de Kyoto (Japão)
![Conceito HD-2D de Kyoto](img/conceito-kyoto-hd2d.jpg)

Em todas as três cidades, o renderizador `src/views/worldConnected/candidatas/b/` lê os lotes, mobiliário, horários e residentes do pacote de região sem código específico de país no núcleo — trocando apenas o pacote de texturas WebP, o panorama curvo e as folhas de sprites geradas pelo mesmo script Blender.
