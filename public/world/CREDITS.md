# Créditos dos modelos 3D (W21, D-85)

Todos os arquivos de `world/kit/`, `world/tex/` e `world/env/` são arte de terceiros sob **CC0 1.0** (domínio público). O crédito não é exigido; damos assim mesmo.
A lista com tamanho e sha256 de cada arquivo está em `src/lib/world/kit.json` e um teste confere os dois.

| Arquivos | Autor | Origem | Licença |
| --- | --- | --- | --- |
| adventurer, hooded-adventurer, worker, dragon-whelp | Quaternius (https://quaternius.com) | cópias otimizadas (meshopt) do pacote npm `@netforge/asset-library-files@0.2.0`, que registra cada modelo na página do Quaternius no Poly Pizza (https://poly.pizza/u/Quaternius) marcada como CC0 | CC0 1.0 |
| ambulance, sedan | Kenney (https://kenney.nl/assets/car-kit) | idem, `@netforge/asset-library-files@0.2.0` | CC0 1.0 |
| tree-oak, tree-pine | Kenney (https://kenney.nl/assets/nature-kit) | idem | CC0 1.0 |
| man, suit, shirt, woman, dress, alt | Quaternius (Animated Men Pack e Animated Women Pack, https://quaternius.com) | `objects/animatedmen__Smooth_Male_*` e `objects/animatedwomen__Smooth_Female_*` do dataset Hugging Face `codepawl/quaternius-glb` (LICENSES.md: CC0 1.0), recompactados com `gltfpack -cc` | CC0 1.0 |
| tex-cobble-c, tex-cobble-n, tex-cobble-r, tex-roof-c, tex-roof-n, tex-roof-r, tex-brick-c, tex-brick-n, tex-brick-r, tex-grass-c, tex-grass-n, tex-grass-r, tex-plaster-n, tex-plaster-r (em `world/tex/`) | Poly Haven (https://polyhaven.com): cobblestone_floor_08, clay_roof_tiles_02, red_brick, leafy_grass, white_plaster_rough_01 | versões 1k do dataset Hugging Face `hanshuo123i/polyhaven-textures-1k`, reduzidas para 512 px (cor, normal GL e arm = AO/rugosidade/metal) | CC0 1.0 |
| sky, sky-env (em `world/env/`) | Poly Haven, HDRI "Kloppenheim 06 (Pure Sky)" (https://polyhaven.com/a/kloppenheim_06_puresky) | EXR 1k do dataset Hugging Face `leodriesch/open-hdri-1k`, convertido em fundo jpg 1024×512 e luz de ambiente RGBE 256×128 | CC0 1.0 |
| fountain | Kenney | `models/pavement-fountain.glb` de https://github.com/KenneyNL/Starter-Kit-City-Builder (commit 4535092); o README diz "3D Models (CC0 licensed)" | CC0 1.0 |

Casas em enxaimel (o desenho), placas, coluna de cartazes, piso de paralelepípedo e o resto do cenário alemão são geometria e texturas desenhadas pelo código (`src/views/world3d/`), sem arquivo externo.
