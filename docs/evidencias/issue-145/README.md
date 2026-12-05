# Issue 145 · Chão e entorno HD da Campanha

O antes é o commit `07dfd80`. Os pares usam o mesmo ponto de vista e os mesmos arquivos do pacote anterior. A câmera do limite norte foi apontada para além dos lotes para enquadrar os telhados e campanários. O ambiente de teste reconstruído inclui as fachadas Objaverse e os 14 objetos Poly Haven usados pelas duas cidades, com os humanos do kit como fallback do pacote externo.

| Cidade e vista | Antes | Depois |
| --- | --- | --- |
| Altstadt, praça | [Captura](altstadt-antes-praca.jpg) | [Captura](altstadt-depois-praca.jpg) |
| Altstadt, rua leste | [Captura](altstadt-antes-rua.jpg) | [Captura](altstadt-depois-rua.jpg) |
| Altstadt, limite norte | [Captura](altstadt-antes-limite.jpg) | [Captura](altstadt-depois-limite.jpg) |
| Plaza Mayor, praça | [Captura](plaza-mayor-antes-praca.jpg) | [Captura](plaza-mayor-depois-praca.jpg) |
| Plaza Mayor, rua leste | [Captura](plaza-mayor-antes-rua.jpg) | [Captura](plaza-mayor-depois-rua.jpg) |
| Plaza Mayor, limite norte | [Captura](plaza-mayor-antes-limite.jpg) | [Captura](plaza-mayor-depois-limite.jpg) |

## Medidas

O pacote local passou de **76,07 MB para 88,74 MB**, um acréscimo de **12,67 MB** em 12 JPEGs. O entorno e os detalhes são agrupados em malhas geradas pelo motor e reutilizam as árvores do kit.

| Chamadas de desenho por quadro | Praça | Rua leste | Limite norte |
| --- | ---: | ---: | ---: |
| Altstadt | 482 → 490 | 355 → 386 | 248 → 398 |
| Plaza Mayor | 449 → 461 | 300 → 303 | 241 → 341 |

## Como reproduzir

1. Gere os mapas com `node scripts/world/hd_ground.mjs <IDIOMAS_WORLD_DIR>` sobre a pasta que já contém o pacote HD. O gerador usa ImageMagick (`convert`, ou `HD_GROUND_CONVERT=magick` no ImageMagick 7) e confere o download antes de registrar os JPEGs no manifest.
2. Inicie duas instâncias Vite dev em portas diferentes. Use `npm run dev -- --host 127.0.0.1 --port 5145` na revisão anterior e a porta `5146` nesta revisão.
3. Execute `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers python3 docs/evidencias/issue-145/captura.py <IDIOMAS_WORLD_DIR>` com Playwright disponível. `--city` e `--only` permitem medir um caso por vez, e `--fallbacks-only` repete as verificações sem capturar.

O protocolo usa Chromium 159 a 1060 × 640, WebGL por software (ANGLE/SwiftShader), qualidade Alta, sombra PCF e sobreposição. O pós-processamento fica desativado nas duas revisões para comparar o desenho da cena. As chamadas incluem o mapa de sombras. A posição do sol varia entre versões e muda quais malhas existentes entram nesse passe. As capturas avançam o laço um quadro por vez, sem medição de FPS.

Além das capturas, o roteiro confere os mapas de 2048 px, o desnível entre rua e calçada e as áreas amostradas de cada zona. Em cada cidade, os 1.296 raios horizontais amostrados no centro, nas bordas e nos cantos foram bloqueados pelo entorno. Um raio vertical no canteiro norte atingiu a copa a 6,38 m. Os casos de fallback incluem a troca Alta/Leve, celular emulado, kit embutido simulado, pacote ausente e erro no normal do asfalto.

Os tamanhos e os SHA-256 de todos os mapas estão no [relatório de medição](medidas.json). Autoria, licença e catálogo do Poly Haven estão nos [créditos do mundo](../../../public/world/CREDITS.md).

## Revalidação da integração do PR #158

A comparação inicial acima foi preservada. Veja as [novas capturas e medidas após conciliar a main](pos-merge/README.md), com um pacote de teste que contém somente os mapas de chão e usa os fallbacks do kit para os demais modelos. O teste do manifest confirma a convivência dos mapas com GLBs e máscaras de figurantes.

## Revalidação após a atualização mais recente da main

A [rodada de 05/12, base `0b79fa1`](main-atual/README.md) registra os seis novos pares, o Alto com pós-processamento, orçamento e fallbacks. A integração mantém as mudanças recentes de câmera e renderização da main sem ampliar a camada de chão/horizonte HD ao celular.
