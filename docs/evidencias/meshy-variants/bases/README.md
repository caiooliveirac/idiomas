# Personagens-base do Meshy (homem, idoso, jovem) + variantes

`grade-bases.jpg` (2x2): Frau Yilmaz (baker) · base_m / base_old · base_young. Corpo inteiro (Idle, quadro 12), rosto e perfil.
`grade-variantes-bases.jpg`: uma linha por base (base_m, base_old, base_young); em cada linha, original + 3 variantes.
`<base>-mascara-regioes-*`: máscara de regiões de cada base (mesmo formato da pasta de cima; 'avental' = camada de cima: cardigã, jaqueta).

Gerado com `scripts/world/npc_variants.py <merged.glb> <saída> <perfil> 0,1,2,3` e montado com `scripts/world/npc_variants_compor.py`.

| base | variante 1 | variante 2 | variante 3 |
|---|---|---|---|
| base_m | loiro · pele clara · camisa azul · cáqui (0,95 / 0,97) | preto · pele escura · camisa vinho · cinza (1,05 / 1,06) | ruivo · pele média · camisa verde · jeans (0,98 / 1,02) |
| base_old | cardigã verde · camisa azul · cinza · pele média (0,97 / 1,03) | cardigã vinho · marinho · pele escura (1,02 / 0,97) | cardigã cinza · bege · pele clara (0,94 / 1,00) |
| base_young | preto · morena · jaqueta oliva · camiseta preta (1,03 / 1,00) | loiro · clara · jaqueta bege · calça azul (0,95 / 0,96) | ruivo · escura · jaqueta vermelha · camiseta amarela (1,00 / 1,04) |

Falhas anotadas: barba/sobrancelha do base_m entram como cabelo (mancha loira/laranja no queixo); pele escura do base_m com emenda no rosto;
cardigã do base_old vira camuflado (tricô bege se confunde com pele, 27% 'outro'); ruivo do base_young saturado demais.
