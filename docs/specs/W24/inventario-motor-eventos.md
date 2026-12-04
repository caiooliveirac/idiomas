# W24 · Inventário para o motor de eventos e os avisos (RPG-26)

Parte `r6r6t2` da missão #168 (issue #181), em 04/12/2026. Documento de pesquisa: nada aqui é implementação e nenhum arquivo fora de `docs/` mudou. Nomes de pastas, números e frequências são propostas **em curadoria do dono**.

Requisito de origem: RPG-26 em `docs/rpg-visao-backlog.md` (seção "Mundo vivo, acontecimentos históricos e agência social"), lido em `origin/main`. Não repete o inventário da campanha, do perfil CEFR nem dos formatos de desafio: para isso valem [a pesquisa de design social](../../research/freiburg-viva/03-design-rpg-social.md) (#171), [a pesquisa anti-softlock e de perfil](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md) (#175) e a parte r5r5t2 (#179).

## Onde o código foi lido

A branch desta parte nasce da `mission/168`, que está atrás da `main`. Cada citação diz em qual ref o arquivo existe.

| Marca | Ref | Commit | O que só existe ali |
|---|---|---|---|
| **B** | branch desta parte (base `mission/168`) | `11e1631` | — |
| **M** | `origin/main` | `0c99ba1` | `src/lib/rpg/`, `src/lib/lembrete.ts`, `src/lib/lembreteRun.ts`, `src/sw/`, `src/lib/pwa.ts`, `src/lib/sessionGuard.ts`, `docs/specs/W22-pwa.md`, `docs/rpg-visao-backlog.md`, `docs/rpg-mapa-execucao.md`, D-88 |
| **122** | `origin/mission/122` | `fc3c44c` | `src/lib/world/region.ts`, `src/lib/world/regions/`, `src/views/worldConnected/` |
| **141** | `origin/mission/141` | `b9cbd8b` | `src/lib/world/pilot.ts`, `src/lib/world/pilot-contract.json` |

Arquivo sem marca existe em **B** e em **M** com o mesmo símbolo citado.

## Resumo

1. O repositório não tem relógio de mundo, calendário de jogo, rotina de NPC por hora, estado persistente da cidade nem evento declarativo. O que existe é calendário de **estudo** (dia com virada às 4 h, semana ISO) e um mundo 3D com sol fixo e moradores parados.
2. As peças difíceis do RPG-26 já têm molde testado: operação idempotente por id (`applyOp`), fila offline com união por id (`EventLog`), sorteio determinístico por semente (`seedOf`, `rng`), retomada de sessão (`l-<lang>/scn/active`), ausência de NPC como contexto de quest (`Ctx.ausentes`) e validador que prova que ninguém fica travado (`validate.ts` do núcleo RPG).
3. Recomendação de tempo: **dia de jogo que só anda com o jogador presente**, com o tempo real restrito a abrir coisas (janela cultural, luz do cenário) e nunca a fechar. A regra "tempo real só abre, nunca fecha" é o que garante "nenhuma perda por ausência" por construção, sem depender de recuperação correta.
4. Aviso do sistema só existe no site instalado, e só para revisão vencida. No Artifact não há notificação nem service worker. No iPhone com o app fechado, só Web Push alcança, e isso pede chave, agendador e migration no servidor que não existem (I-179, adiado). O canal que funciona nos três lugares é um **resumo dentro do app** ao abrir.
5. O motor cabe em `src/lib/world/sim/` (puro) mais uma cola de persistência, sem tocar em `src/views/world3d/**`, `src/lib/world/worlds.ts`, `src/lib/events.ts` nem `src/contracts/**`.

## 1. Tabela: arquivo → o que faz hoje → reaproveitável para

Colunas de reaproveitamento: **R** relógio/calendário, **G** gatilhos, **M** modificadores de rotina e ambiente, **P** persistência por `l-<lang>/…`, **I** idempotência, **S** sync, **A** avisos.

### Tempo e calendário

| Arquivo · símbolo | O que faz hoje | Serve para | Como |
|---|---|---|---|
| `src/lib/fsrs.ts` · `ROLLOVER_H`, `dayNo`, `dayStart`, `dayOfDate`, `elapsedDays` | Dia de estudo com virada às 4 h locais; número de dia desde 1970 | R | Mesma virada para "o dia real em que o jogador esteve presente". Só importar: o arquivo é da D-43 |
| `src/lib/text.ts` · `dkey`, `today` | Chave `aaaa-mm-dd` no fuso do aparelho (meia-noite, não 4 h) | R | Chave de janela cultural por data real |
| `src/lib/game/week.ts` · `weekStart`, `weekDays`, `weekRec`, `weekState`, `blockDays` | Semana ISO, meta semanal, escudo de plantão, congelamento. Semana falhada não apaga nada (D-35) | R, G | Molde de calendário puro que recebe "hoje" por parâmetro. `blockDays` dá os dias que o jogador avisou que não vem: o mundo pode ler isso para não marcar compromisso |
| `src/lib/schedule/agenda.ts` · `Block`, `AgendaCfg`, `dayMode`, `weekday`, `rng` | Plantões e dias leves da agenda de revisões; RNG por semente de texto | R, G | `dayMode(cfg, dia)` responde "dia livre, leve ou fora" sem código novo. Só importar (D-43) |
| `src/lib/schedule/live.ts` · `agenda`, `examDay` | Cola da agenda com o estado do app | G | Fonte de "semana de prova": gatilho para o mundo ficar quieto |
| `src/lib/game/economy.ts` · `dayOf` | Dia local de um evento do log | R | Agrupar o diário do mundo por dia |
| `src/lib/game/boss.ts` · `GAP_MS`, `bossNext`, `bossView` (`nextAt`) | Único estado do jogo que espera tempo real: a fase 2 do chefe abre 48 h depois da fase 1. Recebe `now` por parâmetro | R, G | Precedente de "tempo real **abre**": o chefe ferido espera o jogador sem prazo de expiração dentro da semana |
| `src/lib/game/rpg.ts` · `beastFor`, `prevWeeks`, `ghostXp` | Fera da semana escolhida por `(idioma, semana)` | G | Precedente de conteúdo sorteado por calendário de forma estável entre aparelhos |
| `src/state.tsx` · `Day`, `emptyDay`, `day` | Registro diário por idioma (`l-<lang>/days/<data>`), com segundos por área em `sec` | R | Prova de presença: houve sessão naquele dia. Não mede tempo dentro do mundo 3D |
| `src/views/world3d/engine.ts` · laço `frame`, `SUN_AZ`, `SUN` | Laço de quadros com `performance.now()`; pausa quando o canvas sai da tela (`IntersectionObserver`). Sol em posição fixa | — | Não reaproveitar como relógio: é tempo de quadro, some ao fechar a aba. Arquivo ativo da #122 e da #141 |

### Gatilhos, sorteio e estados

| Arquivo · símbolo | O que faz hoje | Serve para | Como |
|---|---|---|---|
| `src/lib/game/quests.ts` · `seedOf`, `rng`, `pickQuests`, `questsFor`, `checkQuest` | Missões do dia por semente `(idioma, dia)`; a seleção fica gravada em `l-<lang>/game/quests-<dia>` para não mudar quando o estado muda; cumprimento lido do log | G, I | Mesmo padrão para "qual evento abre neste dia de jogo": sorteio determinístico, resultado congelado no save. `seedOf`/`rng` já foram reusados em `src/lib/world/pilot.ts` (**141**) |
| `src/lib/scenario/types.ts` · `Cond`; `src/lib/scenario/validate.ts` · `condHolds`, `condRefs` | Condição declarativa sobre objetivos, variáveis, relação e turno, avaliada em código | G | Gramática de pré-condição já validada. Estender por composição, sem mudar o tipo do W06 |
| `src/lib/scenario/engine.ts` · `newRun`, `step`, `finish`, `retry`, `stalled` | Máquina de estados da missão; `now` e `id` entram por parâmetro; variáveis com passo e faixa limitados (D-02) | G, I | Molde de transição validada: o LLM propõe, o código decide |
| `src/lib/rpg/quest.ts` (**M**) · `QuestDef`, `Edge`, `Ctx.ausentes`, `blocked`, `options`, `opIdOf` | Quest como grafo; passagem bloqueada com motivo quando o NPC está ausente; id de operação `quest:<id>@<versão>:<chave>` | G, M, I | `Ctx.ausentes` é o ponto de entrada do motor de eventos na quest: hoje ninguém calcula essa lista. `opIdOf` dá o formato do id de efeito |
| `src/lib/rpg/validate.ts` (**M**) · `stuck` com `{ ausentes: [npc] }` | Explora todos os estados e reprova quest que trava; já testa cada NPC ausente | G, M | Validar evento antes de entrar: nenhum modificador pode deixar uma quest ativa sem saída |
| `src/lib/game/city.ts` · `Npc`, `npcs`, `QUEST_NPC`, `Station`, `stations` | Moradores gerados do estado do dia, com posição estável para o mesmo estado | M | Precedente de "quem está na praça depende do estado". Não tem hora nem rotina |
| `src/lib/world/worlds.ts` · `World`, `Building`, `Prop`, `Decor`, `MissionNpc`, `worldFor` | Planta estática por idioma; barracas (`stall`), palco (`stage`) e moradores com posição fixa | M | Ids de prédio, prop e papel são as chaves que um modificador referencia. Não editar: arquivo tocado pela #122 |
| `src/lib/world/region.ts` (**122**) · `RegionDef`, `RegionResident`, `RegionProp`, `RegionExit` | Planta serializável por região, com morador de id estável | M | Alvo futuro dos modificadores (`region.id`, `resident.id`, `prop.id`). Ainda fora da `main` |

### Persistência, idempotência e sync

| Arquivo · símbolo | O que faz hoje | Serve para | Como |
|---|---|---|---|
| `src/lib/store.ts` · `get`, `list`, `put`, `setNow`, `del`, `setWriteHook` | Documento por caminho em `data/users/<uid>/…` (db do Artifact) ou `localStorage`; `list` lê até 1000 documentos por coleção | P, S | Toda gravação do mundo passa por aqui e já avisa o sync pelo `writeHook`. Coleção do mundo precisa de lote para não passar de 1000 |
| `src/lib/events.ts` · `EventLog`, `EventStore`, `mergeEvents`, `chunkId`, `CHUNK_MAX_BYTES`, `webLock` | Fila local, flush em lote idempotente, documento por `(mês, dispositivo, parte)` até 180 KB, trava entre abas | P, I, S | Molde do diário do mundo. O nome com o dispositivo é o que impede dois aparelhos de sobrescrever o mesmo documento. Não editar (D-43) |
| `src/lib/events.ts` · `makeEvent`, `logEvent`, `EventInput.id`, `meta` | Evento de aprendizagem com id opcional vindo de quem grava | I | A evidência linguística de um evento do mundo entra com `kind` que já existe e id determinístico, sem mudar o schema |
| `src/lib/agentInbox.ts` · `agentEventId`, `appliedRids`, `processInbox` | Id de evento derivado do id do pedido (`'ea:' + rid`); pedido já aplicado não reaplica | I | Precedente de crédito protegido contra reenvio. Só leitura (D-43) |
| `src/lib/rpg/items.ts` (**M**) · `Inventory.ops`, `Op`, `applyOp` | Operação atômica; repetir o mesmo `op.id` devolve `repetida: true` sem mudar nada | I | Formato de efeito do motor: todo efeito de evento vira `Op` com id estável |
| `src/lib/scenario/store.ts` · `loadScn`, `saveRun`, `saveChar`, `lp` | `l-<lang>/scn/runs`, `scn/active`, `scn/chars`; retoma a sessão em andamento | P | Molde de reentrada: um ponteiro `active` e o estado completo no documento |
| `src/lib/scenario/memory.ts` · `remember`, `recall`, `meet`, `MEM_CAP` | Memória do personagem com teto de 40 e relação de −3 a 3. A recência só ordena a lembrança; a relação não cai sozinha | P, M | O efeito "NPC lembra do evento" grava aqui. Nenhuma perda por ausência já vale para a relação |
| `src/lib/game/trophies.ts` · `trophies` (`stored`, `fresh`) | Data da primeira conquista em `l-<lang>/game/trophies`: conquistado uma vez, fica | P, I | Molde para lembrança de evento com data de procedência (RPG-31) |
| `src/lib/sync.ts` · `SyncEngine`, `LANG_COLS`, `MERGEABLE`, `skipPath` | Rodada idempotente com o servidor. Com o sync ligado, todo `put` marca o caminho como sujo (`mark`, pelo `setWriteHook` de `startSync`). Na primeira rodada (`run`, `!st.seeded`), `seedPaths` percorre `LANG_COLS`, mas no site só sobe o que casa com `MERGEABLE` ou `CHOICE`; o resto só é semeado com `seedAll` ou `device === 'artifact'` | S | Caminho novo `l-<lang>/world/…` viaja quando é gravado com o sync já ligado. O que foi gravado antes, no site, fica local: entrar em `LANG_COLS` não basta, falta uma regra de semeadura para o diário (seção 6) |
| `server/syncMerge.mjs` · `kindOf`, `resolve`, `mergeEvents` | União por id só em `l-xx/events/*`; cards e dias têm fusão própria; o resto é "último a gravar vence" | S | Documento do mundo cai em "último vence". Com o dispositivo no nome do documento isso é seguro sem mudar o servidor |
| `src/lib/sessionGuard.ts` (**M**) · `hold`, `release`, `busy`, `onIdle` | Marca sessão em andamento para segurar a troca de versão do app. O mundo já usa: `useSessionHold('mundo', …)` em `src/views/World3D.tsx` (**M**) | R, P | Sinal de "jogador presente em cena": é quando o dia de jogo pode andar e quando o save deve ser gravado antes de recarregar |

### Avisos

| Arquivo · símbolo | O que faz hoje | Serve para | Como |
|---|---|---|---|
| `src/lib/lembrete.ts` (**M**) · `Prefs`, `lerPrefs`, `fundirPrefs`, `deveNotificar`, `Motivo`, `horaNoDia`, `diaLocal`, `msAteProximo`, `icsDiario` | Decisão pura do lembrete: ligado, permissão, uma vez por dia, depois da hora, só com revisão vencida | A | `deveNotificar` é o molde da política. `Prefs` tem só `on`, `hora` e `ultimo`: não tem categoria, faixa de silêncio nem teto semanal |
| `src/lib/lembreteRun.ts` (**M**) · `detectar` (`Suporte`), `ativar`, `desligar`, `mudarHora`, `conferir`, `gravarAgenda`, `fundo` | Permissão só no toque; timer com a página aberta; registro de `periodicsync`; preferência no `localStorage` do aparelho | A | `Suporte` já distingue Artifact, iPhone, instalado e Chromium. Reusar para dizer a verdade sobre o alcance do aviso |
| `src/sw/lembrete.ts` (**M**) · `conferirLembrete`, `onPeriodicSync`, `onNotificationClick`, `abrirEstudar` | O SW lê agenda e preferência do cache `idiomas-meta-v1`, decide e notifica; o toque foca a janela e manda `postMessage` | A | O SW não lê `localStorage` nem o db: qualquer aviso do mundo depende de a página ter deixado um resumo no cache antes de fechar |
| `src/lib/pwa.ts` (**M**) · `canRegisterPwa`, `registerPwa`, `writeMeta` | Registra o SW só no site; recusa com `globalThis.claude` ou `__IDIOMAS_KIT` | A | Limite duro: no Artifact não há SW |
| `src/views/ReminderPanel.tsx` (**M**) · `alcance`, `baixarIcs` | Texto do que cada aparelho consegue; `.ics` diário | A | Lugar natural das preferências de aviso do mundo, na mesma tela |
| `src/lib/experiments.ts` · `remindersIcs` | `.ics` com datas marcadas e UID estável (D-52) | A | Lembrar um compromisso combinado com NPC pelo calendário do aparelho, inclusive no Artifact |
| `src/views/world3d/hud/Hud.tsx` · `JournalWin`; `src/views/world3d/hud/marks.ts` | Diário do HUD: missões do dia e marcas da cidade, com botão "Ir" | A | Superfície do resumo dentro do mundo. Só leitura por ora: é do W23 |
| `src/views/Today.tsx` | Tela inicial de estudo | A | Superfície do resumo fora do mundo |

## 2. Como o tempo é tratado hoje

Há quatro relógios, e nenhum é do mundo.

| Relógio | Onde | Unidade | Persiste? |
|---|---|---|---|
| Tempo real em ms | `LearningEvent.t`, `Card.due`, `Card.last`, `BossPhase.done`, `CharacterState.lastSeen`, `MemoryEntry.t` | epoch ms | sim |
| Dia de estudo | `dayNo`/`dayStart` com `ROLLOVER_H = 4` em `src/lib/fsrs.ts`; `dkey`/`today` em `src/lib/text.ts` (meia-noite) | dia local | sim, nas chaves `days/<data>` e `game/quests-<dia>` |
| Semana | `weekStart` em `src/lib/game/week.ts`; `l-<lang>/game/boss-<semana>` | semana ISO | sim |
| Sessão | `MissionRun.turn` no W06; `performance.now()` no laço do `engine.ts`; `hold`/`release` do `sessionGuard` (**M**) | turno ou quadro | só o turno |

Duas observações que pesam na escolha:

- Os dois "dias" não coincidem entre 0 h e 4 h: `dayNo` ainda está no dia anterior e `today()` já virou. O calendário do mundo precisa escolher um e usar sempre o mesmo. Proposta: o de `dayNo`, que é o da agenda.
- Tudo que é puro recebe `now` por parâmetro (`bossNext`, `step`, `newRun`, `weekRec`, `deveNotificar`). O motor deve seguir a mesma regra para ser testável e para o simulador de r6r6t7 rodar sem relógio.

### Opções para o calendário do mundo

| | A. Tempo de jogo que só anda com o jogador presente | B. Tempo real com recuperação |
|---|---|---|
| Como anda | Contador inteiro "dia de jogo" por idioma. Avança por ato do jogador em cena (encerrar o dia, dormir em casa, voltar de viagem) | O mundo segue o relógio do aparelho. Ao voltar, o motor calcula o que teria acontecido |
| Ausência | Nada acontece. O evento espera no estado em que ficou | Depende de cada regra de recuperação estar certa para cada evento |
| Determinismo | Total: `(semente, dia de jogo, diário)` reproduz o mundo | Depende da hora, do fuso e do relógio do aparelho, que o jogador pode mudar |
| Dois aparelhos | Dia de jogo = maior valor visto no diário | Dois aparelhos com hora diferente discordam do que "já passou" |
| Sensação de mundo vivo | Menor fora da sessão: ninguém "fez algo enquanto você não vinha" | Maior, mas é a mesma alavanca que vira culpa por não abrir o app |
| Datas reais (Weihnachtsmarkt, Fasnet) | Não nascem sozinhas: precisam de uma regra à parte | Naturais |
| Custo | Baixo: um contador e um diário | Alto: simulação de intervalo, teto de recuperação, testes de fuso e de relógio adulterado |
| Risco contra "nenhuma perda por ausência" | Nenhum por construção | Real: basta um evento com prazo em tempo real |

A pesquisa #171 propôs "agenda determinística com retomada pelo tempo decorrido". Ela continua válida como **apresentação** (o que o jogador vê ao voltar), não como regra de estado.

### Recomendação: A, com o tempo real restrito a abrir

Três eixos separados, cada um com um papel só:

1. **Dia de jogo** (inteiro, por idioma). É o único tempo que gatilhos, durações, estados e compromissos leem. Só avança com o jogador presente e por ato dele. Duração de evento conta dias de jogo.
2. **Fase do dia** (manhã, tarde, noite). Decide rotina e luz. Pode vir da hora real do aparelho, como pede o I-169 em `docs/specs/W21-mundo-3d.md`, porque é reversível: quem chega à noite e não acha o padeiro acha o endereço alternativo no diário, e a quest tem outra rota (`Ctx.ausentes` + validador). A alternativa, fase escolhida dentro da sessão, fica em curadoria.
3. **Data real** (dia local). Só **abre** disponibilidade: janela cultural, novidade, luz de inverno. Nunca fecha conteúdo, nunca vence compromisso, nunca muda relação.

Invariante a testar em r6r6t7, escrito para caber num teste de propriedade:

> Para todo save `s` e todo intervalo real `Δ ≥ 0` sem ato do jogador, o estado depois de `Δ` tem o mesmo dia de jogo, os mesmos estados de evento, o mesmo inventário, os mesmos compromissos e as mesmas relações de `s`. O conjunto de coisas disponíveis só pode crescer.

Consequências diretas, todas checáveis no contrato de evento (r6r6t4):

- Nenhum estado terminal de evento pode ser alcançado por gatilho de tempo real. Encerramento vem de ato do jogador ou de contagem de dias de jogo.
- Evento com janela real (mercado de Natal) tem reprise ou arquivo: fora da janela continua jogável, sem a decoração. A marca de data da lembrança é a única coisa que depende de quando foi feito.
- Compromisso combinado com NPC é marcado em dia de jogo. Se o jogador some por três semanas reais, o compromisso continua "amanhã".
- A "recuperação" de B vira recapitulação de uma frase ao reabrir, montada do diário, sem mudar estado. O dono decide se o mundo anda no máximo um dia de jogo na reentrada (proposta: não anda sozinho).

O que a recomendação custa: o mundo não surpreende com fatos consumados. Para compensar sem pressão, o resumo de reentrada pode trazer novidades que **abriram** (visitante chegou, barraca nova), sorteadas por `seedOf(idioma + dia real)` e guardadas no save na primeira vez em que aparecem.

## 3. Capacidade real de notificação

Nada aqui presume serviço que o projeto não tem. "Existe" quer dizer código na **M**.

| Contexto | Notificação do sistema | Como | Limite |
|---|---|---|---|
| Artifact (claude.ai) | **Não** | — | `canRegisterPwa` recusa o SW com `globalThis.claude`. A lista de capacidades da D-37 (`db`, `user`, `sample`, `tts`, `dictation`, `downloads`, `mcp`) não tem notificação. A D-52 registra: "O Artifact não tem rede nem push" |
| Site, aba aberta | Sim, existe | timer em `armar`/`conferir` de `lembreteRun.ts` + `registration.showNotification` | Aba em segundo plano pode atrasar o timer; fechou a aba, acabou |
| Site instalado, Chromium (Android, desktop) | Sim, existe | `periodicsync` com `minInterval` de 1 h (`fundo`), tratado por `onPeriodicSync` | A hora é aproximada. O Chrome decide se e quando acorda o app pela pontuação de uso do site, e pode não acordar ([Chrome: Periodic Background Sync](https://developer.chrome.com/docs/capabilities/periodic-background-sync)). Fora do Chromium a API não existe ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Periodic_Background_Synchronization_API)) |
| iPhone instalado, app aberto ou em segundo plano | Sim, existe | mesmo timer | Só enquanto o sistema mantém o app vivo |
| iPhone instalado, app fechado | **Não** | — | Só Web Push alcança, a partir do iOS 16.4, com o app na Tela de Início e permissão pedida por toque ([WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)) |
| iPhone no Safari, sem instalar | **Não** | — | `alcance` em `ReminderPanel.tsx` já diz isso ao aluno |

O que o lembrete atual sabe fazer, e só isso: avisar uma vez por dia, depois da hora escolhida, se houver revisão vencida (`deveNotificar`). O texto é `textoLembrete`: "N revisões esperando". Não há aviso de mundo, de NPC nem de evento.

### O que não existe para os avisos do RPG-26

- **Web Push** (camada 2 da D-88, I-179 em `FINDINGS.md`): sem chave VAPID, sem tabela de assinaturas, sem agendador no servidor, sem tratador de `push` em `src/sw/sw.ts`. A D-88 adia por três motivos que continuam valendo: migration manual e chave no magalu, dependência do sync ligado no aparelho, e envio de dado de agenda a um serviço de push da Apple ou do Google.
- **Agendar notificação local para uma hora futura com o app fechado**: a API de Notification Triggers foi encerrada pelo Chrome sem virar padrão ([Chrome](https://developer.chrome.com/docs/web-platform/notification-triggers)). Não há substituto na web.
- **Horário silencioso**: `Prefs.hora` é um instante, não uma faixa. Como o `periodicsync` acorda quando quer, sem faixa de silêncio um aviso pode sair de madrugada.
- **Categorias, teto por dia e por semana, pausa**: não há.
- **Estado do mundo ao alcance do SW**: o SW só lê o cache `idiomas-meta-v1` (`AGENDA_PATH`, `PREFS_PATH`). Não lê `localStorage` nem o db.
- **Preferência sincronizada**: `PREFS_KEY` fica no `localStorage` do aparelho, de propósito. Permissão é por aparelho.

### Alternativa recomendada: resumo dentro do app

O canal principal dos avisos do mundo deve ser um resumo ao abrir, não uma notificação.

- Funciona igual no Artifact, no site e no PWA sem rede, sem permissão e sem serviço novo.
- É calculado na hora: diário do mundo desde a última visita + o que abriu. Função pura `(save, agora) → itens`, no máximo N itens (N em curadoria; proposta: 3).
- Aparece em dois lugares que já existem: `src/views/Today.tsx` (uma linha, com "Ir para a praça") e a `JournalWin` do HUD.
- Texto de novidade, nunca de perda: "A Frau Yilmaz guardou seu pedido", não "você perdeu a feira". Conteúdo no idioma-alvo com glosa até o A2; moldura em português.

Notificação do sistema fica como camada opcional, só no site, reusando a camada 1:

- Um orçamento só para o aparelho: o aviso do mundo **divide** o "uma vez por dia" com o lembrete de revisão (`Prefs.ultimo`). Proposta em curadoria: revisão vencida tem prioridade; mundo só fala em dia sem revisão vencida, no máximo 2 vezes por semana.
- Desligado por padrão, ligado por toque, por categoria (compromisso combinado, novidade na praça, evento cultural).
- Faixa de silêncio conferida no momento de mostrar, não no de agendar, por causa da hora aproximada do `periodicsync`.
- Texto genérico na tela bloqueada: sem nome de NPC nem detalhe de vínculo ("Tem novidade na praça").
- A página grava no cache meta um resumo pronto antes de fechar (mesmo caminho de `gravarAgenda`). Como o dia de jogo não anda sozinho, esse resumo não envelhece errado.
- Compromisso com data combinada: `.ics` pelo molde de `remindersIcs`, que funciona também no Artifact (`downloads`).

Web Push só entra se o dono reabrir o I-179. O gatilho já está escrito na D-88: usar o PWA no iPhone e o `.ics` não bastar.

## 4. O que não existe e precisaria ser criado

| Falta | Evidência de que falta | Tamanho estimado |
|---|---|---|
| Relógio e calendário de mundo (dia de jogo, fase do dia, janela por data real) | Nenhum símbolo de relógio em `src/lib/world/`; `docs/rpg-mapa-execucao.md` (**M**) lista RPG-26 só com `week.ts`, "calendário de estudo, não de mundo" | pequeno, puro |
| Contrato de evento declarativo (região, época, pré-condição, gatilho, estados, modificadores, efeitos, duração, fontes, fallback, reentrada, encerramento) | Não há tipo de evento de mundo em `src/` de nenhuma ref lida | médio; é a parte r6r6t4 |
| Motor que avalia gatilho e aplica transição | idem | médio, puro |
| Modificadores de ambiente e de rotina | `World` em `worlds.ts` é constante; `Decor`, `Prop` e `MissionNpc` têm posição fixa; `SUN` fixo | médio; a aplicação visual depende da #122 |
| Rotina de NPC por fase do dia | I-169 aberto em `docs/specs/W21-mundo-3d.md`; `NpcRig` no `engine.ts` guarda `x`, `z` e não muda | médio |
| Quem calcula `Ctx.ausentes` | Só o validador passa esse campo (`validate.ts`, **M**) | pequeno |
| Save do mundo em `l-<lang>/world/…` com versão e migração | O mundo 3D só grava `l-<lang>/game/avatar` (`src/views/World3D.tsx`) | médio |
| Inventário persistido | `src/lib/rpg/items.ts` (**M**): "nada aqui grava" | pequeno |
| Diário de operações do mundo com união entre aparelhos | `kindOf` em `server/syncMerge.mjs` só une `l-xx/events/*` | pequeno com dispositivo no nome do documento, mais a regra de semeadura em `src/lib/sync.ts` (seção 6); médio se mexer no servidor |
| Id estável ligando morador da praça ao personagem do W06 | `Npc.id` em `city.ts` é `'q-' + q.kind`; `CharacterState.id` é do elenco da missão | pequeno; é da r7r7t2 (#185) |
| Relações entre NPCs e compromissos | `CharacterState` só tem a relação com o jogador | médio; RPG-28 |
| Política de avisos do mundo: categorias, silêncio, teto, pausa, resumo | `Prefs` tem `on`, `hora`, `ultimo` | pequeno, puro |
| Resumo de reentrada | `JournalWin` lista só missões do dia e marcas | pequeno |
| Web Push | I-179 adiado | grande; fora desta frente |
| Kit de época e overlay sazonal | Só as barracas e o palco de `PropKind` | conteúdo; r6r6t5 e r7r7t6 |

## 5. Riscos de colisão

### D-43: arquivos que pedem `check` verde e revisão do Codex

`src/lib/fsrs.ts`, `src/lib/schedule/**`, `src/lib/events.ts`, `src/contracts/**`, `src/lib/agentInbox.ts`.

O motor pode ficar inteiro fora dessa lista se seguir quatro regras:

1. **Importar, não editar.** `dayNo`, `dayMode`, `Block`, `EventLog` e `logEvent` são usados como estão.
2. **Fato do mundo não é `LearningEvent`.** Criar `EventKind` novo mexe em `EVENT_KINDS` e `validateEvent`, e cai na D-43 e na D-32 (contrato). O atalho contrário, gravar o fato com um `kind` que já existe, é pior: `xpFor` em `src/lib/game/economy.ts` paga XP a `drill` e `roleplay_turn` com resultado `ok`, e "a feira fechou por chuva" não é evidência de aprendizagem (D-03, D-35). Um `kind` desconhecido cairia no `default` de `xpFor` e pagaria zero, mas encheria o log de aprendizagem e os históricos do W02 com o que não é estudo.
3. **Evidência linguística dentro de um evento do mundo usa `kind` que já existe** (`roleplay_turn`, `listen`, `read_done`, `drill`, `dictation`), com `src` próprio, contexto em `meta` e `id` determinístico derivado do id do efeito, como `agentEventId` faz. Zero mudança de schema.
4. **O diário do mundo copia o padrão do `EventLog`, não a classe.** `EventLog` é tipado em `LearningEvent`. Generalizá-lo seria um PR em `events.ts`, com revisão. Se um dia valer a pena, é um PR separado e pequeno, só de extração.

Onde o risco é real: se r6r6t4 propuser registrar `assistida`/`independente` como campo de primeiro nível do evento (ideia da #175), isso é campo opcional novo em `LearningEvent`. É permitido pela D-32 (append-only), mas passa pela D-43. Enquanto não for decidido, cabe em `meta`.

Fora da D-43, mas sensíveis: `src/lib/sync.ts` (`LANG_COLS`, `MERGEABLE`) e `server/syncMerge.mjs` (`kindOf`). Mexer em `kindOf` muda o servidor de produção, e a proposta de persistência abaixo o evita. `src/lib/sync.ts` não dá para evitar de todo: a semeadura inicial do diário do mundo pede uma mudança pequena no cliente (seção 6, "Semeadura inicial do sync").

### Issue #122 (mundo conectado)

Arquivos ativos em `origin/mission/122` que o motor **não deve tocar**: `src/lib/world/worlds.ts`, `src/lib/world/region.ts`, `src/lib/world/regions/**`, `src/lib/world/navigation.ts`, `src/lib/world/atlas.ts`, `src/views/World3D.tsx`, `src/views/world3d/build.ts`, `src/views/world3d/engine.ts`, `src/views/worldConnected/**`, `src/views/CampaignRpg.tsx`, `server/static.mjs`, `vite.config.ts`, `vitest.config.ts`.

- **Id de região e de morador.** O modificador precisa de chaves estáveis. Hoje a `main` tem ids de `Building`, `Prop` e papel (`worlds.ts`); a #122 troca por `RegionDef` com `lots`, `props`, `residents`. O contrato de evento deve referenciar ids opacos (`string`) e deixar a resolução para um adaptador, para não quebrar quando a #122 entrar.
- **Viagem.** `Edge.viagem` em `quest.ts` (**M**) e `RegionExit` (**122**) descrevem a mesma travessia. O dia de jogo é por idioma: viajar não pode adiantar o dia da região de casa. Fica para r6r6t4 decidir se a volta conta como ato que encerra o dia.
- **Aplicar o modificador na cena** (esconder barraca, mover morador, trocar luz) exige ponto de entrada no motor 3D. `engine.ts` expõe `setNpcs(placed, stations)`, que serve para mudar quem está na praça sem editar o motor; luz e props não têm entrada. Esse pedido vai para a #122 como dependência, não como edição desta frente.

### Issue #141 (NPCs 3D)

Arquivos ativos em `origin/mission/141`: `src/lib/world/pilot.ts`, `src/lib/world/pilot-contract.json`, `src/lib/world/meshy-npcs.json`, `src/views/World3D.tsx`, `src/views/world3d/build.ts`, `src/views/world3d/engine.ts`, `scripts/world/**`.

- `drawResidents(seed, catalog)` sorteia seis aparências por semente, em ordem. Se o motor de eventos tirar ou puser um morador, a ordem muda e a aparência dos seguintes troca. A rotina deve esconder ou mover por id, sem refazer o sorteio, e o perfil sorteado deve ser gravado na primeira vez (é o que o RPG-29 pede; r7r7t2).
- `World3D.tsx`, `build.ts` e `engine.ts` são tocados pelas duas missões ao mesmo tempo. Uma terceira frente editando os mesmos arquivos garante conflito. Por isso a fronteira abaixo põe toda a lógica em arquivos novos.

### Outros

- **W22 (lembrete).** Se o aviso do mundo ganhar preferências próprias em outra chave, o aparelho passa a ter dois orçamentos de notificação. Estender `Prefs` com campos opcionais (lidos por `lerPrefs`, que já ignora o que não conhece) mantém um orçamento só.
- **Teto do db do Artifact.** `events.ts` documenta 25.000 documentos e 256 KiB por documento. Um documento por operação do mundo estouraria; por isso o lote mensal.
- **`Inventory.ops` cresce sem teto** (`items.ts`, **M**). Para o slice é irrelevante; antes de escalar, compactar por evento encerrado.

## 6. Fronteira de módulo proposta

Só texto. Nomes em curadoria.

```
src/lib/world/sim/          puro: sem React, db, DOM, rede nem relógio (tudo entra por parâmetro)
  clock.ts                  dia de jogo, fase do dia, janela por data real
  event.ts                  contrato de evento e máquina de estados
  triggers.ts               avaliação de gatilho e pré-condição
  modifiers.ts              composição de modificadores ativos → visão do mundo
  routine.ts                onde cada NPC está nesta fase; lista de ausentes
  journal.ts                diário de operações: aplicar, unir por id, dobrar em estado
  digest.ts                 resumo de reentrada
  notice.ts                 política de avisos (categorias, silêncio, teto)
  validate.ts               invariantes do conteúdo antes de entrar
src/lib/world/simStore.ts   única parte com efeito: lê e grava l-<lang>/world/… pelo store.ts
src/data/world/<lang>/      conteúdo declarativo: eventos, rotinas, calendário (JSON ou TS constante)
docs/specs/W24/fixtures/    fixtures da simulação desta frente (enquanto for só documento)
```

Fica em `src/lib/world/` porque é do mundo, mas em subpasta nova e arquivo novo: nenhum arquivo existente da #122 ou da #141 é editado. O núcleo `src/lib/rpg/` (**M**) continua dono de item, coleção e quest; `sim/` depende dele, nunca o contrário.

### Contratos de entrada e saída

| Módulo | Entrada | Saída | Não faz |
|---|---|---|---|
| `clock` | save do relógio; ato do jogador (`encerrar o dia`); `agora` em ms; fuso | dia de jogo; fase do dia; lista de janelas reais abertas | Não avança por tempo decorrido |
| `triggers` | definições de evento; dia de jogo; fase; janelas abertas; progresso (flags de quest, itens, relação); semente `(idioma, dia de jogo)` | eventos que podem abrir agora, em ordem estável | Não lê `Date.now()` nem `Math.random()` |
| `event` | definição; instância (estado atual); ação do jogador ou passagem de dia de jogo | próxima instância + lista de `Op` de efeito com id `evento:<id>@<versão>:<instância>:<efeito>`, ou recusa com motivo | Não grava; não paga XP; não aceita transição não declarada |
| `modifiers` | instâncias ativas; planta por ids opacos | visão: props escondidos ou acrescentados, estabelecimento aberto/fechado, pedidos e mercadorias trocados, clima e luz como rótulos | Não toca em three.js |
| `routine` | rotina declarada por NPC; fase do dia; modificadores | posição ou lugar de cada NPC; `ausentes` para o `Ctx` da quest; endereço alternativo para o diário | Não rerrola identidade |
| `journal` | estado dobrado; `Op` | estado novo; `repetida: true` quando o id já entrou | Não reordena por relógio de aparelho: a ordem é a do diário |
| `digest` | diário; marca da última visita; teto de itens | itens do resumo, com alvo ("Ir") | Não muda estado |
| `notice` | itens do resumo; preferências; `agora`; permissão; contexto (`Suporte`) | no máximo um aviso, ou o motivo de não avisar | Não chama `Notification`; quem mostra é a cola do W22 |
| `validate` | pacote de conteúdo + catálogo + quests | lista de problemas (vazia = entra) | — |
| `simStore` | idioma; `Op`s; `store.ts` | documentos gravados; estado carregado | Não roda regra de jogo |

Saídas para os sistemas que já existem:

- **Quest** (`src/lib/rpg/quest.ts`, **M**): recebe `Ctx.ausentes` de `routine`.
- **Inventário** (`applyOp`, **M**): recebe as `Op` de efeito.
- **Memória de personagem** (`remember`, `meet` em `scenario/memory.ts`): recebe o efeito "lembra disso".
- **Log de aprendizagem** (`logEvent`): recebe só evidência linguística, com id determinístico.
- **HUD e Hoje**: leem `digest`. **Cena 3D**: lê a visão de `modifiers` por adaptador que a #122 definir.

### Persistência proposta

Tudo por idioma, sem documento global do mundo.

| Caminho | Conteúdo | Fusão entre aparelhos |
|---|---|---|
| `l-<lang>/world/log/<aaaa-mm>~<dispositivo>~<parte>` | diário de operações em lote, como os eventos | cada aparelho escreve só nos seus documentos; "último vence" do servidor nunca perde operação |
| `l-<lang>/world/snap` | estado dobrado + versão do schema + versão do conteúdo, para abrir rápido | descartável: se divergir, redobra do diário |
| `l-<lang>/world/seen` | marca da última visita, para o resumo | "último vence" está certo |

Dia de jogo, estados de evento, inventário e compromissos são **derivados do diário**, como a D-04 faz com cards e campanha. O save é o diário; `snap` é cache. Carregar = listar `world/log`, unir por id, dobrar. Atualizar o conteúdo = versão no `Op` e migração pura no dobrar.

Ponto fraco conhecido: dois aparelhos sem rede que encerram o mesmo dia de jogo criam operações com ids diferentes para o mesmo ato. O id do ato deve ser derivado do conteúdo (`encerrar:<dia de jogo>`), não de relógio nem de sorteio, para que as duas colapsem na união.

**Semeadura inicial do sync.** Pôr `world/log` em `LANG_COLS` de `src/lib/sync.ts` não resolve sozinho o caso de quem joga no site antes de ligar o sync. São três fatos do código:

- Antes de `startSync` não há `writeHook` (`setWriteHook` só é chamado ali e em `connectWeb`), então nenhuma gravação anterior está em `SyncState.dirty`.
- Na primeira rodada, `SyncEngine.run` chama `seedPaths` (que percorre `LANG_COLS`) e marca para envio só o que casa com `MERGEABLE` (`cards`, `days`, `events`) ou `CHOICE` (`voice`).
- O resto só é marcado quando `seedAll` está ligado ou `device === 'artifact'`. `startSync` não passa `seedAll`, então no site vale só a regra do aparelho. O motivo está no comentário do próprio `run`: um navegador novo não pode subir padrões por cima do perfil real.

`l-<lang>/world/log/*` não casa com nenhuma das duas expressões. No site, o diário gravado antes de ligar o sync seria descoberto e deixado local: o outro aparelho não receberia essa história. Só os lotes regravados depois (o do mês corrente, no próximo `put`) subiriam.

O que precisa ser criado, junto com a entrada em `LANG_COLS`:

- Uma terceira classe de caminho na semeadura, ao lado de `MERGEABLE` e `CHOICE`: documento que pertence a um aparelho só (o dispositivo está no nome) e por isso sobe de qualquer aparelho. Algo como `/^l-[a-z]{2}\/world\/log\/[^/]+$/`. O risco que a regra do Artifact evita não existe aqui: o lote não nasce de padrão e nenhum outro aparelho escreve nele.
- Versão do envio: o `t` do próprio lote (instante da última operação), como `CHOICE` faz com `voice`, e não `0`. Em `resolve` de `server/syncMerge.mjs`, um documento comum com `t` menor que o `at` do servidor é recusado. Com `0`, um aparelho que perdeu o `sync/state` mas guardou os dados perderia para uma cópia mais velha do mesmo lote.
- Teste em `src/lib/sync.test.ts`: site com diário anterior ao sync, primeira rodada, lotes enviados; e o caso do `sync/state` perdido.
- `world/snap` e `world/seen` ficam fora dessa classe. O `snap` se refaz do diário e o `seen` pode valer só a partir da próxima gravação.

`src/lib/sync.ts` está fora da D-43, mas é o sync de produção: a mudança é pequena e merece PR próprio, antes do primeiro PR que grave o diário. Alternativa sem tocar no sync, mais frágil: a cola `simStore` regravar os próprios lotes depois que o sync liga, para o `writeHook` marcá-los. Ela depende de a cola saber que a semeadura ainda não correu, e esse estado (`st.seeded`) é interno do `SyncEngine`.

## 7. Encaixe na W24 e pontos para as próximas partes

A spec principal da W24 ainda não está nesta branch. Este arquivo entra como anexo de RPG-26 quando ela for consolidada, ao lado de [pesquisa-episodios-historicos.md](pesquisa-episodios-historicos.md) (RPG-27), [pesquisa-calendario-profissoes.md](pesquisa-calendario-profissoes.md) (RPG-30/31) e [pesquisa-vinculos-multirrota.md](pesquisa-vinculos-multirrota.md) (RPG-22 a 25).

- **r6r6t4 (contratos):** adotar ids opacos de região, NPC e prop; efeito como `Op` com id estável; proibir no schema qualquer gatilho de encerramento por tempo real; versão em toda definição.
- **r6r6t5 (feira e capítulo de 1845):** duração em dias de jogo; o capítulo histórico é uma instância com save próprio dentro do mesmo diário, e a volta à linha principal é uma `Op`.
- **r6r6t6 (agência e avisos):** escrever a política em cima de `deveNotificar`, com o resumo dentro do app como canal principal.
- **r6r6t7 (simulação):** testar o invariante de ausência da seção 2 e a união de dois diários de aparelhos diferentes.
- **r7r7t2 (#185, identidade):** id estável de NPC e perfil sorteado gravado; este inventário só aponta a dependência.

### Em curadoria do dono

- Se a fase do dia segue a hora real do aparelho ou é escolhida na sessão.
- O que conta como "encerrar o dia" (dormir em casa, sair da praça, botão no diário).
- Se a reentrada depois de muito tempo anda um dia de jogo ou nenhum.
- Teto de itens do resumo e teto semanal de avisos do sistema.
- Se o aviso do mundo divide o orçamento diário com o lembrete de revisão.
- Reabrir ou não o I-179 (Web Push).

### Adiado, com motivo e gatilho

| Item | Motivo | Gatilho de retomada |
|---|---|---|
| Web Push para avisos do mundo | pede chave, agendador e migration no servidor; manda dado a serviço de push de terceiros | o mesmo da D-88: PWA em uso no iPhone e `.ics` insuficiente |
| Tempo real com recuperação como regra de estado | risco direto contra "nenhuma perda por ausência"; custo de teste alto | playtest mostrar que o mundo parece parado entre sessões mesmo com o resumo de novidades |
| União por id no servidor para o diário do mundo | muda `server/syncMerge.mjs` em produção | o padrão de documento por dispositivo passar de 1000 documentos por coleção ou ficar lento de dobrar |
| Generalizar `EventLog` para servir aos dois diários | PR em arquivo da D-43 | segunda cópia do padrão divergir da primeira |
| Dia e noite na cena 3D | `engine.ts` é ativo na #122 e na #141 | a #122 entrar na `main` e expor entrada para luz e props |

## Fontes externas

Consultadas em 04/12/2026, todas com resposta HTTP 200.

- Chrome for Developers, "Richer offline experiences with the Periodic Background Sync API": <https://developer.chrome.com/docs/capabilities/periodic-background-sync>
- MDN, "Web Periodic Background Synchronization API" (disponibilidade limitada): <https://developer.mozilla.org/en-US/docs/Web/API/Web_Periodic_Background_Synchronization_API>
- WebKit, "Web Push for Web Apps on iOS and iPadOS": <https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/>
- Chrome for Developers, "Notification Triggers" (desenvolvimento encerrado): <https://developer.chrome.com/docs/web-platform/notification-triggers>
- MDN, "Push API": <https://developer.mozilla.org/en-US/docs/Web/API/Push_API>
- MDN, "ServiceWorkerRegistration: showNotification()": <https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification>
- MDN, "Notification: requestPermission()": <https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static>
- MDN, "Page Visibility API" (timers em aba de fundo): <https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API>
