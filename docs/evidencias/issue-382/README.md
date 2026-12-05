# #382 · W26 / M1 t2 — evidências de execução

O [laudo consolidado](../issue-366/README.md#t2--casos-08-a-14-issue-382) tem contrato, esperado × observado, comandos exatos, encaminhamentos e limitações. Matriz, JSON, erros da última rodada e capturas na [pasta principal #366](../issue-366/). O diretório desta issue guarda as rodadas e provas negativas, não cópias editadas da matriz.

Base de integração local ao abrir a tarefa: `origin/mission/366 = 3fd245c321296870f893b4069a01f55eb41a9a69` (#379, contém #375). Referência de `origin/main` já presente no checkout: `d8bd326841421d219efaddcd0260ceee29d0369f`. Não mesclamos a main nem acessamos servidor/GitHub. O build de iteração foi `3fd245c-2d32d580d8`; o produto ficou somente leitura. Sem GPU física: Chromium usa SwiftShader, nenhum FPS físico comprovado.

## Ciclos de implementação e crítica

- [Ciclo 1](ciclo-1.log) / [JSON original do runner](ciclo-1.json): 3/9 verdes, 0 pageerrors, 9 erros não esperados. O 08 móvel concluiu visualmente a leitura, mas o doc `l-de/meta/current` ressuscitou. Achado M2 (atraso de `saveCur` e exclusão). 10/13/14 cumpriram as asserções de UI e dados, mas responderam vermelho por recursos opcionais (503 corpus de ditado, 404 manifestos humanos ar/ja). 12 desktop pintou cidade mas falhou no clique de fechar mapa sob carga de software; 12 móvel pintou os dois quadros, voltou ao estudo sem perda e voltou ao mapa com a mesma coordenada inicial, mas registrou 404/503 opcionais não classificados. Mantidas as asserções de dados; os checkpoints passaram a observar a persistência do rascunho antes da conclusão, sem permitir sua presença depois.
- [Ciclo 2 interrompido](ciclo-2-interrompido.log): 08/09/10/11 verdes, inclusive cena textual inteira (11 instruções, não apenas aviso de Missões). O processo da ferramenta foi encerrado ao aproximar 5 min (SIGTERM/143), depois de o desktop confirmar o segundo quadro. Sem relatório final, não conta como rodada verde nem como falha de produto. Refinado controle por teclado (Esc, M, Enter) no desktop, toque no celular e escolha da qualidade Leve pela UI antes de aferir os pixels, sem forçar fallback. Execuções seguintes em processo local desacoplado, com estado de saída e logs.

**Artefatos:** simulação de host com `addInitScript` e banco de fixture separado do fallback local. **Artifact simulado não é o Artifact publicado.** Nenhuma prova de publicação, uso real ou aprendizagem.

- [Ciclo 3](ciclo-3.log) / [JSON](ciclo-3.json): 5/6 verdes, 0 exceções/erros inesperados. 10 testa a produção textual e gravação de rascunho; 11 distingue os eventos do W06 (roleplay_turn) dos 11 drills de leitura na cena. Desktop e celular passaram UI, primeiro quadro, fila e dados e marcador de posição inicial. Só a captura final do desktop deu timeout de 8s após desmontagem do WebGL, que não era falha de persistência. Refinado: aguardar a desmontagem do canvas e compositor pela captura real na tela de estudo, timeout finito de 60s antes da captura padrão; normalizar marcador pelo tamanho da praça (a dimensão do mapa pode mudar por ResizeObserver). Não foi alterado o runner ou seu timeout. A fonte japonesa exige face carregada e limite de espera.

## Rodadas completas (build D-86 c5e4048-ba7e46cb27)

- [Build e bytes dos HTMLs](build-e2e.log).
- [Rodada 1](runner-1.log) · [JSON](rodada-1.json) · [erros](erros-1.log) — 19/19 verdes, exit 0, 573,9s.
- [Rodada 2](runner-2.log) · [JSON](rodada-2.json) · [erros](erros-2.log) — 19/19 verdes, exit 0, 649,0s.
- [Rodada 3](runner-3.log) · [JSON](rodada-3.json) · [erros](erros-3.log) — 19/19 verdes, exit 0, 606,4s.
- [Estados de saída](rodadas.status). 14 casos distintos, 0 pageerrors e 0 erros inesperados nas três rodadas. Matriz/JSON/JPGs finais em #366 e conferidos visualmente.

## Controles negativos

- [Dado ausente](sabotagem-dado.log) · [JSON do runner](sabotagem-dado.json) · [erros](sabotagem-dado-erros.log): exit 1, 0/9 verdes dos 7 casos, todas as falhas por DADO_AUSENTE e não por exceção de script.
- [Capacidades religadas](sabotagem-capacidades.log) · [JSON](sabotagem-capacidades.json) · [erros](sabotagem-capacidades-erros.log): exit 1, 0/2 verdes, asserções de geração/voz indisponíveis detectaram a religação.
- [Sonda de posição pelo teclado](sonda-posicao-teclado.log) · [JSON](sonda-posicao-teclado.json): exit 1, não atingiu deslocamento mínimo em software; não prova retomada.
- [Sonda de posição pelo mapa](sonda-posicao.log) · [JSON](sonda-posicao.json) · [erros](sonda-posicao-erros.log): exit 1, 0/2, 0 erros inesperados. Deslocamentos efetivos -2,285 e -5,49 unidades; perfil/fila preservados, retorno ao spawn. Capturas móveis conferidas [antes](sonda-posicao-movida-390.jpg) e [depois](sonda-posicao-retorno-spawn-390.jpg). Achado M6, não conta como sucesso nem é corrigido em M1. O fluxo positivo 12 continua com comparação da praça inicial; 13 outros casos verdes acima do piso mesmo descontando o 12 para o aceite amplo de localização.
- [Estados das provas negativas e sondas](negativos.status).
- [Reteste positivo do caso 12 após refinar exclusivamente a sonda opt-in](reteste-12.log) · [JSON](reteste-12.json): 2/2, exit 0, 272,1s, sem erros inesperados, mesmo build D-86.
- [Sonda rápida M2](sonda-rascunho-rapido.log): exit 1, 1/2 verdes; móvel reproduziu a ressurreição do documento meta/current, sem erro inesperado de script/console. Desktop não caiu na janela da corrida.

## Check e build finais

[Log completo](check-build-final.log): `npm run check && npm run build`, exit 0 (commit 4836b67, Node v24.23.0/npm 11.21.3). 132/132 arquivos Vitest, 1526 testes verdes, 3 skips preexistentes, 97,06 s. D-86 final `4836b67-1559d7c047`; HTMLs 3.575.563/9.142.689 bytes, mesmo código fonte do build E2E. As provas de navegador mantêm versão `c5e4048-ba7e46cb27`. Inventário regenerado e --check verde; nenhuma mudança em produto, server, scripts/world, roteiros W22/runner, pacote ou CI. W26 continua em andamento para t3/t5 e achados das missões donas.
