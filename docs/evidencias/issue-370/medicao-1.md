# #370 · Peso e tempo do build (#366 / M1)

Execução: 2026-12-05T10:29:00.262Z (UTC); versão do site D-86: `934eac4-938864e75b`.
Duração da execução: 1191.6 s, fim 2026-12-05T10:48:51.844Z.
Máquina: Intel Xeon Processor (Icelake); 2 CPUs disponíveis; 15992 MiB; linux 6.8.0-151-generic x64; Node v24.23.0; Chromium Google Chrome for Testing 159.0.8154.6; Playwright Core 1.65.2. WebGL por software (SwiftShader), não FPS de aparelho físico.
Limites cgroup: cpu.max=250000 100000; memory.max=4294967296 bytes.

Comando (com build previamente gerado):
~~~sh
IDIOMAS_E2E_URL=http://127.0.0.1:42027 CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome npx --yes -p playwright-core -c 'node scripts/pwa/medir.mjs'
~~~

| Arquivo / régua | Bytes |
| --- | ---: |
| dist/index.html | 3575563 |
| dist/artifact.html | 9142689 |
| siteInicial | 4229516 |

## Método e escopo
- 3 pares independentes por modo, viewport e rota. Cada par começa com um perfil Chromium descartável, cache vazio e um card alemão inventado vencido. Segunda visita: sair para about:blank e navegar de novo ao mesmo endereço no mesmo perfil (sem reload, back/forward ou bypass do cache); sem avaliar a revisão. Site com SW ativo e shell conferido pela lista real de entradas; Artifact local, não o publicado, sem SW e sem simular capacidades.
- Entradas diretas #hoje e #jogar; cada uma tem seu próprio par frio/quente, portanto o jogo frio não herda o cache de Hoje. Tempos em ms do navigationStart (performance.now). Hoje: primeira tarefa de revisão visível, estável, habilitada e recebendo eventos (trial click com scroll); clique real na segunda visita abre o card e o botão Virar, depois da medição. Jogo: canvas 3D visível com draw call no framebuffer padrão, pixels não uniformes e rAF subsequente, montagem encerrada e centro do menu recebendo eventos (hit-test). Nenhum tempo é o evento load.
- Rede: janela desde antes da navegação até o marco, instalação do SW (no site) e 1500 ms de silêncio sem requisições de sucesso pendentes. CDP Network.loadingFinished.encodedDataLength dos alvos página e service_worker, incluindo cabeçalhos contabilizados pelo Chromium, não tamanho decodificado do corpo. Respostas entregues pelo SW à página não são somadas de novo; os fetches de rede do próprio worker são contados. HTTP cache pode ter zero bytes; revalidação com bytes conta. Requisições HTTP(S) incluem as entregas lógicas à página e os fetches do worker (dois alvos CDP), falhas e redirects; bytes só de conclusões observáveis. Fetches com HTTP de erro sem loadingFinished após a janela são registrados como sem fim, com bytes parciais CDP à parte (fora do total). Download/atualização do script do SW pelo processo do navegador e bytes de requisições incompletas/redirects sem loadingFinished podem não ser atribuíveis pelo CDP; registros sem início não entram no total. Não é captura de pacotes TLS/TCP.
- Site inicial = soma dos arquivos únicos pré-cacheados no install do SW, não toda a transferência de primeira visita; não inclui sw.js nem packs/fontes/mundo sob demanda. O JSON guarda a lista, as requisições individuais, fontes, erros e contagem sem início.
- Servidor local sem compressão/latência de produção, fontes externas reais, sem throttling, celular emulado (390×844, toque). O Artifact local não contém a meta viewport que o host real acrescenta; o JSON registra o viewport CSS observado. O perfil é frio para o navegador, não para o cache de arquivos do SO.

## Tabelas · mediana / pior (3 rodadas por linha)

| Modo | Perfil | Entrada | Cache | Tela utilizável (ms) | Quadro desenhado/apresentável (ms) | Requisições CDP | Req. com bytes | Bytes transferidos | Página/rede (B) | Worker/rede (B) | HTTP sem fim | Parciais fora (B) | SW Cache Storage (req.) | SW via rede (req.) | Cache HTTP (req.) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Site | desktop | hoje | frio | 3600 / 5949 | — | 36 / 36 | 25 / 25 | 11700242 / 11700242 | 5633873 / 5633873 | 6066369 / 6066369 | 0 / 0 | 0 / 0 | 1 / 1 | 3 / 3 | 7 / 8 |
| Site | desktop | hoje | quente | 2330 / 2391 | — | 11 / 11 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 9 / 9 | 0 / 0 | 1 / 1 |
| Site | desktop | jogar | frio | 41092 / 56456 | 41074 / 56452 | 84 / 100 | 58 / 59 | 14356604 / 14374497 | 6499148 / 6517289 | 7857456 / 8798422 | 4 / 4 | 766 / 766 | 0 / 1 | 17 / 35 | 5 / 6 |
| Site | desktop | jogar | quente | 36628 / 41329 | 36618 / 41323 | 64 / 64 | 4 / 4 | 1022 / 1022 | 574 / 574 | 448 / 448 | 4 / 4 | 542 / 542 | 21 / 23 | 2 / 17 | 35 / 35 |
| Site | celular | hoje | frio | 3235 / 5976 | — | 37 / 37 | 26 / 27 | 11701428 / 11718392 | 5633873 / 5652023 | 6066626 / 6067555 | 0 / 0 | 0 / 0 | 0 / 2 | 3 / 3 | 6 / 8 |
| Site | celular | hoje | quente | 1816 / 2091 | — | 11 / 11 | 1 / 4 | 297 / 215814 | 297 / 215814 | 0 / 0 | 0 / 0 | 0 / 0 | 9 / 9 | 0 / 0 | 1 / 1 |
| Site | celular | jogar | frio | 23132 / 25884 | 23098 / 25876 | 98 / 98 | 57 / 58 | 14358138 / 14374282 | 5560164 / 6517298 | 8797974 / 8798198 | 3 / 3 | 766 / 766 | 0 / 2 | 33 / 34 | 4 / 5 |
| Site | celular | jogar | quente | 18987 / 21514 | 18953 / 21504 | 45 / 62 | 3 / 3 | 798 / 798 | 574 / 574 | 224 / 224 | 3 / 3 | 542 / 542 | 23 / 23 | 16 / 16 | 1 / 35 |
| Artifact local, não o publicado | desktop | hoje | frio | 4184 / 6675 | — | 9 / 9 | 9 / 9 | 11200849 / 11200849 | 11200849 / 11200849 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | desktop | hoje | quente | 2561 / 2567 | — | 8 / 8 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 7 / 7 |
| Artifact local, não o publicado | desktop | jogar | frio | 43562 / 46820 | 43549 / 46815 | 12 / 12 | 10 / 10 | 11125134 / 11125234 | 11125134 / 11125234 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | desktop | jogar | quente | 29871 / 39610 | 29863 / 39580 | 11 / 11 | 3 / 3 | 13377 / 13377 | 13377 / 13377 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 6 / 6 |
| Artifact local, não o publicado | celular | hoje | frio | 3376 / 4213 | — | 9 / 9 | 9 / 9 | 11200849 / 11200849 | 11200849 / 11200849 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | celular | hoje | quente | 1760 / 2145 | — | 8 / 8 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 7 / 7 |
| Artifact local, não o publicado | celular | jogar | frio | 26284 / 29299 | 26243 / 29231 | 12 / 12 | 10 / 10 | 11125134 / 11125134 | 11125134 / 11125134 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | celular | jogar | quente | 24055 / 24282 | 24040 / 24255 | 11 / 11 | 3 / 3 | 13377 / 13377 | 13377 / 13377 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 6 / 6 |

Valores individuais e diagnóstico: [medicao-1.json](medicao-1.json).

<!-- fim da saída automática de medir.mjs -->
