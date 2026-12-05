# W26 · Laudo inicial do portão de qualidade do estudo (#366 / #369)

**Data:** 05/12/2026 · M1, t1. Base local `origin/main`: `e6aecee6b0f7e8eef392960203b8a980a185e4c1` (W25 / D-102). Branch de trabalho baseada em `mission/366`.

**Build aferido (D-86):** `e5401f7-96b33e298a` (`<meta name="idiomas-build" content="e5401f7-96b33e298a">`); commit de implementação `e5401f7215972ab2fec3aa89455d2bd117536ac7`, checkout limpo ao compilar. Build B `b2e2e00-96b33e298a` é a troca **simulada de versão** do mesmo shell/worker, suficiente para exercitar o protocolo de atualização. Não é publicação. Navegador: Chromium `159.0.8154.6`, desktop 1280×900 e celular 390×844 (`isMobile: true`, `hasTouch: true`, DPR 1; toque no alvo e no seletor de idiomas). Linux, WebGL por software SwiftShader, sem GPU física.

## Reprodução (site local)

Terminal no checkout, dependências do projeto já instaladas. Servidor exclusivamente local, sem credenciais, Postgres ou provedores de voz pagos:

```sh
npm run build
PORT=3160 node server/static.mjs &
STATIC_PID=$!
trap 'kill "$STATIC_PID" 2>/dev/null || true' EXIT
# Espere o servidor anunciar http://127.0.0.1:3160.
CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
PORTAO_EVIDENCIAS=docs/evidencias/issue-366 \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'
```

Alternativas:
- O comando interno pode ser `npm run e2e:portao`. Não instalar Playwright no projeto.
- Com a porta 3160 ocupada, iniciar `PORT=0 node server/static.mjs` e passar `IDIOMAS_E2E_URL=http://127.0.0.1:<porta anunciada>` ao runner; ele cria seu próprio proxy em porta livre **por caso/perfil**. Não usar servidor de produção.
- `PORTAO_CASOS=01,02` ou ids completos separados por vírgula; um filtro desconhecido reprova, não produz um verde vazio. `PORTAO_EVIDENCIAS` liga JSON, matriz Markdown, log e JPGs. Use diretório diferente para experimentos/sabotagem para não sobrescrever este laudo.
- Para comparar dois builds reais locais, `IDIOMAS_BUILD_A_DIR` e `IDIOMAS_BUILD_B_DIR` (como #151); nesta t1 foi usado B simulado.

Extensão por t2 e M2–M7: adicionar arquivo `scripts/pwa/portao/casos/<id>.mjs` com `export default { id, titulo, perfis, async run(ctx) }` (contrato no topo de [lib.mjs](../../../scripts/pwa/portao/lib.mjs)). A biblioteca exporta a matriz de/ja/ar × desktop/celular; `ctx.seed` instala fixtures uma única vez, `ctx.profileData` lê documentos/eventos reais do storage, `ctx.expectData` espera a persistência sem repetir ações, `ctx.setNetwork` corta/restaura a rede, `ctx.backend` usa `memStore` e `runSync` reais, `ctx.shot` e `ctx.note` registram evidências. Um caso não precisa depender do anterior. O caso 02 repete a importação real do 01 em seu próprio perfil, e 05 repete o percurso offline do 04. Nenhum backend real recebe o token fictício.

Para as capacidades a simular em t2: preparar `ctx.context.addInitScript` antes de `ctx.open('/artifact.html#aba')`; declarar o modo simulado e verificar o armazenamento do adaptador. A meta do SW é removida de `artifact.html` por desenho; a biblioteca usa o Build A servido e confere D-86 no rodapé. **Simular capacidades no Chromium não é testar o Artifact real.** Não foi publicado nem acessado o host real.

## Esperado × observado (rodadas finais)

| Caso | Esperado na tela e no perfil | Observado |
|---|---|---|
| 01 · importar/alvo/card (de, desktop/celular) | Importar texto sem IA, marcar Lampe, concluir e mostrar card com título/fonte e frase; `l-de/meta/current`, texto concluído, card e eventos. | 1 alvo marcado, “Leitura salva”, 1 card na fila. Card real `Lampe`, `word=lampe`, `source=Caderno fictício: manhã`, `front=Die **Lampe** steht am Fenster.`; eventos `mark_word`, `read_done` e `card_add` vinculados aos dados, além de encontro. |
| 02 · revisar/recarregar (de, desktop/celular) | Importar de novo, virar, nota Bom (3); evento e novo due coerentes, recarga preserva contagem sem duplicar. | Fila 1 → 0, “Pronto.”, “hoje 1”; após recarga card inteiro, todos os eventos e contagens iguais; 1 review, 1 card novo revisado, `rv.after.due` igual ao due persistido. |
| 03 · troca (de → ja → ar → de, ambas larguras) | Cadernos não misturados, alemão recuperável, RTL real no card ar. | Filas 2 → 1 → 1 → 2; ja/ar têm uma fixture própria para provar conteúdo correto, não só ausência de alemão; baralho e chaves/conteúdo isolados, `global.current` persistido a cada troca, `dir=rtl` na frase árabe. Dois cards alemães intactos ao voltar. |
| 04 · offline (de, desktop) | SW controla, pacote ativo cacheado, rede cortada, reload pelo SW, revisão local. | Shell vindo do SW com `navigator.onLine=false`, 2 notas Bom, fila 0 e Pronto; 2 eventos persistidos, novos agendamentos, dias (2 revisões), `sync/state.dirty` com cards/eventos; 0 revisão/rodada nova no backend durante corte. |
| 05 · retomada (de, desktop) | Revisar offline, rede volta com 503, fila continua; recuperar backend, enviar sem duplicar, API fora do cache. | UI acusa 503 simulado, fila mantida; após retomar, “Nada esperando envio.” e `dirty={}`; 2 eventos idênticos no memStore, ids únicos (0 duplicados), cards/due e contagem diária no backend, nenhum reenvio de reviews no segundo sync, Cache Storage não vazio e sem `/api` ou `/mcp`. |
| 06 · atualização (de, desktop) | Resposta já aberta antes de liberar B, aviso adia após toque, continua à vista, não recarrega entre cards; finalizar e persistir as duas respostas, rodapé muda. | Esperou com resposta visível por 2 s e durante a próxima revisão; recarga real para B, meta e rodapé D-86 B, fila 0/hoje 2, 2 notas/eventos únicos persistidos, novos agendamentos, somente shell B. |
| 07 · o próprio portão (de, desktop, filho de desktop/celular) | Controle positivo, depois retirar o card persistido após confirmar UI e fazer o mesmo caso 01 reprovar. | Controle positivo passou. Filho saiu 1, 0/2 execuções verdes, as duas falharam com `DADO_AUSENTE: card de Lampe em l-de`, sem exceções inesperadas; pai validou JSON/saída e ficou verde. |

Asserções não são capturas nem HTTP isolados. A captura é evidência auxiliar. `readProfile` não deduplica os eventos, não soma fila pendente a chunks persistidos, e o teste de recarga exige fila de eventos vazia. Cada execução usa um contexto Chromium e proxy local novos.

## Matriz, repetibilidade e saída

Três rodadas **seguidas** do comando de reprodução (servidor 3160, mesmo build; cada rodada recria browser, contextos, proxy e dados). A duração do runner inclui execução e fechamento do Chromium — não é benchmark de primeira tarefa (t3).

| Rodada | Casos | Execuções verdes | Pageerror inesperado | Erros inesperados (total) | Erros esperados | Duração runner | Tempo comando npx | Saída |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 7 | 10/10 | 0 | 0 | 15 | 233.9 s | 235 s | 0 |
| 2 | 7 | 10/10 | 0 | 0 | 15 | 240.3 s | 242 s | 0 |
| 3 | 7 | 10/10 | 0 | 0 | 15 | 227.6 s | 230 s | 0 |

[Resultado JSON (rodada 3)](resultado.json) · [Matriz](matriz.md) · [Erros](erros.log) · [logs brutos das 3 rodadas e iterações](../issue-369/README.md).

Saída da terceira rodada (linhas de resultado do runner pai; ver log integral para ids, eventos e stacks):

```text
VERDE 01-importar-alvo-card [de/desktop/site-sem-ia] (14.4s)
VERDE 01-importar-alvo-card [de/celular/site-sem-ia] (9.3s)
VERDE 02-revisar-recarregar [de/desktop/site-sem-ia] (17.2s)
VERDE 02-revisar-recarregar [de/celular/site-sem-ia] (16.5s)
VERDE 03-troca-idioma-sem-vazamento [de/desktop/site-sem-ia] (17.0s)
VERDE 03-troca-idioma-sem-vazamento [de/celular/site-sem-ia] (12.2s)
VERDE 04-offline [de/desktop/site-offline] (25.2s)
VERDE 05-retomada-de-rede [de/desktop/site-offline-retomada] (27.0s)
VERDE 06-atualizacao-com-resposta-em-curso [de/desktop/site-atualizacao] (21.3s)
VERDE 07-autoteste-do-portao [de/desktop/site-autoteste] (65.8s)
OK: 10/10 execuções verdes · 7 casos · 0 exceções de página não esperadas · 0 erros não esperados · 227.6s
```

**Erros esperados registrados, não descartados:** contexto sem Postgres: 503 **somente** na consulta opcional `/api/corpus/word?lang=de&w=Lampe`; corte deliberado: `ERR_INTERNET_DISCONNECTED` só em `/api/sync` e `/api/tts/status`, e erro de carregamento de fonte Google woff2 só enquanto offline (a retenção completa de fontes pertence à W22); 503 exatamente em `/api/sync` enquanto backend fictício desligado. Toda outra falha de console/proxy e **qualquer pageerror** reprovam. A UI e a persistência não deixaram de ser exigidas após adicionar essas exceções.

### Prova negativa (autoteste 07)

Para repetir isoladamente, com o mesmo servidor aberto:

```sh
CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
PORTAO_CASOS=01-importar-alvo-card PORTAO_SABOTAR=sem-card \
PORTAO_EVIDENCIAS=/tmp/portao-sabotado \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'
echo "$?"  # esperado: 1
```

O próprio caso 07 executa esse runner num processo filho (diretório temporário), em desktop e celular. A intervenção é só no `localStorage` do perfil descartável, depois da prova visual, antes da **mesma** asserção de persistência. Não altera a app nem a asserção para sabotar. Abaixo, saída real do filho na rodada 3 (stdout e stderr capturados pelo pai):

```text
Autoteste (runner filho, código de saída 1):
Portão E2E — Build A e5401f7-96b33e298a · B b2e2e00-96b33e298a (simulado)
→ 01-importar-alvo-card [de/desktop/site-sem-ia]
  Tela: alvo marcado, leitura salva (1 card novo) e frase/fonte no card.
  SABOTAGEM: removido id:local/l-de/cards/cmxa2fd700 após confirmação da tela.
VERMELHO 01-importar-alvo-card [de/desktop/site-sem-ia] (28.4s)
→ 01-importar-alvo-card [de/celular/site-sem-ia]
  Tela: alvo marcado, leitura salva (1 card novo) e frase/fonte no card.
  SABOTAGEM: removido id:local/l-de/cards/cmxa2fv4i0 após confirmação da tela.
VERMELHO 01-importar-alvo-card [de/celular/site-sem-ia] (21.5s)
FALHA: 0/2 execuções verdes · 1 casos · 0 exceções de página não esperadas · 0 erros não esperados · 52.0s
AssertionError [ERR_ASSERTION]: DADO_AUSENTE: card de Lampe em l-de
    at assertImported (file:///work/repo/scripts/pwa/portao/estudo.mjs:42:10)
    at file:///work/repo/scripts/pwa/portao/estudo.mjs:111:50
    at Object.expectData (file:///work/repo/scripts/pwa/portao/lib.mjs:261:21)
    at async importCard (file:///work/repo/scripts/pwa/portao/estudo.mjs:111:16)
    at async Object.run (file:///work/repo/scripts/pwa/portao/casos/01-importar-alvo-card.mjs:9:5)
    at async runCase (file:///work/repo/scripts/pwa/portao/lib.mjs:300:5)
    at async main (file:///work/repo/scripts/pwa/portao-e2e.mjs:87:19)
AssertionError [ERR_ASSERTION]: DADO_AUSENTE: card de Lampe em l-de
    at assertImported (file:///work/repo/scripts/pwa/portao/estudo.mjs:42:10)
    at file:///work/repo/scripts/pwa/portao/estudo.mjs:111:50
    at Object.expectData (file:///work/repo/scripts/pwa/portao/lib.mjs:261:21)
    at async importCard (file:///work/repo/scripts/pwa/portao/estudo.mjs:111:16)
    at async Object.run (file:///work/repo/scripts/pwa/portao/casos/01-importar-alvo-card.mjs:9:5)
    at async runCase (file:///work/repo/scripts/pwa/portao/lib.mjs:300:5)
    at async main (file:///work/repo/scripts/pwa/portao-e2e.mjs:87:19)
```

## Regressão W22 (#126/#151)

Roteiro existente intocado, com o mesmo servidor e Build A limpo:

```sh
CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome \
npx --yes -p playwright-core -c 'node scripts/pwa/revisao-e2e.mjs'
```

**Resultado real: saída 1, blocos 1–8 verdes; bloco 9 vermelho.** Não há `OK:` final nesta base. Não foi alterado o roteiro, nem silenciado seu console. A falha acontece somente na abertura local de `dist/artifact.html` sem capacidades do host, com duas respostas 503 do corpus; os primeiros dois arrays da asserção do bloco 9 (requisições SW e pageerrors) estão vazios.

Saída integral:

```text
1. Primeira visita e manifest: SW ativo (e5401f7-96b33e298a), 4 entradas CORS em idiomas-fontes-v1 (CSS + woff2 já na 1ª visita), pacotes de/es/lex cacheados, manifest sem erro e instalável, 22 telas de abertura.
2. Offline real: shell servido pelo SW, pacotes (de=20000, es=20000) e fontes (Literata, Schibsted Grotesk) abertos offline; 3 revisões gravadas na fila local.
3. Sincronização: 503 real (4x) manteve fila esperando; ao voltar online, fila esvaziou em 1 envio com 3 eventos únicos (0 duplicados) e /api fora do cache.
4. Lembrete: 0 pedidos de permissão antes do toque, ativação só no clique e desligamento limpo.
5. Áudio e LRU: /audio/de/human/759474.mp3 tocou offline (206 bytes 0-1/10056), áudio novo falhou com aviso; após 72 MiB forçados, cache=59.4 MiB (33 itens, IDB=33), 2,5 MiB fora do cache.
6. Mundo 3D offline: 30 assets em idiomas-mundo-v1; cidade 3D (SwiftShader) montou completa offline sem fallback 2.5D.
7. Atualização segura: Build A (e5401f7) → Build B (b2e2e00) adiou durante a revisão, atualizou ao terminar sem perder os 2 cards, rodapé D-86 atualizou para "versão b2e2e00 · 05/12/2026 03:51 (Brasília)" e limpou shell antigo.
8. Emergência /?sw=0: SW desregistrado, caches idiomas-* apagados e IndexedDB idiomas-sw removido.
node:internal/modules/run_main:107
    triggerUncaughtException(
    ^

AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
+ actual - expected

  [
    [],
    [],
+   [
+     '[error] Failed to load resource: the server responded with a status of 503 (Service Unavailable)',
+     '[error] Failed to load resource: the server responded with a status of 503 (Service Unavailable)'
+   ]
-   []
  ]

    at file:///work/repo/scripts/pwa/revisao-e2e.mjs:489:10 {
  generatedMessage: true,
  code: 'ERR_ASSERTION',
  actual: [
    [],
    [],
    [
      '[error] Failed to load resource: the server responded with a status of 503 (Service Unavailable)',
      '[error] Failed to load resource: the server responded with a status of 503 (Service Unavailable)'
    ]
  ],
  expected: [ [], [], [] ],
  operator: 'deepStrictEqual',
  diff: 'simple'
}

Node.js v24.23.0
```

Diagnóstico adicional em Chromium, isolando a abertura de `/artifact.html` pelo `static.mjs` em porta livre e capturando `ConsoleMessage.location().url`/status HTTP, seguido de GETs locais para confirmar a resposta (código de saída 0 do diagnóstico de observação; não é o aceite W22):

```text
HTTP 503 http://127.0.0.1:37689/api/corpus/sentences?lang=de&audio=1&maxWords=14&limit=24
CONSOLE error http://127.0.0.1:37689/api/corpus/sentences?lang=de&audio=1&maxWords=14&limit=24 Failed to load resource: the server responded with a status of 503 (Service Unavailable)
HTTP 503 http://127.0.0.1:37689/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=24
CONSOLE error http://127.0.0.1:37689/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=24 Failed to load resource: the server responded with a status of 503 (Service Unavailable)
URL http://127.0.0.1:37689/artifact.html requisições SW 0 pageerror 0
diagnostico=0
{"error":"corpus desligado no servidor"}
HTTP 503
{"error":"corpus desligado no servidor"}
HTTP 503
```

Na base atual, o hash vazio abre o jogo (`App.tsx`, mudança #286 / `d8a08b8`); `realLinesFor` em `src/views/world3d/hud/realLines.ts` busca o corpus e faz fallback por frases (as duas URLs observadas), e `server/corpus.mjs` devolve 503 sem banco. `src/**`, `server/**` e o roteiro estão byte a byte iguais à base `e6aecee`. Encaminhamento M6 (com M5/M3), não liberar a regressão W22 simplesmente colocando esses 503 em sua lista de esperados. O Artifact real não foi testado nem publicado.

## Verificações do repositório

- `npm run lint`: saída 0; `npx vitest run src/lib/specs.test.ts`: 26 testes verdes, LEGACY intacta.
- Primeira tentativa de `npm run check && npm run build`: saída 1 antes do build, pelo timeout de 5 s de `src/lib/rpg/stories.test.ts` (10,143 s medidos sob carga, 130/131 arquivos passaram, 1.518 testes verdes, 1 falhou, 3 omitidos). O ajuste de prazo já existe na frente #365 (commit local de referência `2054d070`), não foi incorporado por t1. [Log](../issue-369/check-padrao.log).
- Diagnóstico `npm run check -- --testTimeout 30000 && npm run build`: saída 0, 131 arquivos e 1.519 testes verdes, 3 omitidos. Sem alterar código/teste; foi o build limpo usado nas três rodadas e W22. [Log](../issue-369/check-timeout-30s-build.log).
- **Repetição final do comando padrão, sem argumento extra: `npm run check && npm run build`, saída 0**. Mesma implementação e meta D-86, 131 arquivos, 1.519 testes verdes, 3 omitidos; o timeout inicial não se reproduziu com menor carga. [Log final](../issue-369/check-padrao-repetido.log).

```text
Test Files  131 passed (131)
     Tests  1519 passed | 3 skipped (1522)
  Duration  61.32s (tests 74%, import 18%, transform 6%, worker 2%)
...
✓ built in 4.22s
...
✓ built in 88ms
dist/artifact.html 8928 KB
```

Sem alteração de `src/**`, `server/**`, `vitest.config.ts`, CI, `package-lock.json` ou dos três roteiros W22. A única adição em `package.json` é o script `e2e:portao`. Os dois ciclos reais exigidos por D-70 (e o terceiro sobre o corte de rede) estão em [W26](../../specs/W26-portao-qualidade.md). Não alteramos LEGACY.

## Correção de integração de #369 — inventário da t4

Na base mais nova da missão, `origin/mission/366=15b643f` (#375), o check do CI encontrou o inventário de #371 desatualizado pela entrada da spec W26. Reproduzido o mesmo erro localmente após rebase dos commits t1. Referência provisória M1 substituída por W26, cinco anotações migradas (todos os critérios ainda abertos) e relatório [regerado](inventario.md): **53/34** caixas abertas nas specs/insights, 489/177 fechadas; não há dupla contagem dos cinco critérios. O teste byte a byte continua obrigatório.

`node scripts/programa/inventario.mjs --check` exit 1 → regeneração determinística → exit 0; testes focais de programa/specs 33/33. Na árvore integrada a t4, `npm run check && npm run build` exit 0, 132 arquivos e 1.526 testes aprovados, 3 skips preexistentes. Build D-86 da correção `eed03d2-1c09cd3c0c` (site 3.575.563 bytes, Artifact local 9.142.689 bytes). [Reprodução da falha](../issue-369/inventario-antes.log), [recuperação](../issue-369/inventario-depois.log), [check/build](../issue-369/check-build-integracao.log) e [laudo da correção](../issue-369/README.md).

Não foram alterados os scripts E2E nem repetidos os ensaios de navegador nesta correção de metadados. Os resultados e as capturas abaixo seguem vinculados ao D-86 original `e5401f7-96b33e298a` e o bloco 9 W22 segue pendente. Não há nova prova de publicação ou de Artifact real.

## Capturas (JPGs da rodada 3)

Primeira tarefa, alemão desktop (1280×900):

![Leitura importada, Lampe marcada e cobertura na tela](01-importar-alvo-card--de--desktop--site-sem-ia--primeira-tarefa.jpg)

Primeira tarefa, alemão celular (390×844):

![Texto e alvo marcado no celular emulado](01-importar-alvo-card--de--celular--site-sem-ia--primeira-tarefa.jpg)

Card com fonte: [desktop](01-importar-alvo-card--de--desktop--site-sem-ia--card-com-fonte.jpg) · [celular](01-importar-alvo-card--de--celular--site-sem-ia--card-com-fonte.jpg). Atraso de atualização: [resposta em curso](06-atualizacao-com-resposta-em-curso--de--desktop--site-atualizacao--resposta-adiada.jpg). [Resposta offline](04-offline--de--desktop--site-offline--resposta-offline.jpg).

RTL em 390×844:

![Card árabe com a frase em RTL, fila própria](03-troca-idioma-sem-vazamento--de--celular--site-sem-ia--rtl.jpg)

A captura de jogo a 390×844 pertence a t2; não reutilizar uma captura antiga como prova da versão nova.

## Achados / encaminhamento (app somente leitura)

| Data | Observação e prova | Dono / próxima ação |
|---|---|---|
| 05/12/2026 | Importação manual sem IA funciona e salva, mas o aviso vermelho “O Claude só funciona com a página aberta no claude.ai.” aparece junto do texto informativo após clicar em Ler este texto (captura desktop 01). `useOwn` em `Read.tsx` chama `ask.run` mesmo sem sample; o aviso pode parecer uma falha da importação embora a leitura tenha aberto. | **M3** (sessão/UI): tornar explícito o caminho local sem alarme redundante, mantendo o teste 01. Não corrigido nesta fatia. |
| 05/12/2026 | Card importado exibe código de tema “proprio” junto à fonte (captura de card 01). Frase e fonte estão corretas; rótulo da interface não traduzido. | **M3** (UI): exibir rótulo de domínio em português sem alterar a procedência. |
| 05/12/2026 | **Regressão W22/bloco 9:** abertura local do Artifact (agora a rota inicial é o jogo) consulta corpus duas vezes, ambas 503; a asserção que exige console vazio reprova. [Log W22](../issue-369/revisao-e2e.log) e [diagnóstico](../issue-369/diagnostico-artifact.log). | **M6** (integração do jogo), com **M5** (corpus) e **M3** (rota inicial): distinguir modo/host e alternativa local sem chamadas indisponíveis, reexecutar os 9 blocos W22 intactos. Não corrigido nem mascarado em M1. |
| 05/12/2026 | Timeout intermitente do contrato exaustivo de histórias RPG no primeiro check padrão; repetição final passou sem alteração (ver verificação acima; ajuste de prazo já em outra frente). | **M6** / dono da frente RPG: acompanhar carga e a correção de timeout existente, não tocar no teste nesta missão. |

Limites que **não** são novos defeitos de produto: 503 do corpus local sem banco (M5 fará prova com corpus disponível), fonte opcional não retida durante corte e processo do servidor avulso encerrado durante a iteração (a rodada final mantém upstream vivo; não se aceitam 502). I-181/W22 (duas abas podem sobrescrever registro diário) segue com M2, não retestado por este fluxo de uma aba. Não alegamos prova de login, reconciliação interdispositivos, backup/restauração ou Postgres real.

## D-100 e próximas partes

| Estado | Registro |
|---|---|
| Implementado | Runner, biblioteca, 7 módulos, script npm, W26/D-103; commit local desta branch. |
| Testado no fluxo | 7 casos/10 execuções verdes por rodada, 3 rodadas seguidas, 0 erros inesperados; controle negativo comprovado. W22 blocos 1–8 verdes, 9 falhou no corpus do Artifact local. |
| Disponível (versão publicada) | **Não verificado**; build local D-86, sem deploy, merge ou publicação. |
| Uso comprovado | **Não aferido**; fixtures inventadas, não há histórico de sessão de aluno real nem prova de aprendizagem/lembrança em sete dias. |

t2 acrescenta o teste do Artifact **simulado**, sem sample/voz, situação e Campanha e eleva a cobertura para ≥12 casos. t3 mede HTML/rede fria/quente e tempos, com limites de peso. t4 entregou o inventário e `program-state.json` (#375, 15b643f); na correção de integração de #369 a W26 substituiu a referência provisória M1 e o inventário foi atualizado. t5 revisa independentemente, reexecuta/sabota e fecha o guia.

Conferências físicas não resolvidas por este Chromium:
- [#126/W22 laudo](../../reviews/2026-12-04-W22-pwa.md): iPhone real (splash claro/escuro, safe area, Range áudio Safari, storage separado e calendário .ics), Android instalado (periodicsync e quota HD) e sessão expirada no Cloudflare Access/`/?entrar`.
- [#122/W24 spec](../../specs/W22-mundo-conectado.md) e [evidências #122](../issue-122/): Android físico por 60 s no Leve, FPS/quadro e orçamento, dez travessias com estabilização de recursos, cancelamento/pacote ausente/falha e Artifact offline real. SwiftShader não mede FPS de aparelho físico.
