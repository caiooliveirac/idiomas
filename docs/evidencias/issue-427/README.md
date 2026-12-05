# #427 / #424 t3 — A encomenda das mirabelas

Evidências de jogo real do Mundo (beta), partindo de saves locais limpos com o caderno alemão ativo, em Chromium headless/WebGL SwiftShader. Não foi preciso abrir Aventura. Sem API/IA/servidor de produção. As capturas são JPGs da página nas dimensões de teste; em software, o script congela temporariamente o quadro real do canvas para obter a captura do compositor, preservando câmera, UI, avatar e estado.

## Jornadas

| Perfil | Ida | Ato francês | Volta | Evidência |
|---|---|---|---|---|
| Celular A1, 390×844 | Estrada | Odile, cinco degraus de ajuda e tradução | Atlas | [JSON](celular-jornada.json) |
| Desktop B1, 1280×800 | Trem (inclui reload no vagão) | Etiqueta antiga → quiosque → armário de Marcel, resposta independente | Estrada | [JSON](desktop-jornada.json) |
| Celular A1, 390×844, complementar | Atlas | Odile, cinco degraus e tradução | Trem (reload no vagão) | [JSON](atlas-jornada.json) |

Assim, os três meios foram jogados nos dois sentidos. Na jornada complementar, a primeira execução fez as capturas até o fecho e a recarga em Freiburg, mas o ambiente encerrou a sessão (143) durante a nova visita, antes do JSON. A repetição com `SHOTS=0` repetiu toda a rota, a nova visita e os asserts, com saída 0. [Log de capturas](atlas-capturas.txt) · [log da repetição](atlas-asserts.txt).

As jornadas checam o Run e a bolsa antes/depois de cada transporte (não avançam a história), a localização na recarga, o fecho sem duplicação nem perda dos itens, o favor de Odile na segunda visita, eventos de fala separados por língua e a inexistência de um Run do relógio no save limpo. O contrato puro simula ainda todas as nove combinações de ida/volta e interrupções entre gravações.

## Sequência de capturas

[Sequência móvel (9 quadros)](sequencia-celular.jpg) · [sequência desktop (9 quadros)](sequencia-desktop.jpg). Cada quadro vem da captura individual, na ordem do trajeto.

| Momento | Celular | Desktop |
|---|---|---|
| Gancho discreto em Freiburg | [praça](celular-01-gancho.jpg) · [banca](celular-01-banca.jpg) | [praça](desktop-01-gancho.jpg) · [banca](desktop-01-banca.jpg) |
| Caixote na bolsa | [celular](celular-02-caixote-na-bolsa.jpg) · [motivo da ida no atlas](celular-02-motivo-atlas.jpg) | [desktop](desktop-02-caixote-na-bolsa.jpg) |
| Fronteira | [ida a pé](celular-03-ida-pe-fronteira.jpg) · [chegada a pé](celular-03-ida-pe-chegada.jpg) | [volta a pé](desktop-06-volta-pe-fronteira.jpg) · [chegada a Freiburg](desktop-06-volta-pe-chegada.jpg) |
| Trem | — | [vagão](desktop-03-trem.jpg) · [gare](desktop-03-chegada-gare.jpg) |
| Entrega e pistas | [Odile](celular-05-odile.jpg) · [ajuda 5/5](celular-05-ajuda-5.jpg) · [recebe o pote](celular-05-entrega-pot-de-mirabelles.jpg) | [contratempo](desktop-04-contratempo.jpg) · [Marcel](desktop-05-marcel.jpg) · [B1](desktop-05-desafio-b1.jpg) · [recebe o pote](desktop-05-entrega-pot-de-mirabelles.jpg) |
| Volta motivada pelo atlas | [motivo](celular-06-volta-atlas-atlas.jpg) · [Freiburg](celular-06-volta-atlas.jpg) | — |
| Fecho em Freiburg | [celular](celular-07-fecho-freiburg.jpg) | [desktop](desktop-07-fecho-freiburg.jpg) |
| Nova visita, favor lembrado | [chegada pelo atlas](celular-08-chegada-atlas.jpg) · [Odile](celular-08-odile-lembra.jpg) | [chegada pelo atlas](desktop-08-chegada-atlas.jpg) · [Odile](desktop-08-odile-lembra.jpg) |

**Trajeto complementar:** [motivo no atlas](atlas-03-chegada-atlas-atlas.jpg) → [chegada com a encomenda](atlas-03-chegada-atlas.jpg) → [entrega](atlas-05-entrega-pot-de-mirabelles.jpg) → [trem na volta](atlas-06-trem.jpg) → [chegada em Freiburg](atlas-06-chegada-haltestelle.jpg) → [fecho](atlas-07-fecho-freiburg.jpg).

## Reproduzir

```sh
npm run dev -- --host 127.0.0.1 --port 5427
# Em outro terminal, Playwright Core e Chromium instalados localmente:
NODE_PATH=/tmp/427-playwright/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers \
  PROFILE=celular node scripts/world/travessia-424-e2e.mjs http://127.0.0.1:5427 docs/evidencias/issue-427
# Repetir com PROFILE=desktop; PROFILE=atlas cobre a ida pelo atlas e a volta de trem.
# SHOTS=0 executa os mesmos asserts, sem as capturas.
```

## Verificação

- Testes focados das bases #317/#385 e do atlas: 75 verdes; travessia e #391: 126 verdes; compatibilidade com a #426: 175 testes focados verdes e 23 testes de contrato da nova travessia verdes.
- `npm run check && npm run build`: **verde**, 176 arquivos, 2.236 testes aprovados e 3 ignorados. [Log e tamanhos do build](check-build.txt), incluindo o ajuste de limite de tempo da suíte geométrica de portas (nenhuma asserção removida).

## Correção da revisão (4811129444)

A escolha de frase pronta de Lucie (`re-lucie`) no Mundo agora gera `roleplay_turn` em francês com `modality: 'read'`, não `'speak'` (D-99). A classificação da escuta permanece `listen`, e o enredo, o Run, a custódia e as outras evidências não mudam. Dois testes novos em `bridge.test.ts` falharam antes da correção (recebiam `speak` em ambas as variantes) e passaram depois: escolha independente/assistida, idioma, ajuda, recarga e repetição sem duplicação, com escuta de Nadia como controle.

- `npx vitest run src/lib/world/story/bridge.test.ts src/lib/world/story/relogio-esquecido.test.ts src/lib/world/story/travessia-saint-claire.test.ts src/lib/world/travel` — **47/47 verdes**, 4 arquivos.
- Nova verificação `npm run check && npm run build` — **verde**, 176 arquivos, 2.238 testes aprovados e 3 ignorados. Site 4.947.550 bytes; Artifact local 10.514.675 bytes. [Log da revisão](revisao-check-build.txt).
- Sem alterações visuais ou nova medição de FPS. As capturas acima são da entrega original.

## Correção da revisão (4811168213)

A rotina dos moradores da história do relógio (#317) agora usa a hora simulada de Moradores, que já chegava à ponte como `questNow`. Presença dos corpos, campainhas, ações do palco, pistas e murmúrios consultam a mesma hora. Ao executar uma ação, o motor relê a hora simulada e recusa um diálogo no lugar antigo; a procedência registra o lugar da rotina atual e conserva a data real.

Três regressões em `bridge.test.ts` reproduziram a indisponibilidade de Sommer no almoço da feira, Brandt no mercado e Nadia no café. Após a correção, verificam projeção, dicas, campainha, ação efetiva no lugar simulado, recusa do alvo antigo e ausência de duplicação. Testam também que a porta da feira e o segredo de Natal permanecem no calendário real da #317.

- `npx vitest run src/lib/world/story/bridge.test.ts src/lib/world/story/relogio-esquecido.test.ts src/lib/world/story/travessia-saint-claire.test.ts src/lib/world/travel src/lib/world/presence.test.ts src/views/worldConnected/townsfolkTap.test.ts` — **64/64 verdes**, 6 arquivos.
- `npm run check && npm run build` — **verde**, 176 arquivos, 2.241 testes aprovados, 3 ignorados. Site 4.947.581 bytes; Artifact local 10.514.706 bytes. [Log da revisão do relógio do jogo](revisao-relogio-jogo-check-build.txt).
- Nenhum enredo, grafo, item, caminho de save ou checkpoint mudou; as jornadas documentadas continuam válidas. Nesta rodada a regressão foi verificada por testes de contrato, sem novo playtest ou medição de FPS.

## Reconciliação com `mission/424` (PR #434, base `1634c315`)

O merge em andamento tinha 21 arquivos em conflito porque a base integrou a #426 por squash. A comparação da sua árvore com a entrega t2 já presente em `161a6257` revelou somente o delta das duas rodadas de revisão. O merge conserva todos os contratos da #427, inclusive o relógio simulado, a modalidade da evidência, a custódia idempotente, o atlas e as capturas anteriores. Integra as correções da #426:

- Sommer e Brandt não aparecem em duplicidade na Münsterplatz; continuam elegíveis nos demais lugares. Os seis novos testes de presença da #426 foram preservados.
- A suspensão/releitura de memória dos moradores no Diário permanece pelo guard já mais abrangente da #427, inclusive durante a atualização do palco ao fechar.
- As marcas de assistência e erros do painel são indexadas por quest/aresta. Ao retomar a encomenda, combinam-se as marcas locais com as persistidas no Run pelo máximo de tentativas, sem somar duas vezes a mesma falha, e a história do relógio mantém as marcas durante o painel. A tradução direta também usa a contagem acumulada.

**Verificação desta rodada:**

- [105/105 testes focados verdes](merge-focados.txt), 10 arquivos: ponte, relógio, travessia, trem, presença, portas, regiões, toque de moradores e missões francesas.
- `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers SHOT_ORIGIN=http://127.0.0.1:5427 node docs/evidencias/issue-426/revisao.mjs`: os quatro cenários de revisão passaram sem erro JS; memória/nome/favor/presente e Bolsa preservados após Diário, glosa e transcrição conservadas, 3 tentativas no canhoto e 2 na tradução direta, com controle independente. [Log](merge-regressao-426.txt).
- `NODE_PATH=/usr/lib/node_modules/playwright/node_modules PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers PROFILE=celular SHOTS=0 node scripts/world/travessia-424-e2e.mjs http://127.0.0.1:5427 /work/saida/427-merge-travessia`: **verde**, A1 móvel 390×844, ida a pé e volta via atlas, recargas na estrada e em cada etapa, cinco ajudas, favor lembrado na segunda visita, três operações únicas de custódia e evidências por língua. [Log](merge-e2e-427.txt) · [JSON](merge-celular-jornada.json). 373 renders em 6,006 s no Leve (62,10/s em amostra parada, SwiftShader, sem GPU física).
- `npm run check && npm run build`: **verde**, 176 arquivos, **2.247 testes aprovados, 3 ignorados, 0 falhas**. Tipagem e lint aprovados. Site 4.947.842 bytes; Artifact 10.514.967 bytes, abaixo de 16 MB, gerado apenas localmente. [Log](merge-check-build.txt).

Não foram refeitas as capturas anteriores nem as outras duas jornadas de transporte: estas continuam documentadas acima. A base `1634c315` ainda não inclui o elenco da #425; o ensaio móvel usa os pontos físicos da quest. Não houve publicação.

## Limites

A #425 não estava disponível nas refs remotas até a última verificação (`git fetch origin`). Os três ensaios usam os pontos físicos da quest; o desktop foi gravado antes da reconciliação com a #426, as duas provas móveis na árvore final de código. A banca de Odile e o armário de Marcel são pontos físicos do palco, não fichas/npcs substitutos; usam as referências estáveis `sc-odile`, `sc-marcel`, a consulta canônica de presença/rotina quando o elenco existir e a memória por idioma. O contrato cobre Odile presente/ausente e a recuperação com uma fixture de rotina. A última revisão #424 deve jogar também os corpos efetivos do elenco francês integrado.

Os JSONs registram draw calls e triângulos. Na jornada móvel final, sempre no Leve, os checkpoints em Saint-Claire usam 35–50 draw calls e 26.632–39.176 triângulos; Freiburg, 64–78 calls e 55.529–63.098 triângulos. Amostra parada ao fim, 6,005 s: delta de `renderer.info.render.frame` = 375, média de 62,45 renders/s, intervalo p50 16 ms / p95 23 ms. No perfil complementar, amostra parada de 6,002 s: 284 renders, 47,32 renders/s. A prova desktop foi realizada antes da base final da #426 e da atualização do medidor: começou em Alta e passou a Leve, inclui cadência de `requestAnimationFrame`, que **não** equivale aos quadros visíveis do renderizador. Há períodos de navegação bem mais lentos no compositor software. O ambiente não tem GPU física; nenhum número constitui certificação de FPS de aparelho real.
