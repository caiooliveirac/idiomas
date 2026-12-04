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

## 3. RPG-01 a RPG-15: existe, falta, conflita

Cada linha cita o que há na `main`. "Conflita" lista decisões ou código que a implementação teria de rever ou contornar; nenhuma é resolvida aqui.

| ID | Existe e serve | Falta | Conflita |
|---|---|---|---|
| **RPG-01** Contratos, fixtures, eventos | `LearningEvent` com id idempotente e 13 tipos (`events.ts:22–25`, :49–67); `src/contracts/index.ts:6–11` como ponto único de reexporte; tipos do núcleo em `src/lib/rpg/{items,collections,quest}.ts` com `QuestDef.version` (`quest.ts:46`); fixture `pilot.ts`; `MissionDef` do W06 (`scenario/types.ts:62`) | Contratos de NPC, região/local, diálogo, economia, job, skill; versão em `ItemDef`, `Inventory`, `CollectionDef`; ponte `rpg/quest.ts` `Evidence` (:55) → `EventInput`; teste de migração de save (não há nenhum hoje: `EVENT_V` nunca é conferido); nomes que separem os três "quest" e os dois "director" | D-43: tudo sob `src/contracts/**` e `events.ts` espera o `check` e a revisão do Codex. D-32 (citada na D-43): mudança de semântica de contrato precisa de entrada "BLOQUEADO POR DECISÃO". Campo novo no evento só pode ser opcional (`contracts/index.ts:2–4`) |
| **RPG-02** Cidade Freiburg | "Altstadt am Markt" com praça, Apotheke, Bäckerei, Wochenmarkt (`worlds.ts:159–193`); colisão (`colliders`, :400; `resolve`, :416); clique para andar (`engine.ts:246–266`); guardas de desempenho (`engine.ts:61–74`, :386); kit CC0 (`kit.json`); em `mission/122`, motor de regiões com `navigation.ts`, plantas `de-altstadt` e `fr-saint-claire` e atlas | Münsterplatz, catedral, Bächle, taverna, café, casa do jogador; navmesh ou rotas (hoje é reta até o alvo); medida de FPS e peso em celular real (I-171 aberto, `W21-mundo-3d.md:126`); decisão "Freiburg nova" × "renomear a Altstadt" | A planta alemã é genérica e as casas HD são fotogrametria de Troyes, França (`worlds.ts:197–202`): reaproveitar como "Freiburg fiel" contradiz o pedido. D-85 fixa kit CC0 embutido no Artifact (~4 MB); cidade nova mexe no teto. Arquivos são do W21 e estão sendo editados por #122 e #141 (seção 5) |
| **RPG-03** NPCs | Papel e posição por morador (`city.ts:47`, :62; `placeNpcs`, `worlds.ts:445`); três moradores de missão com nome (`worlds.ts:191–193`); memória por personagem com teto 40 e relação −3…3 (`scenario/memory.ts:7`, :37–41; `engine.ts:10`); voz estável por id (`npcVoice`, `voices.ts:67`); palavras de cena por morador (`world/scenes.ts`) | Id estável que una o morador do mundo (`Npc.id` = `q-<tipo>`, muda com a missão do dia, `city.ts:73`) ao personagem do W06 (`scn/chars/<char>`); profissão, agenda, rotina, objetivos, relações NPC–NPC; relógio de mundo; teste de passagem de tempo | Os moradores de hoje **são** a missão do dia: `npcs()` cria um por quest (`city.ts:70–74`), então a identidade muda todo dia. A memória do W06 é por idioma (`l-<lang>/scn/chars`), e o backlog pede NPC que atravessa viagens. O motor não tem gancho para mover NPC (`engine.ts:165`, :498) |
| **RPG-04** Estabelecimentos | Portas que abrem atividade (`openGo`, `World3D.tsx:194–205`; `ROOMS`, `hud/Interior.tsx:8`); missão `mercado` com orçamento como variável em código (`src/data/missions/mercado.ts:5–10`) e `negociacao`; `OpKind` com `comprar`/`vender`/`trocar` no núcleo (`rpg/items.ts:42`) | Mecânica própria de mercado, farmácia e restaurante (hoje toda porta abre uma aba de estudo); interior; preço; pedido; trabalho | D-85 e D-89: "nada no mundo paga XP" e o HUD não cria moeda. Compra com moeda exige o adendo à D-84. A missão `mercado` só roda com Claude (`Missions.tsx:136–137`) |
| **RPG-05** Voz | TTS no servidor com chave no `.env`, cache por hash e tetos (`server/tts.mjs:29`, :38–39, :117); 37 falas prontas (`audio/de/npc/script.json`); voz por morador (`voices.ts:67`); ditado do host com botão "Falar" (`useListen.ts`, `VoiceTurn.tsx`); gravação local (`recorder.ts:13`); comparação por texto (`compare.ts:105`); fallback em três degraus (`claude.ts:93–121`) | Captura de áudio enviada ao servidor, STT (Scribe), rota nova de conversa, push-to-talk de segurar, interrupção, medição de latência, cota e autenticação por usuário, consentimento e retenção. Pesquisa e custos: [02-voz-elevenlabs.md](../../research/freiburg-viva/02-voz-elevenlabs.md) | D-76: "Um agente da ElevenLabs não guarda o estado da missão (D-02)" e "Scribe não vira nota de pronúncia (D-12)". D-90 só cobre TTS pedido-resposta. O Artifact não alcança o servidor (gatilho da D-90), então a voz bidirecional é só do site. `/api/tts` não tem autenticação no código; abrir STT nos mesmos termos expõe custo |
| **RPG-06** Economia | Inventário idempotente por id de operação (`rpg/items.ts:57–77`); recompensa de quest com chave única (`opIdOf`, `rpg/quest.ts:90`); validador que reprova pagamento em dobro (`rpg/validate.ts:116–117`, :169–180); padrão de teto com `ledger.json` no servidor de TTS (`server/tts.mjs:75–89`), útil só como referência | Moeda, carteira, preço, salário, sinks, ledger auditável, persistência, teste de saldo após recarregar. Nada disso existe | **D-84: "Continua fora: ponto para distribuir, loja e ranking".** D-89: "nada no HUD paga XP nem cria moeda". `economy.ts:1` já usa "moeda" para o XP. O sync funde só `cards`, `days`, `events`; um documento de carteira cairia em "vence o último" (`syncMerge.mjs:91–93`) |
| **RPG-07** Progressão | Base Lv, Job Lv, 6 stats, 15 skills, tudo por evidência (seção 2); CEFR medido à parte em `src/lib/cefr/assess.ts` (sonda, método e data por habilidade, :6–11) e nível declarado por idioma (`languages.ts:50–51`); teste de que volume não sobe nível (citado na D-84) | Reputação; Job Lv de ofício; skills com efeito no mundo (hoje só dano na fera, `levels.ts:147`); efeitos de desbloqueio; revisão dos nomes; stat "sem ajuda" separado de "assistida" | "Job Lv" e "classe" já têm dono e sentido (`levels.ts:118`, :178). I-114 e D-62: nível não sobe por pontos de volume; Base Lv por "atividades variadas" só passa se a atividade gerar evidência. Como tudo é derivado, mudar `xpFor` muda o nível de todo o histórico de uma vez (seção 6) |
| **RPG-08** Motor de quests | Grafo com rotas, checkpoints, ajuda em 5 níveis, viagem e montagem (`rpg/quest.ts:12–44`, :113); validador anti-softlock (`rpg/validate.ts:129`); missão-piloto (`pilot.ts:65`); motor do W06 para conversa com nota em código (`scenario/engine.ts:78`); missões do dia do W08 (`quests.ts:85`) | Persistência do `Run`; UI (diário, ajuda); ligação com a praça; três quests jogáveis; ponte de evidência; execução de desafio (o `desafio` da aresta é só dado) | Três modelos de "quest" (seção 1). O validador do W06 só enxerga caminho linear e um final de sucesso (`scenario/validate.ts:70–89`; contraexemplo em [pesquisa-anti-softlock-e-perfil.md](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md)). `step`, `Run` e `StepResult` existem com o mesmo nome em `rpg/quest.ts` e `scenario/engine.ts` |
| **RPG-09** Aprendizagem transversal | Regra de 1ª tentativa e anti-farm (`economy.ts:117–127`); FSRS; recast (`output_recast`); `encounter` para leitura e escuta; duelo e rádio no mundo pelo mesmo caminho das abas (`hud/Duel.tsx:60`, `hud/Radio.tsx:41`); marca `assistida` no núcleo (`rpg/quest.ts:78`, :135) | Campo de assistência no evento além de `hints`; evidência de domínio para fala e conversa (o BKT ignora `roleplay_turn`, `mastery/evidence.ts:10`); medida de recuperação posterior sem ajuda; identidade de ação que impeça pagar duas vezes | D-35: "IA que mostra a resposta antes de o aluno tentar" é proibido; a ajuda escalonada do backlog precisa respeitar "dica só após 1 tentativa". W06 não grava `hints` (`scenario/evidence.ts:8–14`), então ajuda em cena paga XP cheio hoje |
| **RPG-10** Diretor criativo | Plano do dia determinístico (`director.ts:76`); escolha de alvos por lacuna (`scenario/director.ts:9`); rascunho de cenário por agente com `needsReview` (`state.tsx:272`; `agentInbox.ts`, tipo `scenario.draft`); validador para o que o LLM propõe (`rpg/validate.ts`); lembrete opt-in do PWA (`src/lib/lembrete.ts`) | Schema de quest gerada, temas configuráveis, orçamento, cache, fallback offline, metas por atributo | D-35: conteúdo gerado por agente entra como `needsReview`. D-34: LLM não decide nota nem estado. Dois arquivos já se chamam `director.ts` |
| **RPG-11** Eventos sociais | Semana e plantão (`week.ts`), que é calendário de **estudo**; campo `decor` e `props` na planta (`worlds.ts:36–38`, :71); reações prontas por situação (`eleven.ts:105`) | Relógio e calendário de mundo, dia/noite, festival, convites, diálogo em grupo, música licenciada | O motor não tem API de overlay (seção 1.5). `beastFor` usa a semana real (`rpg.ts:47–49`): um calendário de jogo pausável conviveria com um calendário real já em uso |
| **RPG-12** Carreiras e patrimônio | Avatar por idioma (`l-<lang>/game/avatar`, `World3D.tsx:145`); desbloqueios `casa:exposicao-mapa` na fixture (`pilot.ts:31`) | Casa, personalização, emprego, carreira, relações duráveis: nada existe | Depende do adendo à D-84 (moeda) e de RPG-06/16. "Equipamento" já existe com outro sentido (`gearOf`, `rpg.ts:132`) |
| **RPG-13** Curadoria editorial | Nomes atuais de stats, classes, skills, feras, postos e equipamentos listados em `levels.ts:69–76`, :118, :149–173; `rpg.ts:36–42`, :121–127; `hero.ts:23–26`; nomes de moradores em `worlds.ts:140–143`; falas em `audio/de/npc/script.json` | Inventário comentado desses nomes, revisão por falante, taxonomia de missões | Regra do backlog (linha 19) proíbe "pseudo-habilidades sem consequência": as 15 skills atuais só têm efeito na fera |
| **RPG-14** Playtest | `meta.where = 'mundo'` nos eventos do duelo e do rádio (`hud/Duel.tsx:60`), que já separa o que aconteceu no mundo; analytics em `src/lib/analytics.ts`; protocolo em [03-design-rpg-social.md](../../research/freiburg-viva/03-design-rpg-social.md) | Algo jogável (C2); limites mensuráveis na spec; coleta de FPS, latência e custo por sessão | Sem GPU no ambiente dos agentes: FPS medido aqui é WebGL por software e não vale como medida de celular |
| **RPG-15** Replicação | `worldFor` por código de idioma (`worlds.ts:368`); `ES_WORLD` como segunda cidade (:277); em `mission/122`: `regionCatalog.ts`, `regions/*`, `regionValidation.ts`, `scripts/world/build_region.mjs` e o guia `docs/mundo-regioes.md` | Pacote de região que inclua NPCs, missões, voz e cultura (o de #122 cobre planta, arte e falas ambientais) | A região de #122 é keyed por idioma e a seleção de vista fica em `l-<lang>/game/world-view`; o save do RPG atravessa idiomas. Só depois do slice (C4) |

## 4. Proposta de fronteiras de módulos

**Tudo nesta seção é proposta.** Dos caminhos abaixo, só `src/lib/rpg/{items,collections,quest,validate,pilot}.ts` e `rpg.test.ts` existem. Os demais não existem e não devem ser presumidos por nenhuma frente antes de a spec W24 (r2t4) e os contratos (r2t3) os confirmarem.

### 4.1 Princípios

1. **Lógica pura em `src/lib/rpg/<frente>/`, conteúdo em `src/data/rpg/<região>/`, tela em `src/views/rpg/<frente>/`.** Repete o padrão do W08 (lógica pura em `game/`, gravação na tela).
2. **Um só arquivo grava o save do RPG** e um só arquivo transforma ação em `LearningEvent`. As frentes entregam funções puras; não chamam `db` nem `logEvent`.
3. **O estado de mundo não entra em `xpFor`.** Moeda, item, vínculo e reputação nunca viram XP; XP nunca vira moeda.
4. **Nenhuma frente edita arquivo de outro workstream.** O que precisa mudar em `World3D.tsx`, `engine.ts`, `worlds.ts`, HUD, `events.ts` ou `contracts` entra por PR de integração (4.3).

### 4.2 Diretórios exclusivos por frente (proposta)

| Frente (IDs) | Possuiria com exclusividade | Lê, não edita |
|---|---|---|
| Cidade (RPG-02) | `src/lib/rpg/place/` (locais, endereços, horários de funcionamento, pontos de interação, tudo em dados); `src/data/rpg/de-freiburg/places.ts` | `src/lib/world/**`, plantas de região de #122 |
| NPCs (RPG-03, 29) | `src/lib/rpg/npc/` (identidade, agenda determinística, memória resumida, relação); `src/data/rpg/de-freiburg/npcs/` | `scenario/memory.ts`, `voices.ts`, `world/scenes.ts`, `city.ts` |
| Estabelecimentos (RPG-04) | `src/lib/rpg/venue/` (mercado, farmácia, restaurante como regras); `src/views/rpg/venue/` | `rpg/items.ts`, `hud/Interior.tsx` |
| Voz (RPG-05) | `src/lib/rpg/voice/` (cliente: turno, fila, fallback, medição); `server/voice.mjs` e `server/voice.test.ts` (rota nova); `scripts/audio/rpg/` | `server/tts.mjs`, `src/lib/speech/**`, `claude.ts`, `audio/de/npc/` (thread de vozes) |
| Economia e inventário (RPG-06, 16) | `src/lib/rpg/items.ts` e `collections.ts` (já existem); `src/lib/rpg/economy/` (carteira, preços, ledger); `src/views/rpg/bag/` | `game/economy.ts` (não é moeda gastável) |
| Progressão (RPG-07) | `src/lib/rpg/progress/` (reputação, ofício, efeito de skill no mundo, regras de desbloqueio) | `game/levels.ts`, `game/hero.ts`, `cefr/**` |
| Quests (RPG-08, 17/18, 22) | `src/lib/rpg/quest.ts` e `validate.ts` (já existem); `src/lib/rpg/journal/` (diário, ajuda escalonada); `src/views/rpg/journal/` | `scenario/**`, `game/quests.ts` |
| Pedagogia (RPG-09) | `src/lib/rpg/evidence/` (ponte ação → `EventInput`, identidade de ação, assistida × independente, seleção i+1 para o desafio) | `events.ts`, `mastery/**`, `fsrs.ts`, `schedule/**`, `director.ts` |
| Conteúdo e editorial (RPG-13) | `src/data/rpg/de-freiburg/{dialogos,quests,itens}/`; `docs/specs/W24/conteudo/` | tudo |
| Eventos e calendário (RPG-11, 26) | `src/lib/rpg/clock/` (relógio pausável, calendário, gatilhos) | `game/week.ts`, `lembrete.ts` |
| Diretor (RPG-10, 21) | `src/lib/rpg/director/` (schema de quest gerada, fila, validação antes de aceitar) | `director.ts`, `scenario/director.ts`, `agentInbox.ts`, `prompts.ts` |

Cada pasta nova levaria seus próprios testes (`*.test.ts` ao lado) e uma fixture; a demo isolada do C1 é um teste, não uma tela.

### 4.3 Arquivos comuns: só por integração coordenada

| Arquivo | Dono hoje (ROADMAP) | Por que o RPG vai precisar | Regra proposta |
|---|---|---|---|
| `src/contracts/index.ts`, novo `src/contracts/rpg/**` | D-43 | Tipos congelados do C0 (Item, Inventory, Recipe, Collection, QuestGraph, Hint, Travel, LearningEvidence) | Um PR só de contratos por vez, com `check` e revisão do Codex; frentes pedem mudança por issue |
| `src/lib/events.ts` | W01, D-43 | Campo opcional de assistência ou de identidade de ação, se r2t3 concluir que `hints` e `meta` não bastam | Evitar. Primeiro tentar `meta` (`meta.rpg`, `meta.assist`), que não muda o schema |
| `src/lib/fsrs.ts`, `src/lib/schedule/**`, `src/lib/agentInbox.ts` | W02, W12, D-43 | Não deveria precisar | Não tocar |
| `src/lib/rpg/store.ts` (proposta) | integração | Único ponto que lê e grava o save do RPG, com versão e migração | PR de integração; frentes só passam funções puras |
| `src/lib/store.ts`, `src/state.tsx`, `src/lib/sync.ts`, `server/syncMerge.mjs` | todos / W19 | Regra de fusão para o ledger do RPG e semeadura da coleção nova (`LANG_COLS`, `GLOBAL_COLS`) | Um PR de integração, depois da decisão de namespace (seção 6.1) |
| `src/lib/game/economy.ts`, `levels.ts` | W08 | Só se a decisão for ligar skill a efeito no mundo ou mudar o que paga XP | Não tocar no slice; `progress/` lê `sheet()` |
| `src/lib/scenario/engine.ts`, `validate.ts`, `evidence.ts` | W06 | Conversa de NPC dentro de uma quest; registrar `hints` | PR do W06, não da frente de quests |
| `src/lib/world/worlds.ts` | W21 | Praça de Freiburg, moradores com id estável | PR do W21 depois de #122 e #141 |
| `src/views/World3D.tsx`, `src/views/world3d/engine.ts`, `build.ts` | W21 (W23 com cuidado) | Gancho de rotina de NPC, overlay, porta que abre `venue` | Um PR de integração por gancho, depois de #122 e #141; hoje três partes editam esses arquivos |
| `src/views/world3d/hud/*`, `CampaignRpg.tsx`, `Campaign.tsx`, `index.css` | W23 / W08 | Diário, mochila, carteira no HUD | W23 integra; o mapa HUD ↔ RPG já está em `W23-hud-jogo.md:72–88` |
| `server/static.mjs` | W19, W20, W21, W22 (todos "com cuidado") | Registrar a rota de voz | Uma linha de rota por PR de integração |
| `src/lib/prompts.ts`, `App.tsx`, `package.json`, `FINDINGS.md`, `docs/program-state.json`, `ROADMAP.md`, `DECISIONS.md` | de todos | Prompts de NPC, aba, dependência | Mudança pequena e aditiva (regra 3 do ROADMAP) |

A tabela de posse do ROADMAP ainda não tem linha para o W24 nem para `src/lib/rpg/`, que entrou pela PR #201 sem dono registrado. Fica para r2t7 propor a linha; este documento não altera o ROADMAP.

### 4.4 Nomes a separar antes do fan-out

| Hoje | Sentido | Sugestão para o contrato (em curadoria) |
|---|---|---|
| `game/quests.ts` `Quest` | missão do dia do W08: aponta para evidência, não paga | "meta do dia" |
| `scenario/**` `MissionDef` | cena de conversa do W06 | "cena" |
| `rpg/quest.ts` `QuestDef` | grafo de aventura | "quest" |
| `director.ts` / `scenario/director.ts` | plano do dia / alvos da cena | "plano do dia" / "alvos da cena"; o novo seria "diretor de quests" |
| `game/rpg.ts` / `src/lib/rpg/` | fera e combos do W08 / núcleo novo | manter os caminhos; citar sempre o caminho inteiro |
| `game/economy.ts` "moeda" | XP de maestria | reservar "moeda" para a carteira; chamar o atual de "XP de maestria" |
| `levels.ts` "Job Lv", "classe" | soma de skills de estudo / trilha dominante | decidir em r2t5 se o ofício ganha outro nome ou se o atual é renomeado |
| `rpg.ts` `RARITY` (comum, raro, épico) / `rpg/items.ts` `Rarity` (comum, incomum, raro) | grau do equipamento / raridade de item | escalas diferentes; não unificar sem decisão |
| `src/lib/world/pilot.ts` (em `mission/141`) / `src/lib/rpg/pilot.ts` | contrato do boneco-piloto / missão-piloto | citar o caminho inteiro |

## 5. Pontos de colisão com #122, #141 e #137

Lidos em modo somente leitura. "À frente" e "atrás" são contagens de commits em relação à `main` (`0c99ba1`).

| Missão | Branch | Arquivos que tocam o que o RPG usa | Colisão |
|---|---|---|---|
| **#122** mundo conectado | `origin/mission/122` em `fc3c44c`, 6 à frente, 25 atrás | Edita `src/views/World3D.tsx`, `src/views/world3d/engine.ts`, `build.ts`, `src/lib/world/worlds.ts`, `src/views/CampaignRpg.tsx`, `server/static.mjs`, `vite.config.ts`, `vitest.config.ts`. Cria `src/lib/world/{region,regionLegacy,navigation,regionCatalog,regionValidation,atlas}.ts`, `src/lib/world/regions/{de-altstadt,fr-saint-claire}.ts`, `src/views/worldConnected/**`, `scripts/world/build_region.mjs`, `docs/mundo-regioes.md` | (a) Os mesmos três arquivos do motor que o RPG precisaria para rotina e overlay. (b) `src/lib/rpg/pilot.ts:6,71` já usa os ids `de-altstadt` e `fr-saint-claire`, que só existem nesse branch. (c) Navegação e portais de #122 são a base de RPG-18/19; o RPG não deve criar outra. (d) Grava `l-<lang>/game/world-view` (descrito em `docs/mundo-regioes.md`): mais um documento em `game/` |
| **#122** numeração | idem | O branch cria `docs/specs/W22-mundo-conectado.md`, a linha **W22** no ROADMAP e a decisão **D-88** "Mundo conectado por regiões". Na `main`, W22 é o PWA (`docs/specs/W22-pwa.md`) e D-88 é "O site vira PWA" (`DECISIONS.md:297`) | Colisão de numeração entre #122 e a `main`, a resolver na integração de #122. Para o W24: não citar "W22" nem "D-88" sem dizer de qual lado; o número W24 segue livre nos dois |
| **#141** NPCs 3D | `origin/mission/141` em `b9cbd8b`, 4 à frente, 24 atrás | Edita `src/views/World3D.tsx`, `src/views/world3d/build.ts`, `engine.ts`, `public/world/CREDITS.md`. Cria `src/lib/world/pilot.ts`, `pilot-contract.json` (altura 1,68; clipes Idle, Walk, Run, Roll, Wave, Interact; tetos de bytes e triângulos), `meshy-npcs.json`, `scripts/world/meshy_*.mjs`, `pilot_people.*` | (a) Os mesmos três arquivos do motor. (b) O contrato de clipes limita o que um NPC do RPG pode fazer em cena sem arte nova: não há clipe de sentar, servir ou tocar. (c) Identidade visual do morador nasce aqui; o id estável do NPC (RPG-29) precisa ser o mesmo do corpo |
| **#137** roadmap | `origin/mission/137` em `716f397`, sem commits próprios | Nada a comparar no branch | Dependência só de texto: a seção "Frente RPG — Freiburg viva (#168)" do `ROADMAP.md` (:82–84) e os links para o backlog têm de sobreviver ao que #137 fizer. A seção ainda diz "RPG-01 a RPG-20"; o backlog vai até RPG-31. Corrigir é tarefa de r2t7 |

Desde a base de #122, a `main` recebeu 7 commits nesses mesmos arquivos (`World3D.tsx`, `engine.ts`, `build.ts`, `CampaignRpg.tsx`, `worlds.ts`): #143, #149, #157, #159, #164, #198, #200. Ou seja, `World3D.tsx`, `engine.ts` e `build.ts` já têm três linhas de edição em paralelo (main, #122, #141). **Recomendação: nenhuma frente do W24 edita esses três arquivos antes de #122 e #141 entrarem na `main`;** até lá o RPG roda em testes e em telas 2D próprias (`src/views/rpg/`), o que também é o que o backlog pede para tabuleiro, inventário e caderno (linha 83).

Posse no ROADMAP (`main`, :49–67) que o RPG cruza: W06 (`scenario/*`, `Missions.tsx`, `data/missions/*`), W08 (`game/*`, `Campaign.tsx`), W09 (`mastery/*`, `director.ts`), W11 (`speech/*`), W21 (`world/*`, `world3d/*`, `World3D.tsx`, `public/world/*`), W23 (`world3d/hud/*`). `server/tts.mjs` e `voices.ts` não aparecem na tabela (entraram pela W19, que não tem linha de posse).

## 6. Riscos de migração de save e de crédito duplo

### 6.1 Save

| Risco | Evidência no código | Proposta de mitigação (a confirmar em r2t3) |
|---|---|---|
| **Onde mora o save do RPG.** A regra do repositório é `l-<lang>/…` para tudo, mas inventário, carteira e quest atravessam idiomas (RPG-18/19) | Todos os caminhos de jogo são `l-<lang>/game/*` (seção 1.1); a memória de personagem é `l-<lang>/scn/chars/*` (`scenario/store.ts:17`) | Dois níveis: estado de mundo em um espaço próprio fora de `l-<lang>` (ex.: `rpg/<save>/…`) e **toda** evidência linguística em `l-<idioma da interação>/events`. Isso é exceção à regra do CLAUDE.md e pede decisão registrada; a alternativa (inventário por idioma) quebra a viagem |
| **Fusão no sync.** Documento novo fora de `cards`/`days`/`events` é "vence o último que gravou" | `kindOf` e `resolve`, `server/syncMerge.mjs:20–25`, :91–93; `MERGEABLE`, `sync.ts:47` | Guardar carteira e inventário como **log de operações com id** (o `inv.ops` de `rpg/items.ts:35` já é isso) e pedir ao W19 uma regra de união por id, como a de eventos. Sem ela, dois aparelhos podem perder ou repetir uma compra |
| **Semeadura.** Coleção nova não é enviada na primeira rodada | `LANG_COLS`, `GLOBAL_COLS`, `sync.ts:52–55` | Acrescentar a coleção do RPG nessas listas no mesmo PR de integração |
| **Tamanho.** `inv.ops` cresce sem limite; documento do sync tem teto de 260 KB | `rpg/items.ts:77`; `MAX_DOC`, `server/sync.mjs:7` | Lote por mês e aparelho, como os eventos (`events.ts:181–182`), ou compactação com saldo de abertura |
| **Sem versão nem migração.** `EVENT_V` nunca é conferido; `bestiary`, `trophies`, `best` e `avatar` não têm versão; `ItemDef`, `Inventory`, `CollectionDef` também não | `events.ts:20`, :98; `rpg.ts:216–217`; `trophies.ts:135`; `rpg/items.ts:10`, :33 | Todo documento do RPG nasce com `v` e uma função `migrate(v)` testada com fixture de save antigo (RPG-01) |
| **Quest em andamento quando a definição muda** | `Run.version` existe (`rpg/quest.ts:65`) e a chave de recompensa inclui a versão (`opIdOf`, :90): trocar a versão **reabre** a recompensa | Regra explícita: versão nova migra o `Run` para o checkpoint equivalente e herda as chaves pagas; teste de "atualização de catálogo sem perda" (RPG-29) |
| **Identidade de NPC.** O id do morador muda com a missão do dia | `id: 'q-' + q.kind`, `city.ts:73` | Id estável de NPC no contrato, mapeado para o corpo de #141 e para `scn/chars/<char>` |
| **Nível muda sozinho.** Base Lv, stats e Job Lv não são gravados; qualquer mudança em `xpFor` recalcula todo o histórico | `sheet`, `levels.ts:183–186`; `xpLedger`, `economy.ts:111` | Não mudar `xpFor` no slice. Se o RPG precisar de outra régua, criar uma nova ao lado e mostrar as duas; troféus, bestiário e melhor marca são os únicos "ganhos" gravados e não se perdem |
| **Mais de 1000 documentos numa coleção** | `list` com `.limit(1000)`, `store.ts:58` | Não usar um documento por operação |
| **Código de idioma com mais de 2 letras** cairia fora das regras de fusão | regex `l-[a-z]{2}`, `syncMerge.mjs:21–23` | Regiões usam id próprio (`de-freiburg`), nunca como prefixo `l-` |

### 6.2 Crédito duplo de evidência e XP

| Risco | Evidência no código | Proposta de mitigação |
|---|---|---|
| **A mesma fala paga por dois caminhos.** O dedupe do XP é `dia\|tipo\|item`; se a quest emitir um evento próprio para a mesma fala que a cena do W06 já emitiu, os `item` diferem e os dois pagam | `economy.ts:117–121`; `item: <missão>/<item>`, `scenario/engine.ts:91` | Uma só ponte (`rpg/evidence/`) por ação; quando a ação é uma cena do W06, a quest **não** emite evento, só lê o resultado. Identidade de ação estável no `item` |
| **Uma fala no W06 já pode pagar várias vezes.** Objetivo, revelação, alvo usado e final de sucesso são eventos `ok` com itens distintos | `engine.ts:110–111`, :126, :157, :205; `evidence.ts:9`; `xpFor` caso `roleplay_turn`, `economy.ts:84–85` | Registrar como comportamento atual; decidir em r2t5 se a conversa de NPC do RPG usa a mesma régua. Não é para "corrigir" o W06 no slice |
| **Repetir a quest em outro dia paga de novo** | o `seen` do `xpLedger` é por dia (`economy.ts:115–120`) | Para quests com resposta fixa (ler o bilhete, montar a frase), pagar só na primeira conclusão por versão da quest; a revisão espaçada do mesmo conteúdo vai por card (FSRS), não por refazer a quest |
| **Ajuda não chega ao XP no W06** | `toEventInput` não preenche `hints` (`scenario/evidence.ts:8–14`); a dica é estado local (`Missions.tsx:148–149`) | A ponte do RPG grava `hints` com o nível de ajuda; a partir do nível 4 (`ASSISTED_FROM`, `rpg/quest.ts:78`) o evento vai como assistido e não paga como independente |
| **Desfazer não retira o evento** | `undo` restaura o estado, mas os eventos do turno já foram para o log (`Missions.tsx:173`, :185) | Checkpoint e "restaurar" do RPG não reemitem evidência: o id do evento deriva de (quest, versão, aresta, tentativa) |
| **Recompensa de mundo em dobro** (recarregar, duas abas, rede caindo) | Protegido no núcleo: `applyOp` idempotente (`rpg/items.ts:58`), `opIdOf` (`rpg/quest.ts:90`), validador (`rpg/validate.ts:116–117`) | Manter; falta o teste com persistência real e com sync de dois aparelhos |
| **Pagar e pular o desafio rende evidência** | No núcleo a aresta de compra não tem `desafio`; nada impede um conteúdo de pôr | Regra de validação: aresta com `acao: 'comprar'` não pode carregar evidência (RPG-22) |
| **XP vira moeda ou moeda vira XP** | Hoje impossível: não há moeda. `xpFor` só lê eventos (`economy.ts:55`) | Teste de contrato: nenhum módulo de `rpg/economy/` importa `game/economy.ts`, e `xpFor` não conhece nenhum tipo novo |
| **Domínio (BKT) conta duas vezes o mesmo evento** | `IMPLIES` propaga `ret → rcl` e `trf → prd, rcl, rec` além do passo direto (`mastery/index.ts:13`, :22–23; `mastery/evidence.ts:38–39`, :55–56) | Já existe e é do W09; o RPG não deve somar outra fonte de evidência de domínio sem passar por `fromEvents` |
| **Leitura repetida soma `encounter`** | sem dedupe por texto ou dia (`mastery/evidence.ts:45–49`) | Documento lido numa quest emite `encounter` uma vez por (quest, versão, nó) |
| **Duas notas no mesmo card** | `rateCard` não tem guarda de reentrada (`src/views/reviewCore.ts:20–30`); o XP da segunda é ~0 por ser adiantada (`economy.ts:42–46`), mas o BKT conta | Se uma quest usar card como desafio, chamar `rateCard` uma vez por card e sessão |
| **Dois aparelhos no mesmo dia subcontam** | `mergeDay` fica com o máximo, não a soma (`syncMerge.mjs:45–56`) | Não usar `days/*` como fonte de nenhuma regra do RPG; ler sempre o log |

## Lacunas deste inventário

- Não rodei o app nem medi nada: FPS, latência, peso e custo ficam "a medir" (métodos em [02-voz-elevenlabs.md](../../research/freiburg-viva/02-voz-elevenlabs.md) e em `docs/specs/W21-mundo-3d.md`).
- As contagens de teste são de chamadas `it(`/`test(` por arquivo; casos parametrizados rodam mais vezes.
- Sem `gh` no ambiente: #122, #141 e #137 foram lidas pelos branches remotos. PRs abertas ainda não mescladas nesses branches (o mapa cita a revisão #188) não entraram.
- `Train.tsx`, `Read.tsx`, `Listen.tsx`, `Produce.tsx` e os formatos do W05 (`src/lib/formats/**`) não foram inventariados aqui; são o tema de r5r5t2 (#179).
- RPG-16 a RPG-31 só aparecem onde mexem em fronteira; a numeração canônica de 16–21 é de r4t1 (#176).

