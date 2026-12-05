# Issue #138: orçamento de peso da biblioteca de peças

Gerado por `node scripts/world/hd_parts.mjs <pasta>` (Blender 4.2.9 + MPFB2, gltfpack 0.24 `-cc -kv`, texturas WebP). Triângulos antes da máscara do corpo.

| Peça | Sexo | KB | Triângulos | Autor | Licença |
| --- | --- | ---: | ---: | --- | --- |
| corpo base (malha, olhos, sobrancelhas, cílios, 6 clipes com mãos relaxadas, 4 morphs de rosto) | f | 373 | 27488 | MakeHuman Community; animações Quaternius | CC0 1.0 |
| corpo base (malha, olhos, sobrancelhas, cílios, 6 clipes com mãos relaxadas, 4 morphs de rosto) | m | 372 | 27488 | MakeHuman Community; animações Quaternius | CC0 1.0 |
| hair-bob-franja (Chanel com franja) | f | 301 | 4976 | MRT (toigo) | CC0 1.0 |
| hair-longo (Cabelo longo) | f | 242 | 4108 | MakeHuman Community | CC0 1.0 |
| hair-rabo (Rabo de cavalo) | f | 409 | 5352 | MakeHuman Community | CC0 1.0 |
| hair-chanel (Chanel) | f | 322 | 8474 | MakeHuman Community | CC0 1.0 |
| top-sueter (Suéter de tricô) | f | 322 | 4164 | MRT (toigo) | CC0 1.0 |
| top-camiseta (Camiseta por dentro) | f | 127 | 2700 | MRT (toigo) | CC0 1.0 |
| top-camiseta-f (Camiseta solta) | f | 48 | 2068 | Joel Palmius | CC0 1.0 |
| bottom-saia (Saia de camadas) | f | 529 | 10656 | MRT (toigo) | CC0 1.0 |
| bottom-saia-longa (Saia longa) | f | 816 | 5848 | MRT (toigo) | CC0 1.0 |
| bottom-calca (Calça de lã) | f | 268 | 2674 | MRT (toigo) | CC0 1.0 |
| shoes-bota (Bota de cano curto) | f | 54 | 4120 | MRT (toigo) | CC0 1.0 |
| shoes-sapatilha (Sapatilha de pano) | f | 42 | 1004 | MRT (toigo) | CC0 1.0 |
| shoes-sapato (Sapato baixo) | f | 74 | 3320 | MakeHuman Community | CC0 1.0 |
| hair-curto-a (Curto penteado) | m | 296 | 3344 | MakeHuman Community | CC0 1.0 |
| hair-curto-b (Curto) | m | 364 | 1050 | MakeHuman Community | CC0 1.0 |
| hair-curto-c (Curto de lado) | m | 573 | 3678 | MakeHuman Community | CC0 1.0 |
| top-sueter (Suéter de tricô) | m | 322 | 4164 | MRT (toigo) | CC0 1.0 |
| top-camiseta (Camiseta por dentro) | m | 127 | 2700 | MRT (toigo) | CC0 1.0 |
| top-polo (Polo) | m | 158 | 4106 | Namuhekam | CC0 1.0 |
| top-camiseta-m (Camiseta solta) | m | 51 | 2068 | MakeHuman, editada por Elvaerwyn | CC0 1.0 |
| bottom-calca (Calça de lã) | m | 268 | 2674 | MRT (toigo) | CC0 1.0 |
| bottom-cargo (Calça cargo) | m | 120 | 392 | Cortu Johnstone | CC0 1.0 |
| shoes-bota-m (Bota de cano curto) | m | 58 | 4120 | MRT (toigo) | CC0 1.0 |
| shoes-sapato (Sapato baixo) | m | 74 | 3320 | MakeHuman Community | CC0 1.0 |
| skin-f-clara (pele 2K, clara) + relevo 1K | f | 118 + 238 | — | MakeHuman Community | CC0 1.0 |
| skin-f-sardas (pele 2K, clara com sardas) + relevo 1K | f | 101 + 329 | — | MRT (toigo), sobre a pele do MakeHuman | CC0 1.0 |
| skin-f-asia (pele 2K, leste asiático) + relevo 1K | f | 94 + 198 | — | MakeHuman Community | CC0 1.0 |
| skin-f-escura (pele 2K, escura) + relevo 1K | f | 58 + 216 | — | MakeHuman Community | CC0 1.0 |
| skin-m-clara (pele 2K, clara) + relevo 1K | m | 100 + 238 | — | MakeHuman Community | CC0 1.0 |
| skin-m-asia (pele 2K, leste asiático) + relevo 1K | m | 89 + 222 | — | MakeHuman Community | CC0 1.0 |
| skin-m-escura (pele 2K, escura) + relevo 1K | m | 60 + 173 | — | MakeHuman Community | CC0 1.0 |
| skin-m-meia-idade (pele 2K, clara, meia-idade) + relevo 1K | m | 103 + 232 | — | MakeHuman Community | CC0 1.0 |

Pior caso montado: feminino 2,37 MB e 54,9 mil triângulos; masculino 1,90 MB e 42,1 mil triângulos (antes da máscara que tira o corpo coberto pela roupa). O peso cabe na meta de 3 MB; os triângulos passam da meta de 25 mil, porque só a malha base do MakeHuman tem 26,8 mil.

## Capturas (ciclo 2, depois dos ajustes do dono)

Chromium do Playwright com SwiftShader (WebGL por software, sem GPU): o FPS de `medidas.json` não vale como medida de aparelho.

- `teste-frente.jpg` e `teste-tres-quartos.jpg`: Lena (semente `teste:6525`) no Idle, com as mãos relaxadas e a saia de camadas sem buraco, por baixo do suéter.
- `praca-6-npcs.jpg`: 6 sorteados por semente. Com o progresso vazio a praça só tem dois moradores com peças (a Frau Yilmaz é a malha do Meshy), então `scripts/world/shot_138.mjs` completa a fila com as sementes fixas `de:praca-0…3`, pelo mesmo `person()` do motor.
- `medidas.json`: peças de cada um; as mesmas sementes deram as mesmas peças nas 3 recargas.
