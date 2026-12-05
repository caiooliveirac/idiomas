# Revisão independente: roadmap de fronteira (#137 / parte t5 · issue #340)

**Data:** 2026-12-05 (documento datado no ciclo de 2026-12-04/05 do pedido #137) · **Revisor:** Gemini (parte t5, modelo distinto de quem redigiu t3 e t4) · **Base auditada:** `mission/137` em `1890978` (commits corrigidos nesta branch) e confronto com `origin/main` em `4c08f5e` e branches `origin/mission/*`.  
**Escopo:** revisão exclusivamente documental; nenhum arquivo de código de produto (`src/**`, `server/**`, `scripts/**`, `public/**`, `package.json`) foi alterado nesta revisão. As propostas históricas [A](../fronteira/proposta-a-codex.md) e [B](../fronteira/proposta-b-gemini.md) foram preservadas intactas; seus erros pontuais foram anotados em [`docs/fronteira/debate.md`](../fronteira/debate.md#7-notas-da-revisão-factual-t5--issue-340--gemini).

---

## Resumo executivo

A entrega consolidada das partes t1–t4 tem base técnica sólida: as contagens da tabela dos 25 idiomas bateram 100% célula por célula, as 4 sondas de código reproduziram exatamente os resultados relatados, nenhuma decisão antiga de `DECISIONS.md` foi apagada e a numeração `W25` / `D-95…D-102` não colide com `origin/main` (`4c08f5e`) nem com as branches remotas de missões ativas.

A revisão adversarial encontrou e **corrigiu diretamente**:
- **Caminhos inexistentes, ambíguos ou sem pasta** (incluindo o editor de oclusão citado sem subpasta como se estivesse em `src/views/` quando vive em `src/lib/visual/OcclEditor.tsx`, o relatório futuro de corpus em `docs/data/` listado como arquivo já existente em M5, uma referência a um arquivo `t3` inexistente fora de `docs/fronteira/`, globs ambíguos e caminhos exclusivos da `origin/main` sem prefixo de ref).
- **Citações de linhas imprecisas e nuances factuais** (`src/views/World3D.tsx:80` e `:99–114,186–198`; `src/App.tsx:26–27`; `src/views/ExportData.tsx:36–50` e lista completa de coleções omitidas; `server/syncMerge.mjs:30–67`; descrição exata do bug do quiz em `src/views/Bridges.tsx:101`; parêntese duplo em `docs/fronteira/diagnostico.md:89`; atualização dos novos saves `rpg/*` em `origin/main` `4c08f5e` ainda ausentes de `GLOBAL_COLS`).
- **Pequenas incoerências entre documentos e critérios de aceite vagos** (tamanho de M3 padronizado como `G (duas fatias M)`, coluna `Razão` adicionada à tabela de `docs/missoes-propostas.md`, teto de texturas residentes ≤24/48 MB da spec D-94 incorporado em G4/M6/D-101, critérios de M1 item 5, M4 itens 3–4 e M7 item 4 tornados objetivamente verificáveis, atualização de `docs/program-state.json` com PR `#336` e revisão t5, e limpeza de jargão técnico desnecessário nos textos voltados ao Caio).

Após as correções, a checagem automatizada confirmou **zero caminhos inexistentes**, **zero links/âncoras quebrados** e **`npm run check && npm run build` verde** (`75/75` arquivos de teste, `949` testes passando, `3` pulados).

---

## 1. Checagem de fatos contra o código (25 afirmações conferidas)

Foram conferidas diretamente no código-fonte, nos 50 arquivos JSON dos idiomas e por execução das sondas em Node 24 **25 afirmações** de [`docs/fronteira/diagnostico.md`](../fronteira/diagnostico.md) (acima do mínimo de 15, priorizando declarações de "não existe"/"pela metade", dívidas P0/P1 e a tabela dos 25 idiomas):

| # | Afirmação conferida em `docs/fronteira/diagnostico.md` | Arquivo(s) conferido(s) | Veredito | O que o código / execução mostrou |
|---|---|---|---|---|
| 1 | Tabela dos 25 idiomas: 329.210 lemas, 46.268 `tx`, 13.485 `tx` PT, **12.654 frases PT únicas** (NFC/casefold), 12/25 ≥ 300 (déficit ≥ 2.338 nos 13 restantes), 19/25 ≥ 100 (`th` 2, `sr` 10, `vi` 14, `cs` 36, `ar` 41, `ko` 54), 19.831.199 B de packs + 6.542.753 B de lex. | `src/lib/languages.ts:20–46`, `src/data/lang/packs/*.json` (25), `src/data/lang/lex/*.json` (25) | **confirma** | Recálculo próprio em Python 3 bateu 100% em todas as 25 linhas (lemas, sentidos `sn`, `tx`, frases PT únicas, IPA em 9 línguas e totais de bytes). |
| 2 | `rg` (registro lexical) e `cx` (outras fontes nos packs) somam **zero nos 25 idiomas**; KELLY+CEFR-J cobrem **6 idiomas distintos** (não 7); 7/25 com cenas prontas (56 pares); 1/25 com MP3 local (59 em `de`); 2/25 cidades próprias W21 (`de`/`es`). | `src/data/lang/{packs,lex}/*.json`, `src/data/scenes/{packs,packs-latin}.ts`, `audio/de/**/*.mp3`, `src/lib/world/worlds.ts:158,276–371` | **confirma** | `tot_rg = 0`, `tot_cx = 0`; KELLY (`lv` no pack) em `en, it, zh, ar, ru, sv` e CEFR-J (`lv` no lex) só em `en` = 6 idiomas distintos; 56 chamadas `P()` em 7 idiomas (`de, ja, ar, en, es, fr, it`); 59 MP3 só em `de`; `worldFor` devolve `DE_WORLD`, `ES_WORLD` ou `genericWorld`. |
| 3 | Estimador CEFR de texto: **6 próprios** (`ar, de, en, fr, ja, ru`), **16 emprestados** e **3 sem estimativa local** (`zh, ko, th`). | `src/lib/cefr/calib.ts:5`, `src/lib/cefr/estimate.ts:33–39` | **confirma** | `CALIB` tem exatamente `ar, de, en, fr, ja, ru` + `_pool`; `ALPHA` cobre `latin, cyrillic, greek, arabic, hebrew`, deixando `zh, ko, th` retornando `null` (`nenhum`). |
| 4 | Recálculo automático do FSRS no servidor / reconstrução integral do estado a partir do log **não existe** em produção (`rebuildCard` só chamado em testes; D-75 contradiz a si mesma). | `src/lib/events.ts:165–176`, `server/syncMerge.mjs:30–67`, `DECISIONS.md:229`, `git grep rebuildCard` | **confirma** | `git grep rebuildCard` mostra apenas `src/lib/events.ts:165` e `src/lib/events.test.ts`; `server/syncMerge.mjs` faz fusão por `reps`/`last` sem chamar `schedule()`. |
| 5 | Sonda `mergeDay`: 3 e 4 revisões independentes no mesmo dia retornam **4**, não 7. | `server/syncMerge.mjs:45–56` (executado em Node 24) | **confirma** | Execução direta devolveu `{ reviews: 4, sec: { cards: 80 } }`. Intervalo de linhas citado em `docs/fronteira/diagnostico.md`, `docs/missoes-propostas.md` e `DECISIONS.md` (`30–64`) foi **corrigido** para `30–67` (onde `mergeEvents` termina). |
| 6 | Persistência local mascara falha de escrita (`LS.set` engole exceção), `list()` limita a 1.000 docs no Artifact, `rawSet` absorve erro antes de `SyncEngine.apply()` avançar o cursor, e `saveDay` usa atraso de 1.500 ms. | `src/lib/store.ts:35,58,69–76,83–105`, `src/lib/sync.ts:161–175`, `src/state.tsx:151` | **confirma** | Verificado linha a linha: `LS.set` (L35) tem `catch {}`, `list()` (L58) faz `.limit(1000)`, `rawSet` (L71) termina com `.catch(e => console.warn(...))` (resolvendo a promise) e `apply()` (L169–171) avança `this.st.rev` logo após `await this.d.rawSet(...)`. |
| 7 | Backup/exportação ("Baixar tudo") lista apenas um subconjunto das coleções e a importação entra sempre como cards novos via caixa de entrada, sem restaurar agenda/estado. | `src/views/ExportData.tsx:16–17,36–50,65–77`, `src/lib/sync.ts:51–54` | **corrigido** | Fato central **confirmado**, porém a citação de linhas (`35–49`) estava deslocada em 1 linha (`importFile` é `36–50`) e o texto omitia outras coleções ausentes além das 5 citadas (`xs, game, palace, occl, mnemo, stats, visual/scenes` também faltam frente a `LANG_COLS`/`GLOBAL_COLS` em `src/lib/sync.ts:51–54`). Corrigido em `docs/fronteira/diagnostico.md`. |
| 8 | Na `origin/main`, saves globais do RPG ficam fora de `GLOBAL_COLS` em `src/lib/sync.ts`. | `origin/main:src/lib/sync.ts:55`, `origin/main:src/lib/rpg/{save,casa,banca,imoveis,bancadaSave,acontecimentos,arcosSave}.ts` | **corrigido** | Confirmado e **ampliado**: na `origin/main` atual (`4c08f5e`), além de `rpg/inv`, `rpg/quest-*`, `rpg/bonds` e `rpg/casa/estado`, já existem `rpg/skills*`, `rpg/prov`, `rpg/casa/{banca,garten}`, `rpg/cidade/visto` e `rpg/historias/arcos` — e `GLOBAL_COLS` segue contendo só `['visual/scenes']`. Atualizado em `docs/fronteira/diagnostico.md`, `docs/fronteira/debate.md` e M2. |
| 9 | Site sem `sample` bloqueia abertura de missões W06 (`caps.ai = null`) e `src/views/Read.tsx` abre em `serie`/`viagem`, mas permite abrir texto próprio/real sem IA. | `src/lib/claude.ts:9–30`, `src/views/Missions.tsx:101,135–136`, `src/views/Read.tsx:49,86–101` | **confirma** | `askJSON` lança `unavailable_here` sem `caps.ai`; botão `Começar a missão` fica `disabled={!caps.ai}`; `src/views/Read.tsx:49` inicializa `beg ? 'viagem' : 'serie'`, enquanto `useOwn`/`openReal` gravam `d.cur` antes de chamar IA. |
| 10 | `CorpusDictation` não necessariamente some em erro/503: `searchCorpus` devolve `[]`, e com filtro inicial `'curtas'` exibe `"Nenhuma frase desse tamanho..."`, só sumindo em `'todas'`; `searchCorpus` não é chamado pelo diretor. | `src/lib/corpus/client.ts:22–38`, `src/views/CorpusDictation.tsx:17,27–35,68–77`, `git grep searchCorpus` | **corrigido** | Comportamento **confirmado**; corrigido apenas o typo de parêntese duplo em `docs/fronteira/diagnostico.md:89`. |
| 11 | Sonda `dictationScore`: não penaliza palavras extras e dá 0% para 1 caractere trocado em japonês; `CorpusDictation.check()` grava evento `dictation` sem exigir áudio tocado com sucesso. | `src/lib/corpus/client.ts:97–110`, `src/views/CorpusDictation.tsx:48–57,86` (executado em Node 24) | **confirma** | Execução direta devolveu `{ score: 1, missed: [] }` para `'Ich lerne Deutsch'` vs `'Ich lerne Deutsch heute gerne'` e `{ score: 0, missed: ['今日は雨です'] }` para `'今日は雨です'` vs `'今日は雪です'`. `check()` não valida `plays.current > 0 && !miss`. |
| 12 | `HumanVoices` toca e revela frase/tradução mas não chama `logEvent`; `VoicePicker` não é consumido por `speak()` nem por `scripts/audio/generate.mjs` nesta base. | `src/views/HumanVoices.tsx:20–64`, `src/lib/claude.ts:92–120`, `scripts/audio/generate.mjs:169–193` | **confirma** | `src/views/HumanVoices.tsx` não importa `logEvent`; `speak()` usa apenas `caps.tts` / `speechSynthesis`; `scripts/audio/generate.mjs` lê `manifest.voices[clip.voice]`. |
| 13 | Bug de evidência no ciclo do `src/views/Train.tsx`: evento `shadowing` não envia `meta.asr` nem `meta.self`, fazendo `src/lib/game/economy.ts` recusar XP do ciclo e `src/lib/game/tracks.ts` poder contar autoavaliação como fala. | `src/views/Train.tsx:204–208,238`, `src/lib/game/economy.ts:63,73–76`, `src/lib/game/tracks.ts:44` | **corrigido** | Bug **100% confirmado** no código; caminho curto sem pasta foi **corrigido** para `src/lib/game/tracks.ts:44` em `docs/fronteira/diagnostico.md` e `docs/fronteira/debate.md`. |
| 14 | `src/views/Bridges.tsx`: gerar lição já conta como leitura (`dd.readings++` e `read_done`), e o quiz foi descrito como "vira drill genérico". | `src/views/Bridges.tsx:54,64–65,75,101`, `src/views/Today.tsx:80` | **corrigido** | Geração contar leitura está **confirmado**. Porém no quiz (`src/views/Bridges.tsx:101`), o **evento** já inclui `src: 'pontes'` e `meta: { quiz: 'contraste', bridge: les.src }` — o problema exato é que `onDone={() => ...}` **descarta o placar `ok`** (gravando só `result: 'done'`) e soma no contador genérico `dd.drills`, que `src/views/Today.tsx:80` usa para marcar `done.contraste`. Descrição corrigida em `docs/fronteira/diagnostico.md`, `docs/fronteira/debate.md` e M3. |
| 15 | Lacunas do diretor e da jornada I-107: `src/lib/director.ts:33` não aponta Estúdio/Cenas/Jogos/Campanha; objetivo padrão `'escuta'` agenda missão em 3/7 dias; `src/views/Today.tsx:80` marca missão feita por 180 s na aba; `success7` aprova proxy sem teste de 7 dias. | `src/lib/director.ts:33,154`, `src/views/Today.tsx:24–27,74–82`, `src/lib/cefr/report.ts:18–20,57–74` (executado em Node 24) | **confirma** | Todos os 4 pontos conferidos no código e reproduzidos na sonda Node 24 (`success7.ok === true` com 7 turnos escritos, 5 cards Estúdio e 1 card sem lapso, 0 experimentos). |
| 16 | Poliglotismo: `src/lib/polyglot.ts` tem 31 pares manuais, reativação fixa 4/7/14/21 d e botão `Reativar · 10 min` sempre abre `Ler`; `src/state.tsx` não limita foco e `studiedDays` agrega todos os idiomas; `src/views/Atlas.tsx` conta nível declarado. | `src/lib/polyglot.ts:16–31,81–95`, `src/views/Today.tsx:171`, `src/state.tsx:177–179,214`, `src/views/Atlas.tsx:12,18,54–56` | **confirma** | Confirmado exatamente: `RAW` tem 31 pares, `reactivationDays` devolve `4/7/14/21`, `src/views/Today.tsx:171` faz `go('ler')`, `src/views/Atlas.tsx:12` lê `app.global.langs[l.code].level`. |
| 17 | LanguageTool (I-116) existe apenas como ferramenta CLI externa, não na UI. | `src/lib/agents/languagetool.ts`, `scripts/lt/check.ts:8`, `git grep languagetool` | **confirma** | Único chamador fora de teste é `scripts/lt/check.ts:8`, coerente com D-53. |
| 18 | Itens "zumbis" das specs já existem no código: `buildSession` ligado na fila (`docs/specs/W09-dominio-diretor.md:227`) e `ko/th/vi` já regerados com `tx` (`docs/specs/W20-corpus-engine.md:28`). | `src/state.tsx:192`, `src/data/lang/packs/{ko,th,vi}.json`, `docs/specs/W09-dominio-diretor.md:227`, `docs/specs/W20-corpus-engine.md:28` | **confirma** | `queueFor` chama `sessionQueue`; packs têm `ko=2.000`, `vi=1.837` e `th=1.262` entradas em `tx`. |
| 19 | Contagem de caixas abertas e tamanho do repo: 20 specs históricas (W01–W21, sem W14) têm 41 ocorrências literais de `[ ]` e **39 caixas reais**; `docs/INSIGHTS-CHECKLIST.md` tem **35 linhas abertas**; `FINDINGS.md` tem **620 linhas**; `src/views/` tem **38 arquivos TSX** e `src/App.tsx` tem **15 abas**. | `docs/specs/`, `docs/INSIGHTS-CHECKLIST.md`, `FINDINGS.md`, `src/views/`, `src/App.tsx:26–27` | **corrigido** | Todas as contagens **confirmadas** (W06:1, W09:1, W10:1, W13:1, W18:1, W19:9, W20:14, W21:11 = 39 reais; W02 e W10 têm 2 menções instrucionais = 41 literais; 35 linhas `[ ]` no checklist; 620 linhas em `FINDINGS.md`; 38 `.tsx` em `src/views/`; 15 abas). Apenas a citação `App.tsx:25–26` em `docs/fronteira/debate.md` e `docs/missoes-propostas.md` foi **corrigida** para `src/App.tsx:26–27`. |
| 20 | `docs/program-state.json` omite `W19`, embora `W20` declare dependência em `W19`. | `docs/program-state.json:317–347` | **confirma** | A lista `workstreams` pula de `W18` para `W20` e `W20.depends` inclui `"W19"`. |
| 21 | Oclusão de imagens: editor citado ao lado das telas sem subpasta. | `src/lib/visual/OcclEditor.tsx` | **corrigido** | O componente não mora em `src/views/`: vive em `src/lib/visual/OcclEditor.tsx`. Corrigido em `docs/fronteira/diagnostico.md:19`. |
| 22 | `src/views/World3D.tsx`: abertura de estações/missões e `import()` dinâmico de `src/views/world3d/engine.ts`. | `src/views/World3D.tsx:80,99–114,186–198`, `src/views/world3d/build.ts:503–552` | **corrigido** | Funcionalidade **confirmada**, porém as citações de linha estavam deslocadas: `import('./world3d/engine')` está na linha **80** (não `75`, corrigido em `docs/fronteira/debate.md:51`), e estações/missões ficam em **`99–114,186–198`** (não `108–126,185–197`, pois `116–128` é o joystick; corrigido em `docs/fronteira/diagnostico.md:95,159`). |
| 23 | Ausência de testes em `src/views/` na base, `vitest.config.ts` em Node e `src/lib/integration.test.ts` sem UI/db/sample. | `vitest.config.ts`, `src/lib/integration.test.ts:1–3`, busca em `src/views/` | **confirma** | Zero arquivos `*.test.*` em `src/views/` nesta base; cabeçalho de `src/lib/integration.test.ts:1–3` exclui expressamente tela, `db` e `sample`. |
| 24 | Na `origin/main`, #126 (PWA) e #122 (mundo conectado de/fr) já estão integrados no Git (`1d839e4`, `9b6b6ef`), além de voz D-90/D-93, conversa guiada `#288`, Google login `#215` e `reviewCore`/`listenCore`. | `origin/main:docs/specs/W22-pwa.md`, `origin/main:scripts/pwa/revisao-e2e.mjs`, `origin/main:docs/specs/W22-mundo-conectado.md`, `origin/main:src/views/{reviewCore,listenCore}.ts`, `origin/main:src/views/world3d/talk/Talk.tsx:118`, `origin/main:docs/specs/W19-sync-voz.md:31`, `audio/` | **confirma** | Todos os arquivos conferidos via `git show origin/main:<caminho>` (`4c08f5e`): `origin/main:src/views/world3d/talk/Talk.tsx:118` grava `roleplay_turn` com `result: 'done'` sem `meta.w06: 'turn'`, `W19:31` marca Google OAuth feito em 2026-12-04, `audio/` ganhou 97 arquivos em `de`/`fr`, e `origin/main:docs/specs/W22-mundo-conectado.md:107–113` define o orçamento (80/140 draws, 60k/150k tris, 3/5 MB ativos e **24/48 MB texturas**). |
| 25 | `Common Voice` bloqueado por termos do Mozilla Data Collective (`redistribute: false`), apesar de docs antigos falarem só de "conta do Caio". | `DECISIONS.md:244` (D-78), `docs/specs/W20-corpus-engine.md:24`, `src/lib/corpus/sources.json` | **confirma** | Confirmado em D-78 e `docs/specs/W20-corpus-engine.md:24`. |

---

## 2. Auditoria de caminhos de arquivo e links Markdown

Um script Python percorreu todos os documentos finais da entrega (`docs/fronteira/{diagnostico,debate,visao-metas}.md`, `docs/missoes-propostas.md`, `ROADMAP.md`, `DECISIONS.md` D-95…D-102, `docs/specs/W25-roadmap-fronteira.md`, este relatório, `docs/evidencias/issue-340/README.md` e `docs/program-state.json`), expandindo expressões `{a,b}`, testando existência no checkout atual (ou na ref indicada quando há prefixo `<hash>:` / `origin/main:` via `git cat-file -e`), verificando âncoras GFM (`#slug`) e limites de linha (`:N`).

### Problemas encontrados e corrigidos
1. **Caminhos inexistentes ou na pasta errada:**
   - Editor de oclusão citado sem pasta junto das telas (parecendo estar em `src/views/`) → corrigido para `src/lib/visual/OcclEditor.tsx` (`docs/fronteira/diagnostico.md:19`).
   - Relatório futuro de corpus citado como arquivo já existente em "Arquivos/áreas" de M5 → corrigido para *"relatório a gerar em `docs/data/` (saída de `scripts/corpus/report.mjs`)"* (`docs/missoes-propostas.md:186`).
   - Referência em crases a um arquivo separado de arquitetura fora de `docs/fronteira/` em `docs/fronteira/debate.md:79` (arquivo que não existe por decisão da t3) → substituída por descrição textual sem caminho inexistente.
   - Globs imprecisos em `docs/fronteira/diagnostico.md:19` e `docs/missoes-propostas.md:51,240` → substituídos pelos nomes reais dos arquivos (`src/data/scenes/{packs,packs-latin}.ts` e `src/lib/experiments.ts`, `src/lib/experiments.test.ts`, `src/lib/experiments16.test.ts`).
2. **Nomes curtos ambíguos fora da raiz `src/views/` ou `src/lib/`:** normalizados com caminho completo (`src/lib/mining/{select,epub,pdf}.test.ts`, `src/lib/scenario/{scenario,families}.test.ts`, `src/lib/game/tracks.ts:44`, `src/lib/cefr/estimate.ts:35–37`, `src/lib/cefr/report.ts`, `src/views/world3d/{build,engine}.ts`, `src/lib/world/worlds.ts`, `src/data/lang/lex.test.ts:53`, `src/lib/director.test.ts`, `src/lib/corpus/`, `docs/program-state.json`).
3. **Arquivos existentes apenas em `origin/main` (ainda fora da `mission/137`):** todos verificados existentes em `origin/main` (`4c08f5e`) e prefixados explicitamente com `<commit>:` ou `origin/main:` em `docs/fronteira/{diagnostico,debate,visao-metas}.md`, `docs/missoes-propostas.md`, `ROADMAP.md`, `DECISIONS.md` e `docs/specs/W25-roadmap-fronteira.md`.

### Resultado pós-correção
- **Links e âncoras Markdown:** `100%` válidos (`0` quebrados em todos os documentos finais).
- **Caminhos de arquivo conferidos:** `0` caminhos inexistentes nos documentos finais.
- **`docs/program-state.json`:** JSON válido.

---

## 3. Coerência, numeração D/W/I e preservação de decisões

| Verificação | Resultado | Evidência / ajuste feito |
|---|---|---|
| Metas G1–G5 (datas e números) em `docs/fronteira/visao-metas.md`, `ROADMAP.md`, `DECISIONS.md` (D-95…D-102) e `docs/missoes-propostas.md` | **Coerente (após ajuste)** | Datas (`09/01`, `20/02`, `27/02`, `05/03`), alvos numéricos e congelamentos idênticos. Incorporado o teto de texturas residentes (`≤24 MB` Leve / `≤48 MB` Alto) da spec `origin/main:docs/specs/W22-mundo-conectado.md:112` em G4 (`docs/fronteira/visao-metas.md`, `ROADMAP.md`), D-101 (`DECISIONS.md`) e M6 (`docs/missoes-propostas.md`). |
| Ordem M1–M7, notas I/E/R, razão `I/(E×R)`, tamanhos e dependências | **Coerente (após ajuste)** | Ordem, I/E/R, razão e grafo 100% alinhados. Corrigida pequena divergência no tamanho de **M3** em `docs/fronteira/visao-metas.md:59` (`M/G` → `G (duas fatias M)`) e acrescentada a coluna `Razão` na tabela resumo de `docs/missoes-propostas.md`. |
| Numeração D/W/I sem colisão com `origin/main` e branches remotas | **Sem colisão** | Conferidas `origin/main` (`4c08f5e`) e `origin/mission/{141,168,258,287,317,318,342}`: maior ADR ocupado é `D-94` (com D-92 pulado na main), maior W é `W24` (colisão interna entre `#122` e `#168`, não nossa), maior I é `I-181` (`I-187` no índice da main). **`W25` e `D-95…D-102` estão 100% livres**; nenhum `I-nnn` novo criado em `FINDINGS.md`. |
| Nenhuma decisão antiga apagada (`git diff 716f397..HEAD -- DECISIONS.md ROADMAP.md`) | **Confirmado** | `DECISIONS.md`: **0 linhas apagadas** entre D-01 e D-87 (somente adições D-95…D-102). `ROADMAP.md`: todas as linhas históricas preservadas; W19 e W21 mantêm o texto anterior marcado como `(registro anterior)`. |
| `docs/program-state.json` e `docs/specs/W25-roadmap-fronteira.md` | **Atualizados** | Incluído PR `#336` (t4) e estado da revisão t5 em `W25`; `src/lib/specs.test.ts` segue passando (`22/22`). |

---

## 4. Auditoria das missões disparáveis (`docs/missoes-propostas.md`)

Todas as **7 missões (M1–M7)** foram auditadas quanto a: (a) critérios de aceite verificáveis, (b) tamanho P/M/G plausível, (c) ausência de colisão com `#122`, `#126`, `#168`/`#141` e frentes RPG, e (d) prontidão para copiar diretamente em issues.

- **Não colisão confirmada:** `#126`/W22 permanece dona do service worker, cache, atualização e `origin/main:scripts/pwa/revisao-e2e.mjs`; `#122`/W24 permanece dona das regiões `de`/`fr`, streaming e atlas; `#168`/`#141` e as sete frentes RPG mantêm o backlog `RPG-01…31` e o design de Freiburg. A tabela de fronteiras reserva um escritor por arquivo em paralelo.
- **Critérios vagos reescritos / fortalecidos nesta revisão:**
  1. **M1, item 5:** *"Definir como operador e revisor repetem o roteiro..."* foi tornado entregável verificável: publicar guia executável no laudo com comandos exatos por versão e checklist físico pendente, além de ADR + diff verde de `src/lib/specs.test.ts` se propuser simplificação proporcional em D-07/D-70.
  2. **M2, itens 2–3:** explicitada a lista real de namespaces `rpg/*` já existentes em `origin/main` (`4c08f5e`) que precisam entrar em `GLOBAL_COLS` (`src/lib/sync.ts`) e no manifesto de cópia/restauração, mais as coleções adicionais omitidas hoje em `src/views/ExportData.tsx`.
  3. **M3, item 4:** explicitada a correção de `src/views/Bridges.tsx:101` (gravar `ok` e separar conclusão de contraste de `dd.drills` em `src/views/Today.tsx:80`) e de `src/views/Train.tsx:207` (`meta.asr`/`meta.self`).
  4. **M4, itens 3–4:** especificado o critério objetivo de aprovação da amostra editorial (lista de 20 IDs/idioma publicada *antes* da revisão + 0 erros graves remanescentes + log de correções) e quantificado o aceite de pontes curadas (**≥3 pares prioritários**, cada um com **≥3 falsos amigos/contrastes** testados em fixture com M3).
  5. **M6, item 5:** acrescentado o teto de texturas residentes (`≤24 MB` Leve / `≤48 MB` Alto) para paridade exata com `origin/main:docs/specs/W22-mundo-conectado.md:112`.
  6. **M7, item 4:** especificado o critério constante das 2 avaliações comparáveis via sondas CEFR de `src/lib/cefr/assess.ts` (`src/views/Lab.tsx`) ou rubrica fixa publicada antes da 1ª avaliação.
- **Plausibilidade de tamanho:** M1 (M), M2 (G), M3 (G em 2 fatias M), M5 (G), M6 (G nas frentes existentes / complemento M de integração) e M7 (M + observação de 30 dias) são plausíveis. **M4 (G)** é a missão mais densa do trimestre (25 idiomas, ≥2.338 frases PT novas, 18 idiomas sem cena, 500 frases revisadas); só cabe no prazo (19/12–20/02) executando em lotes paralelos por família linguística como planejado — ponto destacado nas ressalvas abaixo.

---

## 5. Conferência dos cinco itens obrigatórios da issue #137

| Item pedido na #137 | Status | Onde está entregue |
|---|---|---|
| 1. Diagnóstico honesto pelo código e testes (o que faz, pela metade, dívidas, docs × código, com caminhos) | **Entregue e verificado** | [`docs/fronteira/diagnostico.md`](../fronteira/diagnostico.md) (com apoio de A e B) |
| 2. Visão e metas em linguagem do Caio (para quem é, salto de qualidade, como medir) | **Entregue e verificado** | [`docs/fronteira/visao-metas.md`](../fronteira/visao-metas.md) |
| 3. Roadmap priorizado (I × E × R), atualizando `ROADMAP.md` e `DECISIONS.md` sem apagar história | **Entregue e verificado** | [`ROADMAP.md`](../../ROADMAP.md#roadmap-de-fronteira--2026-12-04), [`DECISIONS.md`](../../DECISIONS.md) (D-95…D-102), [`docs/specs/W25-roadmap-fronteira.md`](../specs/W25-roadmap-fronteira.md), [`docs/program-state.json`](../program-state.json) |
| 4. `docs/missoes-propostas.md` com 4–8 missões disparáveis (todos os campos e ordem recomendada) | **Entregue e verificado** | [`docs/missoes-propostas.md`](../missoes-propostas.md) (7 missões M1–M7 com grafo e fronteiras de arquivos) |
| 5. Debate com ≥2 IAs diferentes propondo e uma 3ª confrontando/decidindo, divergências registradas | **Entregue com ressalva** | Propostas independentes de **Codex** (t1) e **Gemini** (t2); confronto com 6 convergências e 13 divergências em [`docs/fronteira/debate.md`](../fronteira/debate.md). **Ressalva:** ver item 1 abaixo (t3 usou Codex novamente; t5 usa Gemini). |

---

## 6. Revisão de português do Brasil e clareza

Os textos direcionados diretamente ao Caio (`docs/fronteira/visao-metas.md`, a seção nova do `ROADMAP.md` e os resumos de `docs/missoes-propostas.md`) foram revisados para reduzir jargões desnecessários (`restore` → restauração, `overflow` → corte lateral/barra estourando, `cache frio` → primeira carga sem cache, `engine` → motor, `skins` → visuais, `backlog` → fila aprovada, `gate`/`harness`/`E2E` → portão de qualidade/roteiros de navegador, `playtest` → teste jogado pelo Caio), mantendo precisão técnica nos critérios executáveis pelos agentes.

---

## 7. Ressalvas importantes para o Caio e para o orquestrador

1. **Terceira IA no debate (item 5 da #137):** o plano original previa **Claude** na etapa t3 para arbitrar entre Codex (t1) e Gemini (t2), mas o roteador escalou **Codex** novamente para t3 e t4. A decisão em `docs/fronteira/debate.md` está tecnicamente bem fundamentada e recebeu esta revisão adversarial independente por **Gemini** (t5), mas vale o Caio saber que não houve um terceiro fornecedor distinto arbitrando t3 — caso queira uma leitura rápida de Claude antes de disparar M1, o dossiê está pronto e autocontido.
2. **Arquivo `src/data/lang/lex.test.ts` herdado de t1/t2 (atenção ao merge final na `main`):** esta revisão t5 não tocou em código (`git diff --stat mission/137 HEAD` contém apenas `ROADMAP.md`, `DECISIONS.md` e `docs/**`). Porém a branch `mission/137` carrega uma alteração de 3 linhas em `src/data/lang/lex.test.ts` herdada de t1 (#306) e t2 (#307) para evitar timeout sob concorrência (30 s). Na `origin/main` atual (`4c08f5e`), esse teste já foi refatorado para `it.each` com `readFileSync` e timeout de **60 s**. **Recomendação ao orquestrador no PR final para `main`:** manter a versão de `src/data/lang/lex.test.ts` da `origin/main`, garantindo que o diff final da `#137` contra `main` seja 100% documental (`ROADMAP.md`, `DECISIONS.md`, `docs/**`).
3. **Merge de `ROADMAP.md`, `DECISIONS.md` e `docs/program-state.json` com `origin/main`:** a `origin/main` (`4c08f5e`) já incorporou `W22`, `W23`, `W24`, a seção `## Frente RPG — Freiburg viva (#168)` e `D-88…D-94` (sem `D-92`). No merge final da `mission/137`, preservar integralmente esses acréscimos da `main` junto a `W25` e `D-95…D-102`. Como não há colisão de números, o merge é puramente aditivo.
4. **Risco de escopo em M4 e dependência de janelas humanas:** M4 envolve elevar 13 idiomas até ≥300 frases PT distintas (mínimo +2.338 frases), criar cenas em 18 idiomas e revisar editorialmente 500 frases até 20/02 — exigir execução em lotes pequenos (começando pelos 6 críticos `th, sr, vi, cs, ar, ko`) para não travar M5. Além disso, provas reais em produção (`magalu`, Artifact publicado, Android físico I-171, semana I-108 e E01) dependem de operador/Caio nas janelas previstas (`09/01`, `23–24/01`, `27/02`, `05/03`): se uma janela atrasar, manter a regra D-100 de registrar pendência com dono e data, nunca dar verde por simulação.
5. **Urgência prática reforçada em M2:** `origin/main` (`4c08f5e`) adicionou vários novos documentos `rpg/*` (profissões, vínculos, casa, festivais, coleções) que ainda não constam em `GLOBAL_COLS` (`origin/main:src/lib/sync.ts:55`). Assim que `#137` entrar na `main`, disparar M1 e M2 sem adiar o inventário completo dos saves RPG.

---

## 8. Verificação automatizada (`npm run check` e `npm run build`)

Executada sobre o commit `8c7ba6c` (após todas as correções factuais nos documentos existentes; Node v24.23.0, npm 11.21.3) e reconfirmada após a inclusão deste relatório com `npx vitest run src/lib/specs.test.ts` e o script de validação de caminhos/links:

```text
> idiomas@1.0.0 check
> tsc -p . && npm run lint && vitest run

> idiomas@1.0.0 lint
> oxlint -c .oxlintrc.json --deny-warnings src scripts server
Found 0 warnings and 0 errors.
Finished in 2.0s on 288 files with 108 rules using 2 threads.

 RUN  v5.1.2 /work/repo
 Test Files  75 passed (75)
      Tests  949 passed | 3 skipped (952)
   Duration  55.60s

> idiomas@1.0.0 build
> vite build && node scripts/artifact.mjs
✓ 625 modules transformed.
dist/index.html  2,133.14 kB │ gzip: 649.86 kB  (2.133.143 bytes)
✓ built in 5.46s
dist/artifact.html 7525 KB  (7.705.655 bytes, ~48% do teto de 16 MB)
```

Os 3 testes pulados são os mesmos da base (`src/data/lang/pack.test.ts` em `ja`/`ar` para campos exclusivos do alemão e `scripts/world/hd_people.test.mjs` condicionado ao Blender 4.2.9). Evidências e comandos de reprodução completos da revisão estão em [`docs/evidencias/issue-340/README.md`](../evidencias/issue-340/README.md).
