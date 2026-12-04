# Issue 112 · Fachadas HD da Altstadt

Os pares foram capturados no Chromium 159 em 1060 × 680, no modo Leve com WebGL por software (ANGLE/SwiftShader). Para cada prédio, o motor usou a mesma posição de câmera e o mesmo ponto de interação nas duas capturas. No cenário anterior, os dois novos GLBs retornaram 404 com o restante do pacote Objaverse disponível, reproduzindo as fachadas procedurais.

| Prédio | Antes | HD |
| --- | --- | --- |
| Funkhaus | [radio-antes.jpg](radio-antes.jpg) | [radio-hd.jpg](radio-hd.jpg) |
| Gründerzentrum | [gruender-antes.jpg](gruender-antes.jpg) | [gruender-hd.jpg](gruender-hd.jpg) |

O Chromium confirmou a placa visível e a interação `station:radio` na porta do Funkhaus e `mission:pitch` junto à Lena, em ambas as variantes. As caixas dos modelos renderizados mediram 8 × 7 m na base, com 9,30 m e 13,60 m de altura, respectivamente.

O pacote externo é gerado com `node scripts/world/hd_buildings.mjs <pasta>` e fica disponível no servidor local iniciado com `IDIOMAS_WORLD_DIR=<pasta> node server/static.mjs`.

| GLB | Bytes após conversão | Triângulos | SHA-256 |
| --- | ---: | ---: | --- |
| `funkhaus.glb` | 3.783.032 | 2.640 | `fa1324e29fd9fa678b47b2f21877e464991f9c40e7fd1fc08020df2022936f72` |
| `gruenderzentrum.glb` | 447.792 | 815 | `eeb7073c42f47e55061423ce97510f591d6c5bb1747a135515c0f10e0c5ddac4` |
