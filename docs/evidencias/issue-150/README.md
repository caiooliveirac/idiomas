# #150 · Altstadt am Markt

A comparação de desktop a 1280 px e celular emulado a 390 px, nos modos Leve e Alto, fica na [pasta da Alemanha](../issue-122/alemanha/). O código da t4 é a referência `f1c4a56`.

| Etapa | Praça | Estrada |
| --- | --- | --- |
| Primeira montagem, desktop Leve | [Praça](ciclo-1-desktop-leve-praca.jpg) | [Estrada](ciclo-1-desktop-leve-estrada.jpg) |
| Primeira montagem, celular Leve | [Praça](ciclo-1-celular-leve-praca.jpg) | [Estrada](ciclo-1-celular-leve-estrada.jpg) |
| Segunda montagem, desktop Leve | [Praça](ciclo-2-desktop-leve-praca.jpg) | [Estrada](ciclo-2-desktop-leve-estrada.jpg) |
| Versão final, Alto | [Continuação da estrada pelo vale](panorama-desktop-alta-vale.jpg) | [Câmera equivalente antes/depois](../issue-122/alemanha/) |

A revisão instalada fora do repositório está identificada no [manifesto](manifest.json). As duas texturas derivam de *White Plaster Rough 01* de Rob Tuytel. A lindeira parte de uma receita original do projeto. Os arquivos de arte são CC0 1.0. O Basis Universal é software Apache 2.0. [Créditos](../../../public/world/CREDITS.md)

## Reproduzir

Com o Vite em `127.0.0.1:5185` e `server/static.mjs` em `127.0.0.1:3185`, após gerar o pacote no diretório externo indicado em `IDIOMAS_WORLD_DIR`.

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers SHOT_ASSETS=http://127.0.0.1:3185 node scripts/world/shot_150.mjs depois
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers SHOT_ASSETS=http://127.0.0.1:3185 node scripts/world/check_150.mjs
```

O primeiro script usa a fábrica da região com a mesma posição e câmera em cada comparação. Segue o princípio de amostragem por `requestAnimationFrame` de `benchmark_105.py` e acrescenta a sincronização de WebGL por `gl.finish()` e leitura de um pixel. Separa os quadros em regime do quadro que recalcula o mapa PCF. `SHOT_PROFILE`, `SHOT_MODES` e `SHOT_VIEW` limitam a execução. Para repetir a referência, execute no checkout da t4 com os scripts de captura copiados e use a fase `antes`. A fábrica visual nova é importada só na fase posterior.

O segundo script abre a Campanha. O clique e teclado no desktop e o toque e joystick no celular funcionaram na ida e volta. A fala de Lena abriu a missão de pitch. Os dados de estudo ficaram iguais durante o percurso. O ensaio de quadros lentos provocou as duas reduções de qualidade. O conjunto de controles, fala e redução de qualidade usa Vite sem pacote externo. O caso site abre o build de produção com a revisão regional instalada. O caso Artifact abre o HTML final com todas as requisições externas bloqueadas. [Resultados](campanha.json) · [Fallback legado e preferência por idioma](fallback.json)

Nos percursos automatizados a área do canvas foi limitada a 540 × 326 CSS px para reduzir o custo do SwiftShader. As capturas e os números do benchmark da Alemanha usam integralmente as dimensões registradas em `medidas.json`.

[Campanha desktop](campanha-desktop-retorno.jpg) · [Campanha celular](campanha-celular-retorno.jpg) · [Fala de Lena](fala-de-lena.jpg) · [Artifact offline](artifact-offline.jpg) · [Site com o pacote](site-pacote-externo.jpg)

## Órbita diante da Apotheke

O cenário `cameraTelhado` no `check_150.mjs` caminha até o lado norte da fonte e gira a câmera 90° para testar a empena da Apotheke. Com o avatar no mesmo ponto da praça, a câmera passou de um braço de 23,99 m, com o avatar encoberto pelo telhado, para 10,45 m, com o avatar visível. O ensaio usa o Chromium headless com SwiftShader na janela de 1280 × 720. [Antes](camera-telhado-antes.jpg) · [Depois](camera-telhado.jpg) · [Medição](campanha.json)
