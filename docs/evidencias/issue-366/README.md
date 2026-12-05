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

## T2 — casos 08 a 14 (issue #382)

**05/12/2026 — base de integração local:** `3fd245c` (origin/mission/366, contém #375 e #379); ref local `origin/main=d8bd326` consultada, não integrada. Nenhuma alteração de produto em `src/**`, `server/**`, `scripts/world/**`, runner ou os três roteiros W22. O relatório da t1 acima é histórico; matriz/JSON/erros e JPGs nesta pasta são regenerados pelo mesmo runner para t2. Os logs de iteração, três rodadas integrais e controles negativos ficam em [issue-382](../issue-382/README.md).

### Contrato e limites

- Sete novos módulos numerados 08–14, sem dependências e sem novo runner; somente auxiliares novos ao final de `portao/lib.mjs`. A lista D-37 é simulada pela superfície que o app de fato usa: `globalThis.claude.use(...)`, `db.doc(path).get/set/delete`, `db.collection(path).limit(1000).get`, `user.id()`. Cada capacidade ausente rejeita `not_granted`; as outras são concedidas, sem inventar resultado de IA/áudio. `mcp` declarado para o conector idiomas e o navegador, sem conexão real (erro `server_not_connected`), downloads não executados. O banco da fixture guarda documentos sob `portao:db:data/users/portao-ficticio/` e audita as chamadas ao adaptador, separado de `id:local/`. O teste exige escritas pelo adaptador, eventos persistidos, zero fallback local e zero chamada de geração/voz. Sem token ou serviço externo real.
- **Artifact simulado não é o Artifact publicado.** `artifact.html` é o HTML do build local, com a ponte instalada por `addInitScript` antes de carregar o bundle, sem SW. Não prova permissões, quotas, latência, armazenamento remoto ou áudio no host publicado; o operador ainda deve conferir a lista completa D-37 e a última milha real.
- Site real local sem IA: `askJSON` em `src/lib/claude.ts` exige `caps.ai` vindo de `sample`; não existe endpoint de geração no `static.mjs`. O proxy HTTP da t1 já não encaminha POSTs (exceto sync da fixture), MCP, geração de voz ou início/fim de conversa por voz; além disso os casos sem IA bloqueiam rotas HTTP de geração previstas no proxy Playwright e exigem nenhuma tentativa e ausência da ponte do Claude. Servidor local descartável sem Postgres.
- Voz ausente: também tornamos `speechSynthesis` indisponível no contexto 10 para testar o caminho em aparelho realmente sem voz (o app usa TTS do host, ElevenLabs se ligado no site e depois a voz do sistema). Não fingimos áudio entregue: uma transcrição estudada e um rascunho não são uma escuta/fala comprovada (D-99).
- Idiomas: ar e ja em A1, de em A1 nas leituras/cena e B2.1 nos cards de Campanha. Textos curtos/glosa PT inventados para a fixture em curso; os cards/resultados são criados pelo usuário simulado na própria UI, não semeados como resultado. `dir=rtl` é do conteúdo no idioma, não da interface portuguesa. O japonês exige `document.fonts.check` com texto real, CSS de Noto Sans JP e pelo menos uma face efetivamente carregada, porque o check isolado pode retornar true mesmo sem a fonte.
- Campanha: fluxo Hoje → Jogar → Menu do jogo/Meu caderno → Cards → Hoje → Jogar. Há um evento de revisão anterior à partida, não só um perfil vazio. Reusa o menu do roteiro #122, espera desaparecer "Montando a cidade…" **e** lê pixels não transparentes de mais de 12 cores do canvas em RAF (não apenas presença do elemento). Declaração exigida se cair de fato no modo 2.5D; não força fallback. Desktop usa o ajuste Leve pela UI; celular abre Leve com `hardwareConcurrency=2`, conforme a lógica do motor. Teclado no desktop e toques no celular. A igualdade do perfil exclui somente os segundos de aba incrementados a cada 15s por desenho; compara global, perfil, cards, dias (contadores), textos, léxico, eventos e fila pendente. Confere vista/cidade e posição inicial pelo marcador Você no mapa, normalizada ao retângulo da praça para não depender da escala do ResizeObserver. Não confundir a volta à praça de entrada com retomada após deslocamento; essa última tem sonda própria e requisito M6 abaixo.

### Esperado × observado (08+)

| Caso | Esperado | Prova de UI e perfil |
|---|---|---|
| 08 · site sem IA, de 1280/390 | Primeira tarefa ainda não feita de Hoje abre, gera texto só quando possível; alternativa manual funciona. | Ler: Viagem e dia a dia; Gerar texto desativado com aviso, Tema/Colar um texto meu → 14 palavras → Leitura salva → Hoje com marca feito. `l-de/texts`, 1 leitura, 14 palavras, evento read_done único e rascunho removido. |
| 09 · Artifact simulado sem sample, de 1280 | Leitura existente não depende de geração; alternativa manual editável e revisão pelo db. | Gerar texto indisponível, glosa PT: mala, card Koffer com frase/fonte nasce ao concluir; virar e Bom, fila 1→0, depois recarga. Texto, card, revisão, dia e eventos inalterados no banco simulado; auditoria de db.set, sem id:local/. |
| 10 · Artifact simulado sem tts e dictation, de 390 | Episódio sem voz tem saída por texto; produção não pede ditado impossível. | Aviso "Este aparelho não oferece voz para a página", Tocar desativado; Ver transcrição, card Bus criado pelo db; Dar opinião aceita digitação e guarda rascunho sem botão do microfone. Sem evento de escuta, dictation, shadowing ou recast inventado. |
| 11 · situação, de 1280 | Concluir uma situação de verdade sem IA. | W06 "Mala perdida no aeroporto" não inicia sem sample; não é contada. Cenas/Aeroporto/Seguir instrução: alternativa textual existente, 11/11 instruções corretas, "Tudo certo.", 11 eventos drill de read/result ok sem pista com alvo da cena, 11 no dia; zero roleplay_turn e saves scn. |
| 12 · Campanha, de 1280/390 | Primeiro quadro real, estudo e jogo de volta sem perder a fila/perfil nem trocar a cidade. | Após nota Bom anterior, fila 1→1, mesmo agendamento, perfil e eventos. Cidade Altstadt am Markt, canvas real 3D SwiftShader, coordenada no mapa na reentrada inicial; sonda de deslocamento separada. |
| 13 · ar 390 | Primeira tarefa aberta, escrita RTL sem overflow horizontal, glosa PT, card no caderno árabe. | Hoje e leitura com scrollWidth ≤ clientWidth, artigo e frente dir=rtl, PT: livro. Card كتاب com frase هذا كتاب جديد., fonte da leitura e glosa; grava texto/card/eventos e dia em l-ar, zero documentos de estudo em outros idiomas. |
| 14 · ja 390 | Primeira tarefa aberta, japonês sem tofu e revisão no caderno correto. | Noto Sans JP carregada, check=true para これは本です。毎朝読みます。; card 本, PT: livro, nota Bom, fila 1→0. Evento e agendamento coerentes em l-ja, dia/nota e leitura únicos, zero mistura. |

### Achados de produto e encaminhamentos (observados em 05/12/2026)

| Dono · próxima conferência | Achado e critério de aceite novo (sem consertar o app em M1) |
|---|---|
| M2 · 19/12 (contrato de gravação) | Corrida saveCur/finishReading: o 08 móvel em execução rápida exibiu Leitura salva e gravou texto/dia/evento mas `l-de/meta/current` reapareceu. `state.tsx` usa put com 1000 ms e `store.ts:del` não cancela esse put pendente. Esperado: após importação/marcação e conclusão imediata, rascunho ausente antes/depois de reload, tanto local como db. A asserção final continua exigindo ausência. Portão positivo observa a escrita da leitura aberta antes de concluir; a reprodução rápida fica separada, não convertida em sucesso. [Ciclo 1](../issue-382/ciclo-1.log). |
| M3 + M4 · 19/12 (contrato de situação) | W06 depende de sample: aviso e botão indisponível em Missões, sem ação alternativa ali mesmo; diretor de Hoje pode mandar a uma missão impossível. W07 Cenas é um caminho textual funcional separado (11/11 no aeroporto). Exigir alternativa explícita na própria entrada/tarefa, objetivo/tentativa/conclusão verificável por código, não 180 s de aba ou aviso; M4 fornece conteúdo curado. Não equivale a W06 cumprida. |
| M3 + M5 · 19/12 (interface de disponibilidade) | 08 importa sem IA mas mostra alerta vermelho redundante de Claude, já registrado em t1. No 10 o campo de produção ainda diz "ou toque em Falar" embora o botão esteja ausente sem dictation; Ouvir com episódio existente tem transcrição e aviso funcional. Resta esclarecer a modalidade disponível/indisponível e orientar para o texto sem falsa escuta/fala. |
| M4 + M5 · 20/02/2027 (G3) | Ausência local de `audio/ar/human.json` e `audio/ja/human.json` dá 404 ao abrir WordSheet; `loadHuman` retorna mapa vazio. A leitura e revisão funcionam com glosa. Provar material de voz disponível por idioma e diferenciar falta de catálogo, falha e alternativa; não contar 404 como voz/disponibilidade publicada. |
| M6 (com M5/M3) · 19/12 | 3D local sem HD opcional e sem corpus Postgres (404 dos manifestos HD, 503 corpus); carga SwiftShader pesada no desktop; primeiro quadro e ida/volta possíveis em Leve, sem FPS físico aferido. Examinar fallback/estado de indisponibilidade e W22 bloco 9 já pendente. Conferir orçamento G4 e retomada de posição após andar, não só spawn. O app não guarda a pose do motor legado na troca de tela (engine nasce em world.spawn); sonda específica neste laudo. |

Limites físicos e W22: os três scripts W22 mantêm suas asserções originais; o bloco 9 vermelho da t1 continua achado, não reclassificado no roteiro original. Não houve teste do Artifact real nem de dispositivos físicos; #126/#122 e a revisão independente t5 ficam com os respectivos donos.

**M3, entrada no celular (05/12, próximo contrato 19/12):** o primeiro botão Começar em perfil limpo ar/ja/de sem fila estava a y=1146 px (36 px de altura), abaixo da dobra de 844 px; com fila de revisão do 12, y=1053 px na rodada 1. Foi preciso rolar verticalmente para começar. O eixo horizontal permaneceu 390/390 e o botão funciona. Aceite M3 continua acima da dobra, não declarado cumprido neste gate.

### Lista explícita de erros de console esperados

Ver cada ocorrência com modo, URL e motivo no [erros.log](erros.log) produzido pelo runner (não filtrado na saída); os logs/JSON das outras rodadas estão em [issue-382](../issue-382/). Mantida a lista t1, acrescentadas regras somente nos casos que consultam o recurso. Nada de liberar mensagens genéricas ou qualquer `pageerror`.

| URL/circunstância exata | Erro | Justificativa |
|---|---|---|
| `/api/corpus/word?lang=de&w=Lampe` (01/02/07) | 503 Service Unavailable | Consulta opcional da ficha de palavra, static sem Postgres, não criação de card. |
| `/api/sync`, durante corte deliberado (04/05) | ERR_INTERNET_DISCONNECTED | A operação remota não pode ocorrer durante offline; testa a fila local. |
| `/api/tts/status`, durante corte deliberado | ERR_INTERNET_DISCONNECTED | Consulta de disponibilidade de voz offline, não tentativa de reprodução. |
| `https://fonts.gstatic.com/s/…/*.woff2`, exclusivamente durante corte e somente a URL .woff2 | ERR_FAILED ou ERR_INTERNET_DISCONNECTED | Fonte opcional ainda não retida; W22 é dona da prova de cache completo, shell e dados não podem falhar. |
| `/api/sync`, backend fictício desligado (05) | 503 Service Unavailable | Erro injetado para testar preservação da fila/reenvio. |
| `/api/corpus/word?lang=de&w=Koffer` (09) | 503 Service Unavailable | Consulta de áudio opcional em WordSheet; glossário da leitura já existe, leitura e revisão têm de passar pelo db. |
| `/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=6` (10) | 503 Service Unavailable | CorpusDictation consulta corpus em servidor local sem banco; transcrição do episódio é a alternativa. Nenhuma falsa escuta. |
| `/api/corpus/sentences?lang=de&lemma=Wohnung&audio=1&maxWords=14&limit=24` (12) | 503 Service Unavailable | Busca opcional de fala de morador para o lema vencido da fixture. |
| `/api/corpus/sentences?lang=de&lemma=Termin&audio=1&maxWords=14&limit=24` (12) | 503 Service Unavailable | Mesma consulta do outro lema possível conforme a ordem da fila (regra explícita, mesmo se não ocorrer). |
| `/api/corpus/sentences?lang=de&audio=1&maxWords=12&limit=24` (12) | 503 Service Unavailable | Segunda consulta sem filtro de lema se a primeira vier vazia; não bloqueia o quadro/jogo. |
| `/world/hd/manifest.json` (12) | 404 Not Found | Kit HD externo ao Git e ausente no checkout; build.ts trata ausência, exige quadro 3D/fallback utilizável. |
| `/world/hd/people/parts/manifest.json` (12) | 404 Not Found | Peças opcionais HD externas, parts.ts trata ausência e usa kit. Não libera falha de GLB obrigatório. |
| `/api/corpus/word?lang=ar&w=%D9%83%D8%AA%D8%A7%D8%A8` (13) | 503 Service Unavailable | Consulta de voz opcional para كتاب ao abrir ficha; glosa PT e persistência continuam exigidas. |
| `/audio/ar/human.json` (13) | 404 Not Found | Catálogo humano ar ausente no checkout; loadHuman devolve mapa vazio; não é prova de disponibilidade de voz. |
| `/api/corpus/word?lang=ja&w=%E6%9C%AC` (14) | 503 Service Unavailable | Consulta opcional para 本; fonte do texto e revisão continuam exigidas. |
| `/audio/ja/human.json` (14) | 404 Not Found | Catálogo humano ja ausente no checkout, mesmo comportamento que ar. |

Todas as URLs locais são comparadas à origem descartável daquele perfil. O runner t1 classifica `console.error`, não `console.warn` (por exemplo o aviso de conector desconectado no host simulado); nenhum pageerror é permitido. Não se espera exceção de script, nem se libera erro de conexão/proxy/asset não enumerado. Os 503/404 não aprovam o percurso: as asserções de UI e documentos continuam independentes.

### Reproduzir t2 e controles negativos

Mesma máquina/Chromium, mesmo build A (site/Artifact local) por rodada. Sem filtro, o runner descobre os 14 módulos; os 7 da t1 ficam ativos. Com porta livre 0 (evita conflito entre agentes), o servidor anuncia sua URL; copiar essa URL para `IDIOMAS_E2E_URL`, como permitido no cabeçalho do runner.

~~~sh
npm run build
PORT=0 node server/static.mjs > /tmp/idiomas-portao-static.log 2>&1 &
STATIC_PID=$!
trap 'kill "$STATIC_PID" 2>/dev/null || true' EXIT
until grep -q 'http://127.0.0.1:' /tmp/idiomas-portao-static.log; do sleep .1; done
export IDIOMAS_E2E_URL="$(grep -oE 'http://127.0.0.1:[0-9]+' /tmp/idiomas-portao-static.log | head -1)"
export CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
# 3 execuções completas, sem mudar build, perfis, casos ou rede do ambiente:
for rodada in 1 2 3; do
  PORTAO_EVIDENCIAS=docs/evidencias/issue-366 \
    npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs' || break
done
~~~

A execução registrada usou o mesmo comando interno, reiniciando somente o servidor descartável numa porta livre a cada rodada e copiando os relatórios originais para o histórico #382. Executamos sequencialmente, sem outro framework ou worker de navegador, sem `--disable-webgl` e sem script de produção. Duração do comando completo não é tempo de primeiro quadro (t3 mede isso). Não houve deploy.

Para prova negativa, com o servidor local ligado, conservar as asserções e mudar só a fixture descartável (outro diretório de evidência, para não sobrescrever a matriz verde):

~~~sh
PORTAO_CASOS=08,09,10,11,12,13,14 PORTAO_T2_SABOTAR=sem-dado \
PORTAO_EVIDENCIAS=/tmp/portao-negativo-dados \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'
echo "$?" # esperado: 1

PORTAO_CASOS=09,10 PORTAO_T2_SABOTAR=capacidade \
PORTAO_EVIDENCIAS=/tmp/portao-negativo-capacidades \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'
echo "$?" # esperado: 1

# Sonda M6: deslocar o personagem antes de voltar ao caderno.
# A mesma asserção de posição deve passar só quando a pose for retomada.
PORTAO_CASOS=12 PORTAO_T2_POSICAO=movida \
PORTAO_EVIDENCIAS=/tmp/portao-sonda-posicao \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'

# Sonda M2: concluir imediatamente, sem esperar salvar a leitura em curso.
# Reprodução observada no ciclo 1 móvel; depende da janela de 1000 ms.
PORTAO_CASOS=08 PORTAO_T2_RASCUNHO=rapido \
npx --yes -p playwright-core -c 'node scripts/pwa/portao-e2e.mjs'
~~~

O helper `provePersisted` espera a escrita e a asserção normal após a confirmação visual, remove o documento pelo caminho real somente no modo `sem-dado`, relê o storage e reaplica a mesma asserção. Não injeta erro artificial no runner nem modifica código do produto. O controle de capacidades liga as omitidas ainda em addInitScript e deixa as asserções de disponibilidade de UI intactas. A variável da t1 `PORTAO_SABOTAR=sem-card` continua reservada ao filho do 07.

### Resultado integral e repetibilidade (t2)

Build aferido: commit `c5e4048`, checkout limpo ao compilar (produto byte a byte da base de integração nos arquivos fonte); `<meta name="idiomas-build" content="c5e4048-ba7e46cb27">`. Build B `b2e2e00-ba7e46cb27` é versão simulada do mesmo bundle. Chromium 159.0.8154.6 Linux, 1280×900 e 390×844, emulação de toque e SwiftShader, sem GPU física. [Log do build](../issue-382/build-e2e.log) (HTML site 3.575.563 bytes e Artifact 9.142.689 bytes; não é a medição de t3).

| Rodada | Casos distintos | Execuções verdes | Pageerrors inesperados | Erros inesperados total | Erros esperados | Duração runner | Saída |
|---|---:|---:|---:|---:|---:|---:|---:|
| [1](../issue-382/runner-1.log) | 14 | 19/19 | 0 | 0 | 35 | 573,9 s | 0 |
| [2](../issue-382/runner-2.log) | 14 | 19/19 | 0 | 0 | 32 | 649,0 s | 0 |
| [3](../issue-382/runner-3.log) | 14 | 19/19 | 0 | 0 | 32 | 606,4 s | 0 |

Rodadas consecutivas, mesma implementação e build, sem reexecutar ações falhadas, sem erro inesperado. Mediana de duração do portão completo 606,4 s, pior 649,0 s (custo maior concentrado em duas montagens 3D por viewport; não é aferição de FPS ou startup). [Estados de saída](../issue-382/rodadas.status), [JSON 1](../issue-382/rodada-1.json), [JSON 2](../issue-382/rodada-2.json), [JSON 3](../issue-382/rodada-3.json). [Matriz](matriz.md) e [resultado](resultado.json) finais são exatamente os arquivos do runner, última rodada; o modo `site-*` é site real local (inclui corte/retomada, atualização simulada de B e autoteste); `artifact-simulado-*` indica as capacidades omitidas. A simulação não prova o Artifact publicado.

### Capturas conferidas (última rodada)

Abri as imagens reais após a terceira rodada. A primeira tarefa de Hoje mostra Ler/“Começar”; após abrir, aparece o texto importado em alemão, no celular com botão “Concluir leitura”. RTL tem texto árabe alinhado à direita e palavra marcada; card mostra PT: livro. Japonês tem os caracteres renderizados, sem quadrados visíveis, card e opções de revisão. Jogo de ida e de volta mostra personagem na praça, piso, minimapa, menu, missões e controle por toque; não é tela branca ou "Montando a cidade…". O resultado da cena mostra 11/11. As imagens têm no máximo 118.923 bytes (JPG, abaixo de 500 KB).

![Primeira tarefa Hoje 1280×900](08-site-sem-ia--de--desktop--site-sem-ia--hoje-primeira-tarefa.jpg)

![Primeira tarefa Hoje 390×844 após rolar](08-site-sem-ia--de--celular--site-sem-ia--hoje-primeira-tarefa.jpg)

![Leitura 1280×900](08-site-sem-ia--de--desktop--site-sem-ia--primeira-tarefa.jpg)

![Leitura 390×844](08-site-sem-ia--de--celular--site-sem-ia--primeira-tarefa.jpg)

![RTL 390×844](13-arabe-rtl-celular--ar--celular--site-sem-ia--rtl.jpg)

![Card árabe e glosa PT](13-arabe-rtl-celular--ar--celular--site-sem-ia--card-rtl-com-glosa.jpg)

![Primeiro quadro jogável, 390×844](12-campanha-ida-e-volta--de--celular--site-sem-ia--jogo.jpg)

![Retorno à cidade, 390×844](12-campanha-ida-e-volta--de--celular--site-sem-ia--jogo-retorno.jpg)

![Card japonês 390×844](14-japones-celular--ja--celular--site-sem-ia--card-japones.jpg)

[Transcrição do episódio no Artifact simulado](10-artifact-sem-voz--de--celular--artifact-simulado-sem-tts-dictation--alternativa-textual.jpg): a imagem de 390×844 mostra layout reduzido, porque `scripts/artifact.mjs` remove a meta viewport e assume que o host fornece a moldura. Nesta simulação somente a ponte de capacidades/db foi injetada, não a moldura do host. A prova do 10 é a alternativa acionável e o dado, **não** responsividade física do Artifact; conferir no host real com M3/operador (09/01/2027). [Cena 11/11](11-situacao-ou-alternativa--de--desktop--site-sem-ia--resultado.jpg).

### Prova negativa real dos casos 08–14

No **mesmo build** `c5e4048-ba7e46cb27`, segundo comando da seção de reprodução, após cada prova normal de tela/dado a fixture removeu o documento e a leitura real do storage reprovou. [Log](../issue-382/sabotagem-dado.log) e [JSON original](../issue-382/sabotagem-dado.json): **exit 1, 0/9 verdes, 7 casos, zero pageerrors e zero erros de console/proxy inesperados** (287,4 s). Não conta como rodada do gate.

| Caso | Sabotagem após confirmação visual e escrita | Asserção real que falhou |
|---|---|---|
| 08 (1280 e 390) | remover `id:local/l-de/texts/<id>` | DADO_AUSENTE: texto concluído em l-de (0 ≠ 1) |
| 09 | remover `portao:db:data/users/portao-ficticio/l-de/cards/<id>` | DADO_AUSENTE: card revisado |
| 10 | remover o card Bus do mesmo prefixo db | DADO_AUSENTE: card da transcrição (0 ≠ 1) |
| 11 | remover chunk `id:local/l-de/events/<chunk>` após 11/11 | DADO_AUSENTE: passos da cena em l-de (0 ≠ 11) |
| 12 (1280 e 390) | remover o card ainda vencido `id:local/l-de/cards/portao-de-1` ao voltar ao estudo | DADO_AUSENTE: card na ida/volta da Campanha (1 ≠ 2) |
| 13 | remover `id:local/l-ar/cards/<id>` após card RTL com glosa | DADO_AUSENTE: card l-ar (0 ≠ 1) |
| 14 | remover chunk `id:local/l-ja/events/<chunk>` após Bom | DADO_AUSENTE: evento review l-ja (0 ≠ 1) |

Controle adicional de capacidades: [log](../issue-382/sabotagem-capacidades.log) / [JSON](../issue-382/sabotagem-capacidades.json), **exit 1, 0/2 verdes, 0 erros não esperados**, 13,6 s. Em 09 religamos sample: “Sem sample, Gerar texto deveria estar indisponível” (false ≠ true). Em 10 religamos tts e dictation, mantendo ausência de voz do sistema: “TTS ausente: tocar deveria estar desativado” (false ≠ true). Isso prova a asserção de disponibilidade da UI (não erro de uma chamada real ao provedor). Cada caso novo tem também a prova negativa do dado, não apenas de capacidade.

### Sonda de posição movida — vermelho legítimo, critério M6 (05/12/2026)

O caso positivo 12 conserva a cidade/vista e o ponto inicial do primeiro quadro, além de toda a fila e os dados de estudo. A retenção de um lugar **depois de andar** não existe no motor legado nesta versão. Não a contamos como resultado cumprido nem alteramos o motor.

Com o mesmo build D-86 e `PORTAO_T2_POSICAO=movida`: [primeira tentativa por teclado](../issue-382/sonda-posicao-teclado.log) falhou em deslocar mais de 2 unidades em 6 s (SwiftShader, não demonstra ainda a perda de posição). Refinamos **só a ramificação opt-in da sonda**, usando o mapa real para apontar ponto livre e dar tempo de caminhar no compositor por software; as asserções/fluxo positivo e o build não mudaram. [Sonda pelo mapa](../issue-382/sonda-posicao.log) / [JSON](../issue-382/sonda-posicao.json): **exit 1, 0/2, 0 erros inesperados**, 387,8 s. Ambas as larguras efetivamente se deslocaram antes de ir ao estudo; fila, perfil, eventos e revisão continuaram iguais, mas o marcador voltou ao spawn.

| Viewport | Coordenada inicial relativa à praça | Coordenada antes de sair (movida) | Ao retornar | Resultado |
|---|---|---|---|---|
| 1280×900 | (≈0, ≈0) | (-2,285, ≈0) | (≈0, ≈0) | "Local não conservado no mapa ao voltar ao jogo" |
| 390×844 | (0, ≈0) | (-5,49, ≈0) | (0, ≈0) | mesma asserção vermelha |

![Personagem deslocado no celular](../issue-382/sonda-posicao-movida-390.jpg)

![Ao voltar, voltou ao spawn](../issue-382/sonda-posicao-retorno-spawn-390.jpg)

Imagens conferidas: antes da saída está caminhando ao lado da praça e da Frau Kranz, depois está no ponto original diante da fonte. **M6, próxima conferência 19/12:** guardar/recuperar posição do personagem por idioma/vista na ida ao caderno e reentrada, sem corromper save ou histórico. Rodar a sonda pelo mapa nas duas larguras e exigir posição anterior, com tolerância de 0,4 unidade e deslocamento prévio >2; remover a pendência somente com prova. Não mascarar retorno ao spawn como persistência. Critério mais amplo da issue #382 de conservar qualquer local fica pendente por defeito de produto; mesmo não contando o 12 para esse fim, **13 outros casos distintos verdes** superam o piso de 12, sem aviso contado como situação. O caso normal 12 continua verificando o percurso de partida/retorno à cidade inicial e os dados; a sonda vermelha fica disponível para regressão após a correção da missão dona.

**Reteste focal e M2:** depois de refinar apenas a sonda opt-in do mapa, reexecutei o 12 sem a variável de deslocamento (`PORTAO_CASOS=12`) no mesmo build: [2/2 verdes, exit 0, 272,1 s, 0 erros inesperados](../issue-382/reteste-12.log). A sonda rápida do 08 sem capturas, `PORTAO_T2_RASCUNHO=rapido PORTAO_CASOS=08`, repetiu o defeito M2: [exit 1, 1/2 verdes](../issue-382/sonda-rascunho-rapido.log); desktop passou, mobile voltou a persistir meta/current mesmo com "Leitura salva". Nenhuma exceção de página. Não é instabilidade da asserção: o documento excedente é real, e a janela dos 1000 ms depende do tempo de interação. A sonda fica reproduzível, fora da matriz positiva, até correção de M2.

### Verificação comum final e estado D-100

`npm run check && npm run build` (Node v24.23.0/npm 11.21.3, NO_COLOR=1, sem flags de timeout) **exit 0** no commit `4836b67`: typecheck e lint verdes, 132/132 arquivos Vitest, 1.526 testes aprovados e 3 skips preexistentes; 97,06 s no Vitest. Build final local `4836b67-1559d7c047`, site 3.575.563 bytes, Artifact 9.142.689 bytes. [Log completo](../issue-382/check-build-final.log). É o build de verificação final após evidências/sonda opt-in, não a versão das rodadas E2E (que permanece `c5e4048-ba7e46cb27`). Não houve modificação de produto entre ambos.

`node scripts/programa/inventario.mjs` e `--check` verdes: W26 com 2 critérios verificados no fluxo local e 3 pendentes (t3/t5), specs 51 caixas abertas / 491 fechadas, insights 34/177. Atualizados apenas a W26 no registro/anotações e seu relatório gerado. A verificação de escopo por `git diff --exit-code 3fd245c HEAD -- src server scripts/world scripts/pwa/revisao-e2e.mjs scripts/pwa/offline-e2e.mjs scripts/pwa/parte-b-e2e.mjs scripts/pwa/portao-e2e.mjs package.json package-lock.json` saiu 0; 01–07 intactos e lib.mjs apenas adições. Não houve alteração de LEGACY, CI ou suíte de produto.

- **Implementado:** sete novos casos e auxiliares na branch local #382; integração t2 e revisão independente t5 ainda pendentes.
- **Testado no fluxo:** 14 casos/19 execuções verdes em três rodadas, captura e dados; negativos de todos os novos casos, sondas M2/M6 vermelhas legítimas e encaminhadas. Limites locais descritos acima.
- **Disponível na versão publicada:** sem evidência; build local e simulação não são a página publicada. Operador confere versão e capacidades completas D-37; #126/#122 e D-100 mantêm as janelas de conferência física.
- **Uso comprovado:** não medido. Não se afirma aprendizagem, fala/escuta entregue, qualidade física de jogo, ou sessão real do aluno por estes testes.

Handoff: t3 mantém medição/limites; t5 refaz do zero, verifica sabotagem e fecha o guia; M2/M3/M4/M5/M6 corrigem os achados datados. Nenhum merge/push/PR/publicação por esta parte.
