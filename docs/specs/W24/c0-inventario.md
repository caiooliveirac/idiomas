# W24 · C0 — Inventário do código de campanha e proposta de fronteiras

Parte r2t1 da missão #168 (issue #172). Levantamento, sem mudar código. Requisitos: [docs/rpg-visao-backlog.md](../../rpg-visao-backlog.md) (RPG-01 a RPG-15 e checkpoints C0–C4; os itens RPG-16 a RPG-31 aparecem aqui só quando mudam uma fronteira). Este documento referencia o backlog, não o substitui.

**Base lida.** `origin/main` em `0c99ba1` (04/12/2026). Toda citação `arquivo:linha` vale nesse commit. A branch `mission/168` partiu de `5e9be27`; nela `src/lib/game/**`, `src/lib/scenario/**`, `src/lib/mastery/**`, `src/lib/events.ts`, `src/lib/director.ts` e `src/contracts/index.ts` são idênticos aos da `main` (conferido com `git diff --stat HEAD origin/main -- src server`), mas `src/lib/rpg/**` (PR #201), `src/lib/world/scenes.ts` e o backlog só existem na `main`. Os branches `origin/mission/122` (`fc3c44c`), `origin/mission/141` (`b9cbd8b`) e `origin/mission/137` (`716f397`) foram lidos sem alteração.

**Convenção.** "Existe" = está no código da `main`. "Proposta" = caminho ou contrato que ainda não existe. Nenhum número de balanço novo é proposto aqui.

## Conclusão

1. **A campanha atual é uma camada de leitura sobre o log de eventos.** Base Lv, Job Lv, stats, skills, fera, combos, troféus e missões do dia são funções puras de `LearningEvent[]` e dos cards; quase nada é estado próprio. O que se grava em `l-<lang>/game/*` são sete documentos pequenos (melhor marca, foco, bestiário, chefe da semana, missões do dia, troféus, avatar). Isso é bom para o RPG: nível e stat não precisam de migração, só de novos consumidores.
2. **Não existe moeda gastável, inventário, reputação, NPC com identidade persistente, relógio de mundo nem conversa por voz bidirecional.** A "moeda" de hoje é o XP de maestria (`src/lib/game/economy.ts:1`), que não se gasta. D-84, D-85 e D-89 dizem que nada na Campanha, no mundo ou no HUD paga XP nem cria moeda. RPG-06 e RPG-12 pedem o contrário de D-84 num ponto (loja); isso exige um adendo de decisão antes de código, e a proposta abaixo o isola num ledger separado do XP.
3. **Há três coisas chamadas "quest" e duas chamadas "director".** `src/lib/game/quests.ts` (missões do dia do W08, apontam para evidência), `src/lib/scenario/**` (cenários do W06, com fases e notas) e `src/lib/rpg/quest.ts` (grafo do núcleo novo, PR #201, ainda sem UI nem persistência). `src/lib/director.ts` (plano do dia, W09) e `src/lib/scenario/director.ts` (escolha de cenário). O contrato de RPG-01 precisa dar nome distinto a cada um antes do fan-out.
4. **O caminho seguro para a evidência é um só:** toda ação linguística do RPG vira `LearningEvent` pelos tipos que já pagam (`xpFor`, `src/lib/game/economy.ts:55`), com `item` estável, e o estado de mundo (item, moeda, vínculo, quest) vai para um ledger próprio que nunca entra em `xpFor`. O risco de crédito duplo está nas chaves `dia|tipo|item` (seção 6).
5. **Fronteiras:** o RPG cabe em diretórios novos sob `src/lib/rpg/` (lógica pura) e `src/views/rpg/` (UI 2D sobre o mundo), com `src/data/rpg/<região>/` para conteúdo. `World3D.tsx`, `world3d/engine.ts`, `world3d/build.ts`, `worlds.ts`, `CampaignRpg.tsx`, `events.ts`, `contracts/index.ts`, `state.tsx`, `store.ts` e `sync` ficam como arquivos de integração coordenada. Os três primeiros já estão sendo editados por #122 e #141 (seção 5).

## 1. Tabela módulo a módulo

Estado persistido: caminhos do `db` (KV do Artifact ou do site). `<lang>` é o código de `src/lib/languages.ts`. "—" = nada.

### 1.1 Jogo (W08) — `src/lib/game/`

Todos os arquivos desta pasta são puros (não tocam em `db`, DOM nem relógio); quem grava são as telas.

| Arquivo | O que faz hoje | Estado persistido (quem grava) | Eventos | Testes |
|---|---|---|---|---|
| `economy.ts` | XP de maestria por evento (`xpFor`, :55) e soma com regra de 1ª tentativa (`xpLedger`, :111); trilha do evento (`trackOf`, :92) | — (derivado do log) | lê todos; não emite | `economy.test.ts` (20) |
| `levels.ts` | Stats 1–99 (`stats`, :87), Base Lv (`baseLv`, :102), 15 skills (`skillTree`, :143), Job Lv (`jobLv`, :178), ficha (`sheet`, :183) | — | lê; não emite | `levels.test.ts` (13) |
| `rpg.ts` | Fera da semana (`beast`, :86), foco (`pickFocus`, :111), equipamento (`gearOf`, :132), combos (`combos`, :179), bestiário (`recordKill`, :219) | `l-<lang>/game/focus` (`CampaignRpg.tsx:39,84`); `l-<lang>/game/bestiary` (`CampaignRpg.tsx:40,74`) | lê; não emite | `rpg.test.ts` (13) |
| `quests.ts` | Missões do dia: candidatas (`candidates`, :52), sorteio por (idioma, dia) (`pickQuests`, :85), conferência por eventos do dia (`checkQuest`, :96) | `l-<lang>/game/quests-<dia>` (`CampaignDepth.tsx:20,52`) | lê; não emite | `depth.test.ts` (26, junto com hero/trophies/leech) |
| `boss.ts` | Chefe semanal: máquina de estados em duas fases com 48 h (`bossNext`, :76), validação de itens inéditos (`checkItems`, :55), visão (`bossView`, :123) | `l-<lang>/game/boss-<semana>` (`Boss.tsx:14,46`) | a tela emite `drill` com `src: 'boss'` (`Boss.tsx:74`) | `boss.test.ts` (13) |
| `tracks.ts` | Territórios por trilha (`tracks`, :56), contagem de evidência (`evidence`, :40), fala de missão (`missionSpeak`, :34), galáxia (`galaxy`, :87) | `l-<lang>/game/best` (`Campaign.tsx:149,152`) | lê; não emite | `tracks.test.ts` (9) |
| `hero.ts` | Ficha por territórios e posto (`hero`, :31; `RANKS`, :23), mapa em colmeia (`hexMap`, :53) | — | — | `depth.test.ts` |
| `week.ts` | Semana ISO, meta adaptativa e congelamento (`weekRec`, :37; `weekState`, :51), plantão como bloqueio da agenda (`toggleShieldBlock`, :107) | — aqui (os dias vêm de `studiedDays()`/`shieldDays()` de `src/state.tsx`, `Campaign.tsx:27`) | — | `week.test.ts` (13) |
| `trophies.ts` | 18 conquistas por evidência (`TROPHIES`, :109) e junção com o já gravado (`trophies`, :135) | `l-<lang>/game/trophies` (`CampaignDepth.tsx:138,141`) | lê; não emite | `depth.test.ts` |
| `leech.ts` | Chefe das sanguessugas (`leechBoss`, :28; `tamed`, :21) | — | lê `review` | `depth.test.ts` |
| `city.ts` | Seis estações (`stations`, :32) e moradores com desafio tirado do estado (`npcs`, :62); cumprimento por idioma (`GREET`, :17) | — | — | dentro de `levels.test.ts` (importa `stations`, `npcs`, :8) |

Telas: `src/views/Campaign.tsx` (lê o log com `readEvents`, :31, e soma com `xpLedger`, :47), `CampaignRpg.tsx` (monta fera, ficha e cidade, :36–:75, e passa o HUD, :92), `CampaignDepth.tsx` (missões, troféus, mapa), `CityMap.tsx` (canvas 2.5D; "Nada aqui paga XP", :4), `Boss.tsx` (única tela do jogo que emite evento, :74). Outro documento na mesma pasta: `l-<lang>/game/avatar` (`World3D.tsx:145,148`).

### 1.2 Evidência, maestria e persistência (W01, W02, W09, W19)

| Arquivo | O que faz hoje | Estado persistido | Eventos | Testes |
|---|---|---|---|---|
| `src/lib/events.ts` (D-43) | Log único por idioma. 13 tipos (`EventKind`, :22–25): `review`, `mark_word`, `read_done`, `listen`, `output_recast`, `dictation`, `shadowing`, `mine`, `roleplay_turn`, `drill`, `card_add`, `card_delete`, `encounter`. `logEvent` (:355) é a única entrada; `readEvents` (:372) une os lotes por id | `l-<lang>/events/<aaaa-mm>~<aparelho>~<parte>` (`evPath`, :310; lote até 180 KB, evento até 32 KB). Fila local em `localStorage` | define todos | `events.test.ts` (31) |
| `src/contracts/index.ts` (D-43) | Só reexporta os contratos de `events`, `fsrs` e `agentInbox` (:6–11); "log é append-only, só campos opcionais" (:2–4) | — | — | via `events.test.ts` |
| `src/lib/store.ts` | Porta de persistência: `db` do Artifact ou `localStorage`. Raiz `data/users/<uid>/` ou `local/` (`P`, :32). `list` corta em 1000 documentos no `db` (:58) | tudo passa por aqui | — | sem teste |
| `src/state.tsx` | Estado do app e gravações: `global`, `l-<c>`, `l-<c>/cards/<id>`, `days/<dia>`, `texts`, `listen`, `meta/*`, `library`, `scn/drafts`, `inbox`, `agent/summary` (`lp`, :93) | idem | `card_add`, `card_delete`, `review` de agente com id `ea:<rid>` | sem teste |
| `src/lib/mastery/evidence.ts` | Converte eventos em evidência de domínio. **Só quatro tipos entram:** `review`, `mark_word`, `encounter`, `output_recast` (`fromEvents`, :21; cabeçalho :6–10: "demais kinds → sem evidência de domínio") | — | lê | `evidence.test.ts` (8) |
| `src/lib/mastery/bkt.ts`, `index.ts` | BKT com esquecimento por nível (`rec`, `rcl`, `cmp`, `prd`, `trf`, `ret`), rótulos e instantâneo (`build`, `index.ts:33`) | `l-<lang>/meta/mastery` (cache; gravado em `src/views/Mastery.tsx:41`) | lê | `bkt.test.ts` (12) |
| `src/lib/mastery/prereq.ts`, `queue.ts`, `session.ts`, `misconceptions.ts`, `neighbors.ts` | Grafo de pré-requisitos, fila do dia, sessão intercalada, padrões de erro | — | lê | 9, 6, 8, 19 |
| `src/lib/director.ts` | Plano do dia, puro (`plan`, :76): cards primeiro, bloco de contraste, sondagem, divisão por modalidade, âncora | — | — | `director.test.ts` (23) |
| `src/lib/fsrs.ts`, `src/lib/schedule/**` (D-43) | FSRS-5/6, agenda, otimizador | estado do card dentro de `l-<lang>/cards/<id>`; agenda em `global` | consome `review`, `encounter` | `schedule/*.test.ts` |
| `src/lib/sync.ts`, `server/sync.mjs`, `server/syncMerge.mjs` | Sync do W19. Fusão por tipo de caminho (`kindOf`, `syncMerge.mjs:20–25`): card (agendamento de quem tem mais `reps`), dia (**máximo** por contador, `mergeDay`, :45–56), eventos (união por id), **todo o resto: vence o último que gravou** (:91–93) | `sync/state`; Postgres `sync_doc` | — | `sync.test.ts` (9), `syncMerge.test.ts` (12) |
| `src/lib/agentInbox.ts` (D-43) | Valida e aplica pedidos de agentes; aceita `scenario.draft` | `l-<lang>/inbox/<id>` | — | `agentInbox.test.ts` (30) |

Fatos que pesam no RPG:

- **XP não é gravado.** É recalculado do log a cada leitura (`xpLedger`, `economy.ts:111`).
- **A assistência só existe como `hints?: number`** (`events.ts:59`). Não há campo "assistida".
- **`EVENT_V = 1` é gravado em cada evento (`events.ts:20`, :78) e nunca é conferido.** Não há função de migração de save; o app funde o que leu com os padrões (`{ ...defaultProfile(), ...prof }`, `state.tsx:105`).
- **O dedupe do log é por `id`** (`events.ts:254`, :278–280, `mergeEvents` :191). Não há dedupe por conteúdo.
- **O domínio (BKT) não vê `roleplay_turn`, `drill`, `dictation`, `listen` nem `shadowing`.** Uma conversa na praça hoje renderia XP (pela campanha) e nenhuma evidência de domínio (pelo W09).
- **O sync não tem lista de prefixos:** qualquer caminho válido sincroniza (`pathOk`, `syncMerge.mjs:16`). Mas só `cards`, `days` e `events` de `l-<xx>` têm fusão (`MERGEABLE`, `sync.ts:47`). A semeadura inicial percorre uma lista fixa de coleções por idioma, que já inclui `game` e `scn` e não inclui `rpg` (`LANG_COLS`, `sync.ts:52–53`).

### 1.3 Cenários (W06) — `src/lib/scenario/`

| Arquivo | O que faz hoje | Estado persistido | Eventos | Testes |
|---|---|---|---|---|
| `types.ts` | Tipos: `MissionDef` (:62), `PhaseDef` com um único `next` (:46), `EndingDef` (:57), `MissionRun` com `v: 1` (:92), `Proposal` do LLM (:129), `CharacterState` (:149) | — | — | — |
| `engine.ts` | Motor puro: `step` (:78) recebe o estado e a proposta do LLM, aceita só o que confere (citação literal, pré-requisito, passo máximo de variável, ±1 de relação por turno) e devolve o estado novo; `finish` (:200), `grade` (:227), `retry` (:242) | — (não grava) | monta `EvidenceEvent` com id `<run>-<turno>-<resultado>-<item>` e `item: <missão>/<item>` (:91): um por turno (:94), por objetivo aceito (:110), por revelação (:111, :126), por alvo usado (:157) e pelo final (:205) | `scenario.test.ts` (45 `it`), `families.test.ts` (11 `it`, parametrizados) |
| `evidence.ts` | Ponte para o log: `toEventInput` (:8) vira `roleplay_turn` com `src: 'missoes'`, `meta.w06`, `meta.quote` (:9–13). Turno → `done`; final → ok/partial/fail; objetivo, revelação e alvo → `ok`. **Não preenche `hints`** | — | o id do evento é o da evidência; reenviar não duplica (:2) | idem |
| `store.ts` | Persistência por idioma com cache | `l-<lang>/scn/active`, `scn/runs/<id>`, `scn/chars/<char>`, `scn/stats`, `scn/drafts/<id>` (`lp`, :17; cabeçalho :2–6) | — | idem |
| `memory.ts` | Memória de personagem: até 40 entradas (`MEM_CAP`, :7), poda por nota (:32), `recall` devolve 5 (:23), `meet` limita relação a ±2 por encontro (:37–41), `forget` (:52) | dentro de `scn/chars/<char>` | — | idem |
| `validate.ts` | Validador estático: ids, referências, ciclos de pré-requisito, caminho de fases **linear** (`phasePath`, :70–75) e **um** teste de final: existe sucesso no melhor caso (`pathProblems`, :76–89) | — | — | idem |
| `director.ts` | Escolhe as construções-alvo da sessão em código (`pickTargets`, :9) | — | — | idem |
| `normalize.ts` | Confere se a citação está de fato na fala do aluno, em qualquer escrita (`quoteIn`) | — | — | idem |

Tela: `src/views/Missions.tsx` chama `logEvent(toEventInput(…))` a cada passo (:173) e no fim (:183). Sem Claude não começa missão (`!caps.ai`, :136–137): **não há caminho offline na UI**, embora o motor aceite proposta nula. Dica e opções são estado local da tela e não vão para o log. Conteúdo: 10 missões em `src/data/missions/` (consulta, aluguel, aeroporto, congresso, pitch, detetive, escape, mercado, negociacao, entrevista).

### 1.4 Núcleo RPG novo (PR #201) — `src/lib/rpg/`

Código puro, sem import de `db`, `store` ou `events`; nenhum arquivo fora da pasta o importa. Não grava, não emite evento, não tem UI.

| Arquivo | O que faz hoje | Estado persistido | Eventos | Testes |
|---|---|---|---|---|
| `items.ts` | Catálogo tipado (`ItemDef`, :10) e inventário com operações idempotentes: `applyOp` (:57) devolve `repetida: true` se o id da operação já está em `inv.ops` (:58, :77). Item `protegido` não se vende nem descarta; `unico` tem teto 1. "nada aqui grava, chama rede ou paga XP (D-84)" (:2) | — | — | `rpg.test.ts` (18 `it`) |
| `collections.ts` | Conjuntos, progresso com pista das peças que faltam (`progress`, :21) e montagem atômica (`montar`, :30) | — | — | idem |
| `quest.ts` | Quest como grafo: nós com checkpoint e 5 níveis de ajuda, arestas com requisitos, itens, desafio, viagem e montagem (`Edge`, :12; `QNode`, :32; `QuestDef` com `version`, :44–46). `step` (:113) só aceita aresta declarada; chave de recompensa `quest:<id>@<versão>:<op>` (`opIdOf`, :90); ajuda a partir do nível 4 marca a evidência como assistida (`ASSISTED_FROM`, :78; :135) | — (o `Run` tem `version`, :65, mas ninguém o grava) | devolve `Evidence` como dado (:55); **não** vira `LearningEvent` | idem |
| `validate.ts` | Anti-softlock: busca em largura sobre (nó, checkpoint, flags, inventário, operações) (`validate`, :129); reprova final inalcançável, NPC único, item perdido sem caminho, viagem sem volta e recompensa que paga duas vezes | — | — | idem |
| `pilot.ts` | Missão-piloto `piloto-mapa` v1 como fixture: casa `de-altstadt`, segunda região `fr-saint-claire` (:6, :71), variantes A0 e B1 | — | — | idem |

Não há campo de preço nem de moeda: `OpKind` lista `comprar` e `vender`, mas nenhuma operação mexe em saldo. `ItemDef`, `Inventory` e `CollectionDef` não têm versão de schema.

### 1.5 Mundo 3D (W21) e HUD (W23)

| Arquivo | O que faz hoje | Estado persistido | Eventos | Testes |
|---|---|---|---|---|
| `src/lib/world/worlds.ts` | Planta pura por idioma: `World` (:47), `DE_WORLD` "Altstadt am Markt" (:159–160), `ES_WORLD` "Plaza Mayor" (:277–278), cidade genérica para os outros 23 (`genericWorld`, :348; `worldFor`, :368); colisão por caixas e círculos (`colliders`, :400; `resolve`, :416); moradores postos perto da porta do papel (`placeNpcs`, :445). "Nada aqui paga XP" (:5) | — | — | `worlds.test.ts` (25) |
| `src/lib/world/scenes.ts` | Palavras de cena por morador, para filtrar as frases humanas (`sceneWords`, :28; `inScene`, :32) | — | — | `scenes.test.ts` (3) |
| `src/lib/world/kit.json` | 32 arquivos do kit, todos `CC0-1.0`, com autor, origem, bytes e sha256 | — | — | conferido em `worlds.test.ts` |
| `src/views/World3D.tsx` | Tela: 3D ou fallback 2.5D, modo Jogar, conversa, portas, teclado e joystick. `openGo` (:194–205) decide o que cada porta abre | `l-<lang>/game/avatar` (:145, :148); `localStorage` `idiomas.campanha.vista` (:36), `idiomas.campanha.jogo` (:37), `idiomas.mundo.voz` | não chama `events.ts`; ao sair de uma atividade dispara o evento de DOM `REFRESH_EVT` (:39, :186–187) | sem teste |
| `src/views/world3d/engine.ts` | Motor three.js. Interface `Engine` (:31–49): `stick`, `roll`, `turn`, `interact`, `setNpcs`, `setQuality`, `pose`, `walkTo`, `project`, `setInput`, `dispose` | — | — | sem teste |
| `src/views/world3d/build.ts` | Constrói prédios, objetos e bonecos; carrega kit e pacote HD (`loadKit`, :44; `person`, :440) | — | — | sem teste |
| `src/views/world3d/textures.ts` | Texturas desenhadas em canvas | — | — | sem teste |
| `src/views/world3d/hud/Hud.tsx` | Retrato, minimapa, rastreador, barra de skills e janelas (ficha, skills, fera, mapa, diário). "nada paga XP" (:2) | — | — | — |
| `src/views/world3d/hud/Duel.tsx` | Revisão de card como encontro; a nota passa por `rateCard` com `where: 'mundo'` (:60) | `localStorage` `idiomas.mundo.voz` | `review`, pelo mesmo `src/views/reviewCore.ts` da aba Cards | — |
| `src/views/world3d/hud/Radio.tsx` | Escuta como encontro; `playEpisode` com `where: 'mundo'` (:41) | episódio gerado, pelo mesmo caminho da aba Ouvir | `listen`, pelo mesmo `src/views/listenCore.ts` | — |
| `src/views/world3d/hud/Interior.tsx` | O que abre ao entrar numa casa: a aba inteira (`ROOMS`, :8) | — | os da aba | — |
| `src/views/world3d/hud/marks.ts` | Lógica pura do mapa (`mapMarks`, :49) | — | — | `marks.test.ts` (5) |
| `src/views/world3d/hud/realLines.ts` | Frases gravadas por pessoas para a abertura do morador (`pickScene`, :25; `realLinesFor`, :45) | — | — | `realLines.test.ts` (3) |

Fatos do motor que pesam no RPG:

- **Não existe "Freiburg" no mundo.** O alemão é "Altstadt am Markt" (`worlds.ts:160`), com Stadtarchiv, Stadtbibliothek, Apotheke, Bäckerei Schmidt, Funkhaus, Klinikum, Gründerzentrum e Turnhalle. "Freiburg" só aparece em `src/lib/rpg/pilot.ts:46`, no ROADMAP e no CLAUDE.md.
- **Não há navmesh nem busca de caminho.** O clique para andar traça uma reta até o alvo e desiste se travar (`engine.ts:246–266`, :404–417).
- **Morador é estático.** Vira para o jogador e acena (`engine.ts:432–438`). Não anda, não tem agenda nem hora do dia; rotina é o item aberto I-169 (`docs/specs/W21-mundo-3d.md:124`). `Npc` (`city.ts:47`) e `MissionNpc` (`worlds.ts:41`) não têm campo de horário.
- **Não há interior 3D.** Entrar esconde o canvas e mostra uma tela React por cima (`World3D.tsx:345`, :486–495).
- **O motor não tem ponto de extensão para comportamento de NPC nem para overlay de cena.** Os bonecos vivem num fechamento (`engine.ts:165`); `setNpcs` reconstrói todos (:498). Decoração sazonal hoje exigiria editar `World.props`/`decor` ou o próprio motor.
- **Guardas de desempenho que existem:** pixel ratio 1,75 (alto) ou 1 (leve) (`engine.ts:72`), sombra e pós-processamento só no alto, rebaixamento automático após quadros lentos (:386), laço parado fora da tela (:277, :381). Não há `InstancedMesh` nem LOD.
- **Nenhuma moeda na tela.** O HUD recebe `{sheet, beast, quests, week, focus, cls, gear, due}` (`CampaignRpg.tsx:92`).

A spec do W23 já tem uma seção que liga cada peça do HUD aos RPG-xx e fixa a fronteira: a thread do mundo é dona de NPCs, cidade e cena; o W23, das janelas, balão, mapa e encontros (`docs/specs/W23-hud-jogo.md:72–88`).

### 1.6 Voz (W11, W19) e servidor

| Arquivo | O que faz hoje | Estado persistido | Eventos | Testes |
|---|---|---|---|---|
| `src/lib/claude.ts` | Capacidades do Artifact (`sample`, `tts`, `dictation`, :13–15) e `speak` (:93) com a cadeia: ElevenLabs pelo servidor do site (:97) → voz do host no Artifact → `speechSynthesis` | — | — | — |
| `src/lib/speech/eleven.ts` | Só no site: toca o mp3 pronto do morador (`bakedClip`, :16, casa pelo texto exato) ou pede `/api/tts`; `speakSituation` (:105) toca reação pronta | — (status em memória) | — | — |
| `src/lib/speech/useListen.ts` | Gancho sobre o **ditado do host** (`caps.dict`): devolve só texto, sem áudio | — | — | — |
| `src/lib/speech/VoiceTurn.tsx` | Botão "Falar": toca para abrir, toca para enviar (alternância, não segurar). Usado em `Missions.tsx:218` | — | — | — |
| `src/lib/speech/recorder.ts` | `MediaRecorder` para o aluno se ouvir; o áudio fica na memória da página (`startRecording`, :13) | — | — | — |
| `src/lib/speech/compare.ts` | Compara texto-alvo e transcrição (WER/CER); não é nota de pronúncia (`compare`, :105) | — | — | `compare.test.ts` (21) |
| `src/lib/speech/cycle.ts`, `history.ts` | Ciclo Ouvir → Digitar → Falar | `l-<lang>/meta/speech` (`history.ts:6`) | — | `cycle.test.ts` (7) |
| `src/lib/speech/events.ts` | Monta o evento `encounter` com as palavras erradas (`speechEncounter`, :29) | — | `encounter` (gravado em `Train.tsx:24`) | `events.test.ts` (7) |
| `src/lib/voices.ts` | Catálogo de vozes e elenco: `npcVoice` (:67) dá a mesma voz ao mesmo morador (mapa `npcs` de `src/data/voices.json` ou hash do id) | `l-<lang>/voice` (:19, :36) | — | `voices.test.ts` (8) |
| `server/tts.mjs` | `GET /api/tts`: chama a ElevenLabs com `ELEVENLABS_API_KEY` do `.env` (:29, :108) quando a frase não está no disco; cache por sha256; teto diário 20.000 e mensal 200.000 caracteres (:38–39), 20 frases novas por minuto, texto ≤ 450 (:17) | `<IDIOMAS_MEDIA_DIR>/tts/<lang>/<aa>/<sha>.mp3` e `ledger.json` | — | `tts.test.ts` (10) |
| `server/speak.mjs` | `GET /api/speak`: links ao vivo de Forvo, Wikimedia, Tatoeba, Shtooka e dictionaryapi; não grava áudio | — | — | `speak.test.ts` (13) |
| `server/static.mjs` | Único servidor HTTP; rotas em :157–169 | — | — | `static.test.ts` (6) |
| `server/mcp.mjs`, `sync.mjs` | MCP só JSON, sem SSE; rodada de sync com `MAX_PUSH = 200` e `MAX_DOC = 260 KB` (`sync.mjs:6–7`) | Postgres `sync_doc` | — | — |
| `audio/de/npc/script.json` | 37 falas prontas de moradores em `eleven_v4` (37 mp3 em `audio/de/npc/`) | arquivos no git | — | conferido em `voices.test.ts` |

O que **não** existe: WebSocket, streaming, WebRTC, reconhecimento de fala no servidor (Scribe), agente de conversa da ElevenLabs, autenticação por usuário nas rotas (`/api/tts` e `/api/speak` não conferem nada no código; a borda é o Cloudflare Access da D-75), cota por usuário, expiração do cache de TTS, fluxo de consentimento do microfone. No checklist da W19 seguem abertos "Agente de conversa do alemão" e "Scribe no site" (`docs/specs/W19-sync-voz.md:47–48`). O Artifact não alcança o servidor (gatilho da D-90).

Dois desencontros de documentação, só registrados: `docs/audio-elevenlabs.md:3–5` ainda diz que não há chave no servidor e que o servidor não chama a ElevenLabs, o que a D-90 e `server/tts.mjs` contradizem; a D-90 fala em "8 vozes no elenco e 3 moradores fixos" e `src/data/voices.json` já tem mais.

## 2. Como cada número é calculado hoje

Tudo abaixo deriva do log de eventos do idioma (`readEvents(code)`, `Campaign.tsx:31`) e dos cards. Nada é comprado, distribuído ou digitado.

| Sistema | Função e linha | Regra | Evidência de origem |
|---|---|---|---|
| **XP de maestria** (a única "moeda") | `xpFor`, `economy.ts:55–89`; `xpLedger`, `economy.ts:111–139` | 10 sem pista, 3 com pista, 0 no erro (`XP_FIRST`, `XP_HINT`, :17–18; `baseOf`, :48). Card: vezes `(1−R)/(1−alvo)`, teto 3, 0 se adiantado (`reviewWeight`, :42–46). Fora de card: vezes o fator da modalidade (`MOD_FACTOR`, :24: ler 1, ouvir 1,25, falar e escrever 1,5). Só o 1º evento de `dia\|tipo\|item` paga (:117–121). Recast sem `item`: no máximo 5 por dia (`RECAST_DAY`, :23; :123–127) | Tipos que pagam: `review`, `listen` com `meta.comprehension`, `dictation`, `shadowing` com nota medida, `output_recast`, `drill`, `roleplay_turn` (:56–85). `result: 'done'`, `'fail'` e autoavaliação (`meta.self` sem `asr`) pagam 0 (:61–63) |
| **Base Lv** | `baseLv`, `levels.ts:102–107`; `baseNeed`, :100 | XP total para o nível L = `round(50·(L−1)^1,6)`, teto 99 (`BASE_K`, `BASE_EXP`, `BASE_MAX`, :98) | `evidence().total` (`levels.ts:37–63`), que repete a regra de 1ª tentativa do `xpLedger` (:44–48) |
| **Stats 1–99** | `stats`, `levels.ts:87–94`; `statLevel`, :81–84; tabela `STATS`, :69–76 | `1 + floor((pontos/passo)^0,8)`, teto 99. Memória, Ouvido, Leitura, Voz, Pena = XP da trilha (passo 100 para Memória, 40 nas outras). Retenção = `3 × erros recuperados + lembranças ≥ 21 d` (:89), passo 3. Cumulativo: não desce | `ev.xp[trilha]`; `recoveredIn` (`rpg.ts:158–171`: mesmo item errado antes e certo de primeira em outro dia); `longRecalls` (`rpg.ts:174–175`) |
| **Trilha do evento** | `trackOf`, `economy.ts:92–99` | `review` → vocab; depois pela `modality` (listen → ouvir, speak → falar, write → escrever, read → ler) | campo `modality` do evento |
| **Skills (15)** | `skillTree`, `levels.ts:143–175`; `make`, :128–135; `chain`, :137–141 | 5 classes × 3 degraus. Abre se a anterior não está travada e os requisitos de evidência batem; nível = `1 + floor(progresso/passo)` até `max` (5, 5, 3). **O único efeito é "+% de dano na fera" quando a classe é o foco** (`pct`, :147; `SKILL_BONUS`, :120: 3 %, 4 %, 10 % por nível) | nível de stat, territórios (`hero().attrs[].won`), contagem de acertos limpos por tipo (`ev.clean`, `levels.ts:58`), erros recuperados, lembranças longas |
| **Job Lv** | `jobLv`, `levels.ts:178`; `JOB_MAX`, :177 | `1 + soma dos níveis das 15 skills` (máximo 66). Não há ponto para distribuir | o mesmo das skills |
| **Classe** | `hero`, `hero.ts:42`; `CLASS_PT`, `levels.ts:118` | rótulo da trilha com maior fração de territórios ("Memorista", "Ouvinte", "Leitor", "Orador", "Escriba"; empate → "Equilibrado") | territórios |
| **Trilhas e territórios** | `tracks`, `tracks.ts:56–82`; `evidence`, :40–49; limiares, :18–22 | Vocab: cards maduros (S ≥ 21 d, `mature`, :25) em 50…4000. Ler: textos reais com cobertura ≥ 97 %. Falar: falas comparadas ≥ 85 % ou objetivo de missão por voz (`missionSpeak`, :34–35). Escrever: ditado, recast ou item do chefe certos (:45). Ouvir: horas de input abrem, 5 escutas com média ≥ 80 % conquistam (:63–71). Só Vocab tem "patrulha" (melhor marca gravada, :58–59) | cards + eventos `read_done`, `shadowing`, `roleplay_turn`, `dictation`, `output_recast`, `drill` (chefe), `listen`; horas de `totalH` |
| **Posto** | `hero`, `hero.ts:31–45`; `RANKS`, :23–26 | 8 postos pelo total de territórios (0, 1, 3, 6, 10, 15, 21, 28) | territórios |
| **Moeda gastável** | não existe | `economy.ts:1` chama o XP de "uma moeda só"; `quests.ts:7`: "Missão não paga XP nem nada que se troque"; D-84: "Continua fora: ponto para distribuir, loja e ranking"; D-89: "nada no HUD paga XP nem cria moeda" | — |
| **Fera da semana** | `beast`, `rpg.ts:86–104`; `beastFor`, :47–49; `ghostXp`, :58–61; `beastHp`, :64–67 | Fera por `(semana + semente do idioma) mod 5`. HP = média de XP das 4 semanas fechadas, piso 60, −12 % por dia de plantão (piso 55 %) (:25–27). Dano = XP da semana por trilha × (1 + 0,5 fraqueza + 0,35 foco + bônus de skills + 0,1/0,2 equipamento) (:93–97) + 10 % do HP por combo fechado (:99) | `weekByTrack` e `byDay` do `xpLedger` (`Campaign.tsx:47–54`); nada novo paga XP (comentário, `rpg.ts:6–7`) |
| **Foco (build)** | `pickFocus`, `rpg.ts:111–115`; `focusOf`, :110 | uma trilha por semana, travada até domingo | escolha do aluno; gravada em `l-<lang>/game/focus` |
| **Equipamento** | `gearOf`, `rpg.ts:132–140` | um item por trilha, 3 graus pela fração de territórios (1/3, 2/3); enferruja com patrulha | `hero().attrs` |
| **Combos** | `combos`, `rpg.ts:179–212` | tríade de trilhas, ciclo do erro (3 recuperados), receptivo + produtivo, memória longa (5 lembranças ≥ 21 d), chefe derrubado. Só tiram HP da fera | eventos da semana |
| **Bestiário** | `recordKill`, `rpg.ts:219–222` | fera derrubada grava `{beast, name, at}` por semana; nunca apaga | `beast().defeated` |
| **Chefe semanal** | `bossNext`, `boss.ts:76–118`; constantes, :16; `bossView`, :123–136 | Abre com atraso de cards zerado e ≥ 6 lemas na semana. Fase 1: 12 frases inéditas com lacuna, 80 %. Fase 2: ≥ 48 h depois, 8 frases diferentes, 70 %. Pista conta como erro (`phaseScore`, :73). Fugir não tira nada | `weekLemmas` (:36–46); cada resposta vira `drill` (`Boss.tsx:74`), que **paga XP normal** por `xpFor` (`economy.ts:83–85`) e conta em Escrever (`tracks.ts:45`) |
| **Chefe das sanguessugas** | `leechBoss`, `leech.ts:28–37`; `tamed`, :21–26 | card suspenso ou com lapsos ≥ `LEECH_RUN`; domado com revisão vencida certa de primeira ≥ 7 d depois do último erro | eventos `review` |
| **Missões do dia** | `candidates`, `quests.ts:52–79`; `pickQuests`, :85–93; `checkQuest`, :96–116 | até 3 (1 em plantão); prioridades 0–1 entram sempre, o resto é sorteado com semente `idioma\|dia` (:89). Cumprem-se só com eventos do dia. Não pagam nada (:7) | patrulha, atraso, chefe, palavras que caíram, fronteira de território |
| **Troféus** | `TROPHIES`, `trophies.ts:109–128`; `trophies`, :135–145 | 18 critérios de evidência; data da 1ª vez gravada e nunca retirada (:139–140) | eventos, cards, registros do chefe, territórios |
| **Semana** | `weekState`, `week.ts:51–68`; `weekRec`, :37–46 | dias com estudo + dias de plantão + 1 congelamento automático; meta começa em 5, sobe 1 após 4 semanas cumpridas, desce 1 após 3 falhadas (piso 2). Semana falhada não tira nada | `studiedDays()` e `shieldDays()` (`Campaign.tsx:27`) |

**O que isso significa para o backlog.** A tabela de progressão do backlog (linhas 9–18) pede Base Lv por "atividades variadas", Job Lv por "tarefas da profissão" e skills com "ações reais no mundo". Hoje Base Lv é XP de maestria puro, Job Lv é soma de skills de estudo e as skills só mexem no dano da fera. Os nomes atuais ("Palácio da Memória", "Sem Legenda", "Pena de Ouro"…) são de estudo, não de ofício. Nenhum deles colide em nome com as skills sociais propostas (Barganha, Investigação…), mas "Job Lv" e "classe" passariam a ter dois sentidos. Ver RPG-07 na seção 3.

<!-- SECOES-3 -->
