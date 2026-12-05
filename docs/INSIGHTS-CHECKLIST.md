# Checklist de insights das IAs

Arquivo vivo. Um insight por linha, de todas as IAs consultadas: **GK** Grok, **GM** Gemini, **GP** GPT, **MT** Meta AI, **ER** Amazon Ergo. A origem, o texto completo e o destino original de cada ideia estão em [FINDINGS.md](../FINDINGS.md); as decisões, em [DECISIONS.md](../DECISIONS.md). Situação conferida na auditoria de 2026-12-03 (código da `main` em 7d87782, testes, banco real do app); relatório em https://claude.ai/artifact/UegX3zis6NwafPFpyZvgYJ.

## Como ler

- **Caixa:** `[x]` quando está resolvido (implementado, ou rejeitado com motivo); `[ ]` quando ainda há trabalho.
- **Situação:** implementado · parcial · ausente · rejeitado · processo (regra de trabalho, não código).
- **Bloqueio**, quando não foi feito por inteiro:
  - *rede da nuvem*: o proxy das sessões cloud não alcança o host (tatoeba.org, kaikki.org, huggingface.co, opus.nlpl.eu, wortschatz.uni-leipzig.de). **Você destrava** rodando o pipeline no seu computador (Remote Control) ou liberando o host na política de rede do ambiente.
  - *cadastro/paywall*: o download pede conta ou pagamento (ex.: Common Voice pede cadastro). **Você destrava** baixando com a sua conta.
  - *licença*: a licença não permite o uso pretendido.
  - *limite do Artifact*: a página não tem rede nem processamento pesado e vai num HTML único (D-01).
  - *decisão de design*: rejeitado ou adiado de propósito, com decisão registrada.
  - *sem código público* / *não encontrado*: só foi possível estudar pelo site, ou a referência não existe com esse nome.
  - *depende de uso real*: o código existe, mas só se prova com dados do seu uso.
  - *não feito (sem bloqueio)*: dava para fazer e não foi feito; é dívida.
- **Ao vivo?** `não testado ao vivo` marca o que só foi testado fora do claude.ai (ainda não rodou com o `sample` real).

## 1. Ideias (I-01 a I-108: Grok, Gemini, GPT e Meta)

| ✓ | ID | Insight | Fonte | Situação | Onde foi útil | Bloqueio / motivo |
|---|---|---|---|---|---|---|
| [x] | I-01 | Otimizador pessoal de parâmetros FSRS a partir do histórico | GK, GM, GP | implementado | W02 `schedule/optimize.ts`, Calibração | W02, porte do fsrs-rs com hold-out; só testado em dados simulados; não testado ao vivo |
| [x] | I-02 | Migrar para FSRS-6 (ou a versão estável atual) via `ts-fsrs`, preservando histórico | GK, GM, GP | implementado | W02 `lib/fsrs.ts` | paridade com ts-fsrs reproduzida nesta auditoria |
| [x] | I-03 | Retenção desejada ajustável | GK | implementado | perfil por idioma | por idioma no perfil |
| [x] | I-04 | Load balancing e easy days | GK, GM | implementado | W02 `schedule/agenda.ts` | schedule/agenda.ts, porte do load_balancer do Anki |
| [x] | I-05 | "Escudo de plantão": dias bloqueados ou de carga reduzida | GM | implementado | W02 agenda + W08 semana | W02 antecipa revisões; W08 integra na semana (#67) |
| [x] | I-06 | Exam deadline: nada vence depois da prova; revisão final na semana anterior | GM | implementado | W02 `examWindow` | examWindow com testes de borda |
| [x] | I-07 | Knowledge tracing (BKT, PFA, IRT/Rasch, Elo, DKT via pyKT), começando simples e interpretável | GP | implementado | W09 `mastery/bkt.ts` | BKT com esquecimento + logitdec; avaliado em ASSISTments |
| [x] | I-08 | Distinguir ausência de evidência de ausência de competência | GP | implementado | W09 painel de domínio | rótulo sem_evidencia e tracejado no painel |
| [x] | I-09 | `srs-benchmark` para comparar algoritmos | GK | implementado | W02 métricas, W17 `lib/benchmark.ts` (Calibração → Comparar algoritmos) | FSRS-6, pesos em uso, FSRS-5, SM-2 e média nas mesmas revisões (D-61); veredito real depende de uso (≥ 400 revisões); não testado ao vivo |
| [x] | I-10 | Learning Event Store: toda evidência de todas as modalidades, idempotente e versionada | GP | implementado | W01 `lib/events.ts` | events.ts, 13 tipos, instrumentado em 12 telas; 0 eventos reais ainda; não testado ao vivo |
| [x] | I-11 | Níveis de evidência: reconhece, recupera sem pista, compreende, aplica, produz espontâneo, transfere, retém | GP | implementado | W09 `mastery/evidence.ts` | mastery/evidence.ts |
| [x] | I-12 | Misconception Engine (confusões, generalizações, dependência de pistas) | GP | implementado | W09 `mastery/misconceptions.ts` | confusão, supergeneralização, interferência, pista |
| [x] | I-13 | Learning Director determinístico e explicável ("por que esta atividade agora") | GP | implementado | W09 `director.ts`, Hoje | director.ts no Hoje, porquê por linha |
| [x] | I-14 | Knowledge graph / pré-requisitos sem banco de grafos | GP | implementado | W09 `mastery/prereq.ts` | prereq.ts, acíclico nos 25 idiomas |
| [x] | I-15 | Métrica principal = competência adquirida por minuto; XP e sequência são secundários | GP | implementado | W13 Laboratório | painel no Laboratório |
| [x] | I-16 | Experimentos N-of-1 (modalidades comparadas, recuperação a 1/7/30 dias) | GP | implementado | W13 `lib/experiments.ts`; W16 `labInvite` no Hoje e lembretes `.ics` | W16 (D-52): o E01 se oferece sozinho no Hoje, cria os itens e abre o estudo; testes de 1/7/30 dias no calendário do aparelho. Primeiro resultado real ainda depende de uso; não testado ao vivo |
| [x] | I-20 | Léxico com estados 0 novo, 1–3 aprendendo, 4 conhecido, 5 ignorado, cores no texto | GM (LUTE/LingKuma) | implementado | W03 `lib/lexicon` | migração sem perda testada em de, ja, ar |
| [ ] | I-21 | Representar lema, forma, sentido, registro, colocação, pronúncia (não só palavra→tradução) | GP | parcial | W03 léxico + W10 pacote + W18 `lang/<c>.lex.json` (ficha da palavra) | W18 (D-72): sentidos com glosa PT (OMW) e colocações (UD) nos 25 idiomas; IPA, gênero, plural e CEFR já vinham do P3. Falta só o registro: código pronto, mas o kaikki.org é bloqueado na nuvem; sai quando `build_lex.py all` rodar no Mac |
| [x] | I-22 | Sentence Explosion: JSON {tradução contextual, quebra gramatical, nuance nativa, prompt de imagem} | GM | implementado | W03 `lexicon/explode.ts` | com cache por frase |
| [x] | I-23 | Mineração estilo asbplayer: frase + áudio + imagem + contexto + timestamp + fonte | GP, GM | implementado | W04 Estúdio, `mining/clip.ts`; W16 `mining/frame.ts` | W16: quadro do vídeo local no meio da fala, por SHA-256 (D-36); só com vídeo local; não testado ao vivo |
| [x] | I-24 | GameSentenceMiner (OCR, jogos, automação) | GP | rejeitado | W04 (pesquisa; OCR fora do Artifact) | limite do Artifact: OCR fora do Artifact (D-01), registrado como pesquisa |
| [x] | I-25 | Pipelines Whisper + spaCy + FFmpeg | GM | rejeitado | REJ no Artifact (D-01); W04 usa legendas/ditado do navegador | limite do Artifact: D-10 |
| [x] | I-26 | Pré-ensino antes de consumir, estimar cobertura antes | GP | implementado | W04 Estúdio | W04 antes do play |
| [x] | I-27 | Não minerar milhares de frases; priorizar valor informativo e relevância | GP | implementado | W04 `mining/select.ts` | seletor com teste de 2000 palavras |
| [x] | I-28 | Leitor sobre web/EPUB/PDF/YouTube | GM (LingKuma) | implementado | W04 `mining/epub.ts`, W18 `mining/pdf.ts` (Estúdio) | W18 (D-71, revê a D-17): PDF de texto com leitor próprio de 11 KB, em blocos como os capítulos do EPUB; escaneado ou cifrado é recusado com a dica de colar; YouTube pela transcrição colada; web pela busca de textos reais; não testado ao vivo |
| [x] | I-29 | TTS Edge | GM | rejeitado | REJ (D-01: usamos `tts` do Artifact e voz do sistema) | decisão de design: D-10 |
| [x] | I-30 | Mesmo item em vários modos: flashcard, cloze, ditado, shadowing, reconstrução, digitar, múltipla escolha | GM (Loopky, Klappa), GP | implementado | W05 `lib/formats` | 9 tipos em pastas, rotação por evidência |
| [x] | I-31 | Minijogos LangTrainer: bricks, matching, crosswords, fly game, diálogo tolerante a erro | GK | implementado | W05 aba Jogos; W16 `formats/fly.ts`, `formats/dialogue.ts` | W16 (D-51): Voo e Diálogo portados; W07 fatia 3: Pares figura ↔ palavra nas Cenas (modo Images do LangTrainer); não testado ao vivo com o Claude |
| [x] | I-32 | Shadowing com pontuação; Listen/Speak/Type | GM | implementado | W11 Treinar | W11 |
| [x] | I-33 | Não usar confiança de ASR como nota de pronúncia | GP | implementado | W11 (D-12) | D-12 |
| [x] | I-34 | Conversa oral aberta, preferencialmente por voz | GP | implementado | W06 + W11 | modo voz nas missões; não testado ao vivo; não testado ao vivo |
| [x] | I-40 | Scenario Engine com estado explícito; o software é dono do estado, o LLM só interpreta e narra | GK, GM, GP | implementado | W06 `lib/scenario` | D-11, step() puro; não testado ao vivo |
| [x] | I-41 | Missões comunicativas (aeroporto, hotel, hospital, burocracia, congresso, pitch) | GK, GM, GP | implementado | W06 `data/missions` | 6 missões; não testado ao vivo |
| [x] | I-42 | Personagens persistentes com memória narrativa separada da pedagógica | GP (COSYworld) | implementado | W06 personagens | memória narrativa separada; não testado ao vivo |
| [x] | I-43 | Diretor pedagógico insere construções-alvo sem repetição artificial | GP | implementado | W06 prompt de turno | pedido no prompt de turno; não testado ao vivo |
| [x] | I-44 | Avaliador pós-sessão: erros gramaticais/pragmáticos → cards em 1 clique | GM | implementado | W06 debriefing | debriefing com nota em código; não testado ao vivo |
| [x] | I-45 | Famílias de jogo: detetive, escape room, mercado com orçamento, negociação, entrevista | GP | implementado | W06; W16 `data/missions/{escape,mercado,negociacao,entrevista}.ts` | W16 (D-50): 10 missões; as 4 novas testadas em de, ja e ar com retomada; não testado ao vivo |
| [x] | I-46 | Cena visual reutilizada nos 25 idiomas (objetos, ações, regiões, relações espaciais) | GP | implementado | W07 `data/scenes` | fatia 3: 8 cenas (+aeroporto, hotel, restaurante), vocabulário embutido em de, ja, ar, en, es, fr, it (56 pacotes); outros idiomas via Claude; não testado ao vivo |
| [x] | I-47 | Image occlusion (hide one / hide all, coordenadas 0–1, grupos) | GK, GM | implementado | W07 `visual/OcclEditor.tsx` | editor com testes de geometria; não testado ao vivo |
| [x] | I-48 | Imagens mnemônicas geradas | GK, GM | implementado | W07 palavra-chave | SVG e palavra-chave (D-05); W07 fatia 3: Lembrar com formas irregulares; não testado ao vivo |
| [x] | I-49 | Mapa/território estilo Retention Royale; moedas = revisões × retenção × fator | GK | implementado | W08 territórios; mapa em colmeia (fatia 4, `game/hero.ts`) | com correção: paga por 1 − R; mapa com fronteira e patrulha, nada se compra |
| [x] | I-50 | RPG por domínio: XP por árvore de habilidade, quest log, boss battle após zerar a semana | GM (askesis) | implementado | W08 trilhas, chefe, ficha de personagem e missões do dia (fatia 4) | posto e atributos por territórios (não XP); quest log diário sem recompensa à parte (D-62); chefe das sanguessugas |
| [x] | I-51 | Chefe só cai com evidência (itens inéditos, recuperação independente, reavaliação) | GP | implementado | W08 `game/boss.ts` | boss.ts, travado por atraso |
| [x] | I-52 | Engine de gamificação desacoplada consumindo eventos | GK, GM | implementado | W08 `lib/game` | lib/game desacoplado |
| [x] | I-60 | Language Data Engineering com matriz idioma × modalidade × licença | GP | implementado | W10 `docs/data/matriz.md` | docs/data/matriz.md, 25 idiomas |
| [ ] | I-61 | Tatoeba, OPUS, Kaikki/Wiktextract, Universal Dependencies, UniversalCEFR, Common Voice | GP | parcial | W10 `scripts/data` (fatia 2, P3) | destravado no Mac (2026-12-03): Tatoeba, Kaikki e UniversalCEFR entraram; OPUS segue sem resposta também do Mac; Common Voice pede a conta do Caio |
| [ ] | I-62 | FLEURS, UniMorph, Open Multilingual WordNet, CEFR-J, SUBTLEX, Leipzig, Wikidata, Commons, Gutenberg, LibriVox, learner corpora | GP | parcial | W10 matriz, W18 camada léxica | em uso: UniMorph, OMW e CEFR-J (W18), SUBTLEX (dentro do wordfreq), learner corpora (MERLIN, ELG); faltam FLEURS e LibriVox (áudio, W11), Leipzig, Wikidata, Commons e Gutenberg (rede da nuvem: Mac) |
| [x] | I-63 | Calibrar dificuldade/CEFR com dados, sem supor que vocabulário basta | GP | implementado | W13 `lib/cefr` + `scripts/cefr` (P3) | alemão com MERLIN e ELG (UniversalCEFR) e `rare`: ±1 nível 47% → 80%, MAE 1,51 → 0,78; textos da web ainda fracos, Claude pesa 0,7 no alemão (cefr-validacao, ciclo 4) |
| [x] | I-70 | MCP/CLI para agentes criarem cards, verem pontos fracos, registrarem revisão conversacional | GK (Engram, spacedrep), GM | implementado | W12 `lib/agentInbox.ts` | ponta a ponta conferido no db real em 2026-12-03 (#73) |
| [x] | I-71 | Arquivos vivos ROADMAP/FINDINGS/DECISIONS | GK, GM, GP | implementado | raiz do repo | ROADMAP, FINDINGS, DECISIONS |
| [x] | I-72 | Spec por thread com checklist `- [ ]` que permite retomar | GM | implementado | `docs/specs` | 13 specs com checklist |
| [x] | I-73 | 1 worktree/branch por thread | GM | implementado | branches `claude/*` | uma branch por sessão |
| [x] | I-74 | DoD bloqueante: build + typecheck + testes + critérios item a item | GM, GK | implementado | D-07, D-44, `npm run check` (oxlint), CI `check.yml` | P4 (#71) |
| [x] | I-75 | Mínimo 2 ciclos implementar→criticar→refinar; buscar 3–5 repos extras por feature | GK | processo | W18 `src/lib/specs.test.ts` no `npm run check` | D-70: toda spec nova precisa de 2 ciclos e 3 repositórios (ou motivo em "Repos extras:"); as antigas ficam numa lista congelada que só encolhe |
| [x] | I-76 | Classificar cada achado (reuso direto, adaptação, inspiração, rejeição…) | GP | implementado | FINDINGS | em todas as seções de bases |
| [x] | I-77 | PROGRAM_STATE legível por máquina; nenhuma proposta some | GP | implementado | `docs/program-state.json` | atualizado no W17 (W16 e W17 incluídos) |
| [x] | I-78 | Revisão independente para mudanças de alto impacto | GP | processo | D-43 | revisão automática **antes** do merge em agendador, log e contratos (P4) |
| [x] | I-79 | Comparar A) Artifact puro, B) Artifact + infra externa, C) app independente | GP | implementado | D-01 | D-01 |
| [x] | I-80 | HANDOFF ao fim de cada sessão: arquivos, testes (comando + saída), o que não foi feito, **5 formas de a solução falhar**, **3 pontos fracos** e mitigação | MT | implementado | seção Handoff das specs | 13 de 13 specs |
| [x] | I-81 | STATE.md quando o contexto acaba: onde parou, próximo passo exato, decisões pendentes | MT | implementado | specs | checklist + próxima ação |
| [x] | I-82 | Marcar `[IDEIA ORIGINAL]` + trade-off e `[INSPIRADO EM: nome + link + licença]`; propor `[MELHORIA]` com evidência | MT | implementado | specs | nas specs |
| [x] | I-83 | Contratos congelados; mudança só por ADR com estado "BLOQUEADO POR DECISÃO" | MT | implementado | `src/contracts` | src/contracts + D-32 |
| [x] | I-84 | Separar `Card` (conteúdo versionado), `CardState` (memória) e `ReviewLog` (história, append-only para sempre) | MT | implementado | W01 + W02 (D-15) | D-15 |
| [x] | I-85 | Scheduler como função pura `nextState(state, rating, now, params)`; o scheduler nunca sabe o tipo do card | MT | implementado | W02 `nextState` | fsrs.ts |
| [x] | I-86 | `desiredRetention` por deck, padrão 0.85; `maxIntervalDays` | MT | implementado | W02 Agenda | padrão 0,90 por D-33 |
| [x] | I-87 | Otimizador lê ReviewLog em CSV, devolve pesos + **relatório de hold-out**; snapshot dos pesos antigos | MT | implementado | W02 Calibração | Calibração |
| [ ] | I-88 | **EncounterLog**: ver a palavra em leitura, frase ou missão registra encontro e ajusta retrievability (FSRS sozinho subestima o reencontro fora do app) | MT | parcial | W01 evento, W02 Cards, W13 Lab | decisão de design, depende de uso real: evento e teste no Lab; só muda a lembrança exibida até o teste do W13 dar z > 2 (spec W17) |
| [x] | I-89 | Grupos de vizinhos confundíveis (`nearNeighbourGroup`) para treinar discriminação | MT | implementado | W09 `mastery/neighbors.ts`, W15 `formats/confusers.ts` | feito no W15: o contrastivo usa misconceptions ativas e vizinhos do baralho antes dos pares do recast |
| [x] | I-90 | Card engine programável: cada tipo é uma pasta; tipos v1 cloze, image-occlusion, keyword, decision, qbank, audio-cloze; 5 variações por seed sem quebrar o corretor | MT | implementado | W05 `formats/types/*` | tipos por pasta, 5 variações por semente |
| [x] | I-91 | Importar e exportar `.apkg` do Anki, CSV e JSON; exportação completa em 1 clique, sem lock-in | MT | implementado | W12 Exportar, W17 `lib/importCards.ts` (Exportar e importar) | export JSON/CSV; import CSV/TSV/JSON e "Notas em texto puro" do Anki pela caixa de entrada (D-60); .apkg rejeitado (D-16); não testado ao vivo |
| [x] | I-92 | Grafo de pré-requisitos em DAG, validação de ciclo a cada inserção (lista o caminho), nó liberado quando requisitos têm estabilidade ≥ limiar ou maestria ≥ 0,8; UI em grafo | MT | implementado | W09 + W08 galáxia | lista o caminho; galáxia no W08 |
| [x] | I-93 | Dual coding com regras de Mayer (coerência, sinalização, contiguidade, sem redundância); **proibido imagem decorativa**; checklist "sem a imagem o card fica mais fraco?" | MT | implementado | W07 `visual/dual.ts` | visual/dual.ts; fatia 3: figuras dos Pares recortadas da própria cena (referente, não decoração) |
| [x] | I-94 | Card de palavra-chave (keyword method: palavra, pronúncia, palavra-chave sonora, cena, imagem, significado) | MT | implementado | W07 | W07 fatia 2 |
| [x] | I-95 | Palácio da memória: rota conhecida, 1 cena por locus, revisão = caminhar na rota | MT | implementado | W07 palácio | experimental |
| [x] | I-96 | 1 card = 1 palavra nova ou 1 estrutura; frase real > frase inventada; card sempre difícil é dividido ou apagado; suspender após 3 erros seguidos (leech) com motivo | MT | implementado | W04 seletor, W02 leech | seletor W04; suspende após 3 erros |
| [x] | I-97 | Motor de simulação determinístico: LLM gera conteúdo mas **não decide nota**; nó com escolhas, feedback imediato, nota por dimensão, erro não trava; ao fim gera cards; formato JSON + player (Twine/SugarCube) | MT | implementado | W06 (D-34) | D-34 |
| [x] | I-98 | Missão de idiomas: 8 turnos com personagem, correção sem entregar resposta pronta, 2 cards de frase no fim | MT | implementado | W06 formato Curta | formato Curta |
| [x] | I-99 | Construtor de sessão: intercalar tópicos (nunca mais de 5 seguidos do mesmo), ~20 % novos só se pré-requisitos liberados, 1 simulação curta ou leitura graduada por sessão | MT | implementado | W09 `mastery/session.ts`, W15 `mastery/queue.ts`, W17 `director.ts` (âncora) | dia de simulação troca a produção por missão curta; nos outros, leitura graduada garantida; não testado ao vivo |
| [x] | I-100 | Dica só depois de 1 tentativa; resposta só depois de 2 tentativas ou pedido explícito; métrica = acerto na 1ª tentativa por tópico | MT | implementado | W05 + W09 | D-35, firstTry |
| [x] | I-101 | Gamificação só por maestria: XP 10 na 1ª tentativa, 3 após dica, 0 no erro; sequência = sessões na semana (0–7) com 1 congelamento semanal; quebrar sequência não apaga nada; sem ranking global; progresso = tópicos dominados acendendo num grafo | MT | implementado | W08 | 10/3/0, semana 0–7 |
| [x] | I-102 | Lista de proibidos: PBL raso, vidas que punem erro, XP por clique/tempo de tela/abrir app, card com 5 fatos, imagem decorativa, IA que dá a resposta antes da tentativa, mudar schema do ReviewLog | MT | implementado | D-35 | D-35 |
| [x] | I-103 | Analytics: retenção prevista, carga 7/30 dias para 0,85 vs 0,90 ("se quiser 0,90, +38 % de revisões"), curva de esquecimento por card, relatório semanal (tópicos que mais caíram, confusões, frases que mais erram) | MT | implementado | W02 simulador, Cards (curva), W13 `cefr/report.ts`, W17 `lib/analytics.ts` (frase de custo) | relatório usa categorias do recast como "tópicos" (proxy); não testado ao vivo |
| [x] | I-104 | Sync local-first com SQLite, relógio de Lamport por card, mídia por hash SHA-256 com cache LRU | MT | rejeitado | D-36 | decisão de design: em parte, D-36 |
| [x] | I-105 | MCP com `listDecks`, `createCard`, `createCardsFromPDF`, `createSimulationFromText`, `getDueCards`, `getGraph`; card gerado por agente nasce `needsReview` e não publica direto | MT | implementado | W12 `docs/agent-api.md`, W15 `agentInbox.ts` | feito no W15: `graph` no `agent/summary` com domínio por nó |
| [x] | I-106 | Separar papéis por modelo: barato executa, médio desenha e revisa, fronteira gerencia e cobra DoD | MT | processo | coordenação | recomendação ao coordenador; não verificável no repo |
| [x] | I-107 | Critério de sucesso: ler texto real, gerar frases i+1, jogar 1 cenário por dia e lembrar as palavras em 7 dias | MT | implementado | W13 `cefr/report.ts` | W15: conversa diária lida dos eventos `roleplay_turn`; lembrança em 7 dias ainda usa proxy sem experimento |
| [ ] | I-108 | Integração final de ponta a ponta (importar texto → frases → sessão → missão → analytics → exportar) | MT | parcial | W17 `lib/integration.test.ts` | depende de uso real: o fluxo inteiro roda com os módulos reais em teste; falta a semana de uso do Caio (P1) |

## 2. Amazon Ergo (ER), recebido em 2026-12-03

O Ergo disse que não navegou nesta sessão e não viu o repositório: a lista é de projetos conhecidos. Itens que repetem ideias anteriores apontam para elas.

| ✓ | ID | Insight | Fonte | Situação | Onde foi útil | Bloqueio / motivo |
|---|---|---|---|---|---|---|
| [x] | I-109 | Estudar o LibreLingo pela separação entre conteúdo (cursos, lições) e plataforma | ER | implementado | W16: estudado no código (YAML de curso, desafios gerados por item, alternativas); `alts` no Diálogo | AGPL: só ideia. Distratores por distância de edição nos Blocos ficaram como proposta em FINDINGS |
| [x] | I-110 | Usar o duolingo-clone como referência de XP, corações e progresso | ER | rejeitado | W08 fez gamificação própria | decisão de design: D-10 e D-35: corações punem erro e XP por volume é proibido; o repo também não declara licença clara para copiar |
| [x] | I-111 | H5P + h5p-standalone no MVP (Flashcards, Dialog Cards, Memory Game, Question Set) | ER | rejeitado | W05 já cobre os mesmos tipos (flip, pares, escolha, sequência de perguntas); W06 estudou o H5P Branching Scenario | limite do Artifact, decisão de design: h5p-standalone carrega pacotes .h5p, bibliotecas e jQuery em vários arquivos, fora do HTML único (D-01); e as notas ficariam fora do FSRS e do log (D-18, formatos). Aplicabilidade baixa |
| [x] | I-112 | Lute e LWT para leitura, consulta de palavras e vocabulário | ER | implementado | W03 estudou LUTE v3 e LWT no código: estados 0–5, lema, cores no texto |  |
| [x] | I-113 | Anki e Mnemosyne como referência; usar uma biblioteca FSRS (ts-fsrs, py-fsrs) em vez de incorporar o app | ER | implementado | W02: porte do ts-fsrs com paridade testada; Mnemosyne não estudado (sem ganho sobre o FSRS) |  |
| [x] | I-114 | Moodle Level Up XP como modelo de regras de pontos e níveis | ER | rejeitado | W16: estudado no código (níveis por fórmula, anti-trapaça 10 ações/60 s e 180 s por ação repetida) | decisão de design: o W08 já é mais estrito (uma paga por (tipo, item) por dia); níveis por pontos premiam volume (D-03, D-35) |
| [x] | I-115 | VocabSieve para criar cards a partir do conteúdo que o aluno encontra | ER | implementado | Ler, Estúdio (W04) e Raio-X já criam cards do conteúdo; W16 estudou o código | W16: frases 1T (i+1) já são o critério do W04. Propostas registradas em FINDINGS: histograma 0T/1T/2T/≥3T por texto e limiar menor para cognatos |
| [x] | I-116 | LanguageTool para feedback gramatical na produção escrita | ER | implementado | W16 `lib/agents/languagetool.ts`, `scripts/lt/check.ts` → caixa de entrada (W12) | rodado no Mac com o servidor local (Docker, LT 6.8): pega caso, artigo, vírgula e ortografia; não pega ordem V2/verbo no fim nem concordância sem sugestão (`docs/experiments/languagetool-ponte.md`). D-53 |
| [ ] | I-117 | Fontes de conteúdo: Tatoeba (frases, traduções, áudio), Kaikki/Wiktextract, Common Voice, OPUS | ER | parcial | W10 fatia 2: Tatoeba (frases + tradução) e Kaikki (gênero, plural, IPA) nos pacotes | áudio do Tatoeba e Common Voice ficam para o W11 (Common Voice pede a conta do Caio); OPUS sem resposta também do Mac |
| [x] | I-118 | Importador do Tatoeba que valida idioma, tamanho da frase e tradução/áudio antes de gerar exercício | ER | implementado | `scripts/data/extras.py` (`pick_tatoeba`) + `realCardFront` | valida idioma pelo export por idioma, 3–10 palavras, vocabulário dentro do pacote, tradução PT/EN; áudio fica para o W11 |
| [x] | I-119 | Motor próprio de gamificação com XP, níveis, sequência diária, missões e conquistas | ER | implementado | W08: XP por maestria, semana 0–7, chefe, territórios, galáxia; missões no W06 | W08 fatia 4: 18 conquistas por maestria (`game/trophies.ts`) e missões do dia (`game/quests.ts`), D-62. Sequência diária trocada por sessões na semana (I-101); conquistas por volume ficam fora (D-35) |
| [x] | I-120 | Ranking opcional e por temporadas | ER | rejeitado | — | decisão de design: I-101 e D-35: sem ranking global; um usuário só |
| [x] | I-121 | Modelo Course → Unit → Lesson → Exercise → Attempt, com UserProgress, ReviewCard, XpEvent, Quest, Achievement, Streak | ER | rejeitado | o equivalente é o log único de eventos (D-04): Attempt ≈ `LearningEvent`, XpEvent derivado em `game/economy.ts` | decisão de design: o app não é organizado por lições: o caminho é i+1 sobre textos reais, cards FSRS e missões |
| [x] | I-122 | Eventos (exercise_answered, review_completed…) alimentam a gamificação, com regras de XP idempotentes | ER | implementado | W01 eventos com id idempotente e união por id; W08 `xpLedger` não paga duas vezes a mesma chave |  |
| [x] | I-123 | Cuidados: repo sem LICENSE só como referência, não reutilizar marca ou assets, preferir módulos a fork, checar manutenção | ER | implementado | marcas `[INSPIRADO EM: nome + link + licença]` nas specs; licenças dos dados em D-38; nenhum fork |  |

## 3. Bases e repositórios

Licença dos dados: UD de it, ar, hu e pl é CC BY-NC-SA (uso pessoal ok, D-38).

| ✓ | Base | Fonte | Como foi estudada | Onde foi útil | Bloqueio |
|---|---|---|---|---|---|
| [x] | ts-fsrs | GK, GM, GP, ER | código | W02 paridade FSRS-6 (fixture reproduzido na auditoria) |  |
| [x] | fsrs-rs / fsrs-browser | GK, GM | código | W02 método do otimizador; WASM rejeitado (D-14) | limite do Artifact |
| [x] | py-fsrs, FSRS-Optimizer | GK, GM, MT | código | W01 CSV testado no fsrs-optimizer; W02 simulador |  |
| [x] | awesome-fsrs, srs-benchmark | GK | código | W02 métricas e load balancing |  |
| [x] | Engram, spacedrep | GK | código | W12 contrato da caixa de entrada |  |
| [x] | neuron | GK | não encontrado | — | não encontrado |
| [x] | Retention Royale | GK | paper (código do add-on não acessível) | W08 fórmula de moedas, corrigida | sem código público |
| [x] | Carden | GK | código | W08 anti-padrão registrado |  |
| [x] | gami.fied | GK | só página de produto | — | sem código público |
| [x] | askesis-project | GM | código | W08 |  |
| [x] | Clones de Duolingo | GK, ER | não estudado | rejeitado (D-10) | decisão de design |
| [x] | raydac/langtrainer | GK | código | W05 bricks, pares, cruzadas |  |
| [x] | Loopky | GM | código (jvsena42/loopky) | W05 corretor estrito × tolerante; W11 |  |
| [x] | Klappa | GM | site (fechado) | W05 | sem código público |
| [x] | LUTE v3, LWT | GM, GP, ER | código | W03 |  |
| [x] | LingKuma | GM | site | W03 cores e explosão |  |
| [x] | LinguaCafe | GP | código | W03 |  |
| [x] | asbplayer | GP | código | W04 |  |
| [x] | GameSentenceMiner | GP | código | W04 (OCR fora do Artifact) | limite do Artifact |
| [x] | FreeLingo, OpenMAIC | GK | código | W06 memória do aluno, diretor |  |
| [x] | Tlum | GK | loja (fechado) | — | sem código público |
| [x] | Psittacus | GK | código (W17) | FINDINGS, seção W17 | nada novo para o app |
| [x] | COSYworld | GP | código | W06 personagens |  |
| [x] | Influent, Noun Town, LingoLooper | GP, MT | loja (fechados) | W06/W07 inspiração | sem código público |
| [x] | Lingotown, Xenolexia, Nihongo Quest, Phrasing, Murmur Falls, Lector, MiningCat | GP | Lector no código; Xenolexia e Lingotown pelo repositório (W17) | W17 importador (campos do Lector); FINDINGS, seção W17 | Nihongo Quest, Phrasing, Murmur Falls e MiningCat: não encontrados |
| [x] | Spatial Lingo | GK | código | W07 |  |
| [x] | inkjs, XState, Twine, H5P Branching | GP | código | W06 (D-11) |  |
| [x] | Phaser, RPG-JS | GP | não estudados | rejeitados (D-10) | decisão de design |
| [x] | image-occlusion-enhanced, image-occlusion-in-browser | GK | código | W07 editor de oclusão |  |
| [x] | Segment Anything | GP | README | fora do runtime | limite do Artifact |
| [x] | pyBKT, pyKT, LKT | GP | código | W09 BKT e avaliação offline |  |
| [x] | ASSISTments 2009 | GP | dados baixados | W09 avaliação offline |  |
| [x] | EdNet | GP | KT1 (1 shard, 450 mil respostas) baixado no Mac pelo espelho do Hugging Face | W09 avaliação offline (seção 8): AUC ~0,60; parâmetros de BKT do ASSISTments não transferem, logitdec sim | |
| [x] | Armin | MT | código (ansanabria/armin; W12 diz "não localizado", W09 cita: corrigir) | W09 grafo |  |
| [x] | Math Academy, Make It Stick | MT | site e livro | W09 intercalação | sem código público |
| [x] | Etude, Anki IO, AnKing, Nutation, MemoCard | MT | código/doc | W02, W05, W07 |  |
| [x] | Exam Turtle, HSK Nest, Lexidesk, llm-tutor | MT | não encontrados | substitutos estudados | não encontrado |
| [x] | CardOverflow | MT | código (W18: o repositório é dharmaturtle/CardOverflow; o link antigo não existe) | FINDINGS, seção W18: confirma D-04/D-15; proposta de revisão de card escolhida pelo usuário | sem licença: só leitura |
| [x] | Tatoeba | GP, ER | baixado no Mac (export per_language) | W10 fatia 2: `tx` nos pacotes | |
| [x] | Kaikki / Wiktextract | GP, ER | baixado no Mac (de, es, fr, it, nl, sv, da, pl, ru) | W10 fatia 2: `g`, `pl`, `ipa` | |
| [x] | Universal Dependencies, UniMorph, wordfreq | GP | dados baixados | W10 pacotes dos 25 idiomas | licença |
| [x] | UniversalCEFR | GP | merlin_de e elg_cefr_de baixados do Hugging Face no Mac | W13 ciclo 4 | |
| [ ] | OPUS | GP, ER | não consultado | só indireto, pelo wordfreq | opus.nlpl.eu e object.pouta.csc.fi sem resposta também do Mac (2026-12-03) |
| [ ] | Leipzig Corpora | GP | arquivos abrem do Mac (deu_news_2023_10K: 200) | — | alcançável; sem uso definido ainda (GP §6.7) |
| [ ] | Common Voice | GP, ER | página de datasets; termos do Mozilla Data Collective (06/05/2026) | W20: `redistribute: false` (I-139) | cadastro/paywall; termos proíbem re-hospedar mesmo CC0 |
| [ ] | FLEURS | GP | Hugging Face abre do Mac e, desde 2026-12-03, da nuvem | W20: importador, ditado com voz humana (I-129) | falta a corrida no magalu |
| [x] | Open Multilingual Wordnet, CEFR-J, KELLY | GP | dados baixados (W18 na nuvem; KELLY no Mac) | W18 sentidos com glosa PT nos 25 idiomas; CEFR-J no inglês; KELLY (`lv`) em en, it, ru, ar, zh, sv | |
| [x] | LibreLingo, Moodle Level Up XP, VocabSieve, LanguageTool | ER | código (W16) | FINDINGS, seção W16; I-109, I-114 a I-116 |  |
| [x] | Mnemosyne, h5p-standalone | ER | não estudados no código | I-113, I-111 (ambos resolvidos sem eles) | rejeitado: baixa aplicabilidade (spec W17) |

## 4. Corpus Engine (GPT, 2026-12-03)

Proposta de tornar o Tatoeba uma fonte entre várias. Spec [W20](specs/W20-corpus-engine.md), decisão D-78, texto em FINDINGS ("W20 · Corpus Engine").

| ✓ | ID | Insight | Fonte | Situação | Onde foi útil | Bloqueio / motivo |
|---|---|---|---|---|---|---|
| [ ] | I-124 | Corpus Engine separado dos pacotes: frase como entidade no Postgres, áudio em armazenamento de objetos | GP | parcial | W20: migration 003, API, carregador | falta a corrida no magalu |
| [x] | I-125 | Fonte e licença por item; frase real sem acoplamento ao Tatoeba | GP | implementado | `sources.json`, `SourceRef`, `cx` no pacote | |
| [x] | I-126 | Corrigir segmentação de ko, th, vi antes de importar mais | GP | implementado (antes: parcial) | `scripts/data/seg.py`, `test_seg.py` | rede da nuvem: regerar os 3 pacotes no Mac (Tatoeba) — registro anterior; #371: [#95 / d09f1ca](https://github.com/caiooliveirac/idiomas/commit/d09f1ca) regenera os três e a [matriz](data/packs.md), com [teste de cards](../src/data/lang/pack.test.ts). Publicação segue aberta no W20 |
| [x] | I-127 | Vários contextos por lema | GP | implementado | busca `?lemma=` com índice GIN | |
| [ ] | I-128 | Dificuldade além de frequência (estrutura, chunks, velocidade, registro, observada) | GP | parcial | estimativa + estruturas do alemão | não feito (sem bloqueio): chunks, velocidade, outros idiomas |
| [ ] | I-129 | FLEURS | GP | parcial | importador + ditado testados com Postgres local | falta a corrida no magalu |
| [ ] | I-130 | Lingua Libre | GP | parcial | importador + "Falante nativo" na ficha | rede da nuvem (Commons); roda no magalu |
| [ ] | I-131 | CoVoST 2 | GP | ausente | registro: `redistribute: false` | cadastro/paywall e termos do MDC no áudio |
| [ ] | I-132 | FSI/DLI | GP | ausente | registro: planejado | licença: conferir cada edição |
| [ ] | I-133 | Wikivoyage phrasebooks para os cenários (W06) | GP | ausente | registro: planejado | não feito (sem bloqueio) |
| [ ] | I-134 | DRAL | GP | ausente | registro: planejado | licença a conferir |
| [ ] | I-135 | Multilingual LibriSpeech | GP | ausente | registro: planejado P3 | não feito (sem bloqueio) |
| [ ] | I-136 | VoxPopuli | GP | ausente | registro: planejado P3 | não feito (sem bloqueio) |
| [ ] | I-137 | FLORES+ só avaliação; estudo e avaliação separados fisicamente | GP | parcial | `corpus_eval_sentence` + guarda de vazamento; FLEURS test na avaliação | FLORES+ pede aceite no Hugging Face |
| [ ] | I-138 | OPUS por subcorpus licenciado | GP | ausente | registro: P4 | rede (sem resposta também do Mac) |
| [x] | I-139 | Common Voice: CC0 não autoriza re-hospedar pelo MDC | GP | implementado | D-78, `redistribute: false` | decisão de design |
| [ ] | I-140 | IA como curadora, com original/derivado/sintético separados | GP | parcial | campo `kind` em todas as linhas | não feito (sem bloqueio): o passe de IA |
| [ ] | I-141 | Matriz dos 25 idiomas por fonte | GP | parcial | `scripts/corpus/report.mjs` | números reais depois da corrida no magalu |
| [x] | I-142 | Integração só conta com aprendizado e evidência | GP | implementado | ditado grava `dictation` | processo |
| [ ] | I-143 | Busca adaptativa pelo diretor com o domínio do aluno | GP | ausente | API pronta (filtros) | não feito (sem bloqueio): W09 |
| [ ] | I-144 | Uma frase, várias habilidades, nota por habilidade | GP | ausente | — | não feito (sem bloqueio): W05 |
| [x] | I-145 | Metas progressivas de corpus (~20 mil/idioma, ~10 GB) | GP | processo | gatilho do bucket na D-78 | |

## 4b. RPG do mentor-residencia (MR, 2026-12-03)

Elementos do RPG clínico do repo `mentor-residencia` do Caio (`src/lib/rpg.ts`). Spec [W08, fatia 5](specs/W08-gamificacao.md), decisão D-81, texto em FINDINGS ("W08 fatia 5").

| ✓ | ID | Insight | Fonte | Situação | Onde foi útil | Bloqueio / motivo |
|---|---|---|---|---|---|---|
| [x] | I-146 | MVP semanal com HP e registro de dano | MR | implementado | W08 `game/rpg.ts` (`beast`), Campanha "Fera da semana" | dano = XP de maestria já pago, nada novo paga XP |
| [x] | I-147 | Chefe rotativo com fraqueza | MR | implementado | 5 feras (uma por trilha), fraqueza ×1,5 por (semana, idioma) | |
| [x] | I-148 | Build que amplifica um tipo de evidência | MR | implementado | foco da semana ×1,35 em `l-<lang>/game/focus`, travado até domingo | |
| [x] | I-149 | Combos de sinergia semanais | MR | implementado | tríade, ciclo do erro, ouvido→boca, memória longa, chefe; cada um tira 10 % do HP | sem XP à parte (D-62) |
| [x] | I-150 | Equipamento 5 slots × 3 graus com próximo item | MR | implementado | `gearOf`: grau por territórios, patrulha enferruja e tira o bônus | |
| [x] | I-151 | Álbum de cartas permanente | MR | implementado | bestiário em `l-<lang>/game/bestiary` | as 18 conquistas já eram o resto do álbum |
| [x] | I-152 | Turma simulada com rivais fictícios | MR | rejeitado | trocado pelo ritmo do próprio aluno (HP e "à frente/atrás do seu ritmo") | decisão de design: D-35, ranking e gente inventada |
| [x] | I-153 | Base Lv por XP, Job Lv | MR | implementado | fatia 6: Base Lv pelo XP de maestria (curva crescente), Job Lv pela árvore de skills | revisto na D-84: o XP daqui já é só evidência; I-114 continua proibindo nível por volume |
| [ ] | I-154 | Avatar customizável com equipamento visível | MR | parcial | fatia 6: o boneco na cidade mostra fone, livro, pena e microfone pelo grau da trilha e aura pela Base Lv | não feito (sem bloqueio): escolher cabelo, pele e roupa |
| [ ] | I-155 | Calibração por confiança declarada (certeza/dúvida/chute) | MR | ausente | — | não feito (sem bloqueio): pede campo opcional no evento (W01) e a pergunta no card (W05) |
| [x] | I-156 | Skills passivas com nível | MR | implementado | absorvido pelo bônus do equipamento | uma camada a menos de número |
| [x] | I-157 | Mapa 2.5D andável com alas que abrem as páginas | MR | implementado | `views/CityMap.tsx`, `game/city.ts`: cidade do idioma, 6 prédios com pendências | sem dependência (canvas) |
| [x] | I-158 | NPCs 2D com fala | MR | implementado | moradores cumprimentam no idioma-alvo e entregam desafios reais | rivais inventados continuam fora (I-152) |
| [x] | I-159 | Stats 1–99 cumulativos com regra escrita | MR | implementado | `game/levels.ts` `stats`: MEM, OUV, LEI, VOZ, PEN, RET | |
| [x] | I-160 | Árvore de skills com pré-requisitos e ultimate | MR | implementado | 15 skills (5 classes × 3 tiers); as da classe em foco somam dano na fera | |
| [x] | I-161 | Base Lv e Job Lv | MR | implementado | D-84 | só XP de maestria; nada para distribuir |
| [x] | I-162 | Equipamento visível no boneco | MR | implementado | fone, livro, pena e microfone no grau 2; aura por Base Lv 10/30/60 | |

## 4c. Mundo 3D por idioma (W21, 2026-12-03)

Pedido do Caio: Campanha em 3D com boneco de qualidade, cenário típico de cada idioma e moradores falando o idioma. Spec [W21](specs/W21-mundo-3d.md), decisão D-85.

| ✓ | ID | Insight | Fonte | Situação | Onde foi útil | Bloqueio / motivo |
|---|---|---|---|---|---|---|
| [x] | I-163 | Campanha em 3D, cenário por idioma, NPCs no idioma | Caio | implementado (alemão) | `World3D.tsx`, `world3d/`, `lib/world/worlds.ts` | outros 24 com cidade genérica |
| [x] | I-164 | Morador de missão abre o cenário dentro da cidade | Caio | implementado | Notaufnahme, Gründerzentrum, Wochenmarkt | |
| [x] | I-165 | Humanos do Quaternius (médica, mulheres) | W21 | implementado | jogador (Ele/Ela) e moradores | veio do Hugging Face, sem o Mac |
| [x] | I-172 | Céu HDRI, texturas PBR, AO e bloom | Caio | implementado | `world3d/engine.ts`, `public/world/tex`, `public/world/env` | pós só no modo alto de desktop |
| [x] | I-173 | Casas e objetos fotográficos no site | Caio | implementado | `/world/hd`, `scripts/world/hd_buildings.mjs` | só no site; Artifact sem |
| [x] | I-174 | Pessoas realistas escaneadas | Caio | implementado no HD | `scripts/world/hd_people.mjs`, `build.ts` | MakeHuman CC0 + UAL Quaternius; Artifact no kit |
| [ ] | I-166 | Interior da Notaufnahme | W21 | aberto | | |
| [ ] | I-167 | Cenário próprio do grupo A | W21 | aberto | | um PR por idioma |
| [ ] | I-168 | Fala do morador em mp3 com a voz do idioma | W21 | aberto | | D-76/D-79 |
| [ ] | I-169 | Rotina dos moradores pela hora do dia | W21 | aberto | | |
| [ ] | I-170 | Placas e cartazes com lemas i+1 | W21 | aberto | | |
| [ ] | I-171 | Desempenho num Android médio | W21 | aberto | | precisa do aparelho |

## 4d. Interface de jogo sobre o mundo 3D (W23, 2026-12-04)

| ✓ | id | ideia | fonte | estado | onde | nota |
|---|---|---|---|---|---|---|
| [x] | I-182 | Retrato com Base/Job Lv, XP e semana na tela | Caio | implementado | `world3d/hud/Hud.tsx` | números da D-84 |
| [x] | I-183 | Minimapa e mapa grande com toque para andar | Caio | implementado | `hud/marks.ts`, `Hud.tsx`, `engine.walkTo` | rótulos sem sobreposição |
| [x] | I-184 | Barra de skills por trilha com ícones próprios | Caio | implementado | `hud/icons.tsx` | 1–5; abre a atividade no mundo |
| [x] | I-185 | Balão de fala preso à cabeça do morador | Caio | implementado | `engine.project`, `World3D.tsx` | letra a letra; opções embaixo |
| [x] | I-186 | Entrar em casa e missão sem sair do mundo | Caio | implementado | `hud/Interior.tsx` | transição de porta; motor pausa |
| [x] | I-187 | Atalho "Mundo" do PWA abre no modo Jogar | W22 | implementado (antes: aberto) | [atalho.test.ts](../src/lib/atalho.test.ts) | depois do #144 (registro anterior); #371: [#286 / d8a08b8](https://github.com/caiooliveirac/idiomas/commit/d8a08b8) resolve para `/#jogar`; atalho instalado em aparelho ainda sem prova |
| [x] | I-188 | Duelo de cards dentro do mundo | Caio | implementado | `hud/Duel.tsx`, `reviewCore.ts` | mesma nota da aba Cards |
| [x] | I-189 | Rádio dentro do mundo | Caio | implementado | `hud/Radio.tsx`, `listenCore.ts` | perguntas só depois do áudio |
| [x] | I-190 | Morador fala frase real com voz humana | Caio | implementado | `hud/realLines.ts` | Tatoeba do repo; Corpus Engine no site |

## 5. O que só você destrava

- **Rede da nuvem:** destravado no Mac do Caio em 2026-12-03 (P3): Tatoeba, Kaikki, UniversalCEFR e LanguageTool. Ainda fora: OPUS (sem resposta também do Mac) e o clone do CardOverflow. Leipzig e FLEURS abrem do Mac, mas não têm uso definido. Comandos em `docs/specs/W10-dados-linguisticos.md`, "Fatia 2".
- **Cadastro:** Common Voice (baixar com a sua conta). Mesmo com a conta, os termos do Mozilla Data Collective não deixam servir o áudio pelo site (D-78).
- **Corpus (W20):** manter o Mac ligado para a corrida no magalu (FLEURS e Lingua Libre) e para regerar ko, th e vi.
- **Registro por lema (I-21):** rodar `python3 scripts/data/build_lex.py all` no Mac (precisa do kaikki.org) e publicar os `lang/<c>.lex.json`.
- **Mundo 3D (W21):** andar na Altstadt no celular e dizer o que trava; publicar o Artifact com `world/kit/*` (thread publicadora).
- **Uso real:** I-09, I-16, I-88, I-108 e tudo marcado "não testado ao vivo" só se provam com você usando o app (prompt P1).

Nenhum item conhecido ficou de fora por paywall de artigo. O que não foi acessível: o código do add-on do Retention Royale (só o paper foi lido) e produtos fechados, estudados pelo site ou pela loja.
