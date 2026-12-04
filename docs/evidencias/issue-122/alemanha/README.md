# Altstadt am Markt · antes e depois

A referência é o Mundo (beta) da t4 em `f1c4a56`. As fotos de cada comparação têm a mesma câmera e resolução. As visões abertas do [vale](../../issue-150/panorama-desktop-alta-vale.jpg) e da [fileira de enxaimel](../../issue-150/panorama-desktop-alta-fachadas.jpg) complementam a comparação.

| Vista | Desktop antes | Desktop depois | Celular antes | Celular depois |
| --- | --- | --- | --- | --- |
| Praça no Leve | [1280](antes-desktop-leve-praca.jpg) | [1280](depois-desktop-leve-praca.jpg) | [390](antes-celular-leve-praca.jpg) | [390](depois-celular-leve-praca.jpg) |
| Praça no Alto | [1280](antes-desktop-alta-praca.jpg) | [1280](depois-desktop-alta-praca.jpg) | [390](antes-celular-alta-praca.jpg) | [390](depois-celular-alta-praca.jpg) |
| Estrada no Leve | [1280](antes-desktop-leve-estrada.jpg) | [1280](depois-desktop-leve-estrada.jpg) | [390](antes-celular-leve-estrada.jpg) | [390](depois-celular-leve-estrada.jpg) |
| Estrada no Alto | [1280](antes-desktop-alta-estrada.jpg) | [1280](depois-desktop-alta-estrada.jpg) | [390](antes-celular-alta-estrada.jpg) | [390](depois-celular-alta-estrada.jpg) |

O Leve ficou abaixo de 80 chamadas e 60 mil triângulos nas duas vistas em ambas as larguras. O Alto ficou abaixo de 140 chamadas e 150 mil triângulos, incluindo o quadro de renovação do PCF. Na praça Leve, foram 230 → 69 chamadas no desktop e 132 → 50 no celular. A carga de software cresceu com a geometria e a iluminação da cena final. O Chromium/SwiftShader mediu 2,44 → 1,00 fps no desktop e 7,00 → 1,72 fps no celular emulado na praça Leve. A meta de FPS em Android médio fica pendente de teste em aparelho físico. [Pesos, FPS, tempos de quadro e todos os contadores](medidas.json)

Os passos de reprodução, os ciclos de crítica, o manifesto de arte e os ensaios pela Campanha ficam nas [evidências da #150](../../issue-150/).

O site usa 1.414.210 bytes de ativos no Leve e 1.718.816 no Alto com o pacote instalado, incluindo o manifesto, o kit e os transcoders baixados. O HTML do Artifact ficou em **7.928.659 bytes**. A Altstadt nele referencia 809.932 bytes do kit existente e usa receitas locais. O build mantém os transcoders externos.
