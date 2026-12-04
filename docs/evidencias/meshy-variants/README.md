# Variantes grátis de um personagem do Meshy (Frau Yilmaz)

Gerado por `scripts/world/npc_variants.py` (Blender 4.2.9 headless, Cycles CPU 24 amostras + denoise),
a partir do `merged.glb` do `meshy_npc.mjs` (textura de cor 2048², antes do gltfpack). Sem crédito do Meshy.

- `mascara-regioes-indice.png`: 2048², valor do pixel = região (0 outro, 1 pele, 2 cabelo, 3 camisa, 4 avental, 5 calça, 6 sapatos) / 255.
- `mascara-regioes-conferencia.jpg`: regiões sobre a textura (pele laranja, cabelo marrom, camisa azul, avental branco, calça marinho, sapatos magenta, outro cinza).
- `grade-variantes.jpg`: 3x3, cada bloco = corpo inteiro (pose Idle, quadro 12) + rosto de frente + perfil. Mesma câmera e luz.

| # | cabelo · pele · camisa · avental | altura | ombro/quadril |
|---|---|---|---|
| 0 | original | 1,00 | 1,00 |
| 1 | preto · clara · vinho · oliva | 0,92 | 0,94 |
| 2 | loiro · média-clara · branca · marinho | 1,05 | 1,00 |
| 3 | ruivo · clara · verde · bege | 0,96 | 1,06 |
| 4 | grisalho · média · mostarda · couro | 1,08 | 1,04 |
| 5 | castanho · escura · branca · vermelho | 1,00 | 0,97 |
| 6 | preto · morena · rosa · chumbo | 0,94 | 1,05 |
| 7 | castanho · média-clara · bordô · celeste | 1,03 | 0,95 |
| 8 | grisalho · escura · petróleo · branco | 0,98 | 1,02 |

Ordem na grade: linha de cima 0 1 2, meio 3 4 5, baixo 6 7 8.
