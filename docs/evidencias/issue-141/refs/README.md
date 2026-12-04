# Referências da Personagem do Piloto — Missão #141 (t1 / #142)

Conjunto canônico de imagens de referência da personagem original do piloto comparativo de personagens 3D na **Altstadt am Markt** (missão `#141`: Blender/MPFB `#138` × Tripo P2 × Rodin Gen-2.5).

Todas as vistas abaixo foram derivadas da **mesma imagem-mestra** (`referencia.png`) por edição condicionada à imagem, conferidas lado a lado com guias anatômicas horizontais e padronizadas em `1024 × 1024 px` (PNG RGB24 sem transparência, fundo uniforme `#C6C6C6`, luz difusa sem sombra dura).

---

## 1. Arquivos entregues

| Arquivo | Função | Resolução | Tamanho | Bounding box (px) | Fundo | SHA-256 |
| --- | --- | :---: | ---: | :---: | :---: | --- |
| [`referencia.png`](./referencia.png) | Imagem-mestra (corpo inteiro, pose A, frente) | 1024×1024 | 288 KB | `585×942` (`+220,+51`) | `#C6C6C6` | `667af57fef8509dad75538e74ff2d775c80a9e0733925af6d659ed8c68205d1d` |
| [`frente.png`](./frente.png) | Vista ortográfica frontal (`0°`) — derivada da mestra | 1024×1024 | 288 KB | `585×942` (`+220,+51`) | `#C6C6C6` | `667af57fef8509dad75538e74ff2d775c80a9e0733925af6d659ed8c68205d1d` |
| [`tras.png`](./tras.png) | Vista ortográfica traseira (`180°`) — condicionada à mestra | 1024×1024 | 284 KB | `584×941` (`+220,+52`) | `#C6C6C6` | `276202a409c0464b5a11b447c089f9f1815d305a678c8eef3fcd11c99ac8d2b9` |
| [`esquerda.png`](./esquerda.png) | Vista ortográfica lateral esquerda (`270°`, lado esquerdo da personagem, voltada à esquerda `←`) | 1024×1024 | 190 KB | `194×943` (`+420,+50`) | `#C6C6C6` | `73e5a62f67889a97ff49b1ea656a616dbd9a6c4af09c778f943b659c9f525789` |
| [`direita.png`](./direita.png) | Vista ortográfica lateral direita (`90°`, lado direito da personagem, voltada à direita `→`) | 1024×1024 | 183 KB | `192×942` (`+415,+51`) | `#C6C6C6` | `e4a53e33b50536b3f6f20cfe243239106ae7b8fc7224b5f0be90ea47495aaa22` |
| [`rosto.png`](./rosto.png) | Auxiliar: close frontal do rosto e cabelo (para conferência de fidelidade) | 1024×1024 | 657 KB | `1002×952` (`+11,+72`) | `#C6C6C6` | `a98f4acdafd9fc06a1b7c0a378537f5aaa3543e9fbf74134a2c866fd98fe753a` |
| [`tres-quartos.png`](./tres-quartos.png) | Auxiliar: vista três-quartos frente-esquerda (corpo inteiro, bolsa em destaque) | 1024×1024 | 299 KB | `540×942` (`+236,+51`) | `#C6C6C6` | `b72cd18a3248040e3b665aca821ca2e9f3cfd10a2b53b211bcb9b2e8e175fcf8` |

> **Pranchas de conferência (QA visual e alinhamento):** ver [`docs/evidencias/issue-142/`](../../issue-142/) (`prancha-4-vistas.jpg`, `prancha-alinhamento.jpg` e `prancha-completa.jpg`).

### Convenção ortográfica para os pipelines 3D (t2 Tripo P2 / t3 Rodin Gen-2.5)

Para evitar inversão lateral nas chamadas multi-vista:
- **`frente.png` (`0°`)**: frente da personagem olhando para a câmera. Alça sai do **ombro direito** dela (lado esquerdo da imagem) até a bolsa no **quadril esquerdo** dela (lado direito da imagem).
- **`tras.png` (`180°`)**: costas da personagem. Alça sai do **ombro direito** dela (agora lado direito da imagem) até a bolsa no **quadril esquerdo** dela (agora lado esquerdo da imagem).
- **`esquerda.png` (`270°`, padrão Blender *Left Orthographic*)**: câmera posicionada no **lado esquerdo da personagem**; ela olha para a **esquerda (`←`)**. Mostra a **bolsa tiracolo com aba e fecho de latão** no quadril esquerdo (lado voltado para a câmera), com a mão esquerda aberta logo à frente, sem obstruir a bolsa nem fundir com o tronco.
- **`direita.png` (`90°`, padrão Blender *Right Orthographic*)**: câmera posicionada no **lado direito da personagem**; ela olha para a **direita (`→`)**. Mostra apenas a passagem da alça sobre o ombro direito e **nenhuma bolsa** no quadril direito (saia xadrez limpa).

> **Normalização pós-geração (sem reamostragem destrutiva):** as quatro vistas saíram nativamente com a mesma escala vertical (`941–943 px`, topo da cabeça em `y=51±1` e sola das botas em `y=993±1`). Aplicou-se apenas (1) deslocamento inteiro de `(-17, +1) px` em `esquerda.png` para centralizar o eixo vertical em `x≈514` alinhado a `direita.png` (`x≈511`), (2) uniformização de fundo conectado às bordas (`floodfill`, fuzz `5,5%`) para `#C6C6C6` exato sem tocar bordas da silhueta (verificado em zoom 100%) e (3) exportação em PNG24 sem canal alfa (`ImageMagick convert`, compressão nível 9).

---

## 2. Gabarito canônico do figurino (para avaliação às cegas em t5/t6/t7)

Briefing consolidado a partir da branch `origin/agente/138-w21-npcs-bonitos-com-corpo-base-e-pecas` (`src/lib/world/people-parts.json`, `scripts/world/shot_138.mjs`, `src/views/world3d/parts.ts`, `docs/evidencias/issue-138/teste-*.jpg`, `docs/specs/W21-mundo-3d.md`), da D-85 (adendos 2–4) e da direção de arte de `docs/specs/W22-mundo-conectado.md` (*Estilizado Pictórico PBR*). *(Nota: o binário `gh` não existe neste container; a leitura da #138 veio diretamente da branch/commits/capturas da #138 no repositório remoto.)*

| Item | Especificação canônica | Cores-alvo / hex medidos na imagem | Critério de fidelidade para o revisor |
| --- | --- | --- | --- |
| **Identidade e proporção** | Mulher jovem adulta (~25–28 anos), personagem original europeia para a Altstadt alemã; proporção realista-estilizada (~7,2 cabeças), altura-alvo no jogo `1,68 m` (`bodies.f.h` da #138) | — | Proporções humanas equilibradas (nem chibi/anime, nem fotorrealismo uncanny) |
| **Estilo visual** | **Estilizado Pictórico PBR** (*Stylized Painterly PBR*): texturas táteis com leitura limpa sob iluminação PBR do Three.js | — | Coerente com a Altstadt estilizada (W22) e iluminação PMREM/sombra suave (D-85) |
| **Rosto e pele** | Pele clara quente (`skin-f-clara`), rubor suave pêssego nas bochechas, olhos castanho-mel expressivos com cílios escuros delicados, sobrancelhas castanho-claro bem desenhadas, nariz delicado, lábios rosados em sorriso sereno de boca fechada | Pele testa `#DDAC92`, bochecha `#CF876E`, íris `#684D3A` | Rosto simpático, simétrico e legível tanto em close (`rosto.png`) quanto à distância |
| **Cabelo** | Corte **chanel reto na altura do queixo com franja reta texturizada** (*blunt bob with bangs*, `hair-bob-franja`), esculpido em **mechas definidas** (*cabelo em mechas*) com curvatura suave para dentro na mandíbula e nuca; cor **loiro mel / castanho-dourado claro** | Mechas `#CC9B65` (luz), `#B88654` (médio), `#946139` (sombra) | Mechas volumétricas legíveis em todas as vistas, sem «capacete liso» nem ruído fino demais; deixa a gola do suéter visível |
| **Suéter** | **Suéter de tricô canelado vertical**, mangas compridas ajustadas, **gola alta dobrada curta** (*mock-neck*), punhos canelados dobrados terminando limpos acima dos pulsos, barra limpa encontrando o cós da saia | Camelo/ocre quente `#C59461` / `#B88755` (alvo #138 `#C9A66B`), dobras `#9C6C40` | Textura canelada vertical nítida, cor camelo quente fiel, sem cobrir as mãos |
| **Saia xadrez** | **Saia pregueada (*box-pleated*) evasê acima do joelho** com cós combinando, estampa **xadrez tartan** de base azul-ardósia escuro cruzada por listras bordô, creme e camelo-dourado (inspirada em `bottom-saia` + `plaidMap` da #138) | Base ardósia `#3A3B47` / `#2E292E`, bordô `#503330` (alvo `#7A1F1F`), creme `#B9B0AA` / `#EADCC0`, camelo `#9E8678` | Pregas regulares, comprimento acima do joelho uniforme nos 360°, padrão xadrez contínuo |
| **Bolsa (lado e tipo)** | **Bolsa tiracolo retangular estruturada** (*satchel*) compacta de couro marrom conhaque com aba arredondada e pequeno **fecho metálico de latão** (sem logotipo/texto). **Lado canônico:** bolsa apoiada no **quadril ESQUERDO** da personagem; alça fina de couro passando pelo **ombro DIREITO** e cruzando em diagonal frente e costas | Couro `#704837` / `#592F22` (alvo `#6A3B23`), fecho latão dourado fosco `#956D57` / latão claro | Mesmo lado em todas as vistas (`frente`: direita da imagem; `tras`: esquerda da imagem; `esquerda`: visível de frente; `direita`: ausente no quadril). Nunca cobre a mão |
| **Pernas e calçado** | Pernas naturais descobertas (sem meia-calça, igual à #138); **botas de cano curto ajustadas** (*ankle boots*, `shoes-bota`) em couro **bordô-escuro / oxblood** com solado e salto bloco baixo grafite-escuro | Couro bordô `#4A2C2B` / `#34201F` (alvo `#6E2C2B`), solado grafite escuro | Cano na altura do tornozelo, salto bloco discreto, silhueta limpa em 360° |
| **Pose A** | Braços estendidos e abertos a ~45° do tronco, mãos relaxadas e abertas (5 dedos separados, sem punhos fechados), pernas retas e afastadas na largura dos ombros | — | Sem membros fundidos ao tronco, sem pernas coladas, sem bolsa obstruindo a mão |

---

## 3. Modelo, tentativas, sementes, custo e termos de uso

### Modelo e ambiente de geração
- **Provedor / ferramenta:** Gemini Image nativo do ambiente Antigravity (invocado via subagente `image-generator` / ferramenta nativa `generate_image`).
- **Versão / checkpoint:** A ferramenta `generate_image` integrada não expõe na interface a string exata de revisão do checkpoint nem a semente numérica (`seed`). Registramos explicitamente essa limitação da ferramenta e mitigamos a reprodutibilidade salvando todos os prompts literais, hashes SHA-256 e condicionando todas as vistas diretamente à imagem-mestra.
- **Sementes (`seed`):** Não expostas nem configuráveis pela ferramenta `generate_image` do ambiente.

### Contagem de tentativas e histórico de refinamento

| Entrega final | Tipo de geração | Tentativas | Resultado e motivo das iterações |
| --- | --- | :---: | --- |
| `referencia.png` / `frente.png` | Texto → imagem (mestra) | 3 | Tentativa 1 e 3 tinham um segundo trecho solto da alça sob a axila esquerda; tentativa 2 saiu com alça 100% contínua e limpa, pose A simétrica, 5 dedos abertos e fundo `#C7C7C7` uniforme — **selecionada como mestra** (bolsa no quadril esquerdo / alça no ombro direito, adotado como lado canônico). |
| `tras.png` | Edição condicionada à mestra | 1 | Aprovada de primeira: rotação exata de 180°, espelhamento correto da alça/bolsa, mesmo xadrez e mesma altura (`y=52..993`). |
| `esquerda.png` | Edição condicionada à mestra (+ refino de alça) | 6 (3 + 3) | Nas 3 iniciais, `v1` foi a melhor em alinhamento de pose A e legibilidade simultânea da mão + bolsa + fecho (enquanto `v2` estendia demais o braço e `v3` punha a mão sobre o fecho). Mais 3 passes de edição em `v1` puxaram a alça traseira junto à curva das costas (`fixed_v3`), selecionada como final. |
| `direita.png` | Edição condicionada à mestra (+ refino de alça) | 6 (3 + 3) | Nas 3 iniciais (`v1`–`v3`), `v3` eliminou a ponta duplicada da bota mas manteve a alça pendendo verticalmente no ar como suspensório. Nos 3 passes seguintes (`v4`–`v5`), `v4` removeu 100% as alças soltas na lombar e na frente do abdômen, mantendo o perfil e a alça sobre o ombro direito limpos — selecionada como final. |
| `rosto.png` | Edição condicionada à mestra | 1 | Aprovada de primeira: fidelidade total ao rosto, olhos, franja, mechas, gola canelada e início da alça no ombro direito. |
| `tres-quartos.png` | Edição condicionada à mestra + `esquerda` | 1 | Aprovada de primeira: vista três-quartos frente-esquerda preservando rosto, cabelo, suéter, xadrez, bolsa no quadril esquerdo e pose A. |
| **Total** | — | **18** | 7 arquivos finais entregues (1 mestra + 4 ortográficas + 2 auxiliares). |

### Custo real
- **Custo efetivo:** **US$ 0,00 avulso** — incluído no acesso nativo **Gemini Image / Antigravity** já autorizado e configurado no ambiente de execução. Nenhuma conta foi criada, nenhum plano foi contratado e nenhuma recarga ou cobrança externa foi feita.

### Termos de uso e redistribuição no repositório
- **Origem e originalidade:** Personagem 100% ficcional e original, sem uso de pessoa real, celebridade, marca, logotipo ou personagem protegido por terceiros.
- **Permissão de uso e redistribuição:** Imagens geradas via Google Gemini / Generative AI seguem os [Google Terms of Service](https://policies.google.com/terms) e os [Generative AI Additional Terms of Service](https://policies.google.com/terms/generative-ai), sob os quais o Google não reivindica direitos de propriedade sobre o conteúdo gerado pelo usuário — permitindo guardar, versionar e redistribuir estas referências no repositório `caiooliveirac/idiomas` para o piloto `#141`.
- **Nota de governança (para t4 e t7):**
  1. Estas imagens ficam apenas em `docs/evidencias/issue-141/refs/` como referências visuais e entrada para os geradores 3D (não entram no bundle nem no `dist/artifact.html`).
  2. Por serem geradas por IA (sem autoria humana tradicional sobre os pixels), **não** devem ser rotuladas como `CC0 1.0` humano; ficam registradas como *ativo sintético de referência (Gemini Image, prompt autoral do projeto)*.
  3. Os modelos `.glb` produzidos em t2 (Tripo P2) e t3 (Rodin Gen-2.5) precisarão registrar e conferir os termos comerciais/redistribuição próprios de cada provedor antes de qualquer inclusão em produção (t4/t7).

---

## 4. Prompts completos utilizados

### 4.1 Imagem-mestra (`referencia.png` / `frente.png`)

```text
Generate a single square 1:1 (at least 1024x1024 px) full-body character turnaround master reference image ("referencia.png") for 3D multi-view character reconstruction (Tripo P2 / Rodin Gen-2.5).

Follow every specification strictly:
- SUBJECT: An original fictional young adult woman (~26 years old), warm friendly German/European town resident style, completely original character (no real person, no celebrity, no existing IP, no brand logos, no text anywhere).
- ART STYLE: Stylized Painterly PBR 3D game character render — modern high-craft stylized RPG 3D character art with crisp tactile PBR materials (ribbed knit wool, woven tartan cloth, matte leather, sculpted layered hair strands, subtle painterly warmth in skin and clothing textures). Semi-realistic stylized proportions (~7.2 heads tall, natural healthy adult build). NOT anime, NOT chibi, NOT flat 2D cel-shading, NOT raw hyperreal photograph.
- CAMERA & COMPOSITION: Strict straight-on FRONT ORTHOGRAPHIC view (0 degrees yaw, camera level at mid-torso height, flat telephoto perspective with zero distortion). Full body visible from top of head to soles of boots, perfectly centered in a 1:1 square canvas with ~8% clean empty margin above the head and ~8% below the soles of the boots. Nothing cropped!
- POSE (A-POSE): Symmetrical, clean 3D-rigging A-pose:
  - Standing straight upright facing directly forward, head level, looking directly at the camera with a calm, warm, gentle closed-lip smile.
  - Both arms straight and relaxed, angled cleanly outward at ~45 degrees away from the torso, leaving wide clear empty background space between the arms and the torso/hips/bag.
  - Hands relaxed and open (fingers gently extended and slightly separated, palms angled slightly inward, NOT clenched fists, NOT overlapping clothing or bag).
  - Legs straight and slightly apart (shoulder-width stance, clear vertical gap between thighs, knees, calves, and boots so legs never touch).
- FACE & HAIR:
  - Fair warm skin with natural subtle rosy cheeks, expressive warm hazel-brown eyes, defined natural light-brown eyebrows, delicate dark eyelashes, well-sculpted nose and soft natural lips.
  - Warm honey-blonde / light golden-brown straight blunt chin-length bob haircut with full straight bangs across the forehead (slightly textured tips) and clearly sculpted, readable layered hair locks/strands framing her face neatly (ending cleanly at jaw/chin level, not obscuring the sweater collar).
- CANONICAL OUTFIT:
  - SWEATER: Long-sleeve fitted ribbed-knit mock-neck/turtleneck sweater in warm camel-ochre (#C9A66B), visible vertical ribbed wool texture, neat folded mock collar, ribbed wrist cuffs ending cleanly at the wrists.
  - SKIRT: Above-knee lightly flared box-pleated tartan plaid skirt: deep slate-navy (#2B3446) base with crisp intersecting tartan checks in warm burgundy (#7A1F1F), soft cream (#F4EAD0), and camel-gold (#C9A66B). Matte woven fabric.
  - CROSSBODY BAG: A compact structured rectangular cognac-mahogany brown leather crossbody satchel (#6B3B24) with a small plain brass clasp (no logo). Its slim matching leather strap goes cleanly over her LEFT shoulder (viewer's right side of the image), diagonally across her chest, down to the compact satchel resting snugly against the outer side of her RIGHT hip/skirt (viewer's left side of the image). CRITICAL: The bag sits tightly against her right hip/skirt so there is a wide, completely open background gap between the bag and her extended right arm/hand — the bag must NOT touch or obscure her hand or arm!
  - LEGS & BOOTS: Natural bare legs from skirt hem to ankles, wearing fitted low-block-heel dark oxblood-burgundy leather ankle boots (#6E2C2B) with dark charcoal rubber soles.
- BACKGROUND & LIGHTING:
  - Completely flat, solid, uniform neutral light-gray studio background (#DCDCDC) everywhere — NO gradient, NO floor line, NO ground shadow, NO wall shadow, NO vignette, NO props, NO text, NO borders.
  - Even, soft, shadowless diffuse neutral-daylight studio lighting showing true material colors and clean surface detail evenly across the whole character.
```

*(Nota: nas 3 tentativas da mestra, o gerador posicionou a alça no ombro direito da personagem e a bolsa no quadril esquerdo — lado espelhado em relação ao pedido inicial, mas limpo, natural e sem obstruir a mão. Em vez de distorcer ou espelhar artificialmente, adotamos esse posicionamento como canônico e condicionamos todas as demais vistas diretamente na imagem-mestra selecionada.)*

### 4.2 Vista traseira (`tras.png`) — condicionada à `referencia.png`

```text
Using the exact character reference image (master_ref.png) as the mandatory conditioning/editing input image, generate the exact 180-degree BACK ORTHOGRAPHIC VIEW (tras) of THIS EXACT SAME character for 3D multi-view reconstruction.

CRITICAL CONSISTENCY REQUIREMENTS (must match master_ref.png 100%):
- CONDITIONING: Pass master_ref.png as the input reference image when generating. Keep the exact same stylized painterly PBR 3D render style, lighting, colors, textures, body proportions, height, scale, vertical margins, and flat solid neutral gray background (#C7C7C7).
- VIEW & POSE: Pure straight-on 180-degree BACK orthographic view (facing directly away from the camera). Full body from crown of head to soles of boots, centered horizontally, matching the exact vertical height and margins of master_ref.png. Exact same symmetrical A-pose: both arms straight outward at ~45 degrees, relaxed open hands with fingers gently separated, legs straight and slightly apart at the exact same stance width.
- HAIR (BACK VIEW): Same warm honey-blonde straight blunt chin-length bob haircut, showing the back of her head with sculpted layered golden-blonde hair strands curving gently inward at jaw/nape level, revealing the camel ribbed mock-neck collar cleanly below the hair.
- SWEATER & SKIRT: Exact same camel-ochre (#C49A5E) vertical ribbed-knit mock-neck long-sleeve sweater with folded ribbed cuffs ending cleanly above her wrists; exact same above-knee box-pleated tartan plaid skirt (deep slate-navy base with crisp burgundy, cream, and camel-gold plaid stripes and matching waistband) at the exact same hem length.
- CROSSBODY BAG & STRAP (180-DEGREE MIRRORED POSITION — SUPER CRITICAL!):
  - In the front reference master_ref.png, the strap goes over her RIGHT shoulder (viewer's left) and the cognac-brown leather satchel hangs on her LEFT hip (viewer's right).
  - Therefore, in THIS BACK VIEW:
    - The slim cognac-brown leather strap MUST run over her RIGHT shoulder (now on the VIEWER'S RIGHT side of the image) and cross diagonally downward across the back of her camel sweater toward her LEFT hip (now on the VIEWER'S LEFT side of the image).
    - The compact structured rectangular cognac-brown leather satchel (#6A3B23) rests snugly against her LEFT hip (on the VIEWER'S LEFT side of the image), tucked neatly against the left side of the plaid skirt (showing the clean rear/side leather panel of the bag).
    - There MUST be a wide, completely open background gap between the satchel and her extended left arm/hand (on the viewer's left) — the bag must NOT touch or obscure her hand or arm!
- LEGS & BOOTS: Bare legs (showing backs of knees and calves) and exact same dark oxblood-burgundy leather ankle boots (#6E2C2B) with dark charcoal low block heels/soles.
- BACKGROUND & LIGHTING: Completely flat, solid, uniform neutral light-gray background (#C7C7C7) matching master_ref.png, shadowless diffuse studio lighting, 1:1 square (at least 1024x1024), zero text, zero borders, zero floor shadow.
```

### 4.3 Vista lateral esquerda (`esquerda.png`) — condicionada à `referencia.png` + refino de alça

**Passo 1 (geração base condicionada à mestra):**

```text
Using the exact character reference image (master_ref.png) as the mandatory conditioning/editing input image, generate the exact 90-degree LEFT SIDE ORTHOGRAPHIC PROFILE VIEW (esquerda — viewing the character's LEFT side, character facing LEFT ←) of THIS EXACT SAME character for 3D multi-view reconstruction.

CRITICAL CONSISTENCY REQUIREMENTS (must match master_ref.png 100%):
- CONDITIONING: Pass master_ref.png as the input reference image when generating. Keep the exact same stylized painterly PBR 3D render style, lighting, colors, textures, body proportions, height, scale, vertical margins, and flat solid neutral gray background (#C7C7C7).
- ORIENTATION & VIEW: Pure strict 90-degree LEFT SIDE orthographic profile. The camera looks directly at the character's LEFT side, so the character is facing strictly to the LEFT (← — her nose, bangs, eyes, chest, knees, and boot toes all point cleanly to the LEFT side of the image). Full body head-to-toe, centered horizontally, matching the exact crown-of-head to boot-sole vertical height and margins of master_ref.png.
- FACE & HAIR (LEFT PROFILE): Clean side profile facing LEFT: fair warm skin, expressive hazel-brown eye with subtle dark lashes, sculpted nose, gentle closed-lip smile. Same warm honey-blonde straight chin-length blunt bob haircut with full textured bangs over forehead and sculpted layered hair locks curving neatly at jawline/nape.
- A-POSE ARM IN SIDE VIEW (SUPER CRITICAL):
  - In master_ref.png, her arms extend outward at ~45 degrees in A-pose so her ribbed wrist cuffs are at upper-hip/waistband height and her open fingertips reach mid-skirt height.
  - In this side profile, her near LEFT arm extends outward toward the camera at ~45 degrees (foreshortened cleanly, held slightly forward of the hip centerline) with her ribbed cuff at waist/upper-hip height and her relaxed open left hand clearly visible at mid-skirt height — matching the exact vertical hand height of master_ref.png and NEVER hidden behind or fused with the torso or bag!
- CROSSBODY BAG ON THIS NEAR (LEFT) HIP (SUPER CRITICAL!):
  - In master_ref.png, the cognac-brown leather satchel (#6A3B23, structured rectangular satchel with rounded flap and small brass clasp) rests on her LEFT hip (viewer's right in front view), with the strap going over her right shoulder.
  - Because THIS view shows her LEFT side, the cognac-brown leather satchel MUST be clearly visible on this near left hip, resting snugly against the side/back-side of her left hip and tartan skirt, positioned slightly behind her foreshortened left arm/hand so BOTH the satchel (with its flap and brass clasp) AND her open left hand are 100% legible and neither covers the other!
  - The slim matching brown leather strap rises cleanly from the top of the satchel diagonally upward across her chest (front) and back toward her far (right) shoulder.
- OUTFIT & BOOTS: Exact same camel-ochre (#C49A5E) vertical ribbed mock-neck sweater, exact same above-knee box-pleated tartan plaid skirt (deep slate-navy with burgundy, cream, and camel-gold checks) at the exact same hem length, bare legs standing upright straight, exact same dark oxblood-burgundy leather ankle boots (#6E2C2B) with dark charcoal low block heels pointing LEFT (←).
- BACKGROUND & LIGHTING: Completely flat, solid, uniform neutral light-gray background (#C7C7C7) matching master_ref.png, shadowless diffuse studio lighting, 1:1 square (at least 1024x1024), zero text, zero borders, zero floor shadow.
```

**Passo 2 (refino da alça traseira condicionado à `left_profile_v1`, `master_ref.png` e `tras.png`):**

```text
Edit the left-side orthographic profile image (left_profile_v1) also referencing master_ref.png and back_view_orthographic to fix ONE subtle visual defect while keeping EVERYTHING ELSE 100% identical:
Fix ONLY the rear segment of the brown leather crossbody strap behind her lower back/waist so that it rises smoothly from the rear top D-ring of the cognac-brown leather satchel and lies flush and tight against the camel ribbed sweater along her back/side contour as it wraps upward toward her far (right) shoulder — eliminating the vertical floating gap behind her back. Keep exact same scale, position, #C7C7C7 background, face, hair, sweater, foreshortened left arm with open 5-finger hand forward of the bag, satchel with rounded flap and brass clasp, tartan skirt, bare legs, and oxblood-burgundy ankle boot facing left.
```

### 4.4 Vista lateral direita (`direita.png`) — condicionada à `referencia.png` + refino de alça

**Passo 1 (geração base condicionada à mestra):**

```text
Using the exact character reference image (master_ref.png) as the mandatory conditioning/editing input image, generate the exact 90-degree RIGHT SIDE ORTHOGRAPHIC PROFILE VIEW (direita — viewing the character's RIGHT side, character facing RIGHT →) of THIS EXACT SAME character for 3D multi-view reconstruction.

CRITICAL CONSISTENCY REQUIREMENTS (must match master_ref.png 100%):
- CONDITIONING: Pass master_ref.png as the input reference image when generating. Keep the exact same stylized painterly PBR 3D render style, lighting, colors, textures, body proportions, height, scale, vertical margins, and flat solid neutral gray background (#C7C7C7).
- ORIENTATION & VIEW: Pure strict 90-degree RIGHT SIDE orthographic profile. The camera looks directly at the character's RIGHT side, so the character is facing strictly to the RIGHT (→ — her nose, bangs, eyes, chest, knees, and boot toes all point cleanly to the RIGHT side of the image). Full body head-to-toe, centered horizontally, matching the exact crown-of-head to boot-sole vertical height and margins of master_ref.png.
- FACE & HAIR (RIGHT PROFILE): Clean side profile facing RIGHT: fair warm skin, expressive hazel-brown eye with subtle dark lashes, sculpted nose, gentle closed-lip smile. Same warm honey-blonde straight chin-length blunt bob haircut with full textured bangs over forehead and sculpted layered hair locks curving neatly at jawline/nape.
- A-POSE ARM IN SIDE VIEW (SUPER CRITICAL):
  - In master_ref.png, her arms extend outward at ~45 degrees in A-pose so her ribbed wrist cuffs are at upper-hip/waistband height and her open fingertips reach mid-skirt height.
  - In this side profile, her near RIGHT arm extends outward toward the camera at ~45 degrees (foreshortened cleanly) with her ribbed cuff at waist/upper-hip height and her relaxed open right hand clearly visible at mid-skirt height — matching the exact vertical hand height of master_ref.png, relaxed open fingers, not fused into the torso or skirt!
- CROSSBODY STRAP ONLY — NO BAG ON THIS RIGHT HIP (SUPER CRITICAL!):
  - In master_ref.png, the slim brown leather crossbody strap passes over her RIGHT shoulder (viewer's left in front view), while the satchel hangs on her far (LEFT) hip.
  - Because THIS view shows her RIGHT side: there MUST be NO bag / NO satchel hanging on this near right hip! Her right hip cleanly shows the box-pleated navy/burgundy/cream/camel tartan plaid skirt with NO bag attached to it. Instead, we clearly see the slim cognac-brown leather strap resting cleanly over the top of her RIGHT shoulder (next to the camel ribbed mock-neck collar), curving down diagonally forward across the front of her chest and backward across her back toward her far (left) hip.
- OUTFIT & BOOTS: Exact same camel-ochre (#C49A5E) vertical ribbed mock-neck sweater, exact same above-knee box-pleated tartan plaid skirt (deep slate-navy with burgundy, cream, and camel-gold checks) at the exact same hem length, bare legs standing upright straight, exact same dark oxblood-burgundy leather ankle boots (#6E2C2B) with dark charcoal low block heels pointing RIGHT (→).
- BACKGROUND & LIGHTING: Completely flat, solid, uniform neutral light-gray background (#C7C7C7) matching master_ref.png, shadowless diffuse studio lighting, 1:1 square (at least 1024x1024), zero text, zero borders, zero floor shadow.
```

**Passo 2 (remoção das alças verticais soltas condicionado à `right_profile_v3`, `master_ref.png` e `tras.png`):**

```text
Edit the right-side orthographic profile image (right_profile_v3) also referencing master_ref.png and back_view_orthographic to fix ONE specific visual defect while keeping EVERYTHING ELSE 100% identical:
REMOVE the floating vertical straps hanging in midair behind her lower back and in front of her stomach/waist down to her skirt waistband. Instead, show ONLY the slim cognac-brown leather strap resting completely flush and tight against the camel ribbed sweater over her right shoulder, disappearing cleanly into the torso contour with ZERO floating leather lines sticking out into the gray background. Keep exact same scale, position (head y=51, boot sole y=993), #C7C7C7 background, face profile, honey-blonde bob, camel ribbed sweater, foreshortened right arm with open 5-finger hand at mid-skirt height, box-pleated tartan skirt (NO bag on this right hip), bare legs, and single aligned oxblood-burgundy ankle boot facing right.
```

### 4.5 Close do rosto (`rosto.png`) — condicionado à `referencia.png`

```text
Using the exact character master reference (master_ref.png) as the mandatory conditioning input image, generate a square 1:1 (at least 1024x1024 px) HEAD-AND-SHOULDERS CLOSE-UP PORTRAIT (rosto) of THIS EXACT SAME character for visual fidelity review.
- FRAMING: Tight symmetrical front-facing head-and-shoulders close-up portrait (straight-on 0° yaw, eye-level telephoto portrait lens), framing from just above the crown of her head (~10% top margin) down to upper chest/shoulders (showing full head, neck, camel ribbed mock-neck collar, shoulders, and the start of the slim cognac-brown leather crossbody strap over her RIGHT shoulder — viewer's left side — crossing diagonally toward the lower right).
- FACIAL & HAIR FIDELITY: Exact same face and warm honey-blonde chin-length straight blunt bob with textured bangs and sculpted layered hair strands (mechas) from master_ref.png.
- STYLE, LIGHTING & BACKGROUND: Exact same stylized painterly PBR 3D render style, soft shadowless diffuse studio lighting, flat solid uniform neutral light-gray background (#C7C7C7), 1:1 square ≥1024x1024, zero text, zero borders, zero watermarks.
```

### 4.6 Vista três-quartos (`tres-quartos.png`) — condicionada à `referencia.png` + `esquerda`

```text
Using the exact character master reference (master_ref.png) and left profile (left_profile_v1) as mandatory conditioning input images, generate a square 1:1 (at least 1024x1024 px) FULL-BODY THREE-QUARTER VIEW (tres-quartos) of THIS EXACT SAME character for visual fidelity review.
- ANGLE & FRAMING: Full-body front-left three-quarter view (~35 degrees exposing her front face/torso AND her LEFT side where the crossbody leather satchel rests). Full body from crown of head to soles of boots, centered in a 1:1 square frame with matching ~5% top and ~3-5% bottom margins, nothing cropped.
- POSE & OUTFIT: Same clean relaxed A-pose, honey-blonde chin-length straight blunt bob with textured bangs and sculpted hair locks, camel-ochre vertical ribbed-knit mock-neck sweater, above-knee box-pleated slate-navy/burgundy/cream/camel tartan plaid skirt, cognac-brown leather crossbody satchel (#6A3B23, rounded flap + small brass clasp) on her LEFT hip with strap flush over her RIGHT shoulder and clear gap from her left arm/hand, bare legs, and oxblood-burgundy leather ankle boots with dark charcoal low block heels.
- STYLE, LIGHTING & BACKGROUND: Exact same stylized painterly PBR 3D render style, even soft shadowless diffuse studio lighting, flat solid uniform neutral light-gray background (#C7C7C7), 1:1 square ≥1024x1024, zero text, zero borders, zero floor shadow.
```
