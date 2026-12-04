# Issue #134 · Motor de regiões da W22

A Campanha abre a Altstadt no «Mundo (beta)» do caderno alemão. A saída oeste leva à Landstraße, uma estrada de teste do mesmo idioma. O retorno a pé pousa do lado de fora do gatilho. A versão francesa e o mapa-múndi pertencem à próxima fatia de conteúdo.

| Percurso | Desktop 1280 × 720 | Celular 390 × 760 |
| --- | --- | --- |
| Caminhada após clique ou toque | [Captura](../issue-122/motor/desktop-andando.jpg) | [Captura](../issue-122/motor/celular-andando.jpg) |
| Aproximação do portal da estrada | [Captura](../issue-122/motor/desktop-portal.jpg) | [Captura](../issue-122/motor/celular-portal.jpg) |
| Chegada à Landstraße | [Captura](../issue-122/motor/desktop-chegada.jpg) | [Captura](../issue-122/motor/celular-chegada.jpg) |

## Reprodução

1. Rode `npm run check && npm run build`.
2. Inicie `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort`.
3. Rode `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node scripts/world/shot_134.mjs` com Playwright em `/usr/lib/node_modules/playwright`. Se necessário, indique outro caminho em `PLAYWRIGHT_ROOT`.

O roteiro abre a Campanha, confirma o modo 2.5D legado sem requisições do kit e liga o beta pelo seletor. Envia clique ou toque ao chão projetado pela câmera e testa teclado e órbita no desktop e joystick no celular. Aciona a caminhada até as saídas, verifica os pontos de chegada e abre Cards pela lista de estudo. Também bloqueia WebGL para percorrer a cadeia de fallback, tenta reabrir o beta e troca o caderno. A última rodada serve o HTML do Artifact com os outros pedidos de rede bloqueados e atravessa a estrada nos dois sentidos. [Roteiro Chromium](../../../scripts/world/shot_134.mjs)

Os contadores são do `renderer.info` no primeiro quadro de cada chegada. Eles medem geometrias e texturas residentes no renderizador, sem estimar bytes de VRAM ou heap total. O teste unitário também observa `dispose` de material, geometria e textura compartilhados por duas malhas. As capturas foram feitas com Chromium/ANGLE e SwiftShader, em WebGL por software. [Medições](medidas.json) · [Peso do Artifact](../issue-122/peso.md)

| Chegadas no desktop | Amostras | Geometrias | Texturas | Chamadas de desenho | Triângulos |
| --- | ---: | ---: | ---: | ---: | ---: |
| Landstraße | 5 | 23 | 18 | 24 | 10.444 |
| Altstadt pelo portal de retorno | 5 | 52 | 80 | 105 | 33.848 |

Os números se repetiram nas cinco amostras de cada chegada. No celular emulado, a ida e volta registraram 23 geometrias e 18 texturas na Landstraße e 51 geometrias e 79 texturas na Altstadt. A cena provisória da Altstadt chegou a 105 chamadas de desenho no retorno, acima do teto de 80 do modo Leve. A redução de chamadas e a medição em aparelho físico ficam nas partes seguintes.
