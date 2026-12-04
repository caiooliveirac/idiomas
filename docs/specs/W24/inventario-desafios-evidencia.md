# Inventário no código: formatos de desafio, evidência por ação e portabilidade multiplayer (W24 · #179)

**Parte:** `r5r5t2` (pesquisa) da missão #168 (*Freiburg viva*).
**Serve a:** RPG-22 (Contrato de quest multirrota, na parte "evidência por ação"), RPG-24 (Biblioteca de desafios linguísticos contextualizados) e o requisito de portabilidade de RPG-25 (Arcos narrativos e variedade: "multiplayer futuro como requisito de portabilidade de contratos").
**Código lido:** branch `mission/168` no commit `11e1631`. O núcleo `src/lib/rpg/` e os arquivos `docs/rpg-visao-backlog.md` e `docs/rpg-mapa-execucao.md` só existem na `origin/main` (lidos em `0c99ba1`; o núcleo entrou no `801d8be`, PR #201). Onde este documento cita o núcleo, a linha diz "só na main".
**Natureza:** inventário e desenho. Nada aqui muda `src/**`. Toda recomendação é **proposta para curadoria do Caio** e espera a revisão do design.

> **Numeração.** A numeração canônica de RPG-16 a RPG-21 (parte `r4t1`) não está nesta branch. Quando um desses aparece, vai com o título. RPG-22 a RPG-25 não têm conflito.
>
> **O que não foi refeito.** A auditoria de campanha, XP, ficha e chefes está em [03-design-rpg-social.md](../../research/freiburg-viva/03-design-rpg-social.md) (t3) e o inventário C0 é da #172 (ainda fora da branch). O perfil CEFR por idioma e o A0 estão em [pesquisa-anti-softlock-e-perfil.md](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md) (#175). Direitos de mídia estão em [pesquisa-vinculos-multirrota.md](pesquisa-vinculos-multirrota.md) (#178). Este documento só cita esses pontos.
>
> **Correção de caminho.** A issue lista `src/lib/syncMerge.ts`. Esse arquivo não existe: a fusão fica em `server/syncMerge.mjs` e o teste em `src/lib/syncMerge.test.ts`.

---

## 1. Conclusão

1. **Seis das oito modalidades de RPG-24 já têm corretor determinístico no código.** Leitura, áudio, reconstrução de frase e escolha de item funcionam sem IA. Voz e dedução existem, mas hoje passam pelo Claude. Planejamento existe em uma missão do W06 (feira com orçamento), também dependente do Claude. Vídeo curto não existe como desafio: só o Estúdio, com arquivo local do próprio aluno.
2. **Nenhum desafio atual muda o mundo.** Todos terminam em evento de aprendizagem e contador do dia. O "efeito no mundo" que RPG-24 pede é a lacuna comum às oito linhas, e o lugar dele é o motor de quest (só na main: `step` em `src/lib/rpg/quest.ts`), não os corretores.
3. **Os corretores são reaproveitáveis porque são funções puras sobre texto**, não sobre telas: `judge`, `bricks`/`bricksCorrect`, `checkLine`, `compare`, `checkName`, `recallScore`, `buildCrossword`. O que prende alguns deles ao baralho é o tipo `ItemLike` do `CardType`. Um desafio de quest precisa de um adaptador "texto da quest → entrada do corretor", não de corretor novo.
4. **A distinção independente/assistida já cabe no contrato atual sem tocar em `events.ts`**: o campo `hints` existe, é validado e já muda o XP (`XP_HINT` contra `XP_FIRST`). O que falta é quem preenche. O W06 não preenche: objetivo cumprido depois de abrir "Ver frases possíveis" paga como independente. "Evitada" não precisa de evento: é a ausência dele.
5. **O site e o Artifact têm capacidades opostas**, e isso define os fallbacks. No Artifact há Claude, voz do Claude e ditado, mas não há servidor (sem ElevenLabs, sem corpus, sem mp3 humano). No site há ElevenLabs em cache, corpus e mp3 humano, mas não há Claude nem ditado. Um desafio que exige IA e voz gravada ao mesmo tempo não roda hoje em lugar nenhum.
6. **Recuperação espaçada sem cartão duplicado já tem precedente**: revisão dentro do texto (`dueInText`, `inTextPrompts`), duelo no mundo (`rateCard` com `where: 'mundo'`) e a deduplicação por lema de `addCards`. O risco está em deixar o jogo dar a nota do FSRS sozinho (D-32).
7. **Portabilidade multiplayer: três itens atendem, dois não.** Eventos por id e versão atendem. Funções puras com `now` e semente injetados atendem. A fusão de eventos por união atende. Identidade de jogador não atende (o servidor de sync é de um usuário só e o evento não tem autor). Estado que não é evento não atende (documento inteiro, vence o último a gravar).

---

## 2. Modalidade de desafio × o que existe × lacuna

Legenda das colunas: **Evento** é o `kind` do `LearningEvent` gravado hoje e por onde. **Offline** quer dizer "roda sem rede e sem Claude depois que o conteúdo está no aparelho". **Depende de** lista LLM (`caps.ai`, capacidade `sample` do Artifact), voz de saída (`speak`), voz de entrada (`caps.dict`) e rede (servidor do site).

| # | Modalidade (RPG-24) | O que já existe (arquivo → símbolo) | Evento emitido hoje | Offline? | Depende de | Lacuna para virar desafio de quest |
|---|---|---|---|---|---|---|
| 1 | **Leitura** | `src/views/Read.tsx` (leitor com marcação e cobertura). `src/lib/schedule/intext.ts` → `dueInText`, `inTextPrompts` (revisão de card vencido dentro do texto). `src/lib/formats/types/cloze/index.ts` → `gradeCloze`, `clozeCues`. `src/lib/formats/types/contrast/index.ts` (lacuna com vizinhos que confundem). `src/lib/cefr/estimate.ts` → `estimateText`, `fitFor` (nível do texto contra o do aluno). `src/lib/sources.ts` → `LibItem`, `listLib`, `cacheText` (texto real com fonte e licença). | `mark_word`, `encounter` (por `encounterEvent`), `read_done` com `meta.coverage` e `meta.real`; `review` com `meta.via: 'texto'` em `src/views/InTextReview.tsx`. | Sim, com o texto já guardado. `gradeCloze` e `judge` são puros. | LLM só para gerar texto novo ou perguntas. Sem voz, sem rede. | `read_done` sai sempre com `result: 'done'`: registra exposição, não compreensão. As perguntas do texto (`questions` em `Read.tsx`) não geram evento de acerto. Falta o desafio "ler rótulo, horário ou cardápio e agir": texto curto com resposta verificável em código. O corretor (`judge`, escolha) já serve; falta o conteúdo e o adaptador. |
| 2 | **Áudio** | `src/lib/formats/types/choose/index.ts` (ouvir e escolher), `audio-cloze/index.ts`, `dictation/index.ts` → `gradeDictation`. `src/lib/speech/compare.ts` → `compare`, `band` (WER/CER, cobertura). `src/views/listenCore.ts` → `playEpisode`, `scoreEpisode`. `src/views/CorpusDictation.tsx` (ditado com gravação humana do corpus). `src/data/lang/human.ts` → `playHuman`, `humanUrl`, `humanCredit`. `src/lib/visual/activities.ts` → `listenRounds`, `instructionRounds` (ouvir a instrução e tocar o objeto). `src/lib/claude.ts` → `speak`, `canSpeak`. | `listen` (`result: 'done'` ao tocar; com `meta.comprehension: true` na nota). `dictation` com `meta.score`. `drill` com `src: 'cenas'` e `meta.act: 'ouvir'`. `review` com `meta.format` quando é card. | Parcial. Os corretores são puros. O som precisa de um dos três motores de `speak`, ou de mp3 servido pelo site. | Voz de saída sempre. Rede para ElevenLabs, corpus e mp3 humano. LLM para gerar episódio (`Listen.tsx`, `Radio.tsx`). | A nota de compreensão de `scoreEpisode` é o número que o aluno informa ("Quantas você acertou só ouvindo?"), e `xpFor` paga por ela. Serve de exposição, não de evidência independente para quest. `instructionRounds` é o que mais se aproxima de "ouvir instrução para localizar" e já é determinístico, mas depende de cena com `LangPack` pronto. Falta áudio lento por desafio (hoje só `rate` global em `speak` e a tabela de `rate` de `audio-cloze` e `dictation`). |
| 3 | **Vídeo curto** | `src/views/Studio.tsx` (legenda mais arquivo local opcional, `<video>` do próprio aluno). `src/lib/subs.ts` → `parseSubs`, `cueAt`, `Cue`, `hasTime`. `src/lib/mining/frame.ts` → `frameTime`, `fitSize`, `mediaId` (quadro do vídeo por hash). `src/lib/mining/clip.ts` → `recordClip`, `canClip` (recorte de áudio sem FFmpeg). `src/views/Listen.tsx` (registro de escuta externa declarada pelo aluno). | `mine`, `encounter`, `listen` (`src: 'estudio'`), `dictation`/`shadowing` do Estúdio. Escuta externa: `listen` com `meta.external: true`, sem nota. | O Estúdio roda offline com o arquivo do aluno. Não há vídeo distribuído pelo app. | Arquivo local. Nada de rede. | **Modalidade ausente como desafio.** Não há player embutido, vídeo servido, catálogo com licença, nem pergunta sobre trecho. O que se reaproveita: `Cue` (trecho com início e fim), `parseSubs` e `cueAt` para sincronizar legenda, e `mediaId` para identificar mídia por conteúdo. Direitos e a regra "embed só no site, sempre com fallback" estão na #178. |
| 4 | **Voz** (diálogo falado) | `src/lib/speech/useListen.ts` → `useListen` (ditado da plataforma). `src/lib/speech/VoiceTurn.tsx` → `VoiceTurn` (um toque abre, outro envia). `src/lib/speech/compare.ts` → `compare`, `band`. `src/lib/speech/recorder.ts` → `startRecording`, `canRecord`, `recordBlocked` (o aluno se ouve; o áudio não sai da página). `src/lib/speech/cycle.ts` → `nextMod`, `proven`, `PASS` (ciclo ouvir → digitar → falar). `src/lib/scenario/engine.ts` → `step(…, modality: 'speak')`. `src/lib/game/tracks.ts` → `missionSpeak` (D-42). Saída: `src/lib/speech/eleven.ts` → `speakEleven`, `pickVoices`; `src/lib/voices.ts` → `npcVoice`, `voicePool`; `server/tts.mjs` (cache por sha256, teto diário e mensal). | `shadowing` com `meta.score` e `meta.asr`. `roleplay_turn` com `modality: 'speak'`. `encounter` com `meta.via` e `meta.missed` (por `speechEncounter`). | Não. | Voz de entrada (`caps.dict`) só existe no Artifact. A interpretação do turno livre passa pelo LLM. Voz de NPC por ElevenLabs só existe no site. | Entrada de voz e voz de NPC nunca estão no mesmo lugar: no site `caps.dict` é nulo (`initCaps` sai cedo sem `claude.use`), e `VoiceTurn` mostra "escreva a resposta". Não há STT no servidor (`server/` tem `tts.mjs` e `speak.mjs`, nenhum de transcrição): o Scribe proposto na #170 é código novo. `VoiceTurn` é toque para abrir e fechar, não segurar para falar. Não existe árvore de intenções: sem o Claude não há quem interprete a fala. `compare` contra frase-alvo é o único juiz de fala que roda sem IA, e ele mede cobertura do reconhecedor, não pronúncia (D-10). |
| 5 | **Reconstrução de frase** | `src/lib/formats/item.ts` → `bricks`, `bricksCorrect`, `shuffle` (blocos, com `Intl.Segmenter` para ja/zh/th). `src/lib/formats/types/bricks/index.ts`. `src/lib/formats/dialogue.ts` → `checkLine`, `nextHint`, `submitLine`, `dialogueFromCards` (digitar a fala a partir do sentido). `src/lib/formats/crossword.ts` → `buildCrossword`, `solution`. `src/lib/formats/answer.ts` → `judge`, `charDiff`. Jogo "Blocos" e "Diálogo" em `src/views/Drills.tsx`. | `drill` com `src: 'w05'` e `meta.format` (por `logDrill` em `src/lib/formats/log.ts`). `review` com `meta.format: 'bricks'` quando é card. | Sim. Tudo puro e com semente. | Nada. O diálogo gerado usa LLM, e cai em `dialogueFromCards` sem ele. | É a modalidade mais pronta. `bricks(sentence, lang)` aceita qualquer frase, não só card: reconstruir um bilhete é chamar a função com o texto da quest. `bricksCorrect` só aceita a ordem canônica (blocos iguais são intercambiáveis); o backlog pede "alternativas válidas e paráfrases", então frase com mais de uma ordem certa precisa de lista de alvos, como `DLine.alts` já faz em `checkLine`. `submitLine` já implementa "resposta só depois de duas tentativas" (D-35) e conta `firstTry`, `near` e `shown`. |
| 6 | **Dedução** | `src/lib/scenario/types.ts` → `SlotDef.revealAfter`, `ObjectiveDef.mustMention`, `ObjectiveDef.exclusiveFrom`. `src/lib/scenario/engine.ts` → `step`, `revealable`, `openObjectives`. `src/lib/scenario/normalize.ts` → `mentions`, `countMentions`, `quoteIn`. Missão `src/data/missions/detetive.ts`. `src/lib/visual/activities.ts` → `whereRounds` (escolher a frase que descreve a relação entre dois objetos). | `roleplay_turn` com `meta.w06` igual a `objective`, `reveal`, `target`, `end` ou `turn` (por `toEventInput` em `src/lib/scenario/evidence.ts`). | Não: a missão não começa sem o Claude (`Missions.tsx` desliga o botão). | LLM em todo turno. | O W06 valida a dedução em código (acusar citando o nome certo, e só um), mas quem lê a fala é o Claude. Não há dedução offline: cruzar fatos, anotar hipótese, testar. O núcleo da main tem a peça determinística que falta: `Edge.flags` e `Edge.marca` (fato descoberto que libera passagem) em `src/lib/rpg/quest.ts`. Caderno de hipóteses não existe em lugar nenhum. |
| 7 | **Escolha de item** | `src/lib/formats/item.ts` → `choices` (distratores sem repetir sentido), `confusables`. `src/lib/formats/confusers.ts` → `confusersFor` (distrator vindo do erro real do aluno). `src/lib/visual/activities.ts` → `listenRounds`, `instructionRounds`, `nameRounds`, `checkName`, `pairStages`, `pairTry`. `src/lib/visual/Stage.tsx` (cena com regiões tocáveis). `src/lib/visual/know.ts` → `sceneKnow` (o que acende por evidência). | `drill` com `src: 'cenas'`, `item: '<cena>:<objeto>'`, `hints` e `meta.act`. `review` com `meta.format: 'choose'` ou `'contrast'`. | Sim nas cenas embutidas (`BUILTIN_LANGS` em `src/data/scenes/packs.ts`). | LLM só para desenhar cena nova ou preparar o vocabulário de um idioma sem pacote. Voz de saída no "ouvir e tocar". | A escolha não tem consequência: não há catálogo de itens nem inventário nesta branch (só na main: `src/lib/rpg/items.ts`). Falta escolher sob restrição ("três produtos que cabem no orçamento e na descrição"). `pairTry` já mostra a resposta no segundo erro e marca `'shown'`, o que distingue acerto de resposta entregue. |
| 8 | **Planejamento** | `src/data/missions/mercado.ts` (feira com orçamento: variável `gasto` com `bad: true` e final decidido por condição). `src/lib/scenario/types.ts` → `VarDef`, `Cond.vars`. `src/lib/scenario/validate.ts` → `condHolds`. Vizinhos que **não** são desafio: `src/lib/director.ts` → `plan`, `apportion` (plano de estudo do dia) e `src/lib/game/quests.ts` → `pickQuests` (missões do dia por semente). | `roleplay_turn`, como na linha 6. | Não. | LLM em todo turno: o Claude propõe o gasto de cada compra, o código limita o passo (`maxStep`) e decide o final. | Não há planejamento determinístico: montar rota por horário, escolher fornecedores, fechar orçamento com itens alternativos. A restrição em si já tem forma no código (`Cond.vars` com `>=`, `<=`, `==`). Na main, `Edge.requer`, `Edge.tomar` e `Edge.dar` cobrem custo e troca. Falta a tela de decisão e o conteúdo (horários, preços, previsão). |

### 2.1 O que a tabela mostra junto

- **Efeito no mundo.** Nenhuma linha tem. O contrato de desafio (r5r5t3) deveria separar três coisas que hoje vêm coladas na tela: (a) o corretor, que devolve veredito; (b) o registro de evidência; (c) o efeito na quest. Os corretores atuais já são só (a).
- **Três vocabulários de modalidade.** `Modality` em `src/lib/events.ts` é `read | listen | speak | write | recall`. `Mod` em `src/lib/speech/cycle.ts` é `ouvir | digitar | falar`. Na main, `Modality` de `src/lib/rpg/quest.ts` é `ouvir | ler | falar | escrever`. O contrato novo precisa de uma tabela de conversão explícita para o do W01, que é o único gravado.
- **Três vereditos.** `Verdict` de `src/lib/formats/answer.ts` é `ok | near | wrong`. O de `src/lib/visual/activities.ts` é `certo | artigo | quase | errado`. `Result` do evento é `ok | partial | fail | done`. A ponte existente é `verdictResult` em `src/lib/formats/log.ts`.
- **Disponibilidade já é um contrato.** `CardType.available(c, ctx)` com `Ctx.tts` e `Ctx.ai` (`src/lib/formats/engine.ts`) faz o formato sumir quando falta voz ou IA, e `pickFormat` (`src/lib/formats/rotation.ts`) escolhe outro e explica por quê. É o modelo pronto para "variante por capacidade" de um desafio de quest.
- **Variação por semente.** `prepare(c, x, seed)` gera até `VARIATIONS` (5) variantes por item sem quebrar o corretor. `rng` (mulberry32) em `src/lib/visual/activities.ts` e `src/lib/game/quests.ts`, e `shuffle(a, seed)` em `src/lib/formats/item.ts`, dão rodadas reproduzíveis.
- **Nível do aluno.** O único ponto em que um corretor olha o nível é `clozeCues` (esconde a glosa no idioma-alvo para A0 a A2). Variantes por CEFR são conteúdo, não corretor. O perfil por idioma está na #175.

---

## 3. Como a evidência é registrada hoje

### 3.1 O caminho único

Tudo passa por `logEvent` (`src/lib/events.ts`), que monta um `LearningEvent`, valida com `validateEvent` e põe numa fila local (`EventLog.record`). O flush grava lotes em `l-<lang>/events/<yyyy-mm>~<dispositivo>~<parte>`. O id do evento impede duplicata na fila, no lote e na fusão (`mergeEvents`).

| Quem lê o log | Arquivo → símbolo | O que usa de assistência |
|---|---|---|
| XP de maestria | `src/lib/game/economy.ts` → `xpFor`, `xpLedger` | `hints > 0` paga `XP_HINT` (3) em vez de `XP_FIRST` (10). `result` igual a `done` ou `fail` paga 0. Autoavaliação (`'self' in meta` sem `asr`) paga 0. Só a primeira tentativa de (dia, `kind`, `item`) paga. |
| Domínio por item (W09) | `src/lib/mastery/evidence.ts` → `fromEvents` | Em `review`, `hints` rebaixa o nível de `rcl` (recupera sem pista) para `rec` (reconhece). `drill` e `roleplay_turn` **não entram**: o comentário do arquivo diz "demais kinds → sem evidência de domínio". |
| Trilhas da campanha | `src/lib/game/tracks.ts` → `evidence`, `missionSpeak` | Exige `meta.score` medido ou objetivo de missão falado com citação. Ignora `hints`. |
| Acerto de primeira | `src/lib/mastery/session.ts` → `firstTry` | Tentativa com `hints` não conta como limpa. |
| Missões do dia | `src/lib/game/quests.ts` → `checkQuest` | `clean` exige nota ≥ 2 e nenhum `hints`. |
| Chefe | `src/lib/game/boss.ts` → `phaseScore` | Resposta com `hint` não pontua. |

### 3.2 Quem preenche `hints` hoje

| Origem | Preenche? | Onde |
|---|---|---|
| Card (aba Cards e duelo no mundo) | Sim | `src/views/reviewCore.ts` → `rateCard` copia `res.hints` do exercício. |
| Minijogo de diálogo | Sim | `src/views/Drills.tsx`: `hints: hint ? 1 : 0`, e resposta revelada vira `wrong`. |
| Cenas | Sim | `src/views/Scenes.tsx` → `countDrill(…, hints)`. |
| Chefe | Sim | `src/views/Boss.tsx`: `hints: a.hint ? 1 : 0`. |
| **Missões do W06** | **Não** | `EvidenceEvent` (`src/lib/scenario/types.ts`) não tem o campo, e `toEventInput` não o cria. Em `src/views/Missions.tsx`, `showHint` e `showOpts` são estado local da tela. `MissionRun.retries` fica no documento da sessão e não chega ao log. |
| Escuta com perguntas | Não | `scoreEpisode` grava o número informado pelo aluno. |
| Treino de fala | Em parte | `meta.self` e `meta.asr` separam autoavaliação de fala reconhecida; não há `hints`. |

Consequência conferida no código: um objetivo de missão aceito depois de o aluno abrir "Ver frases possíveis" e copiar a frase gera `roleplay_turn` com `result: 'ok'` e sem `hints`, e `xpFor` paga `XP_FIRST × 1,5` quando é fala. A #175 já tinha apontado que o W06 não registra a ajuda; aqui fica o ponto exato onde ela se perde.

### 3.3 Onde cabe a distinção independente / assistida / evitada

Desenho proposto, **sem mudar `events.ts`**. A regra é do backlog: "se o jogador pagar e evitar o desafio, ganha resultado narrativo, não evidência linguística que não produziu".

| Categoria | Quando | Como fica no log (com o contrato de hoje) | Efeito nos leitores atuais |
|---|---|---|---|
| **Independente** | O jogador resolveu o ato linguístico sem glosa, tradução, opções prontas nem resposta mostrada. Lembrar o objetivo ou indicar o lugar não contam como assistência linguística. | Evento normal (`drill`, `dictation`, `shadowing`, `roleplay_turn` ou `review`), sem `hints`. `meta.help` pode guardar o nível de ajuda de navegação (1 a 3) só para análise. | Paga `XP_FIRST`. Conta nas trilhas se cumprir o critério de cada uma. |
| **Assistida** | A passagem foi feita com glosa, tradução, frase-modelo, opções ou solução guiada. | O mesmo evento, com `hints ≥ 1` e `meta.help` igual a 4 ou 5. Se a resposta foi entregue pronta, `result: 'fail'` ou `'partial'`, como `Drills.tsx` e `pairTry` já fazem. | Paga `XP_HINT` ou 0. Fica fora de `firstTry`, de `clean` e do chefe. Em card, rebaixa `rcl` para `rec`. |
| **Evitada** | A rota escolhida não tem ato linguístico (comprou, trocou, pediu a um NPC). | **Nenhum `LearningEvent` avaliado.** A escolha fica no estado da quest. Se o jogador de fato leu ou ouviu texto no idioma-alvo no caminho, cabe um `encounter` (exposição, `result: 'done'`), que não paga XP e pesa 0,3 só em itens que já são cards (`ENCOUNTER_W`). | Nada muda em XP, trilhas ou domínio. O diretor pode oferecer o mesmo alvo depois. |

Pontos de atenção do desenho:

1. **O limiar de assistência precisa ser um só.** Na main, `ASSISTED_FROM = 4` em `src/lib/rpg/quest.ts` (glosa em diante) e o tipo `Evidence.tipo` já é `'independente' | 'assistida'`. O log do W01 usa `hints > 0`. O adaptador entre os dois deve ser uma função pura, no molde de `toEventInput`, fora de `events.ts`.
2. **Evitada já sai de graça no núcleo da main.** `step` só cria `Evidence` quando a passagem tem `desafio`. Rota de compra sem `desafio` devolve `evidencia: null`. O contrato deve manter isso como invariante testável: "rota sem ato linguístico não produz evento avaliado".
3. **D-35 continua valendo.** Dica só depois de uma tentativa; resposta depois de duas ou por pedido explícito. A ajuda escalonada "sob demanda" do backlog cabe na exceção do pedido explícito, mas os níveis 4 e 5 não podem aparecer antes de o jogador tentar ou pedir.
4. **Crédito duplicado.** `xpLedger` deduplica por (dia, `kind`, `item`). O `item` de um desafio de quest precisa ser estável entre tentativas e entre rotas que testam o mesmo alvo. Sugestão: o alvo linguístico, não o id da passagem. Com id da passagem, duas rotas convergentes para o mesmo bilhete pagariam duas vezes.
5. **`drill` e `roleplay_turn` não alimentam o W09.** Enquanto `fromEvents` ignorar esses tipos, um desafio de quest gravado como `drill` rende XP e trilha, mas não muda "domina / aprendendo" de nenhum item. Se a stat do personagem tiver de refletir domínio (RPG-07), isso precisa ser decidido: ou o desafio de recuperação passa por `review` de um card existente (seção 5), ou `fromEvents` ganha um caso novo. Nenhuma das duas mexe no schema.

### 3.4 Onde o merge sensível (D-43) entraria

| Mudança futura possível | Arquivo tocado | Regra |
|---|---|---|
| `EventKind` novo (por exemplo, um tipo próprio para desafio de quest ou para rota evitada) | `src/lib/events.ts` (`EventKind`, `EVENT_KINDS`, `validateEvent`) e reexport em `src/contracts/index.ts` | D-43 (check verde e revisão do Codex) e D-32 (append-only; semântica nova pede entrada BLOQUEADO POR DECISÃO). |
| Campo novo no `LearningEvent` (autor, tempo de jogo, tipo de assistência) | `src/lib/events.ts` | D-43. Só campo opcional (D-32). O `meta` livre evita a mudança enquanto o valor for `string | number | boolean`. |
| Reexportar tipos do RPG (`LearningEvidence`, `QuestGraph`, `Item`…) como contrato | `src/contracts/index.ts` | D-43. Proposta: os tipos nascem no módulo do RPG e o reexport vai em PR próprio, pequeno, depois da revisão do design. |
| Quest proposta por agente (diretor criativo) entrando pela caixa de entrada | `src/lib/agentInbox.ts` (`KINDS`, `validate`) | D-43. O precedente é `scenario.draft`, que entra como rascunho com `needsReview`. |
| Card com referência à quest de origem | `src/lib/fsrs.ts` (`CardContent`) | D-43. Evitável: `source`, `domain` e `ctx` já existem. |
| Jogo dando a nota do FSRS sem o aluno confirmar | `src/views/reviewCore.ts` não está na lista, mas muda o significado da nota | D-32: "mudar o significado de uma nota (Rating)" exige decisão. Ver seção 5. |
| Consulta de cards vencidos para montar o desafio | `src/lib/schedule/**` | D-43 se alterar. Só leitura (`dueInText`, `dueQueue`) não toca. |
| W06 passar a gravar `hints` | `src/lib/scenario/types.ts`, `src/lib/scenario/evidence.ts` | Fora da lista da D-43. Muda quanto XP uma missão paga, então merece registro em `DECISIONS.md` mesmo assim. |

---

## 4. Fallbacks reais quando vídeo, voz ou IA faltam

### 4.1 O que cada porta tem

Conferido em `src/lib/claude.ts` (`initCaps`, `speak`), `src/lib/speech/eleven.ts` (`elevenOn`), `src/lib/corpus/client.ts` (`speakHere`, `searchCorpus`) e `src/lib/store.ts` (`initStore`).

| Capacidade | Artifact (claude.ai) | Site (`idiomas.mnrs.com.br`) |
|---|---|---|
| LLM (`caps.ai`, `sample`) | Sim | **Não** (`initCaps` sai sem `claude.use`) |
| Ditado (`caps.dict`) | Sim, em Chrome ou app desktop, um toque por turno | **Não** |
| Voz do Claude (`caps.tts`) | Sim | Não |
| Voz ElevenLabs (`/api/tts`, D-90) | **Não** (a página não alcança o servidor) | Sim, com cache por frase e teto |
| Voz do sistema (`speechSynthesis`) | Se o aparelho tiver voz do idioma | Idem |
| Corpus e gravação humana (`/api/corpus`, `/audio/<l>/human/`) | **Não** | Sim |
| Microfone bruto (`MediaRecorder`) | Pode ser bloqueado pela moldura (`recordBlocked`) | Sim |
| Sync | Conector MCP `idiomas_sync` | `POST /api/sync` com token |

### 4.2 Cadeias de fallback que já existem

| Falha | O que o código faz hoje | Arquivo → símbolo |
|---|---|---|
| ElevenLabs desligada, sem cota ou primeira linha falha | `speakEleven` devolve `false` sem tocar nada; `speak` segue para a voz do Claude e depois para a do sistema | `src/lib/speech/eleven.ts` → `speakEleven`; `src/lib/claude.ts` → `speak` |
| Voz do Claude indisponível (`unavailable`, `upstream_error`) | Cai para `sysSpeak` | `src/lib/claude.ts` |
| Nenhuma voz | `canSpeak()` é falso: os formatos de áudio somem (`available: x.tts`) e a rotação escolhe outro; botões de ouvir não aparecem | `src/lib/formats/types/choose/index.ts`, `audio-cloze/index.ts`, `dictation/index.ts`; `pickFormat` |
| mp3 humano não toca | `playHuman` devolve `false` e quem chamou tenta `speak` | `src/data/lang/human.ts`; `src/views/world3d/hud/Duel.tsx` |
| Sem ditado | `VoiceTurn` troca o botão por "escreva a resposta"; a missão segue por texto com `modality: 'write'` | `src/lib/speech/VoiceTurn.tsx`; `src/views/Missions.tsx` |
| Sem reconhecedor no treino de fala | Autoavaliação, que não paga XP (`meta.self` sem `asr`) | `src/views/Train.tsx`; `xpFor` |
| Microfone negado | `startRecording` rejeita com `{ code: 'blocked' }` e a tela esconde o botão | `src/lib/speech/recorder.ts` |
| Sem Claude no minijogo de diálogo | `dialogueFromCards` monta o diálogo com frases mineradas que têm tradução (precisa de três) | `src/lib/formats/dialogue.ts` |
| Sem Claude nas cenas | Cenas e pacotes embutidos (`BUILTIN_LANGS`); criar cena fica desligado | `src/data/scenes/packs.ts`; `src/views/Scenes.tsx` |
| Sem Claude no formato "frase sua" | `available: x.ai` falso: o formato não é oferecido | `src/lib/formats/types/produce/index.ts` |
| Claude devolve JSON ruim | `parseDialogue` e `validateMission` recusam; no W06, cada parte recusada vira entrada em `rejected` e o turno segue | `src/lib/formats/dialogue.ts`; `src/lib/scenario/engine.ts` → `step` |
| Sem rede para gravar evento | O evento fica na fila local e sai num flush posterior; reenviar não duplica | `src/lib/events.ts` → `EventLog` |
| Banco do Artifact indisponível | `initStore` cai para `localStorage`; `put` tenta de novo em `unavailable` | `src/lib/store.ts` |
| Sync falha no meio | A rodada é idempotente; o que ficou em `dirty` vai na próxima | `src/lib/sync.ts` → `SyncEngine` |

### 4.3 Onde não há fallback

| Situação | Estado | Peso para o slice |
|---|---|---|
| **Missão do W06 sem Claude** | Não começa: o botão fica desligado e a tela diz "As missões precisam do Claude". | Alto. O requisito de resiliência de quests (RPG-17/18, "IA/voz offline") não é atendido pelo W06. O grafo determinístico da main atende, porque não chama IA. |
| **Qualquer coisa com IA no site** | Não existe. | Alto. O slice de voz da #170 roda no site, onde não há quem interprete fala livre. Árvore de intenções com frases em cache é pré-requisito, não otimização. |
| **Fala reconhecida no site** | Não existe (sem ditado e sem STT no servidor). | Alto para RPG-05; para RPG-24 o fallback é texto digitado julgado por `judge` ou `checkLine`. |
| **Voz de NPC no Artifact** | Só voz do Claude ou do sistema; a voz fixa do morador (`npcVoice`) não toca. | Médio. A identidade de voz (RPG-29) só vale no site. |
| **Vídeo** | Não há o que degradar: a modalidade não existe. | O contrato de desafio de vídeo deve nascer com o fallback declarado (texto das falas por `Cue`, áudio local ou cena desenhada), como a #178 recomenda. |
| **Escuta gerada sem Claude** | `Listen.tsx` e `Radio.tsx` desligam "Gerar episódio"; no site sobra o ditado do corpus. | Baixo: áudio de quest deve ser conteúdo curado, não gerado na hora. |

**Proposta para o contrato de desafio:** cada desafio declara a variante por capacidade na ordem `voz → áudio + texto → só texto`, com o corretor determinístico correspondente, e a quest só é publicável se a variante "só texto, sem IA" existir e levar ao mesmo efeito no mundo. A evidência muda de modalidade (de `speak` para `write`, de `listen` para `read`), nunca de categoria: degradar por falha técnica não transforma independente em assistida.

---

## 5. Recuperação espaçada: como um desafio de quest alimenta o FSRS

### 5.1 Peças que já existem

| Peça | Arquivo → símbolo | Para que serve aqui |
|---|---|---|
| Card e estado | `src/lib/fsrs.ts` → `Card`, `CardContent`, `CardState`, `schedule`, `isNew`, `dueQueue` | Unidade de agendamento. `domain` e `source` são texto livre; `ctx` guarda a frase de origem. |
| Criação sem duplicata | `src/state.tsx` → `addCards(raw, domain, source, code)` | Recusa lema que já existe no idioma (`norm(lemma)`), e grava `card_add`. |
| Nota única | `src/views/reviewCore.ts` → `rateCard` | Único ponto que grava revisão: FSRS, evento `review` com `rv` e evidência por formato. Já aceita `where` (o duelo usa `'mundo'`). |
| Revisão em contexto | `src/lib/schedule/intext.ts` → `dueInText`, `inTextPrompts`; `src/views/InTextReview.tsx` | Card vencido que aparece no texto vira lacuna ali mesmo, com `meta.via: 'texto'`. É o precedente direto de "revisitar para recuperar conhecimento". |
| Frase que contém o que está em revisão | `src/views/world3d/hud/realLines.ts` → `pickLine` | O morador prefere a frase com palavra que o aluno está revisando. |
| Exposição sem nota | `src/lib/events.ts` → `encounterEvent`, `encounterCounts` | Um evento por contexto com as formas vistas. Não agenda nada. |
| Teste do efeito da exposição | `src/lib/cefr/encounter.ts` → `encounterRows`, `evalEncounter` | Mede se contar o encontro como fração de revisão melhora a previsão. Ainda não muda o agendamento. |
| Sugestão de nota | `src/lib/formats/answer.ts` → `suggestGrade` | Nunca sugere "Fácil"; com pista, sugere 2. Hoje o aluno confirma. |
| Reconstrução do estado | `src/lib/events.ts` → `rebuildCard` | O card é derivado do log (D-04). |
| Fusão entre aparelhos | `server/syncMerge.mjs` → `mergeCard`, `SCHED` | O agendamento vem de quem tem mais revisões. |

### 5.2 Desenho proposto (sem código nesta rodada)

1. **Alvo já é card do idioma.** O desafio declara os lemas-alvo. Se `norm(lema)` bate com um card de `l-<lang>/cards/`, o desafio aponta para esse card. Não se cria outro.
2. **Alvo novo.** Só vira card depois de o jogador encontrá-lo na quest, por `addCards` com `domain` e `source` identificando a origem. A deduplicação por lema já impede repetição quando duas quests ensinam a mesma palavra. O card entra como `new` e segue a cota de novos da fila (`sessionQueue` em `src/lib/mastery/queue.ts`); a quest não fura a cota.
3. **Exposição na quest** (ler o bilhete, ouvir a instrução) grava um `encounter` com as formas vistas. Não mexe em `due`.
4. **Recuperação na quest conta como revisão só em três condições juntas:** o card está vencido (`dueInText` é o critério pronto), a resposta foi independente, e a nota segue uma regra aprovada. Fora disso, grava `drill` e deixa o card como está. Card adiantado não deve ser reagendado pela quest: `reviewWeight` já paga 0 para revisão adiantada, mas `schedule` mudaria o intervalo.
5. **Volta espaçada.** O diretor escolhe a próxima passagem ou a próxima quest olhando os vencidos do idioma daquela interação (`dueQueue`, só leitura) e prefere conteúdo que os contenha, como `pickLine` faz. A quest oferece a oportunidade; não cria prazo nem pune ausência.
6. **Idioma.** `rateCard`, `addCards` e `logEvent` recebem o código do idioma. O valor tem de ser o idioma do desafio (na main, `desafio.lingua`), nunca o da região de casa do personagem. Uma quest que passa por duas línguas grava em dois `l-<lang>/…`. `validateEvent(e, lang)` já recusa evento cujo `lang` difere do caminho.

### 5.3 Riscos deste ponto

- **Nota automática.** Em `rateCard` a nota é escolha do aluno. Se o jogo converter veredito em nota sem confirmação, muda o significado do Rating (D-32) e entra dado diferente no otimizador (`revlogRows`). Alternativas a decidir na revisão do design: (a) pedir a nota na própria cena, como o duelo; (b) fixar por decisão um mapa restrito (`wrong → 1`, independente `→ 3`, nunca 4) e marcar `meta.where`; (c) não revisar pela quest e usar só `encounter` mais `drill`.
- **Revisão assistida.** `review` com `hints` já existe e rebaixa a evidência para "reconhece". Tradução completa não é pista: nesse caso o correto é não gravar revisão.
- **Cards demais.** `db.list` lê no máximo 1000 documentos por coleção (`src/lib/store.ts`). Quest que cria card a cada palavra aproxima o baralho desse teto.
- **Itens que não são palavra.** Um ato de fala ("pedir desconto") não é um card (D-35: um card, uma palavra ou uma estrutura). Para atos de fala, o espaçamento é papel do diretor (reoferecer a situação), e a evidência é `roleplay_turn` ou `drill` com `item` estável, não FSRS.

---

## 6. Checklist de portabilidade multiplayer aplicado ao estado atual

Sem netcode. A pergunta é só: se um dia dois jogadores partilharem um mundo, o que os contratos de hoje aguentam e o que os novos precisam respeitar para não exigir migração.

### 6.1 Identidade estável de jogador e personagem

| Item | Estado | Evidência no código |
|---|---|---|
| Id do jogador | Parcial | No Artifact, `S.uid` vem de `user.id()` e prefixa tudo (`data/users/<uid>/…`, função `P` em `src/lib/store.ts`). Fora do Artifact o prefixo é `local/`. |
| Autor no evento | **Não atende** | `LearningEvent` não tem campo de autor: o dono é o caminho. |
| Servidor | **Não atende** | `sync_doc` é chaveada só por `path` (`server/sync.mjs`) e há um token único (D-75). Dois jogadores gravariam o mesmo `l-de/cards/<id>`. |
| Id do aparelho | Atende | `deviceId` (`id:evdev`) no log; `webDevice` ou `'artifact'` no sync. |
| Personagem do jogador | **Não existe** | A ficha é derivada do log (`sheet` em `src/lib/game/levels.ts`). Não há entidade com id. |
| NPC | Parcial | `CharacterState.id` é um arquétipo por idioma em `l-<lang>/scn/chars/<char>`. A voz é estável por `npcVoice(code, key)`. O vínculo entre morador do mundo 3D e personagem do W06 não existe (o mapa de execução da main lista como falta). |
| Ids gerados por relógio | Risco | `'r' + now.toString(36)` para sessão de missão (`newRun`), `'c' + now.toString(36) + i` para card (`addCards`), `'g' + Date.now()` para escuta. Únicos para um jogador; colidem em espaço partilhado. |

**O que os contratos novos devem respeitar:** todo estado do RPG carrega `playerId` e `characterId` opacos, separados do `uid` do Artifact. Relação e memória de NPC são chaveadas por (`playerId`, `npcId`) e, onde houver conteúdo linguístico, por idioma. Id de entidade partilhável não sai só do relógio: inclui o dono ou é derivado de conteúdo, como `mediaId` e o id de frase do corpus.

### 6.2 Comandos idempotentes

| Operação | Estado | Evidência |
|---|---|---|
| Gravar evento | Atende | `EventLog.record` ignora id repetido; `mergeEvents` é união por id; o flush refaz o que ficou pela metade. |
| Evidência de missão | Atende | Id determinístico `${run.id}-${n}-${result}-${item}` em `step`. |
| Turno de missão | Parcial | `MissionRun.lastKey` barra a mesma fala reenviada em seguida. É hash do texto, não id de comando: repetir de propósito a mesma frase é recusado, e um reenvio depois de outro turno passa. |
| Pedido de agente | Atende | `InboxDoc.id`, `Review.rid`, `agentEventId`, `appliedRids` (`src/lib/agentInbox.ts`). |
| Rodada de sync | Atende | `resolve` devolve `null` quando nada muda (`server/syncMerge.mjs`). |
| Mídia | Atende | Id pelo sha256 (`mediaId`; cache do `server/tts.mjs`). |
| Nota de card | **Não atende** | `rateCard` não tem id de comando: chamado duas vezes, agenda duas vezes e soma dois no dia. |
| Contadores do dia e estatísticas | **Não atende** | `dd.reviews++` em `rateCard`; `m.n++` em `recordEnd` (`src/lib/scenario/store.ts`). A fusão por máximo (`mergeDay`) esconde o problema entre aparelhos, não no mesmo aparelho. |
| Inventário e recompensa | Só na main | `applyOp` com id de operação e `opIdOf` por (quest, versão, chave de recompensa). |

**O que os contratos novos devem respeitar:** todo comando que muda estado do RPG leva um id gerado por quem o emite e é aplicado no máximo uma vez. Recompensa é chaveada por (quest, versão, chave), não por passagem, para rotas convergentes não pagarem duas vezes. Estado derivado (saldo, afinidade, progresso) sai da dobra dos comandos aplicados, não de incremento no lugar.

### 6.3 Eventos versionados

| Onde | Versão | Migração |
|---|---|---|
| `LearningEvent.v`, `Chunk.v` | `EVENT_V = 1` | Append-only (D-32). `validateEvent` só exige que `v` seja número. |
| `MissionDef.v`, `MissionRun.v`, `missionV`, `promptV` | Sim | **`missionV` é gravado e nunca comparado**: sessão aberta numa versão continua contra a definição nova. `loadScn` revalida rascunhos, não sessões. |
| `Snapshot.v` (`SNAP_V`) | Sim | `build` recalcula do log se a versão mudou. |
| `SyncState.v`, `SpeechMeta.v`, `QuestDay.v`, `BossRec.v`, `Scene.v`, `LangPack.v` | Sim | Versão diferente descarta e recomeça (`SyncEngine`, `loadSpeech`, `questsFor`). Aceitável para cache; não para patrimônio. |
| `InboxDoc.v` (`INBOX_V`) | Sim | Versão errada vira `bad_version`. |
| Card | `v?: 5 | 6` (modelo do FSRS) | `migrateW`, `modelFor`. |
| Quest do núcleo | Só na main | `QuestDef.version`, `Run.version`. |

**O que os contratos novos devem respeitar:** definição e instância carregam versão; a instância guarda a versão com que nasceu **e o motor decide o que fazer quando divergem** (terminar na versão antiga, migrar por função ou voltar ao último checkpoint). "Descartar e recomeçar" não serve para casa, coleção, vínculo ou carteira. Schema só cresce com campo opcional.

### 6.4 Relógio determinístico

| Item | Estado | Evidência |
|---|---|---|
| Lógica pura com `now` injetado | Atende | `schedule(c, g, now)`, `step(…, now)`, `retry`, `finish`, `pickFormat` (`Ctx.now`), `sessionQueue` (`o.now`), `score(e, now, tags)`, `bossNext(rec, a, now)`, `makeEvent(x, lang, t, rand)`. |
| Aleatoriedade com semente | Atende | `rng` e `seedOf` (`src/lib/game/quests.ts`), `rng` (`src/lib/visual/activities.ts`), `shuffle(a, seed)` (`src/lib/formats/item.ts`), `newRajada(count, seed)`, `prepare(c, x, seed)`, `pickLine(list, seed, prefer)`, `hashStr` em `npcVoice`. |
| Sorteio igual em qualquer aparelho | Atende | `pickQuests` usa semente (idioma, dia) e grava a seleção. |
| Relógio de parede no runtime | Risco conhecido | `logEvent` usa `Date.now()`. A ordem do log é por `t` do aparelho, com desempate por id. |
| Definição de "dia" | Três diferentes | `dayOf` (dia local, `src/lib/game/economy.ts`), `monthKey` (UTC, `src/lib/events.ts`) e `dayNo` com virada às 4h (`ROLLOVER_H`, `src/lib/fsrs.ts`). |
| Relógio do mundo | **Não existe** | `src/lib/game/week.ts` é calendário de estudo. Nada simula hora do dia, rotina de NPC ou duração de evento. |
| Decaimento por tempo real | Só em ordenação | `score` em `src/lib/scenario/memory.ts` decai a recência 0,97 por dia para escolher lembranças. A relação (`rapport`) não decai. Compatível com "sem punição por ausência". |

**O que os contratos novos devem respeitar:** o tempo do mundo é um valor do estado, avançado por comando, pausável e independente do relógio do aparelho. Rotina de NPC é função pura de (semente, tempo do mundo). Toda regra recebe `now` e semente por parâmetro, como o código atual já faz. O `t` de parede continua no evento de aprendizagem (o FSRS precisa dele), mas não decide resultado de jogo. Nenhuma regra de jogo deve depender de qual das três definições de "dia" foi usada: escolher uma e declarar.

### 6.5 Resolução de conflito do sync

| Tipo de documento | Regra hoje (`server/syncMerge.mjs`) | Serve ao RPG? |
|---|---|---|
| `l-xx/events/<id>` | União por id do evento (`mergeEvents`) | Sim. É o modelo a copiar. |
| `l-xx/cards/<id>` | Agendamento de quem tem mais revisões; conteúdo de quem gravou por último; apagar vence (`mergeCard`) | Sim, sem mudança. |
| `l-xx/days/<data>` | Maior valor por contador (`mergeDay`) | Sim. |
| **Todo o resto** | Documento inteiro, vence o maior `t` do aparelho (`resolve`) | **Não** para estado que acumula. Sessão de missão (`scn/runs/<id>`), personagem com memória e relação (`scn/chars/<char>`), estatísticas (`scn/stats`), `game/*` e `meta/speech` são "resto": dois aparelhos na mesma sessão, e um deles perde turnos. Com relógio adiantado, o aparelho errado vence. |

Outros limites conferidos:

- O cliente trata como fundíveis só `cards`, `days` e `events` (`MERGEABLE` em `src/lib/sync.ts`). A semeadura inicial percorre `LANG_COLS`, `GLOBAL_DOCS` e `GLOBAL_COLS`: coleção nova fora dessas listas sincroniza quando é gravada (pelo `setWriteHook`), mas não é semeada num aparelho que já tinha dados.
- Limites do banco do Artifact: 256 KiB por documento e 25 000 documentos (cabeçalho de `src/lib/events.ts`); lote de eventos até `CHUNK_MAX_BYTES` (180 000); evento até `EVENT_MAX_BYTES` (32 000); rodada de sync até 256 KiB pelo MCP e 150 itens (`MAX_ITEMS`).
- Estado que atravessa idiomas tem precedente: `global` e `visual/scenes` ficam fora de `l-<lang>/`, e o vocabulário da cena fica por idioma em `LangPack`.

**O que os contratos novos devem respeitar:**

1. **Estado do RPG que acumula não pode ser um documento que se sobrescreve.** Inventário, carteira, vínculos e progresso de quest ficam como registro de operações com id, particionado por aparelho, e o estado é a dobra desse registro. É a mesma forma dos lotes de eventos (`<mês>~<dispositivo>~<parte>`): como dois aparelhos nunca gravam o mesmo documento, a regra "vence o último" deixa de causar perda, e o servidor não precisa de regra nova.
2. **Se a opção for uma regra de fusão nova no servidor** (um `kindOf` para operações do RPG), a mudança é em `server/syncMerge.mjs` e `server/sync.mjs`. Não está na lista da D-43, mas é o caminho por onde passa todo o progresso: pede o mesmo cuidado e teste em `src/lib/syncMerge.test.ts`.
3. **O mundo do jogador não é por idioma; a evidência é.** Inventário e casa vivem fora de `l-<lang>/` (o requisito de travessia entre idiomas pede inventário persistente). Evidência, cards e memória de NPC ligada a língua continuam em `l-<lang>/…`. O contrato precisa dizer, campo a campo, de que lado cada dado fica.
4. **Nada de segredo ou conversa privada em documento partilhável.** Hoje `MissionRun.transcript` guarda a conversa inteira no documento da sessão; num mundo partilhado isso é dado do jogador, não do NPC.

### 6.6 Resumo do checklist

| Requisito | Hoje | Exigência para os contratos novos |
|---|---|---|
| Identidade estável de jogador e personagem | Não atende (um usuário, evento sem autor, personagem derivado) | `playerId` e `characterId` opacos em todo estado e comando |
| Comandos idempotentes | Atende no log, na caixa de entrada e no sync; não atende em nota de card e contadores | Id de comando gerado pelo emissor; recompensa por chave; estado derivado por dobra |
| Eventos versionados | Atende no log; sessões guardam versão e não a usam | Versão na definição e na instância, com política de divergência escrita |
| Relógio determinístico | Atende na lógica pura; não há relógio de mundo | Tempo do mundo como estado, pausável, com semente; uma só definição de dia |
| Conflito do sync | Atende para eventos, cards e dias; documento inteiro para o resto | Registro de operações particionado por aparelho; mundo fora de `l-<lang>/`, evidência dentro |

---

## 7. Alternativas descartadas

| Alternativa | Por que não |
|---|---|
| Criar um `EventKind` por modalidade de desafio | Os tipos atuais (`drill`, `dictation`, `shadowing`, `listen`, `roleplay_turn`, `review`, `encounter`) cobrem as oito modalidades. Tipo novo toca `events.ts` e contratos (D-43, D-32) sem ganho de informação que `meta` e `src` não deem. |
| Gravar a rota evitada como evento com `result: 'done'` | Polui o log de aprendizagem com decisão de jogo e abre porta para alguém pagar por ela depois. A rota é estado da quest. |
| Usar o W06 como motor único dos desafios de quest | Não roda sem o Claude, não registra ajuda e valida só caminho linear de fases (`phasePath`, já apontado na #178). Fica como o desafio "conversa livre" dentro de um grafo determinístico. |
| Reagendar card a cada acerto na quest | Reagendar card adiantado altera o intervalo sem recuperação real e mistura nota do jogo com nota do aluno. |
| Guardar inventário e vínculos num documento por jogador | Cai na regra "vence o último" e perde operações entre aparelhos. |
| Derivar o tempo do mundo de `Date.now()` | Quebra reprodutibilidade, pausa e a regra de não punir ausência. |
| Tratar a nota informada de `scoreEpisode` como compreensão medida num desafio | É autorrelato. Para quest, a pergunta precisa de resposta verificada em código. |

---

## 8. Riscos e pendências

1. **Núcleo fora da branch.** `src/lib/rpg/` está na `origin/main`, não em `mission/168`. As citações a ele valem para `0c99ba1` e precisam ser reconferidas quando a missão for reconciliada com a main.
2. **Nada aqui foi executado em aparelho.** Disponibilidade de ditado, microfone na moldura do Artifact e latência de voz são leitura de código, não medição. A #170 lista as mesmas pendências.
3. **XP por missão com ajuda.** O comportamento descrito em 3.2 é do código atual. Corrigi-lo muda quanto XP as missões pagam e não foi proposto nesta rodada.
4. **Autorrelato pago.** `scoreEpisode` rende XP por número informado pelo aluno. Não é assunto do RPG, mas é o mesmo tipo de falha que RPG-22 quer evitar ("solução assistida sem falso XP"). Fica registrado para o dono do W08 decidir.
5. **Domínio não vê desafios.** Enquanto `fromEvents` ignorar `drill` e `roleplay_turn`, stats do personagem baseadas em domínio não reagem a desafios de quest (3.3, ponto 5).
6. **Teto de 1000 documentos por listagem** (`db.list`) limita qualquer coleção nova do RPG que cresça por item.
7. **Curadoria.** Limiar de assistência, mapa de veredito para nota, nome dos campos e a forma do registro de operações são propostas. Nenhum número de afinidade, classe, nome final ou balanceamento foi fixado.

---

## 9. Fontes externas

Consultadas em 04/12/2026. Usadas só para nomear os critérios do checklist; as afirmações sobre o app vêm do código.

| Tema | Fonte | O que sustenta |
|---|---|---|
| Estado reconstruído do log; chamadas externas desligadas na reexecução | Martin Fowler, *Event Sourcing* — <https://martinfowler.com/eaaDev/EventSourcing.html> | O estado pode ser descartado e refeito reaplicando eventos; durante a reexecução, o gateway externo não reenvia. É o que `rebuildCard` e `build` fazem, e o motivo de o LLM e a voz ficarem fora da regra de jogo. |
| Chave de idempotência gerada pelo cliente | Stripe, *Idempotent requests* — <https://docs.stripe.com/api/idempotent_requests> | O cliente gera a chave; repetir com a mesma chave não executa de novo; parâmetros diferentes com a mesma chave são erro. Modelo para o id de comando. |
| Simulação determinística | Glenn Fiedler, *Deterministic Lockstep* — <https://gafferongames.com/post/deterministic_lockstep/> | Mesmo estado inicial e mesmas entradas têm de dar exatamente o mesmo resultado; trocam-se entradas, não estado. Citado como critério de determinismo, não como proposta de rede. |
| Cópia local como principal e fusão automática | Kleppmann, Wiggins, van Hardenberg e McGranaghan, *Local-first software* — <https://www.inkandswitch.com/essay/local-first/> | Trabalho offline com sincronização posterior e fusão de edições concorrentes sem perda. Contraste com a regra de documento inteiro do `resolve`. |
| Registro de experiência imutável com id | ADL, *xAPI Specification, Part Two: Data* — <https://github.com/adlnet/xAPI-Spec/blob/master/xAPI-Data.md> | Statement com ator, verbo e objeto, mais resultado e contexto opcionais; id em UUID; não se altera, só se anula. Mostra o que falta no `LearningEvent` para vários jogadores: o ator. |
| Ajuda dada contra ajuda retida | Koedinger e Aleven (2007), *Exploring the Assistance Dilemma in Experiments with Cognitive Tutors*, Educational Psychology Review — <https://doi.org/10.1007/s10648-007-9049-0> | Referência para tratar assistência como variável registrada, e não como falha nem como acerto pleno. Metadados conferidos na Crossref; o texto integral não foi lido (acesso restrito). |
| Microfone em página embutida | MDN, *MediaDevices.getUserMedia()* — <https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia> | Só em contexto seguro, e dentro de `iframe` depende de a página de fora liberar por Permissions Policy. Explica por que `recorder.ts` detecta bloqueio em tempo de execução. |
| Exclusão entre abas | MDN, *Web Locks API* — <https://developer.mozilla.org/en-US/docs/Web/API/Web_Locks_API> | Base do `webLock` que serializa o flush do log entre abas do mesmo aparelho. |
