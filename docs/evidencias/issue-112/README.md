# Issue 112 · Fachadas HD da Altstadt

As capturas foram feitas no Chromium 159, a 1060 × 680 no modo Leve, com WebGL por software (ANGLE/SwiftShader). Cada par usa a mesma câmera e o mesmo ponto de interação. Na variante procedural, o GLB do prédio retorna 404 enquanto o restante do pacote continua disponível.

| Prédio | Procedural | HD |
| --- | --- | --- |
| Funkhaus | [radio-antes.jpg](radio-antes.jpg) | [radio-hd.jpg](radio-hd.jpg) |
| Gründerzentrum | [gruender-antes.jpg](gruender-antes.jpg) | [gruender-hd.jpg](gruender-hd.jpg) |

O Funkhaus em HD mostra exclusivamente o bloco de três pavimentos, com a escada e a marquise da entrada. A placa e a interação `station:radio` na porta continuam disponíveis nas duas variantes. No Gründerzentrum, a placa continua visível e a interação `mission:pitch` ocorre junto à Lena. Os modelos renderizados têm 8 × 7 m na base, com 9,30 m de altura no Funkhaus e 13,60 m no Gründerzentrum.

O pacote externo é gerado com `node scripts/world/hd_buildings.mjs <pasta>` e servido com `IDIOMAS_WORLD_DIR=<pasta> node server/static.mjs`. A URL do Funkhaus foi atualizada para que um pacote com o GLB anterior gere e sirva o recorte.

| GLB | Bytes após conversão | Triângulos na cena | SHA-256 |
| --- | ---: | ---: | --- |
| `funkhaus-recortado.glb` | 3.763.648 | 1.414 | `156bc47d065c12db828f48ef88c638b19ee326a5ea9f33aa072c035376997171` |
| `gruenderzentrum.glb` | 447.792 | 815 | `eeb7073c42f47e55061423ce97510f591d6c5bb1747a135515c0f10e0c5ddac4` |
