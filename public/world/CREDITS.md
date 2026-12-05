# Créditos dos modelos 3D (W21, D-85)

Todos os arquivos de `world/kit/`, `world/tex/` e `world/env/` são disponibilizados sob **CC0 1.0** (domínio público). O crédito não é exigido; damos assim mesmo.
A lista com tamanho e sha256 de cada arquivo está em `src/lib/world/kit.json` e um teste confere os dois.

| Arquivos | Autor | Origem | Licença |
| --- | --- | --- | --- |
| adventurer, hooded-adventurer, worker, dragon-whelp | Quaternius (https://quaternius.com) | cópias otimizadas (meshopt) do pacote npm `@netforge/asset-library-files@0.2.0`, que registra cada modelo na página do Quaternius no Poly Pizza (https://poly.pizza/u/Quaternius) marcada como CC0 | CC0 1.0 |
| ambulance, sedan | Kenney (https://kenney.nl/assets/car-kit) | idem, `@netforge/asset-library-files@0.2.0` | CC0 1.0 |
| tree-oak, tree-pine | Kenney (https://kenney.nl/assets/nature-kit) | idem | CC0 1.0 |
| man, suit, shirt, woman, dress, alt | Quaternius (Animated Men Pack e Animated Women Pack, https://quaternius.com) | `objects/animatedmen__Smooth_Male_*` e `objects/animatedwomen__Smooth_Female_*` do dataset Hugging Face `codepawl/quaternius-glb` (LICENSES.md: CC0 1.0), recompactados com `gltfpack -cc` | CC0 1.0 |
| tex-cobble-c, tex-cobble-n, tex-cobble-r, tex-roof-c, tex-roof-n, tex-roof-r, tex-brick-c, tex-brick-n, tex-brick-r, tex-grass-c, tex-grass-n, tex-grass-r, tex-plaster-n, tex-plaster-r (em `world/tex/`) | Poly Haven (https://polyhaven.com): cobblestone_floor_08, clay_roof_tiles_02, red_brick, leafy_grass, white_plaster_rough_01 | versões 1k do dataset Hugging Face `hanshuo123i/polyhaven-textures-1k`, reduzidas para 512 px (cor, normal GL e arm = AO/rugosidade/metal) | CC0 1.0 |
| sky, sky-env (em `world/env/`) | Poly Haven, HDRI "Kloppenheim 06 (Pure Sky)" (https://polyhaven.com/a/kloppenheim_06_puresky) | EXR 1k do dataset Hugging Face `leodriesch/open-hdri-1k`, convertido em fundo jpg 1024×512 e luz de ambiente RGBE 256×128 | CC0 1.0 |
| stadtarchiv | Projeto Idiomas | Modelo original gerado por `scripts/world/stadtarchiv.py` (Blender e gltfpack) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| fountain | Kenney | `models/pavement-fountain.glb` de https://github.com/KenneyNL/Starter-Kit-City-Builder (commit 4535092); o README diz "3D Models (CC0 licensed)" | CC0 1.0 |

Casas em enxaimel procedurais, placas, coluna de cartazes, piso de paralelepípedo e o resto do cenário alemão são geometria e texturas desenhadas pelo código (`src/views/world3d/`), sem arquivo externo.

## Pacote HD do site (`/world/hd/`, servido de `IDIOMAS_WORLD_DIR`; não vai no Artifact)

Objetos de rua e praça fotoescaneados do **Poly Haven** (https://polyhaven.com), CC0 1.0; autor e origem de cada um em `hd/manifest.json`.

Chão em 2K gerado por `scripts/world/hd_ground.mjs`. Os JPEGs de cor, normal OpenGL e ARM (oclusão ambiente, rugosidade e metal) são recomprimidos e registrados individualmente com SHA-256 em `hd/manifest.json`.

| Material | Textura Poly Haven | Autor | Licença |
| --- | --- | --- | --- |
| Praça | [Cobblestone Pavement](https://polyhaven.com/a/cobblestone_pavement) | Charlotte Baglioni | CC0 1.0 |
| Rua | [Asphalt 07](https://polyhaven.com/a/asphalt_07) | Charlotte Baglioni | CC0 1.0 |
| Calçada | [Floor Pavement](https://polyhaven.com/a/floor_pavement) | Charlotte Baglioni e Dario Barresi | CC0 1.0 |
| Canteiro | [Leafy Grass](https://polyhaven.com/a/leafy_grass) | Charlotte Baglioni | CC0 1.0 |

O fundo reutiliza as árvores CC0 do Kenney já creditadas acima. Fachadas distantes e detalhes do chão são desenhados pelo projeto, sem arquivos externos.

Casas fotográficas por **Lost_Gecko** (https://sketchfab.com/Lost_Gecko), licença **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/), obtidas pelo Objaverse (`allenai/objaverse` no Hugging Face); o material foi convertido para metal-rough e a malha compactada com gltfpack:

- "Troyes House 1 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/772b15c392ed48b480562b72a660fadd (CC BY 4.0)
- "Troyes House 2 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/6e96ac918e9e4bbaa78744d19883c1a7 (CC BY 4.0)
- "Troyes House 3 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/0bbe8284b4db4c60970dd4ebb01ea6f2 (CC BY 4.0)
- "Troyes Filler House 1 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/6ae88d504b2d464ab48e4b417d9c0d83 (CC BY 4.0)
- "Troyes Corner Shop 1 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/af2cdfc8987f437c859ca84d587bfd33 (CC BY 4.0)
- "Troyes Shop 1 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/3bdd2f7155594c869c06bcac68d53369 (CC BY 4.0)
- "Troyes Shop 2 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/06f769ba852747019ba20472497b3ec3 (CC BY 4.0)
- "Troyes Shop 3 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/f3631f00c3b949e99bf5f26b9b445edc (CC BY 4.0)
- "Troyes Shop 4 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/cdd17184ae804b4a9ae611c01eed1011 (CC BY 4.0)
- "Troyes Shop 5 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/30cb308a2d2e45fda94434243a7174f8 (CC BY 4.0)
- "Troyes Shop 6 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/e02bb836aa7d4bc5be71ecd1392a0d10 (CC BY 4.0)
- "Troyes Shop 8 [France]" por Lost_Gecko, https://sketchfab.com/3d-models/cf3825e1799e4b22af58f4938879d588 (CC BY 4.0)
- "Obelisk Fountain [Nivelles, Belgium]" por Lost_Gecko, https://sketchfab.com/3d-models/865c11f09ecf4607829227a16304409b (CC BY 4.0)

- "Utrecht Stadhuis/City Hall" por Dybo, https://sketchfab.com/3d-models/4853a41f3ef4437d812bd80571fc4d67 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Obtido pelo Objaverse, processado com o pipeline metal-rough e gltfpack, redimensionado e sinalizado como Klinikum na Altstadt.
- "Victorian Factory" por paolo.mercoglia, https://sketchfab.com/3d-models/961eb80bb017465a8a900fb0bd0e8404 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Obtido pelo Objaverse, sem a chaminé, processado com o pipeline metal-rough e gltfpack, redimensionado e sinalizado como Turnhalle na Altstadt.
- "Music School" por vladikzhel, https://sketchfab.com/3d-models/b9cabda9166f40f0820667126b9d55a7 ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Obtido pelo Objaverse, processado com metal-rough, compactado com gltfpack, sem os planos de referência e o anexo baixo e adaptado ao lote e à sinalização do Funkhaus.
- "Low rise wall to wall office building" por aitortilla01, https://sketchfab.com/3d-models/38dbab09788c4121bee3837e442d7d0f ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Obtido pelo Objaverse, processado com metal-rough, compactado com gltfpack e adaptado ao lote e à sinalização do Gründerzentrum.

Pessoas realistas (I-174), só no pacote HD. A malha, a pele e a roupa vêm do pacote *makehuman system assets* (CC0 1.0), copyright Data Collection AB, Joel Palmius e Jonas Hauquier (https://www.makehumancommunity.org). As animações (parado, andar, correr, rolar, interagir) são a Universal Animation Library do Quaternius, CC0 1.0 (https://quaternius.com), espelho com o glTF em https://github.com/J-Ponzo/gltf-universal-animation-library, retargetadas para o esqueleto `game_engine` do MakeHuman. O aceno é um gesto curto composto em cima do parado. A ferramenta MPFB2 (GPL-3.0) só entra na geração e não é distribuída. Sem o pacote, o motor volta aos humanos estilizados do Quaternius.

- "Homem jovem, pele escura (MakeHuman)" — MakeHuman Community, mh-young-african-male, CC0 1.0
- "Homem jovem, pele do leste asiático (MakeHuman)" — MakeHuman Community, mh-young-asian-male, CC0 1.0
- "Homem mais velho, pele clara (MakeHuman)" — MakeHuman Community, mh-older-caucasian-male, CC0 1.0
- "Mulher jovem, pele escura (MakeHuman)" — MakeHuman Community, mh-young-african-female, CC0 1.0
- "Mulher jovem, pele clara (MakeHuman)" — MakeHuman Community, mh-young-caucasian-female, CC0 1.0
- "Mulher mais velha, pele do leste asiático (MakeHuman)" — MakeHuman Community, mh-older-asian-female, CC0 1.0

## Biblioteca de peças dos NPCs (issue #138), só no pacote HD (`/world/hd/people/parts/`)

Tudo **CC0 1.0**. Corpo base, olhos, sobrancelhas, cílios e parte dos cabelos, peles e sapatos vêm do *makehuman system assets* (MakeHuman Community, https://www.makehumancommunity.org). As demais peças vêm dos pacotes CC0 da comunidade em https://files.makehumancommunity.org/asset_packs/ (`hair01_cc0`, `shirts01_cc0`, `skirts01_cc0`, `pants01_cc0`, `shoes01_cc0`, `skins01_cc0`), com a licença CC0 no cabeçalho de cada arquivo; o gerador recusa cabeçalho que cite outra licença. Animações: Universal Animation Library do Quaternius (CC0). O MPFB2 (GPL-3.0) só entra na geração.

- Cabelos: "Blunt bob with bangs" por MRT (toigo); long01, ponytail01, bob01, short01, short02, short04 por MakeHuman Community.
- Roupas de cima: "Fisherman sweater" e "Basic tucked t-shirt" por MRT (toigo); "Crude t-shirt female" por Joel Palmius; "Male polo shirt" por Namuhekam; "Crude t-shirt male" por MakeHuman, editada por Elvaerwyn.
- Roupas de baixo: "Tiered mini skirt", "Long full skirt" e "Wool pants" por MRT (toigo); "Cargo pants" por Cortu Johnstone.
- Sapatos: "Ankle boots" (feminina e masculina) e "MJ cloth shoes" por MRT (toigo); shoes01 por MakeHuman Community.
- Peles: young/middleage caucasian, asian e african por MakeHuman Community; "Light skin female freckles" por MRT (toigo). O relevo fino da pele e de roupas sem normal map é derivado da própria textura pelo gerador.

Autor, licença, origem, bytes, sha256 e triângulos de cada arquivo ficam em `hd/people/parts/manifest.json`; o catálogo de origem é `src/lib/world/people-parts.json`.

## NPCs gerados por IA (teste, só no site)

- "Frau Yilmaz (Marktstand)": gerada no Meshy (https://www.meshy.ai) no plano Pro do dono do app, que dá a saída como privada e de propriedade do assinante. Pipeline em `scripts/world/meshy_npc.mjs`.
- "Figurante base: homem adulto", "Figurante base: senhor idoso" e "Figurante base: jovem estudante": mesmas condições (Meshy Pro), usados como base dos figurantes recoloridos.
- Figurantes sem nome (issue #156): os mesmos quatro personagens do Meshy, recoloridos em tempo real por uma máscara de regiões (`<id>.regions.png`, derivada da textura de cada um por `scripts/world/npc_variants.py`). Nenhum arquivo novo de terceiros; o crédito acima vale para eles.

## Freiburg · Münsterplatz do Mundo (beta) (W24, D-94)

A arquitetura, as placas, os móveis, a fonte, o terreno, os campos, o arco e as variantes locais de vegetação são arte original do **Projeto Idiomas**, sob [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), produzida pelas receitas de `src/views/worldConnected/visual/`. O Viajante e os moradores usam `adventurer` e `worker` do **Quaternius**, CC0 1.0, com novas paletas. Os créditos, as fontes e os hashes desses dois modelos estão na tabela do kit e em `src/lib/world/kit.json`.

A estilização Freiburg (#328: Münster, Kaufhaus, fachadas, Marktstände, Bächle, Haltestelle e Schlossberg) acrescenta somente receitas originais CC0 do Projeto Idiomas, sem dados OSM, fotos, modelos ou binários novos. [Referências e limites da estilização](../../docs/mundo-freiburg.md).

O pacote opcional fica em `IDIOMAS_WORLD_DIR/regions/de/de-altstadt/`. Os hashes abaixo correspondem à revisão aferida no ensaio da #150. O [manifesto servido](/world/regions/de/de-altstadt/manifest.json) registra os hashes de cada conversão, os da fonte e todas as modificações.

| Arquivo no manifesto | Título, autor, origem e licença | SHA-256 do arquivo convertido |
| --- | --- | --- |
| `plaster-grain` | *White Plaster Rough 01*, Rob Tuytel / Poly Haven. Pigmento dessaturado e suavizado, KTX2 ETC1S. [Fonte](https://polyhaven.com/a/white_plaster_rough_01) · [CC0 1.0](https://polyhaven.com/license) | `0e2e3e4e9f137ad85d4e34235d33d9866c1a8685661ed3a3124a1737acf5c8ea` |
| `plaster-normal` | *White Plaster Rough 01*, Rob Tuytel / Poly Haven. Normal GL renormalizada, KTX2 UASTC. [Fonte](https://polyhaven.com/a/white_plaster_rough_01) · [CC0 1.0](https://polyhaven.com/license) | `819d6047cf5148a0aa25ce766c44fe6f7d8bb2632647cba8434e5b32e96771fa` |
| `linden` | *Winterlinde*, Projeto Idiomas. Modelo Blender original com pigmento nos vértices, compactado com Meshopt. [Receita](https://github.com/caiooliveirac/idiomas/blob/main/scripts/world/region_linden.py) · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | `904d9cfd06e038ca5ae36a5562737e91a279a3d24b31aa5fee73ee887f67e774` |

O software de transcodificação **Basis Universal**, da **Binomial LLC**, acompanha o pacote opcional do site, em sua versão distribuída pelo [three.js r187](https://github.com/mrdoob/three.js/tree/r187/examples/jsm/libs/basis), sem modificações. O manifesto inclui os hashes de `basis-js`, `basis-wasm` e o arquivo `basis-license` com o [texto Apache 2.0](https://github.com/BinomialLLC/basis_universal/blob/v2_0_3/LICENSE).

## Quartier Saint-Claire e mapa-múndi (W24, D-94)

O **Projeto Idiomas** criou as fachadas, as placas, o quiosque, a ponte, os campos e o desenho SVG do atlas para esta Campanha. A arte original usa [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Os personagens `adventurer` e `worker` vêm do kit CC0 de **Quaternius**. Os autores, origens e hashes dos modelos estão em `src/lib/world/kit.json`.

O pacote opcional de Saint-Claire fica em `IDIOMAS_WORLD_DIR/regions/fr/fr-saint-claire/`. Usa as mesmas conversões CC0 de *White Plaster Rough 01* de **Rob Tuytel / Poly Haven** e o mesmo runtime **Basis Universal** (Apache 2.0) creditados acima. O [manifesto francês servido](/world/regions/fr/fr-saint-claire/manifest.json) registra os cinco arquivos com seus hashes de origem e de conversão, incluindo o texto da licença do software. As receitas locais e o atlas dispensam novos arquivos binários.

## Interior da Apotheke (W24, D-106, #327)

Piso, paredes recortadas, porta, balcão, estoque, aviso de horários e móveis são receitas originais do **Projeto Idiomas**, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), em `src/views/worldConnected/visual/interior.ts` e dados em `src/lib/world/regions/interiors/apotheke.ts`. Viajante e Frau Vogel usam `adventurer` e `woman` do kit **Quaternius** (CC0 1.0); origem e SHA-256 permanecem em `src/lib/world/kit.json`. Nenhum binário novo.

## Palco de Freiburg — O relógio que ninguém buscou (#359)

Fachadas da oficina e antiquário, sala lateral, Weinstube, relógios, livro, papel, escaninho, aviso da feira, retrato estilizado, cadeiras, barquinho, gata e placas são receitas procedurais originais do Projeto Idiomas, CC0 1.0, em `src/views/worldConnected/visual/{buildings,interior,story}.ts`. Usam apenas o kit Quaternius já creditado (`worker`, `woman`, `adventurer`); nenhum binário, fotografia ou asset externo novo. Os estabelecimentos e os personagens desta história são ficcionais.

## Linha Freiburg ↔ Saint-Claire e ato francês (#381)

Gare, via estilizada, adereços de papel, álbum, cópias, pão, xícaras, relógio e as três salas francesas são receitas originais do Projeto Idiomas (CC0 1.0), em `src/views/worldConnected/visual/{interior,story}.ts`. A cabine ilustrada e a paisagem em movimento são SVG/CSS originais do Projeto Idiomas em `src/views/worldConnected/TrainScene.tsx` e `connectedGame.css`, CC0 1.0. O mesmo kit Quaternius já creditado fornece os personagens 3D. Sem arquivos de jogo adicionais, imagens de pessoas reais ou dados ferroviários reais.
