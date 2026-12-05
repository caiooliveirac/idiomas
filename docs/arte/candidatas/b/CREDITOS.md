# Créditos, Origem e Integridade dos Ativos · Protótipo B (HD-2D)

Todos os ativos binários do Protótipo B residem em `public/world/candidatas/b/` (total: **2.769.408 bytes ≈ 2,64 MB**, bem abaixo do teto de 25 MB), com **0 créditos Meshy gastos** e **0 ativos pagos ou de terceiros com licença restrita**.

## Bloqueio registrado sobre `/dados/world`
- `/dados/world` não existe neste container.
- A tentativa de auditoria HTTP em `https://idiomas.mnrs.com.br/world/hd/manifest.json` retornou `HTTP 302` redirecionando para `cloudflareaccess.com` (proteção Cloudflare Access). Nenhuma tentativa de contorno foi feita; todos os personagens do Protótipo B foram construídos e pré-renderizados de forma 100% reprodutível no Blender 4 (`scripts/world/candidatas/b/render_sprites.py`), sem depender dos GLBs fechados de produção nem de bonecos low-poly de fallback.

## 1. Folhas de sprites pré-renderizadas (8 direções × 8 quadros, 1024×1024 WebP)
- **Autor / Origem**: Projeto Idiomas · pipeline reprodutível `scripts/world/candidatas/b/render_sprites.py` (Blender 4.0.2 Cycles CPU + contorno a tinta sépia em Pillow/NumPy).
- **Licença**: CC0 1.0 Universal (produção original do projeto).

| Arquivo | Personagem | Bytes | SHA-256 |
|---|---|---:|---|
| `sprites/avatar.webp` | Viajante (Avatar) | 206 690 | `d7a784ced98c1742e2a9f0f6214dc71d50e61f33f2798696f99f1c938290acf0` |
| `sprites/dr_weber.webp` | Dr. Weber · Notaufnahme | 233 736 | `c7a4ae68901ef8b88a0374ce1f7a442a757c745014e7561f286295b5901b0278` |
| `sprites/frau_hug.webp` | Frau Hug · Bäckerei Hug | 233 454 | `c620df3132f7b885e54fbdc6e116a2be8a5d240e98963a06110d2e20573e3f9d` |
| `sprites/frau_keller.webp` | Frau Keller · Nachbarin | 202 914 | `a02f8e24341aa1b27633f2f7c0d4659f7dd24b5d36fc1779dcd62c00da12c41f` |
| `sprites/frau_lindner.webp` | Frau Lindner · Bibliothek | 201 872 | `3acb1987ddaa8da1890c0c53d56de47fbef3ca9bde6d00f30b83738f9870fcb1` |
| `sprites/frau_yilmaz.webp` | Frau Yilmaz · Marktstand | 261 174 | `ae3618e336771093fcff5b06343c26978f6fddd3597ec8fdf3cc5e8863137535` |
| `sprites/jonas.webp` | Jonas · Radio Altstadt | 212 552 | `53dc85387b99ca4d722d18714ec6c6c9e595581e1eb1c2f526e2688499a0df79` |
| `sprites/lena.webp` | Lena · Gründerzentrum | 207 866 | `c3542a9550b531e2d6145d18a56064f964d9686841932ff410b07c5889c5d6f4` |
| `sprites/townsfolk_f.webp` | Moradora de Freiburg (base F) | 206 492 | `7a5419a379cc5a80764c7dc06ec2d299f29a6d736083fe8cb19984252f910cbe` |
| `sprites/townsfolk_m.webp` | Morador de Freiburg (base M) | 216 978 | `cb0689e1324dfe7c607fc05f0621a9d989c51e9042d642824095a10a6ccf1168` |

## 2. Texturas pintadas e fundos (WebP)
- **Texturas procedurais guache**: geradas deterministicamente por `scripts/world/candidatas/b/build_assets.py` (CC0 1.0 · Projeto Idiomas).
- **Pinturas conceituais integradas (`panorama-freiburg.webp`, `interior-baeckerei.webp`) e pranchas de conceito em `docs/arte/candidatas/b/img/`**: geradas via capacidade multimodal nativa do ambiente (`image-generator`, 0 créditos externos/Meshy), convertidas e otimizadas por `build_assets.py`.

| Arquivo | Uso | Origem | Bytes | SHA-256 |
|---|---|---|---:|---|
| `textures/cobble-plaza.webp` | Paralelepípedo da Münsterplatz | Procedural guache (`build_assets.py`) | 100 604 | `ea0b2065edb7af68d771912f8b9eb16520e0750369a389122772c3ba297a5615` |
| `textures/sandstone.webp` | Arenito vermelho de Freiburg | Procedural guache (`build_assets.py`) | 28 558 | `56cea6a3424fb9199a634a021ae029ec26d597824c48a0b917d42438e1c7d909` |
| `textures/plaster.webp` | Reboco pintado tintável | Procedural guache (`build_assets.py`) | 10 306 | `e9128ac3bd8a42dcf5235e49595b59c37313e9bbe5f71a3bae0351353e02fd4a` |
| `textures/roof-tiles.webp` | Telhas Biberschwanz terracota | Procedural guache (`build_assets.py`) | 48 284 | `f949ee8f1f8fa8775e9f4cd588c38db4abb7dd1f4d60a68047be4bdacc5b3342` |
| `textures/vitrines.webp` | Atlas de 4 vitrines luminosas | Procedural guache (`build_assets.py`) | 64 396 | `b4527c1c4d811609216dae322efde505b9dcf9ecd4f0ee4f4704d27be29d67a5` |
| `textures/foliage-linden.webp` | Cartão de folhagem de tília | Procedural guache (`build_assets.py`) | 38 222 | `a7a997e33eb980b6d097301aa3da8a23eebc0436fd276f58aa0bc84b1d3f4ba9` |
| `textures/foliage-pine.webp` | Cartão de folhagem de pinheiro | Procedural guache (`build_assets.py`) | 16 370 | `2a435849c319a09572a2b42a3ad02b1ca4ee304ea90ceb30baf89c6a2ae10c81` |
| `textures/geraniums.webp` | Floreira de gerânios vermelhos | Procedural guache (`build_assets.py`) | 34 918 | `0bf57f9a7832c92d46b291b7e95a1a21548ec792aeaff6c8d26ced0ca6b03999` |
| `textures/panorama-freiburg.webp` | Horizonte em paralaxe (Münster + Floresta Negra) | Pintura conceitual IA (`src_art/panorama-freiburg.jpg`) | 116 280 | `7ec1df05796c759c8da428ff420a208904019cb2b4b185faae85715876e21e42` |
| `textures/interior-baeckerei.webp` | Interior da Bäckerei Hug | Pintura conceitual IA (`src_art/interior-baeckerei.jpg`) | 127 742 | `5f65a26d1e66d68c029073ec776d20227dacaa5e392d462d6429d800b886bca6` |

## Como regenerar todos os ativos
```bash
# 1. Renderizar as 10 folhas de sprites 8 direções no Blender 4
blender -b --python scripts/world/candidatas/b/render_sprites.py

# 2. Construir texturas pintadas WebP e atualizar public/world/candidatas/b/manifest.json
python3 scripts/world/candidatas/b/build_assets.py
```
