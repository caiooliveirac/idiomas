# Crianças e cachorro do Meshy (04/12/2026)

- `fila-escala-real.jpg`: as 6 bases humanas e o cachorro em escala real, mesma câmera ortográfica, Idle (quadro 1), faixas a cada 0,5 m.
  Ordem: Frau Yilmaz (baker), base_m, base_old, base_young, kid_girl, kid_boy, dog.
- `grade-variantes-criancas-cachorro.jpg`: uma linha por base (kid_girl, kid_boy, dog): original + 3 variantes, corpo, rosto e perfil.
- `<base>-mascara-regioes-*`: máscara de regiões (índice 0 outro, 1 pele, 2 cabelo, 3 camisa/pelo, 4 camada de cima/pelo claro, 5 calça, 6 sapatos).

Gerado com `scripts/world/meshy_npc.mjs /dados/world dog kid_girl kid_boy` (141 créditos), `scripts/world/npc_variants_perfis.py <merged.glb> <saída> <perfil> 0,1,2,3`
e `scripts/world/npc_lineup.py <saída.jpg> <merged.glb>...` (Blender 4.2.9, Cycles CPU).

| base | variante 1 | variante 2 | variante 3 |
|---|---|---|---|
| kid_girl | loira · pele clara · jardineira rosa | preto · pele escura · jardineira oliva · camiseta amarela | ruiva · pele média-clara · jardineira mostarda · camiseta azul |
| kid_boy | loiro · moletom vermelho · jeans preto | preto · pele morena · moletom verde · cáqui | castanho · pele escura · moletom marinho · tênis preto |
| dog | preto com peito branco | chocolate | branco com manchas |

Falhas anotadas: menina de pele escura com uma emenda clara atrás da orelha (borda da máscara do cabelo); camiseta listrada vira listras tom sobre tom
(cores das listras não se preservam); manchas do cachorro cortam nas costuras das ilhas UV (de perto, mancha reta em uma ou outra emenda).
