# FINDINGS — pesquisa dos LLMs de fronteira (consolidada em 2026-12-03)

Arquivo vivo. Registra **toda** contribuição recebida, com crédito, e para onde ela foi. Nenhuma ideia some em silêncio: cada uma tem um ID e um destino (workstream do [ROADMAP.md](ROADMAP.md), decisão em [DECISIONS.md](DECISIONS.md), arquivo de residência ou "rejeitada com motivo").

## Fontes

| Código | Fonte | Situação |
|---|---|---|
| **GK** | Grok: resposta inicial, prompt-mestre e adendo "Pesquisa, políticas e diretrizes obrigatórias" | Lido inteiro |
| **GM** | Gemini: resposta inicial, protocolo anti-deriva, prompt da Thread 0 e "Adendo técnico de arquitetura" | Lido inteiro |
| **GP** | GPT: "Contribuição técnica: learning engineering, pesquisa open source e inovação educacional" (25 seções) | Lido inteiro |
| **ER** | Amazon Ergo: shortlist de bases de código e fontes de conteúdo, sem navegação (o próprio Ergo avisa que não viu o repositório) | Lido inteiro (colado pelo Caio em 2026-12-03). Ideias I-109 a I-123 na seção "Contribuição do Amazon Ergo" no fim deste arquivo |
| **MT** | Meta AI: "Prompt-mãe" com regras anti-deriva, contratos, arquitetura em 12 partes e 15 threads T00–T14 | Lido inteiro (colado pelo Caio em 2026-12-03). Ideias I-80 a I-105 e repos na seção "Contribuição do Meta" no fim deste arquivo. As 15 threads dele **não** foram abertas: foram mapeadas nas W01–W13 que já rodam |

Também já existia, de rodadas anteriores: `docs/poliglotismo.md` e o doc de pesquisa do PR #10 (https://claude.ai/artifact/PG1egWaLzCc39nyJ2XwF1z), com a shortlist que gerou Estúdio, mapa de palavras e mineração.

## O que o app já tem (auditoria rápida em 2026-12-03, commit 2b9c5fd)

Tudo é parametrizado por idioma (`l-<lang>/…`) e nível CEFR. Artifact React 19 + TS + Vite, um único HTML, capacidades `db`, `user`, `sample`, `tts`, `dictation` (+ navegador do app desktop para "ler de um link").

| Área | Já existe | Lacuna que as pesquisas apontam |
|---|---|---|
| Agendador | FSRS-5 próprio (`src/lib/fsrs.ts`, 57 linhas, pesos padrão), retenção 85/90/95 % no Progresso, cards nascem de palavras, erros, Estúdio e episódios | **Não há log de revisões** (o card guarda só o estado). Sem log não há otimizador, nem métricas de calibração, nem knowledge tracing. Sem FSRS-6, sem prova-prazo, sem balanceamento de carga, sem dias de plantão. `examDate` existe no perfil mas não afeta a agenda |
| Leitura | i+1 com cobertura ao vivo (~98 %), série narrativa, textos reais (biblioteca/pedidos), Raio-X por palavra e frase, análise gramatical/sintática/semântica, ler ouvindo | Léxico é um `Set` de formas "conhecidas" + cards. Não há estados 0–5 por lema (LUTE/LingQ), nem sentido/registro/colocação |
| Escuta e mídia | Ouvir (podcasts gerados a 2 vozes), Estúdio (legendas .srt/.vtt, transcrição colada, mídia local sincronizada), ditado ao vivo, mapa de palavras antes de assistir | Frase minerada não guarda contexto anterior/posterior, timestamp, fonte e licença de forma estruturada; um item não vira vários formatos |
| Produção | Recast, conversa com papel (paciente, recepcionista, investidor), fluência 4/3/2, reescrita de memória, toque nas palavras | Conversa não tem estado de cenário, objetivo verificável, personagem persistente nem avaliador pós-sessão que gere cards em lote |
| Treino | Ditado, shadowing, medidor de vocabulário | Shadowing sem pontuação; não há alternância Ouvir/Falar/Digitar do mesmo item |
| Poliglotismo | Pontes L3, interferência medida, escada de idiomas, manutenção espaçada | Ok; ligar interferência ao motor de misconceptions |
| Gamificação | Metas de input por minutos, marcos 10–1500 h, sequência com congelamento | Sem progressão por competência, sem campanha/chefes, sem recompensa ligada à retenção real |
| Dados | Tudo gerado pelo Claude ou trazido pelo usuário | Nenhuma base linguística aberta (frequência, Tatoeba, Wiktionary, UD, CEFR) |
| Engenharia | Sem testes automatizados, sem lint; build `npm run build` | O DoD de todas as fontes exige testes; precisa de harness (vitest) |

## Matriz de rastreabilidade das ideias

Legenda de destino: `Wnn` = workstream do roadmap; `D-nn` = decisão; `RES` = `docs/residencia-ideias.md` (outro repo); `JÁ` = já existe; `REJ` = rejeitada (motivo em DECISIONS.md).

### Algoritmo e agenda
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-01 | Otimizador pessoal de parâmetros FSRS a partir do histórico | GK, GM, GP | W02 (depende de W01) |
| I-02 | Migrar para FSRS-6 (ou a versão estável atual) via `ts-fsrs`, preservando histórico | GK, GM, GP | W02 |
| I-03 | Retenção desejada ajustável | GK | JÁ (85/90/95 %); W02 amplia por idioma/domínio |
| I-04 | Load balancing e easy days | GK, GM | W02 |
| I-05 | "Escudo de plantão": dias bloqueados ou de carga reduzida | GM | W02 (agenda) + W08 (sequência) |
| I-06 | Exam deadline: nada vence depois da prova; revisão final na semana anterior | GM | W02 (usa `examDate` já existente) |
| I-07 | Knowledge tracing (BKT, PFA, IRT/Rasch, Elo, DKT via pyKT), começando simples e interpretável | GP | W09 |
| I-08 | Distinguir ausência de evidência de ausência de competência | GP | W09 |
| I-09 | `srs-benchmark` para comparar algoritmos | GK | W02 |

### Modelo do estudante e direção
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-10 | Learning Event Store: toda evidência de todas as modalidades, idempotente e versionada | GP | W01 |
| I-11 | Níveis de evidência: reconhece, recupera sem pista, compreende, aplica, produz espontâneo, transfere, retém | GP | W09 |
| I-12 | Misconception Engine (confusões, generalizações, dependência de pistas) | GP | W09 (liga a `gaps` e `interf` já existentes) |
| I-13 | Learning Director determinístico e explicável ("por que esta atividade agora") | GP | W09 (substitui a lógica do Hoje) |
| I-14 | Knowledge graph / pré-requisitos sem banco de grafos | GP | W09 (grafo leve em JSON) |
| I-15 | Métrica principal = competência adquirida por minuto; XP e sequência são secundários | GP | D-03 |
| I-16 | Experimentos N-of-1 (modalidades comparadas, recuperação a 1/7/30 dias) | GP | W13 |

### Input, léxico e mineração
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-20 | Léxico com estados 0 novo, 1–3 aprendendo, 4 conhecido, 5 ignorado, cores no texto | GM (LUTE/LingKuma) | W03 |
| I-21 | Representar lema, forma, sentido, registro, colocação, pronúncia (não só palavra→tradução) | GP | W03 + W10 |
| I-22 | Sentence Explosion: JSON {tradução contextual, quebra gramatical, nuance nativa, prompt de imagem} | GM | W03 (o Raio-X atual é a base) |
| I-23 | Mineração estilo asbplayer: frase + áudio + imagem + contexto + timestamp + fonte | GP, GM | W04 |
| I-24 | GameSentenceMiner (OCR, jogos, automação) | GP | W04 (pesquisa; OCR fora do Artifact) |
| I-25 | Pipelines Whisper + spaCy + FFmpeg | GM | REJ no Artifact (D-01); W04 usa legendas/ditado do navegador |
| I-26 | Pré-ensino antes de consumir, estimar cobertura antes | GP | JÁ parcial (mapa de palavras); W04 completa |
| I-27 | Não minerar milhares de frases; priorizar valor informativo e relevância | GP | W04 (regra de seleção) |
| I-28 | Leitor sobre web/EPUB/PDF/YouTube | GM (LingKuma) | JÁ parcial (textos reais, Estúdio); EPUB/PDF em W04 |
| I-29 | TTS Edge | GM | REJ (D-01: usamos `tts` do Artifact e voz do sistema) |

### Formatos, jogos e fala
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-30 | Mesmo item em vários modos: flashcard, cloze, ditado, shadowing, reconstrução, digitar, múltipla escolha | GM (Loopky, Klappa), GP | W05 |
| I-31 | Minijogos LangTrainer: bricks, matching, crosswords, fly game, diálogo tolerante a erro | GK | W05 |
| I-32 | Shadowing com pontuação; Listen/Speak/Type | GM | W11 |
| I-33 | Não usar confiança de ASR como nota de pronúncia | GP | W11 (regra) |
| I-34 | Conversa oral aberta, preferencialmente por voz | GP | W06 + W11 |

### Cenários, RPG e visual
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-40 | Scenario Engine com estado explícito; o software é dono do estado, o LLM só interpreta e narra | GK, GM, GP | W06 |
| I-41 | Missões comunicativas (aeroporto, hotel, hospital, burocracia, congresso, pitch) | GK, GM, GP | W06 |
| I-42 | Personagens persistentes com memória narrativa separada da pedagógica | GP (COSYworld) | W06 |
| I-43 | Diretor pedagógico insere construções-alvo sem repetição artificial | GP | W06 + W09 |
| I-44 | Avaliador pós-sessão: erros gramaticais/pragmáticos → cards em 1 clique | GM | W06 |
| I-45 | Famílias de jogo: detetive, escape room, mercado com orçamento, negociação, entrevista | GP | W06 (biblioteca de missões) |
| I-46 | Cena visual reutilizada nos 25 idiomas (objetos, ações, regiões, relações espaciais) | GP | W07 |
| I-47 | Image occlusion (hide one / hide all, coordenadas 0–1, grupos) | GK, GM | W07 |
| I-48 | Imagens mnemônicas geradas | GK, GM | W07 (SVG gerado pelo Claude; D-05) |
| I-49 | Mapa/território estilo Retention Royale; moedas = revisões × retenção × fator | GK | W08 |
| I-50 | RPG por domínio: XP por árvore de habilidade, quest log, boss battle após zerar a semana | GM (askesis) | W08 |
| I-51 | Chefe só cai com evidência (itens inéditos, recuperação independente, reavaliação) | GP | W08 + W09 |
| I-52 | Engine de gamificação desacoplada consumindo eventos | GK, GM | W08 (consome W01) |

### Dados abertos
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-60 | Language Data Engineering com matriz idioma × modalidade × licença | GP | W10 |
| I-61 | Tatoeba, OPUS, Kaikki/Wiktextract, Universal Dependencies, UniversalCEFR, Common Voice | GP | W10 |
| I-62 | FLEURS, UniMorph, Open Multilingual WordNet, CEFR-J, SUBTLEX, Leipzig, Wikidata, Commons, Gutenberg, LibriVox, learner corpora | GP | W10 (prospecção) |
| I-63 | Calibrar dificuldade/CEFR com dados, sem supor que vocabulário basta | GP | W13 |

### Agentes e governança
| ID | Ideia | Fonte | Destino |
|---|---|---|---|
| I-70 | MCP/CLI para agentes criarem cards, verem pontos fracos, registrarem revisão conversacional | GK (Engram, spacedrep), GM | W12 (via ArtifactData; D-06) |
| I-71 | Arquivos vivos ROADMAP/FINDINGS/DECISIONS | GK, GM, GP | JÁ (este PR) |
| I-72 | Spec por thread com checklist `- [ ]` que permite retomar | GM | D-08 (`docs/specs/`) |
| I-73 | 1 worktree/branch por thread | GM | D-08 |
| I-74 | DoD bloqueante: build + typecheck + testes + critérios item a item | GM, GK | D-07 |
| I-75 | Mínimo 2 ciclos implementar→criticar→refinar; buscar 3–5 repos extras por feature | GK | D-07 |
| I-76 | Classificar cada achado (reuso direto, adaptação, inspiração, rejeição…) | GP | regra deste arquivo (coluna "Uso") |
| I-77 | PROGRAM_STATE legível por máquina; nenhuma proposta some | GP | `docs/program-state.json` (D-08) |
| I-78 | Revisão independente para mudanças de alto impacto | GP | D-07 |
| I-79 | Comparar A) Artifact puro, B) Artifact + infra externa, C) app independente | GP | D-01 (fica A, reavaliar por gatilho) |

### Itens de residência médica
Todos os itens de medicina (AgentClinic, PatientSim, PTB-XL, provas oficiais, questões mutantes etc.) foram para [docs/residencia-ideias.md](docs/residencia-ideias.md). Não são implementados aqui.

## Catálogo de repositórios e bases (idiomas e núcleo comum)

Coluna **Uso** segue a classificação do GPT: reuso direto, adaptação, inspiração (arquitetural, pedagógica, UX), pesquisa, rejeição.

| Base | URL | Citada por | Workstream | Uso previsto |
|---|---|---|---|---|
| open-spaced-repetition (org) | https://github.com/open-spaced-repetition | GK, GM, GP | W02 | Referência |
| ts-fsrs | https://github.com/open-spaced-repetition/ts-fsrs | GK, GM, GP | W02 | Reuso direto ou port (checar tamanho no bundle) |
| fsrs-rs / fsrs-browser (otimizador em WASM) | https://github.com/open-spaced-repetition/fsrs-rs | GK, GM | W02 | Pesquisa: otimizador rodando no navegador |
| py-fsrs, go-fsrs | org acima | GK, GM | W02 | Referência |
| awesome-fsrs | https://github.com/open-spaced-repetition/awesome-fsrs | GK, GM | W02 | Pesquisa (exam deadline, load balancing) |
| srs-benchmark | https://github.com/open-spaced-repetition/srs-benchmark | GK | W02 | Pesquisa / avaliação |
| Engram, spacedrep (SRS via MCP/CLI) | buscar no GitHub | GK | W12 | Inspiração arquitetural |
| neuron | buscar no GitHub | GK | W02 | Pesquisa |
| Retention Royale (add-on Anki 311670562; paper Medical Science Educator 2026) | https://ankiweb.net/shared/info/311670562 | GK | W08 | Inspiração pedagógica (fórmula de moedas) |
| Carden (extensão Chrome) | buscar | GK | W08 | Inspiração UX |
| gami.fied | buscar | GK | W08 | Inspiração arquitetural |
| Romflz/askesis-project | https://github.com/Romflz/askesis-project | GM | W08 | Inspiração |
| topic:gamified-productivity | https://github.com/topics/gamified-productivity | GM | W08 | Prospecção |
| Clones de Duolingo (Lingo, Lang) | buscar | GK | W08 | Rejeição provável (XP de volume); estudar só o que liga a desempenho |
| raydac/langtrainer | https://github.com/raydac/langtrainer | GK | W05 | Adaptação (bricks, matching, crossword) |
| Loopky | não localizado (ver W11) | GM | W05, W11 | Inspiração (Listen/Speak/Type) |
| Klappa | buscar | GM | W05 | Inspiração (um deck, vários formatos) |
| LUTE v3 | https://github.com/luteorg | GM, GP | W03 | Inspiração arquitetural (termos, relações, estados) |
| LingKuma | buscar | GM | W03 | Inspiração (Sentence Explosion, cores) |
| LinguaCafe | https://github.com/simjanos-dev/LinguaCafe | GP | W03 | Inspiração |
| asbplayer | https://github.com/asbplayer/asbplayer | GP | W04 | Inspiração (mineração em mídia) |
| GameSentenceMiner | https://github.com/bpwhelan/GameSentenceMiner | GP | W04 | Pesquisa |
| topic:sentence-mining | https://github.com/topics/sentence-mining | GM | W04 | Prospecção |
| topic:immersion-learning | https://github.com/topics/immersion-learning | GM | W04 | Prospecção |
| FreeLingo, Tlum, Psittacus, OpenMAIC | buscar | GK | W06, W04 | Pesquisa (tutores IA, sala multiagente) |
| COSYworld | https://github.com/cosylanguages/COSYworld | GP | W06 | Inspiração (mundo, personagens, missões) |
| Influent | https://store.steampowered.com/app/274980/Influent/ | GP | W07 | Inspiração pedagógica (exploração de objetos) |
| Noun Town | https://www.noun.town/ | GP | W06, W07 | Inspiração pedagógica |
| Lingotown, Xenolexia RPG, Nihongo Quest, Phrasing, Murmur Falls, Lector, MiningCat | buscar e confirmar | GP | W06 | Prospecção |
| Spatial Lingo (Meta) | buscar | GK | W07 | Inspiração (rotular objetos do ambiente); câmera = capacidade a verificar |
| inkjs | https://github.com/inkle/inkjs | GP | W06 | Comparar com motor próprio |
| H5P Branching Scenario | https://github.com/h5p/h5p-branching-scenario | GP | W06 | Inspiração de formato de autoria |
| Twine | https://twinery.org/ | GP | W06 | Inspiração |
| XState | https://github.com/statelyai/xstate | GP | W06 | Comparar (máquina de estados) |
| Phaser, RPG-JS | https://github.com/phaserjs/phaser, https://github.com/RSamaium/RPG-JS | GP | W06, W08 | Provável rejeição (peso no single-file); registrar |
| image-occlusion-enhanced | https://github.com/glutanimate/image-occlusion-enhanced | GK | W07 | Adaptação |
| image-occlusion-in-browser | https://github.com/krmanik/image-occlusion-in-browser | GK | W07 | Adaptação |
| Segment Anything e grounding visual | buscar | GP | W07 | Pesquisa (fora do runtime) |
| pyBKT | https://github.com/CAHLR/pyBKT | GP | W09 | Reimplementação mínima em TS |
| pyKT | https://github.com/pykt-team/pykt-toolkit | GP | W09 | Pesquisa |
| ASSISTments, EdNet | buscar | GP | W09 | Datasets para testar algoritmos |
| Tatoeba | https://tatoeba.org/en/downloads | GP | W10 | Dados (licença por frase/áudio) |
| OPUS | https://opus.nlpl.eu/ | GP | W10 | Dados (confirmar endereço) |
| Kaikki / Wiktextract | https://kaikki.org/dictionary/, https://github.com/tatuylonen/wiktextract | GP | W10, W03 | Dados (lemas, flexões, IPA) |
| Universal Dependencies | https://universaldependencies.org/ | GP | W10 | Dados (morfologia, construções) |
| UniversalCEFR data directory | https://github.com/UniversalCEFR/universalcefr-data-directory | GP | W13, W10 | Dados (calibração CEFR) |
| Mozilla Common Voice | https://common-voice.github.io/common-voice-docs/en/datasets/ | GP | W10, W11 | Dados (vozes diversas) |
| FLEURS, UniMorph, OMW, CEFR-J, SUBTLEX, Leipzig, Wikidata, Commons, Gutenberg, LibriVox | buscar | GP | W10 | Prospecção |

## Lacunas que nenhum dos LLMs viu (achados desta consolidação)

1. **O app não guarda log de revisões.** Os três falam em otimizador e knowledge tracing, mas nenhum percebeu que o dado não existe. Cada dia sem log é dado perdido. Por isso W01 é a primeira onda.
2. **Limites reais do Artifact.** A página não tem rede, então Whisper, FFmpeg, spaCy, Edge TTS, servidor MCP e downloads de datasets em runtime não cabem. As alternativas que cabem estão em D-01, D-05 e D-06.
3. **O "MCP" já existe de outra forma.** Sessões do Claude leem e escrevem o banco do Artifact pela ferramenta ArtifactData (já usado na busca diária de textos). W12 formaliza isso em vez de construir servidor.
4. **Sem harness de testes.** Todos exigem testes no DoD; o repo não tem nenhum. W01 instala o vitest e o script `check`.
5. **Tamanho do bundle.** Tudo vai num HTML único (limite 16 MB). Dados linguísticos precisam ser compactos e por idioma (W10 decide o formato).
6. **Escala de 25 idiomas.** Qualquer dado ou cena precisa de um plano para idiomas sem `Intl.Segmenter` bom ou com escrita não latina (zh, ja, th, ar, he, ko). Cada workstream testa pelo menos de, ja e ar.

## W08 · bases estudadas (2026-12-03)

Detalhe e críticas em [docs/specs/W08-gamificacao.md](docs/specs/W08-gamificacao.md).

| Base | URL | Workstream | Uso | Achado no código / texto |
|---|---|---|---|---|
| Retention Royale (paper) | https://doi.org/10.1007/s40670-026-02721-8 | W08 | Inspiração pedagógica, com correção | `Coins = Cards Reviewed × Retention Rate × 10`. Paper "Innovation" de 3 páginas, sem avaliação (N=0). Retenção média é farmável; W08 paga por card `100 × (1 − R prevista)` só no acerto |
| Romflz/askesis-project | https://github.com/Romflz/askesis-project | W08 | Adaptação de ideias | `packages/core/src/gamification.ts`: Hard=Good=Easy pagam igual; conquistas recalculadas do histórico; missões determinísticas pela data e limitadas pela capacidade do dia. Rejeitado: XP por volume e multiplicador de sequência |
| Carden | https://github.com/alyssaxuu/carden | W08 | Rejeição (anti-padrão) | `overlay.js:391` `points += quality*15 + 50`: autoavaliação multiplica pontos, incentiva inflar a nota |
| gami.fied | https://peerlist.io/ronakdev/project/gamified | W08 | Sem código público | Não estudável |
| topic:gamified-productivity | https://github.com/topics/gamified-productivity | W08 | Prospecção | Quase tudo XP por tarefa (volume); confirma D-10 |
| Habitica (extra) | https://github.com/HabitRPG/habitica | W08 | Inspiração, com rejeição | `website/server/libs/cron.js:278`: chefe dá dano por diária não feita. Adotado chefe; rejeitada punição por ausência |
| Sailer & Homner 2020 (extra) | https://doi.org/10.1007/s10648-019-09498-w | W08 | Pesquisa | Meta-análise: efeito cognitivo g≈0,49, motivacional ≈0,36, comportamental ≈0,25; narrativa ajuda |
| Deci, Koestner & Ryan 1999 (extra) | https://doi.org/10.1037/0033-2909.125.6.627 | W08 | Pesquisa | Recompensa tangível esperada e contingente à tarefa reduz motivação intrínseca; feedback de competência não. Moeda do W08 é apresentada como feedback |
| Hanus & Fox 2015 (extra) | https://doi.org/10.1016/j.compedu.2014.08.019 | W08 | Pesquisa | Placar e medalhas em curso reduziram motivação intrínseca e nota; W08 fica sem ranking |

## W12 · Bases estudadas no código (2026-12-03)

| Base | URL | O que o código mostra | Uso |
|---|---|---|---|
| spacedrep 0.5 (CLI + MCP para Anki/FSRS) | https://pypi.org/project/spacedrep/ | `mcp_server.py`: ferramentas pequenas (`add_card`, `add_cards_bulk`, `get_next_card`, `submit_review`, `list_cards` com filtros de estabilidade/retrievability, `get_review_history`). Dedup por pergunta+deck; lote aborta inteiro se um item colide (`batch_index`). `submit_review` guarda a resposta do aluno e um `feedback` para "o próximo agente", e o docstring manda o agente dar a nota comparando a resposta, nunca pedir número ao aluno. Erros estruturados `{error, message, suggestion}` | Adaptação: códigos de erro com sugestão, resposta + nota em `review.log`, validar o lote inteiro antes de aplicar |
| Engram (nagisanzenin/engram, plugin de aprendizagem) | https://github.com/nagisanzenin/engram | `scripts/engram.py`: o agente ensina, um **avaliador cego** dá a nota e o motor determinístico agenda (FSRS-4.5). `cmd_receipt` valida todos os itens antes de aplicar qualquer um ("um lote meio aplicado é um rasgo"); `sid` por item torna o recibo idempotente; recibos são append-only; `kind` inventado é recusado porque ficaria invisível às métricas; confiança `null` nunca é inventada | Adaptação: `rid` por revisão, pré-validação total, kinds fechados, evento com `src: "agent"`. Inspiração: avaliador separado do tutor para a revisão conversacional |
| Busca diária de textos reais (tarefa agendada existente) | trig_01W8mySY59k1gRyD55BgGNVP | Prompt longo com campos exatos de `library` e `library-req`, `if_version` nos updates e regra "nunca invente URL" | Reuso: vira o exemplo de tarefa no contrato; o W12 formaliza o padrão |
| mcp-ankiconnect 0.7 | https://pypi.org/project/mcp-ankiconnect/ | `submit_reviews` em lote com notas por nome (`wrong/hard/good/easy`) e validação que devolve erro textual ao LLM em vez de falhar calado; `addNote` com `allowDuplicate: false`; prompt de revisão: uma pergunta por turno, notas só no fim | Adaptação: notas aceitas por número ou nome; prompt de revisão conversacional no `agent-api.md` |
| Memora MCP 0.1 (ts-fsrs) | https://www.npmjs.com/package/@servation/memora-mcp | Agenda diária sem passos curtos (`learning_steps: []`); `create_deck` limpa e corta cards (`MAX_CARDS`), regras de Wozniak (atômico, resposta curta, sem ambiguidade) na descrição da ferramenta | Inspiração: regras de qualidade do card no contrato; limite por pedido |
| Idempotent consumer / inbox pattern | https://microservices.io/patterns/communication-style/idempotent-consumer.html | Consumidor registra o id da mensagem processada e ignora repetidas | Reuso conceitual: `doc_id` da caixa de entrada como chave, status gravado no próprio documento |

## W09 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | Workstream | Uso | O que se aproveitou |
|---|---|---|---|---|
| pyBKT (estudado) | https://github.com/CAHLR/pyBKT | W09 | Adaptação (port mínimo em TS) | Forward de `predict_onestep`; variantes `multigs` (chute/deslize por nível de evidência) e `forgets`; limites de inicialização |
| pyKT (estudado) | https://github.com/pykt-team/pykt-toolkit | W09 | Pesquisa | DKT/AKT/`dkt_forget` exigem milhares de alunos: fora. Pré-processadores de ASSISTments/EdNet/slepemapy |
| ASSISTments 2009 (amostra do pyBKT-examples) | https://raw.githubusercontent.com/CAHLR/pyBKT-examples/master/data/as.csv | W09 | Dados de teste offline | Comparação BKT × BKT+esquecimento × Elo × PFA × logitdec (spec W09 §8) |
| LKT, Logistic Knowledge Tracing (extra) | https://github.com/imrryr/LKT | W09 | Adaptação | `logitdec`/`propdec` (sucessos e falhas decaídos) como estimador de apoio; melhor log loss no teste |
| PFA, Pavlik, Cen e Koedinger 2009 (extra) | https://www.stat.cmu.edu/~brian/nynke/726-2021/project%20HCI%20Prereqs%20(Elaine,%20Smeet%20&%20Zhou)/articles/Pavlik,%20Cen%20Kodeinger%2009.pdf | W09 | Inspiração | Sucessos e falhas como preditores separados |
| Elo em sistemas adaptativos, Pelánek 2016 (extra) | https://www.fi.muni.cz/~xpelanek/publications/CAE-elo.pdf | W09 | Inspiração | Função de incerteza `K = α/(1+β·n)`; ideia de sondar itens incertos |
| Duolingo half-life regression (extra) | https://github.com/duolingo/halflife-regression | W09, W02 | Pesquisa | Meia-vida com √(1+acertos), √(1+erros); FSRS já cobre retenção de cards |
| Duolingo Birdbrain (extra) | https://blog.duolingo.com/learning-how-to-help-you-learn-introducing-birdbrain | W09 | Inspiração | Habilidade × dificuldade atualizadas a cada exercício para escolher a sessão |
| Armin (estudado, extra do Meta) | https://github.com/ansanabria/armin | W09 | Adaptação (MIT) | `packages/core/src/prereq-graph.ts` (índice de adjacência, `wouldCreateCycleIndexed`) e `scheduler.ts:isPrereqSecured` (revisão + estabilidade ≥ piso) → `src/lib/mastery/prereq.ts`, com o caminho do ciclo e maestria ≥ 0,8 |
| Math Academy (extra do Meta) | https://mathacademy.com/how-our-ai-works | W09 | Inspiração (fechado) | Grafo de conhecimento, intercalação e revisão implícita (FIRe, https://justinmath.com/individualized-spaced-repetition-in-hierarchical-knowledge-structures/) → construtor de sessão |
| *Make It Stick* (Brown, Roediger e McDaniel, 2014; extra do Meta) | livro | W09 | Pesquisa | Prática intercalada e recuperação → limite de 5 seguidos e métrica de acerto na 1ª tentativa |

## W06 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | O que o código mostra | Uso |
|---|---|---|---|
| COSYworld | https://github.com/cosylanguages/COSYworld | `data/dialogues/*.json`: grafo de nós com `npcLine`, `playerOptions[{text,nextNodeId,rewardXP,grammarId}]`; `js/quests/quest_engine.js`: quests com `objectives`, `steps`, `checkUnlockConditions` (`prerequisiteQuest`, `discoveredObjects`); `js/dialogue/dialogue.js`: `npcRelationships`/`friendshipGain` por NPC | Adaptação: objetivos + pré-requisitos + relação por personagem. Rejeitado: opções fechadas e XP por clique (D-03); texto só em inglês |
| inkjs | https://github.com/inkle/inkjs | `StoryState.ToJson/LoadJson` serializa tudo; `BindExternalFunction` deixa o hospedeiro decidir; `ObserveVariable` | Inspiração: estado de sessão JSON versionado (`MissionRun.v`, `missionV`). Rejeitado como runtime (D-11) |
| XState v6 | https://github.com/statelyai/xstate | `packages/core/src/transition.ts`: `transition(logic, snapshot, event)` puro → `[next, effects]`; `isUnhandled`; `fsm.ts` com guardas e patch de contexto | Inspiração: `step()` puro com `rejected[]` explícito. Rejeitado como dependência (D-11) |
| H5P Branching Scenario | https://github.com/h5p/h5p-branching-scenario | `semantics.json`: conteúdo com `nextContentId`, telas finais com `endScreenScore`; `src/scripts/scoring.js`: `findBranchingPaths` enumera caminhos até finais e pula laços | Adaptação: `validateMission` + `phasePath` (fase inalcançável, laço, nenhum final de sucesso) |
| Twine (twinejs) | https://github.com/klembot/twinejs | `src/util/parse-links.ts`: extrai `[[links]]`, setters e links externos; editor marca links quebrados | Adaptação: validador de referências quebradas (objetivo, slot, fase, personagem) |
| Noun Town | https://store.steampowered.com/app/1643100/Noun_Town_VR_Language_Learning/ | Fechado. Loja: 16 NPCs por voz, relação que aprofunda com interação, registro formal × informal, roleplay (pedir café), minijogos de vocabulário | Inspiração pedagógica: personagens recorrentes com relação; registro como alvo (`polite`, `hedge`) |
| Influent | https://store.steampowered.com/app/274980/Influent/ | Fechado: exploração de objetos da casa com nome e áudio | Fica para W07 (cenas); W06 só usa a ideia de mundo coerente |
| FreeLingo | https://github.com/ArtCC/freelingo | `backend/app/services/memory_service.py`: memória do aluno como fatos curtos (≤200 caracteres), teto 150, 20 no prompt, despejo dos mais velhos; README: memória controlada pelo usuário | Adaptação: `MemoryEntry` curta (160), teto 40 por personagem, 5 no prompt |
| Tlum | https://flathub.org/en/apps/com.tercad.tlum | Fechado: cards, escrita, ditado, comparação de pronúncia; sem conversa | Sem uso em W06 (relevante a W05/W11) |
| OpenMAIC | https://github.com/THU-MAIC/OpenMAIC | `lib/types/chat.ts`: `DirectorState` acumulado e passado entre requisições por agente; o diretor decide quem fala | Inspiração: diretor separado do personagem; o estado do diretor (alvos, usos) é do código |
| Generative Agents, Park et al. 2023 (extra) | https://github.com/joonspk-research/generative_agents | `reverie/.../cognitive_modules/retrieve.py`: recuperação por recência (decaimento), importância e relevância, pesos `gw = [0.5, 3, 2]` | Adaptação: `memory.ts` `score()` com os mesmos pesos; relevância por tags da missão em vez de embeddings |
| SillyTavern World Info (extra) | https://docs.sillytavern.app/usage/core-concepts/worldinfo/ | Entradas de lore injetadas só quando palavras-chave aparecem no contexto recente | Inspiração: só as lembranças relevantes vão ao prompt (top 5), não a memória inteira |
| Task-based language teaching, Ellis 2003 / Long 2015 (extra) | Ellis, *Task-based Language Learning and Teaching* (OUP, 2003); Long, *Second Language Acquisition and Task-Based Language Teaching* (Wiley, 2015) | Tarefa = foco no sentido, lacuna de informação, resultado não linguístico | Critério de autoria: cada missão tem slots ocultos (lacuna de informação) e finais com resultado concreto |
| LingoLooper (prospecção, adendo Meta) | https://apps.apple.com/app/id1670913076 | Fechado. Loja: 1.000+ avatares em mundo 3D, "loops" curtos (100+ missões), sugestões do que dizer na tela, feedback de vocabulário/gramática/estilo, história dos avatares desbloqueada como "descoberta" | Adotado: frases possíveis (só depois de 2 falas sem avanço, D-35). Ideia para depois: traços do personagem revelados como descoberta. Rejeitado: moedas e liga (D-03, D-35) |
| AI LingoPlay (prospecção) | https://topai.tools/t/ai-lingoplay | Página de diretório: 30+ role-plays (pedir café) com feedback imediato; sem mecânica de estado | Nada novo além do que o motor já faz |
| LingoQuest, Langtopia (prospecção) | buscados em 2026-12-03 | Não encontrei página do produto com mecânica descrita | Sem uso; refazer a busca se o Caio tiver o link |

## W11 · bases estudadas e referências extras (2026-12-03)

| Base | URL | Workstream | Uso | O que se aproveitou |
|---|---|---|---|---|
| Loopky (obrigatória) | não localizado | W11, W05 | Inspiração (só o conceito do GM) | Busca na web não encontrou app ou repositório com esse nome. O conceito citado (Listen/Speak/Type do mesmo item) virou o ciclo Ouvir → Digitar → Falar (`cycle.ts`) |
| Mozilla Common Voice (obrigatória) | https://common-voice.github.io/common-voice-docs/en/datasets/ | W11, W10 | Pesquisa | Frases lidas validadas por ouvintes (votos por clipe), metadados de sotaque. Fora do runtime (D-01). Inspirou a autoavaliação "ouça e julgue" ao lado da medida automática |
| speechocean762 (obrigatória, dataset de avaliação de pronúncia) | https://arxiv.org/abs/2104.01378 | W11 | Pesquisa | 5.000 enunciados em inglês de falantes de mandarim, notas de especialistas em frase/palavra/fonema: precisão, fluência, completude, prosódia. Mostra que nota de pronúncia exige modelo treinado com nota humana; o app mede só completude e ritmo e deixa precisão e prosódia para autoavaliação |
| Literatura de shadowing: Hamada 2016/2018; Kadota 2019 (obrigatória) | https://journals.sagepub.com/doi/10.1177/0033688218771380 | W11 | Adaptação | Shadowing como sequência de etapas (murmurar, leitura paralela, shadowing, foco em prosódia) e distinção entre shadowing e repetição atrasada. Virou as 4 etapas do Shadowing; só a repetição é medida |
| jiwer (extra) | https://github.com/jitsi/jiwer | W11 | Adaptação (port em TS) | `process.py`: alinhamento de Levenshtein (rapidfuzz `opcodes`) com substituição, omissão e inserção; WER = (S+D+I)/N; CER por caractere. Adotado, com custo de substituição graduado pela semelhança |
| Whisper `BasicTextNormalizer` (extra) | https://github.com/openai/whisper/blob/main/whisper/normalizers/basic.py | W11 | Adaptação | Remover `[...]`/`(...)`, NFKC, pontuação e símbolos viram espaço, minúsculas. Não copiado: a remoção geral de diacríticos (mudaria palavras em de, fr, vi); no lugar, regras por idioma (ar, he, ja) |
| Azure Pronunciation Assessment, docs e Transparency Note (extra) | https://learn.microsoft.com/en-us/azure/ai-services/speech-service/how-to-pronunciation-assessment | W11 | Inspiração, com rejeição | Modo roteirizado com `EnableMiscue` marca Omission/Insertion contra o texto de referência e dá completude e fluência; a nota de transparência alerta para limites com sotaques e fala não nativa. Adotados os tipos de erro; rejeitada a nota de pronúncia (sem modelo acústico, D-01) |
| Contratos `dictation` e `tts` do Artifact (extra) | runtime 0.2.100, `dictation.d.ts`, `tts.d.ts` | W11 | Restrição | A plataforma segura o microfone e entrega só texto; `start()` exige gesto do usuário; `tts.speak()` rejeita `busy` durante o ditado. Logo: sem shadowing simultâneo medido, um toque por turno no modo voz (D-12) |

## W03 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | Workstream | Uso | O que se aproveitou |
|---|---|---|---|---|
| LUTE v3 (obrigatória) | https://github.com/LuteOrg/lute-v3 (MIT) | W03 | Adaptação | `lute/models/term.py`: `Status` 0 desconhecido, 1–5, 98 ignorado, 99 bem conhecido; tabela `wordparents` (forma → pai) e `sync_status` (com um só pai, o filho segue o estado do pai); `read/service.py` `set_unknowns_to_known` ao terminar a página; `read/render/calculate_textitems.py` termos multipalavra por tokens unidos com ZWS. Adotado: estados, herança do lema, "marcar o resto como conhecido". Adiado: multipalavra |
| LWT, fork HugoFara (extra, ancestral do LUTE) | https://github.com/HugoFara/lwt (Unlicense) | W03 | Inspiração | `Vocabulary/Domain/ValueObject/TermStatus.php`: 1–5, 98, 99 com cores por estado (vermelho → verde, ignorado cinza). Confirmou a escala; preferimos 0–5 do ROADMAP |
| LinguaCafe (obrigatória) | https://github.com/simjanos-dev/LinguaCafe (GPL-3.0) | W03 | Inspiração | `app/Models/EncounteredWord.php`: `stage` 2 nova, 1 ignorada, 0 aprendida, −1…−7 níveis de SRS; `base_word` e `reading` por forma; `relearning` quando uma conhecida volta; `lookup_count`/`read_count`. Adotado: forma ligada ao lema; card maduro conta como conhecido. Nada de código copiado (licença GPL) |
| LingKuma (obrigatória) | https://github.com/lingkuma/LingKuma (MIT) | W03 | Adaptação | `src/service/a7_words_boom.js` ("Sentence Explosion"): lista de uma vez todas as palavras com estado 0–4 da frase, com traduções; cache de tradução por frase (`explosionSentenceTranslationsCache`); palavra consultada sobe para estado 1. Estados do popup: 0 desconhecida, 1 nova, 2 conhecida, 3 aprendendo, 4 ignorada, 5 marcada. Adotado: explosão com "palavra por palavra" e cache por frase; não adotado: subir estado só por consultar |
| LingQ (obrigatória, UX) | https://www.lingq.com | W03 | Inspiração UX | Azul = nova, amarelo 1–4 = aprendendo, sem cor = conhecida; terminar página marca o resto como conhecido. Adaptado: âmbar sublinhado (amarelo já é "marcada nesta leitura") |
| Kaikki / Wiktextract (obrigatória) | https://github.com/tatuylonen/wiktextract | W03, W10 | Contrato de dados | `extractor/en/type_utils.py`: `WordData` com `word`, `pos`, `forms[] {form, tags, roman}`, `senses[] {glosses, tags, form_of[] {word}}`, `sounds`. Define o contrato: pacote do W10 preenche `lexstate.e[forma].l` a partir de `form_of`/`forms` (kaikki.org bloqueado pelo proxy desta sessão; estudado pelo código) |
| Migaku (extra) | https://migaku.com/blog/youtube/supercharge-your-language-learning-tracking-learned-words | W03 | Adaptação | Estados Unknown/Learning/Known/Ignored/Tracking por cor de sublinhado; Learning após o 1º estudo do card, Known com intervalo ≥ 21 dias. Adotado: card com estabilidade ≥ 21 d em revisão = 4 |
| Orbit / Quantum Country (adendo do Meta) | https://github.com/andymatuschak/orbit (Apache-2.0) | W03, W04 | Inspiração | `packages/web-component/src/extractItems.ts`: `<orbit-prompt>` dentro de `<orbit-reviewarea>` no meio do texto; ID da tarefa por UUIDv5 do conteúdo serializado de forma estável. Adotado: chave determinística por conteúdo no cache da explosão. Proposta (pendência da spec W03): revisão dos cards vencidos dentro da leitura |
| HSK Nest (adendo do Meta) | não localizado | W03, W05 | Prospecção | Busca não achou o app; achados parecidos: HanziFeed (leitura graduada HSK 1–9 + revisão), ReadMe HSK, Du Chinese. Padrão comum: leitor graduado com dicionário por toque e revisão a partir do que foi lido, igual ao Ler + estados |
| Lexidesk, Ordkort (adendo do Meta, prospecção) | https://alternativeto.net/software/ordkort/about/ | W03 | Prospecção | Ordkort existe (cartões de vocabulário); Lexidesk não localizado. Nada além do que o léxico já cobre |

## Contribuição do Meta (MT), incorporada em 2026-12-03

O Meta propôs reiniciar com T00–T14. Não reiniciamos: cada ideia foi mapeada nas W01–W13 em andamento. Equivalência das threads dele: T00→este roadmap + D-30; T01→W02 (+W01); T02→W05; T03→W07; T04→W04 (+W03); T05, T07→residência; T06→W09; T08→W06; T09→W09 (+W05); T10→W08; T11→W02 (carga) + W13 (relatório); T12→W12 (portabilidade; sync rejeitado em parte); T13→W12; T14→fase de integração no ROADMAP.

| ID | Ideia | Destino |
|---|---|---|
| I-80 | HANDOFF ao fim de cada sessão: arquivos, testes (comando + saída), o que não foi feito, **5 formas de a solução falhar**, **3 pontos fracos** e mitigação | D-31 (seção "Handoff" dentro da spec do WS) |
| I-81 | STATE.md quando o contexto acaba: onde parou, próximo passo exato, decisões pendentes | D-31 (já coberto pela checklist da spec; reforçado) |
| I-82 | Marcar `[IDEIA ORIGINAL]` + trade-off e `[INSPIRADO EM: nome + link + licença]`; propor `[MELHORIA]` com evidência | D-31 |
| I-83 | Contratos congelados; mudança só por ADR com estado "BLOQUEADO POR DECISÃO" | D-32 (`src/contracts/` + entrada em DECISIONS.md) |
| I-84 | Separar `Card` (conteúdo versionado), `CardState` (memória) e `ReviewLog` (história, append-only para sempre) | W01 (ReviewLog append-only) + W02 (separar Card de CardState com migração) |
| I-85 | Scheduler como função pura `nextState(state, rating, now, params)`; o scheduler nunca sabe o tipo do card | W02 (assinatura) + W05 (tipos só entregam Rating) |
| I-86 | `desiredRetention` por deck, padrão 0.85; `maxIntervalDays` | W02 (por idioma/domínio; o padrão atual 0.90 só muda com dados, D-33) |
| I-87 | Otimizador lê ReviewLog em CSV, devolve pesos + **relatório de hold-out**; snapshot dos pesos antigos | W02 |
| I-88 | **EncounterLog**: ver a palavra em leitura, frase ou missão registra encontro e ajusta retrievability (FSRS sozinho subestima o reencontro fora do app) | W01 (evento `encounter`), W03 (emite ao ler), W02 (uso no agendamento, experimental), W13 (testar se ajuda) |
| I-89 | Grupos de vizinhos confundíveis (`nearNeighbourGroup`) para treinar discriminação | Em idiomas: pares confundidos, falsos cognatos, pares mínimos → W09 (misconceptions) + W05 (formato contrastivo). Versão clínica → residência |
| I-90 | Card engine programável: cada tipo é uma pasta; tipos v1 cloze, image-occlusion, keyword, decision, qbank, audio-cloze; 5 variações por seed sem quebrar o corretor | W05 (qbank → residência; image-occlusion e keyword → W07; decision → W06) |
| I-91 | Importar e exportar `.apkg` do Anki, CSV e JSON; exportação completa em 1 clique, sem lock-in | W12 (export/import JSON e CSV); `.apkg` exige SQLite em WASM: W05/W12 avaliam o peso no bundle |
| I-92 | Grafo de pré-requisitos em DAG, validação de ciclo a cada inserção (lista o caminho), nó liberado quando requisitos têm estabilidade ≥ limiar ou maestria ≥ 0,8; UI em grafo | W09 (grafo de construções gramaticais e funções comunicativas) + W08 (visual "galáxia") |
| I-93 | Dual coding com regras de Mayer (coerência, sinalização, contiguidade, sem redundância); **proibido imagem decorativa**; checklist "sem a imagem o card fica mais fraco?" | W07 (regra de aceitação) |
| I-94 | Card de palavra-chave (keyword method: palavra, pronúncia, palavra-chave sonora, cena, imagem, significado) | W07 |
| I-95 | Palácio da memória: rota conhecida, 1 cena por locus, revisão = caminhar na rota | W07 (experimental) |
| I-96 | 1 card = 1 palavra nova ou 1 estrutura; frase real > frase inventada; card sempre difícil é dividido ou apagado; suspender após 3 erros seguidos (leech) com motivo | W04 (seleção) + W02 (leech) |
| I-97 | Motor de simulação determinístico: LLM gera conteúdo mas **não decide nota**; nó com escolhas, feedback imediato, nota por dimensão, erro não trava; ao fim gera cards; formato JSON + player (Twine/SugarCube) | W06; conciliação com o GP em D-34 |
| I-98 | Missão de idiomas: 8 turnos com personagem, correção sem entregar resposta pronta, 2 cards de frase no fim | W06 (critério de aceitação) |
| I-99 | Construtor de sessão: intercalar tópicos (nunca mais de 5 seguidos do mesmo), ~20 % novos só se pré-requisitos liberados, 1 simulação curta ou leitura graduada por sessão | W09 (diretor) |
| I-100 | Dica só depois de 1 tentativa; resposta só depois de 2 tentativas ou pedido explícito; métrica = acerto na 1ª tentativa por tópico | W05 (escada de dicas nos formatos) + W09 (métrica) + D-35 |
| I-101 | Gamificação só por maestria: XP 10 na 1ª tentativa, 3 após dica, 0 no erro; sequência = sessões na semana (0–7) com 1 congelamento semanal; quebrar sequência não apaga nada; sem ranking global; progresso = tópicos dominados acendendo num grafo | W08 (avaliar trocar a sequência diária atual pela semanal) |
| I-102 | Lista de proibidos: PBL raso, vidas que punem erro, XP por clique/tempo de tela/abrir app, card com 5 fatos, imagem decorativa, IA que dá a resposta antes da tentativa, mudar schema do ReviewLog | D-35 |
| I-103 | Analytics: retenção prevista, carga 7/30 dias para 0,85 vs 0,90 ("se quiser 0,90, +38 % de revisões"), curva de esquecimento por card, relatório semanal (tópicos que mais caíram, confusões, frases que mais erram) | W02 (simulador de carga) + W13 (relatório semanal) |
| I-104 | Sync local-first com SQLite, relógio de Lamport por card, mídia por hash SHA-256 com cache LRU | Rejeitado em parte (D-36): o `db` do Artifact já persiste e há um só usuário. Fica: ReviewLog com merge por união (W01) e mídia por hash se W04/W07 guardarem mídia |
| I-105 | MCP com `listDecks`, `createCard`, `createCardsFromPDF`, `createSimulationFromText`, `getDueCards`, `getGraph`; card gerado por agente nasce `needsReview` e não publica direto | W12 (operações equivalentes na caixa de entrada; `needsReview` obrigatório para conteúdo de agente) |
| I-106 | Separar papéis por modelo: barato executa, médio desenha e revisa, fronteira gerencia e cobra DoD | Processo (D-31, recomendação ao coordenador) |
| I-107 | Critério de sucesso: ler texto real, gerar frases i+1, jogar 1 cenário por dia e lembrar as palavras em 7 dias | ROADMAP (objetivo) + W13 (medir) |
| I-108 | Integração final de ponta a ponta (importar texto → frases → sessão → missão → analytics → exportar) | ROADMAP, fase de integração |

### Repositórios citados pelo Meta (scouting)
| Base | Workstream | Uso previsto |
|---|---|---|
| Armin (grafo de pré-requisitos + MCP) | W09, W12 | Inspiração arquitetural |
| Etude (card programável) | W05 | Inspiração arquitetural |
| Orbit / Quantum Country (mnemonic medium: revisão embutida no texto) | W03, W04 | Inspiração pedagógica: perguntas de revisão dentro da leitura |
| HSK Nest (FSRS + leitura graduada + minijogo) | W03, W05 | Inspiração |
| Word Atlas (imagem + FSRS + "galáxia") | W07, W08 | Inspiração de UX |
| Exam Turtle (FSRS por tópico) | W02 | Pesquisa |
| Twine + SugarCube | W06 | Inspiração (formato de autoria) |
| MemoCard, Nutation, LexiDesk, Ordkort | W05, W03 | Prospecção (confirmar existência) |
| FSRS-Optimizer, SSP-MMC-FSRS, simulador FSRS, estatísticas do Anki | W02, W13 | Pesquisa / reuso |
| AnKing, tipos de nota do Anki | W05 | Inspiração |
| Neurako, repositórios de memory palace, Anki Image Occlusion | W07 | Inspiração |
| HSK Nest Reading Mode, LingQ, subs2srs | W04 | Inspiração |
| Math Academy | W09 | Inspiração (grafo de conhecimento e domínio) |
| LingoQuest, LingoLooper, Langtopia, AI LingoPlay | W06 | Prospecção |
| iatroX, TrueLearn, livro *Make It Stick* | W09 | Pesquisa (sessão, retrieval) |
| Duolingo (para **não** copiar), evidência de gamificação em llm-tutor, Boot.dev "sharpshooter" | W08 | Pesquisa |
| CardOverflow (CouchDB/PouchDB), Mochi, sync do Anki | W12 | Pesquisa (portabilidade) |
| llm-tutor | W12 | Pesquisa |
| GMENEcho, OpenLabyrinth, Onco-Shikshak, Amboss, qbanks | — | Residência (docs/residencia-ideias.md) |


### W08 · bases extras do adendo Meta (2026-12-03)

| Base | URL | Workstream | Uso | Achado |
|---|---|---|---|---|
| Boot.dev "The Game" | https://blog.boot.dev/wiki/the-game | W08 | Inspiração (proprietário) | Ver a solução zera o XP da lição, pedir ajuda corta 50 %; sequência de 7 dias com Frozen Flames. Rejeitados: leaderboard e baús |
| Word Atlas | https://github.com/designfuchen/word-atlas | W08 | Inspiração UX | Mapa de vocabulário por tópico (WebGL2) + ts-fsrs; W08 faz galáxia em SVG acesa só por evidência |
| Mogavi et al., "When Gamification Spoils Your Learning" (L@S 2022) | https://doi.org/10.1145/3491140.3528274 | W08 | Pesquisa (contraexemplo Duolingo) | Farm de XP, trapaça em ligas e sequência, abandono após perder sequência; vira casos de teste do W08 |

## W01 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | Onde olhei | Workstream | Uso |
|---|---|---|---|---|
| fsrs-optimizer (schema de review logs) | https://github.com/open-spaced-repetition/fsrs-optimizer | README "Review Logs Schema"; `fsrs_optimizer.py` (`anki_extract`, `create_time_series`: ordena por card e tempo, `delta_t = -1` na 1ª linha, descarta histórico que não começa em New, `float_delta_t`) | W01, W02 | **Reuso direto do formato**: export `card_id,review_time,review_rating,review_state,review_duration`. Validado: CSV gerado pelo `events.ts` treinou 21 pesos no `Optimizer` (log loss 0,261 → 0,241) |
| ts-fsrs `ReviewLog` | https://github.com/open-spaced-repetition/ts-fsrs | `packages/fsrs/src/legacy/models.ts` (rating, state, due, stability, difficulty, scheduled_days, learning_steps, review; `elapsed_days` saiu e vem de `card.last_review`); há agendador FSRS-7 em `scheduler/default-scheduler.fsrs7.spec.ts` | W01, W02 | **Adaptação**: `rv` guarda estado antes, S/D antes e depois, `scheduled`, e `last` exato em ms |
| fsrs-rs `FSRSItem`/`FSRSReview` | https://github.com/open-spaced-repetition/fsrs-rs | `src/dataset.rs` (rating 1–4 + `delta_t` fracionário; o primeiro deve ser 0) | W01, W02 | **Inspiração**: `elapsed` fracionário permite montar `FSRSItem` sem perder revisões no mesmo dia |
| py-fsrs `ReviewLog` | https://github.com/open-spaced-repetition/py-fsrs | `fsrs/review_log.py` (card_id, rating, review_datetime, review_duration) | W01, W02 | **Referência**: o mínimo que todo otimizador aceita; o nosso é superconjunto |
| Anki revlog | https://github.com/ankitects/anki | `rslib/src/revlog/mod.rs` (id = ms, cid, ease 0–4, ivl, lastIvl, factor, time ms, type 0 learn/1 review/2 relearn/3 filtered/4 manual/5 rescheduled) | W01 | **Inspiração**: id por tempo, duração em ms, tipos de revisão; `ease 0`/manual equivaleria a um reset de card (o app não tem) |
| anki-revlogs-10k / srs-benchmark | https://github.com/open-spaced-repetition/srs-benchmark | README (727 M revisões; filtra revisões manuais e de deck filtrado; revisões no mesmo dia só refinam) | W01, W02 | **Pesquisa**: confirma que guardar same-day com tempo exato vale a pena |
| xAPI (Experience API) | https://github.com/adlnet/xAPI-Spec | statement `actor/verb/object/result{success,score,duration}/context/timestamp`, `id` UUID do cliente para idempotência | W01, W12 | **Inspiração arquitetural**: `kind`≈verb, `item`≈object, `result/grade/ms`≈result; id gerado no cliente |
| IMS Caliper Analytics | https://www.imsglobal.org/activity/caliper | perfis de evento (Assessment, Media, Reading) | W01 | **Inspiração**: um tipo por atividade em vez de evento genérico |
| Padrão outbox / event sourcing leve | https://martinfowler.com/eaaDev/EventSourcing.html | fila local, só remove após gravar; consumidor idempotente | W01 | **Adaptação**: fila no localStorage + união por id no documento |
| Limites do `db` do Artifact | (tipos do runtime, contrato 0.2.100) | 25.000 documentos por artifact, 256 KiB por documento, last-writer-wins, `quota_exceeded` | W01, todos | **Restrição**: motivou lotes por mês + aparelho + parte |

## W04 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | O que o código mostra | Uso |
|---|---|---|---|
| asbplayer (obrigatória) | https://github.com/asbplayer/asbplayer | `common/src/model.ts` `CardModel`: `subtitle`, `surroundingSubtitles`, `subtitleFileName`, `url`, `audio`, `image`, `mediaTimestamp`; `common/util/util.ts` `surroundingSubtitles(subs, i, countRadius, timeRadius)` (padrão 2 falas / 10 s); `common/audio-clip/audio-clip.ts` `FileAudioClipper.clip()`: `<audio>` escondido + `createMediaElementSource` → `MediaStreamDestination` + `MediaRecorder` Opus, folga 0 ms / 500 ms | Adaptação: `MineCtx` (frase, vizinhas, tempo, fonte, link), `around()` com raio 1 fala/10 s, `recordClip()` com o mesmo caminho silencioso. Não copiado: captura de quadro (fica para a fatia 2) |
| GameSentenceMiner (obrigatória) | https://github.com/bpwhelan/GameSentenceMiner | `vad.py` corta o áudio do replay com Silero/FireRed e pré-rolagem limpa; `session_review.py` fila durável para revisar os cards ao fim da sessão (`prepare_dialogue_change` escolhe várias linhas); `gametext.py` linha anterior como contexto; OCR/texthooker para jogos | Pesquisa: OCR e OBS ficam fora (D-01). VAD rejeitado (modelo ONNX no bundle); folga fixa basta com legenda temporizada. A revisão ao concluir já existe no Estúdio (marcadas viram cards) |
| topic:sentence-mining (obrigatória) | https://github.com/topics/sentence-mining | Mais estrelas: earthworm (frases por digitação), GameSentenceMiner, vocabsieve, Chimahon (EPUB + mangá), SubMiner (mpv + Yomitan), anki_miner | Prospecção: daqui saíram vocabsieve e anki_miner |
| topic:immersion-learning (obrigatória) | https://github.com/topics/immersion-learning | anki_miner, lingua-miner (Migaku local), JitenMPV (destaca palavras conhecidas), surasura (frequência da própria biblioteca), Mizune | Prospecção: daqui saiu surasura |
| Doc de pesquisa do PR #10 (obrigatória) | https://claude.ai/artifact/PG1egWaLzCc39nyJ2XwF1z | Shortlist de repositórios e o desenho do Estúdio (subs2srs, Language Reactor, 1T) | Ponto de partida: o Estúdio já tinha 1T e mapa de palavras; W04 completa seleção, contexto e áudio |
| AnkiMorphs (extra) | https://github.com/mortii/anki-morphs | `recalc/card_score.py`: penalidade por morfema desconhecido domina (`MORPH_UNKNOWN_PENALTY`), depois prioridade (arquivo de frequência), alvo de comprimento 4–6 morfemas e de 1–2 em aprendizado com coeficientes; cards sem novidade vão para o fim | Adaptação: `selectSentences` (i+1 domina, valor do alvo, comprimento 5–14 palavras, reforço de até 2 em aprendizado) |
| mpvacious (extra) | https://github.com/Ajatt-Tools/mpvacious | `config/default_config.conf`: `audio_format=opus`, `audio_bitrate=24k`, `audio_padding`, `miscinfo_format=%n EP%d (%t)`, campo de legenda secundária | Adaptação: Opus 24 kbps no clipe; `ctxLine()` "Título · mm:ss"; `tr` no lugar da legenda secundária |
| anki_miner (extra) | https://github.com/0xzerolight/anki_miner | `services/corpus_aggregator.py` `rank_select` modo `COVERAGE_PCT` (menor prefixo do ranking que atinge a cobertura); `services/readability.py` (cobertura por arquivo); `services/reading/epub_source.py` (container.xml → OPF → spine, DRM recusado, ruby removido) | Adaptação: `preteach()` guloso até 98%; `parseEpub()` no mesmo fluxo, sem dependência |
| surasura (extra) | https://github.com/SonicSandbox/surasura | README: "a única lista de frequência que importa é a feita das suas séries e livros"; % conhecido e palavras novas por episódio/capítulo; EPUB por capítulo | Inspiração: frequência dentro da mídia pesa no valor; capítulos do EPUB com cobertura antes de abrir |
| vocabsieve (extra) | https://github.com/FreeLanguageTools/vocabsieve | Minerador simples: frase + palavra + definição + lema, com rastreio de palavras conhecidas | Referência de UX: um toque por frase; confirmou o desenho atual do botão "Minerar frase" |

## W02 · bases estudadas no código e referências extras (2026-12-03)

| Base | URL | Workstream | Uso | O que se aproveitou |
|---|---|---|---|---|
| ts-fsrs (obrigatória) | https://github.com/open-spaced-repetition/ts-fsrs | W02 | Adaptação (porte do modelo FSRS-6) + referência de teste | `models/fsrs-6/algorithm.ts`: fórmulas, `roundTo(…, 8)`, `next_short_term_stability` com piso 1 para Hard/Good/Easy, falha limitada por `S/exp(w17·w18)`; `parameters.ts`: `migrateFSRS6Parameters` (19 pesos + `[0, 0.5]` = FSRS-5 idêntico) e limites; `middlewares/learning-steps` (1 min/10 min, Hard = média dos dois, relearning 10 min); `monotonic-interval` (Hard < Good < Easy). **v6 tem FSRS-7 como padrão**, mas o guia de migração manda manter FSRS-6 para cards sem histórico completo. Fixture de paridade gerada por `scripts/fsrs/fixture.mjs`. Não entra no bundle (847 KB + srs-kit) |
| fsrs-rs (obrigatória) | https://github.com/open-spaced-repetition/fsrs-rs | W02 | Adaptação (método do otimizador) | `training.rs`: FSRS-6 com 5 épocas, lr 0,04, batch 512, recência `0,25 + 0,75·(i/(n−1))³`, só treina com ≥ 64 itens (abaixo: só S0), < 8 itens: padrão; `training_v6.rs`: L2 para os pesos iniciais com desvios `PARAMS_STDDEV`, peso 0,5; `parameter_initialization.rs`: S0 por nota com BCE + prior `|s − padrão|/16`, suavização de Laplace e `smooth_and_fill` (S0 monotônico); `dataset.rs`: filtro de outliers do primeiro intervalo |
| py-fsrs (obrigatória) | https://github.com/open-spaced-repetition/py-fsrs | W02, W12 | Referência / caminho externo | `optimizer.py`: Adam + cosine annealing, mini-batch 512, 5 épocas, guarda o melhor por época; exige ≥ 512 revisões para retenção ótima. Fica como otimizador fora do app (sessão do Claude → inbox `fsrs.params` do W12) |
| fsrs-browser (obrigatória) | https://github.com/open-spaced-repetition/fsrs-browser | W02 | **Rejeição no runtime** | WASM de 338 KB compilado com `WebAssembly.Memory({shared:true})` e wasm-bindgen-rayon: precisa de `crossOriginIsolated` (COOP/COEP) e de worker em arquivo separado. A página do Artifact não controla cabeçalhos e é HTML único (D-01) |
| awesome-fsrs + wiki (obrigatória) | https://github.com/open-spaced-repetition/awesome-fsrs | W02 | Pesquisa | Wiki "The Algorithm" (DSR, FSRS-6) e "The Metric" (log loss, AUC, RMSE(bins) com bins por intervalo/reps/lapses, imune a trapaça). Lista apps com prazo de prova (Etude, Pomki) e o helper com load balancing/easy days |
| srs-benchmark (obrigatória) | https://github.com/open-spaced-repetition/srs-benchmark | W02, W13 | Pesquisa / avaliação | Log loss: FSRS-7 recency 0,337 < FSRS-6 0,346 < FSRS-5 0,356 < FSRS-7 com pesos padrão 0,362. **Pesos por deck pioram** (FSRS-7 deck 0,349 vs por usuário 0,340): por idioma só com dados suficientes, senão global |
| fsrs4anki-helper (obrigatória, add-on de load balancing) | https://github.com/open-spaced-repetition/fsrs4anki-helper | W02 | Adaptação | `schedule/reschedule.py` (`load_balance`, `check_review_distribution` para easy days), `schedule_break.py` (férias: distribui cards de um intervalo para depois do bloqueio, custo `|dia − due|/intervalo`), `advance.py`/`postpone.py` (ordem por overdue relativo) |
| Anki `load_balancer.rs` e `fuzz.rs` (extra) | https://github.com/ankitects/anki/tree/main/rslib/src/scheduler/states | W02 | Adaptação (porte) | Peso do dia `(1/carga)^2,15 · (1/intervalo)^3`, dia vazio = 1, sem balanceamento acima de 90 dias, `EasyDay` Minimum/Reduced/Normal, faixas de fuzz 2,5–7 d 15 %, 7–20 d 10 %, > 20 d 5 % |
| Etude (extra) | https://github.com/Zibhelina/etude | W02 | Inspiração | `src/core/scheduler.ts` `capToDeadline`: nada depois de prova − margem; se passaria, cai na metade do tempo restante. Aqui virou "semana final" com balanceamento |
| Pomki (extra, só descrição) | https://pomki.app/en/ | W02 | Inspiração | Prova com data: novos espalhados para todos serem vistos antes; card que voltaria depois da prova volta antes. Otimiza com `@open-spaced-repetition/binding` (nativo, não serve ao Artifact) |
| Fórum do Anki: CMRR e gráfico carga × retenção (extra) | https://forums.ankiweb.net/t/about-minimum-recommended-retention-cmrr/54501 | W02 | Pesquisa (pendência) | A retenção mínima recomendada saiu do Anki em favor de um gráfico carga × retenção. Fica para depois do log |
| neuron (citado pelo GK) | não localizado | W02 | — | Busca no GitHub e na web não achou projeto de SRS com esse nome; registrado para não sumir |
| FSRS-Optimizer (extra do adendo) | https://github.com/open-spaced-repetition/fsrs-optimizer (BSD-3) | W02 | Adaptação | `fsrs_optimizer.py`: `train`, `evaluate`, `calibration_graph` e `find_optimal_retention` confirmam o desenho do nosso `optimize`/`evaluate` (hold-out e calibração por bins). `fsrs_simulator.py`: `simulate` com custo por nota, limite de novos por dia e probabilidades padrão das notas (primeira revisão 0,24/0,094/0,495/0,171; acerto 0,224/0,631/0,145 para Difícil/Bom/Fácil). O nosso `simulateLoad` segue a mesma ideia (Monte Carlo por card, novos do dia, erro volta no dia) e conta revisões em vez de segundos |
| simulador FSRS (extra do adendo) | `fsrs_simulator.py` acima; `workload_graph` | W02 | Inspiração | O gráfico carga × retenção do Anki vem daqui (`workload_graph`, retenções 0,70–0,99). Aqui virou a tabela 0,85/0,90/0,95 a 7 e 30 dias no painel de Calibração (D-33 mantém 0,90) |
| SSP-MMC-FSRS (extra do adendo) | https://github.com/open-spaced-repetition/SSP-MMC-FSRS (BSD-3) | W02 | Pesquisa (rejeitado no app por ora) | `src/ssp_mmc_fsrs/solver.py`: trata o agendamento como caminho mínimo estocástico (MDP) sobre uma grade de S (passo log até `s_mid`, linear depois) e D, com a hipótese de que acima de um S alvo o card está "aprendido para sempre". Resolve por iteração de valor em PyTorch, gerando política por usuário. Pesado demais para o HTML único e precisa de pesos estáveis; fica para quando houver pesos pessoais com > 400 revisões, e mesmo assim como política pré-calculada vinda de uma sessão externa (W12) |
| Exam Turtle (extra do adendo) | não localizado | W02 | — | A busca na web não achou um app com esse nome. Visto no lugar o Exam Scheduler do RemNote (https://help.remnote.com/en/articles/9102040-understanding-the-exam-scheduler, só documentação): sessões até a data da prova com tudo revisado antes dela; confirma a regra "nada vence depois de prova − 1" e a semana final |
## W12 · Bases extras do adendo do Meta (2026-12-03)

| Base | URL | O que foi visto | Uso |
|---|---|---|---|
| Armin (MCP de grafo de pré-requisitos) | não localizado por nome | A busca não achou um repositório "Armin". Estudado no lugar o `knowledge-graph-mcp` 0.1.0 (mesma proposta): `server.py` com `add_node`, `add_edge(relation_type="prerequisite")`, `query_graph(query_type="ready_to_learn")` e `get_learning_path` (ordem topológica das dependências) | Pesquisa: `getGraph` fica para quando o W09 tiver o grafo; o resumo do W12 expõe `gaps`, `domains`, `recentErrors` até lá |
| knowledge-graph-mcp 0.1.0 | https://pypi.org/project/knowledge-graph-mcp/ | ver acima | Inspiração arquitetural (consulta "pronto para aprender") |
| llm-tutor | não localizado por nome | Estudado no lugar o OpenTutor (`zijinz456/OpenTutor`, MIT): `routers/export.py` exporta sessão em CSV e baralho para Anki; o agente proativo (`engine_jobs_proactive.py`) só notifica quando `needs_review` e pelo menos 2 conceitos urgentes | Adaptação: exportação CSV; regra de "só avisar quando vale a pena" na tarefa semanal (não grava nada se não houver resumo recente) |
| OpenTutor | https://github.com/zijinz456/OpenTutor | ver acima | Inspiração |
| CardOverflow | https://github.com/CardOverflow/CardOverflow | O clone falhou (o GitHub pediu autenticação); não foi estudado no código. Registro só de pesquisa: sync com CouchDB/PouchDB | Rejeitado por ora (D-36: um usuário só, o `db` já sincroniza) |
| Mochi (formato de exportação) | https://mochi.cards/docs/import-and-export/mochi-format-reference/ | `.mochi` é um zip com `data.json` ou `data.edn` e mídias; topo `:version 2`, `:decks`, `:cards`; cada card leva `:reviews` com `:date`, `:due`, `:interval` e `:remembered?` | Adaptação: o export do app tem `format` + `v` no topo e o estado do FSRS dentro de cada card |
### W13 · bases estudadas no código (2026-12-03)
| Base | URL | O que foi lido | Uso |
|---|---|---|---|
| UniversalCEFR data directory | https://github.com/UniversalCEFR/universalcefr-data-directory | Schema JSON (`lang`, `format`, `category`, `cefr_level`, `license`) e as 26 bases; dados no Hugging Face (bloqueado nesta sessão) | Pesquisa + dados: porta de entrada; ReadMe++ e DEplain vieram daqui |
| ReadMe++ (extra) | https://github.com/tareknaous/readme | Planilhas por idioma (Sentence, Rating 1–6, Domain), splits | Dados: ajuste e teste do estimador em ar, en, fr, ru (CC BY-SA-NC, fora do repo) |
| DEplain-web (extra) | https://github.com/rstodden/DEPlain | `manual/open/plain-text/test.csv`: pares simples × originais com `simple_level`/`complex_level` | Dados: validação do alemão; mostrou que comprimento de palavra não separa níveis no alemão |
| OpenJLPT (extra) | https://github.com/evanclan/OpenJLPT | `data/json/grammar/n*.json` (exemplos por nível), `kanji/n*.json`, analisador por kanji | Reuso direto: lista de kanji por nível (7 KB, CC BY/CC BY-SA) + dados rotulados do japonês |
| jReadability (extra) | https://github.com/joshdavham/jreadability | Fórmula de Lee e Hasebe: frase média + % kango/wago/verbos/partículas (precisa de MeCab) | Adaptação: frase + nível dos kanji, sem dicionário |
| CEFR-J / olp-en-cefrj | https://github.com/openlanguageprofiles/olp-en-cefrj | CSVs de vocabulário (headword, pos, CEFR) e gramática (item, nível) | Inspiração: perfil lexical por nível; encaixe `rank` do estimador para a lista do W10 |
| cefrpy (extra) | https://github.com/Maximax67/cefrpy | `CEFRAnalyzer`: nível por palavra e POS (só inglês) | Pesquisa: confirma que nível de palavra exige lista por idioma |
| cefr-readability-classifier | https://github.com/happyadilh/cefr-readability-classifier | TF-IDF de caracteres + SVM; acurácia não reproduzida | Rejeição: modelo pesado e não verificável para o bundle |
| Roediger e Karpicke 2006; Rowland 2014; Adesope et al. 2017; Cepeda et al. 2006; Kornell e Bjork 2008; Swain 1985/2005 | — | Achados e tamanhos de efeito | Base do protocolo E01 (`docs/experiments/E01-…`), com nível de evidência declarado |
| Milton 2010; Milton e Alexiou 2009 | — | Tamanho de vocabulário (das 5.000 mais frequentes) por nível CEFR | Reuso direto: `vocabToLevel` |
## W10 · bases estudadas e referências extras (2026-12-03)

Estudadas no formato e no código, não só no README (D-07). Detalhe por idioma em [docs/data/matriz.md](docs/data/matriz.md); tamanho e cobertura de cada pacote em [docs/data/packs.md](docs/data/packs.md).

| Base | URL | Workstream | Uso | O que foi aprendido no código/formato |
|---|---|---|---|---|
| wordfreq 3.1.1 (extra) | https://github.com/rspeer/wordfreq | W10 | **Reuso direto** (dados) | `read_cBpack`: msgpack gzip, lista indexada por centibel (Zipf = (cB+900)/100). Combina Wikipedia, legendas (OPUS OpenSubtitles + SUBTLEX), notícias, livros, web, Twitter e Reddit descartando a fonte mais alta e a mais baixa de cada palavra. Cobre 24 dos 25 idiomas (falta tailandês). Projeto congelado em 2024 (dados até ~2021): bom para frequência geral, não para gíria nova. Dados CC BY-SA 4.0 |
| SUBTLEX (obrigatória) | https://osf.io/479um/wiki | W10, W13 | **Reuso indireto** | Já entra via wordfreq (legendas) para en, de, nl, zh e outros; as listas originais são "uso de pesquisa" sem licença aberta clara, por isso não são redistribuídas no pacote |
| hermitdave/FrequencyWords (extra) | https://github.com/hermitdave/FrequencyWords | W10 | **Reuso direto** (tailandês) | Contagens brutas de OpenSubtitles 2018 por idioma, "palavra contagem"; o pipeline converte para Zipf. Tokenização ruim em escritas sem espaço, mas é a única lista aberta de tailandês acessível. Dados CC BY-SA 4.0 |
| Universal Dependencies (obrigatória) | https://universaldependencies.org/ | W10, W03, W13 | **Reuso direto** | CoNLL-U: 10 colunas, linhas `1-2` são tokens multipalavra (pular), `# text =` traz a frase original. Fornece lema em contexto, UPOS (detecta nome próprio para tirar do teste) e frases reais. Licença varia por treebank: escolhemos CC BY-SA quando existe; it, ar, hu e pl só têm treebank grande NC (uso pessoal ok, registrado) |
| UniMorph (obrigatória) | https://unimorph.github.io/ | W10, W03, W05 | **Reuso direto** | TSV lema/forma/traços. Árabe e hebraico vêm vocalizados (é preciso tirar harakat/niqqud para casar com texto corrente). Alguns repositórios são só um índice de partes (fin → fin.1, fin.2). Sem zh, vi, th; servo-croata está em `hbs`. CC BY-SA 3.0 |
| Kaikki / Wiktextract (obrigatória) | https://kaikki.org/dictionary/, https://github.com/tatuylonen/wiktextract | W03, W10 | **Pesquisa** (próxima fatia) | JSONL por idioma com `word`, `pos`, `forms[]` (com `tags`), `senses[].glosses`, `sounds[].ipa`. É a melhor fonte de IPA, gênero e plural, mas o host está bloqueado nesta sessão; o pipeline aceitará o arquivo local. CC BY-SA 4.0 + GFDL |
| Tatoeba (obrigatória) | https://tatoeba.org/en/downloads | W10, W05 | **Pesquisa** (próxima fatia) | Frases curtas e traduzidas, ideais para cards; licença CC BY 2.0 FR por frase (algumas CC0), áudio com licença por gravação. Host bloqueado nesta sessão: por ora as frases exemplo vêm do UD |
| UniversalCEFR (obrigatória) | https://github.com/UniversalCEFR/universalcefr-data-directory | W13, W10 | **Pesquisa** | 505.807 textos rotulados A1–C2 em 13 idiomas (dos nossos: en, es, de, nl, cs, it, fr, ar, ru). Esquema JSON com `cefr_level`, `format`, `category`, `license`. Quase tudo NC; dados no Hugging Face (bloqueado aqui). Fica para o W13 calibrar textos |
| Common Voice (obrigatória) | https://github.com/common-voice/cv-dataset | W11, W10 | **Pesquisa** | Lido o JSON da versão 27.0 (2026-09-11): horas validadas por idioma (de 1.395 h, ja 373 h, ar 93 h, ko 3 h, nb 2 h). CC0. Uso futuro: vozes reais para ditado, fora do runtime |
| FLEURS (obrigatória) | https://huggingface.co/datasets/google/fleurs | W11, W10 | **Pesquisa** | 102 idiomas, ~12 h lidas por idioma das mesmas frases FLoRes (paralelo entre idiomas). CC BY 4.0 |
| OPUS (obrigatória) | https://opus.nlpl.eu/ | W10 | **Pesquisa** | Corpora paralelos; licença por corpus (OpenSubtitles sem licença explícita, Tatoeba CC BY, CCMatrix etc.). Já entra indiretamente via wordfreq/FrequencyWords |
| Leipzig Corpora Collection (obrigatória) | https://wortschatz.uni-leipzig.de/en/download | W10, W13 | **Pesquisa** | Frases embaralhadas por idioma/ano/gênero (news, web, wiki) com listas de frequência. Termos próprios da Universidade de Leipzig; host bloqueado aqui |
| Open Multilingual Wordnet (obrigatória) | https://github.com/omwn/omw-data | W03, W10 | **Pesquisa** | `index.toml` lido: licença por wordnet (CC BY, CC BY-SA, "wordnet", CeCILL-C, MIT). Não há de, ru, ko, tr, cs, hu, vi entre os nossos. Uso futuro: sinônimos e sentidos ligados entre idiomas |
| CEFR-J (obrigatória) | https://www.cefr-j.org/download.html | W13, W10 | **Pesquisa** | Só inglês (wordlist A1–B2 por POS). Para os outros idiomas não há equivalente aberto; o pacote usa faixas de frequência como proxy, sem afirmar nível |
| KELLY word lists (extra) | https://spraakbanken.gu.se/en/projects/kelly | W13, W10 | **Pesquisa** | Listas de ~9.000 palavras com nível CEFR para 9 idiomas (ar, zh, en, el, it, no, pl, ru, sv), derivadas de corpora web. Candidata a calibrar faixas → CEFR; licença a confirmar |
| X_Lex / Lognostics (Meara) (extra) | https://www.lognostics.co.uk/tools/ | W10 | **Inspiração pedagógica** | Teste sim/não por faixas de 1.000 lemas com pseudopalavras para corrigir chute. O pipeline passa a gerar as pseudopalavras por cadeia de Markov e as valida contra o vocabulário completo, em vez de pedir ao LLM |
| exquisite-corpus (extra) | https://github.com/LuminosoInsight/exquisite-corpus | W10 | **Inspiração arquitetural** | O pipeline que gera o wordfreq: baixar uma vez, processar fora, publicar um artefato pequeno. É o mesmo desenho do `scripts/data/` |



## W07 · bases estudadas no código e referências extras (2026-12-03)

| Base | O que li (código) | O que aproveitamos | Uso |
|---|---|---|---|
| image-occlusion-enhanced (glutanimate, BSD-2) | `ngen.py`: geradores `IoGenHideAllRevealOne` (ao) e `IoGenHideOneRevealAll` (oa); máscaras na última camada do SVG; descarte de retângulos com área ≤ 0,01 %; `updateNotes` edita no lugar, apaga e cria notas por ID de máscara | Os dois modos com os mesmos nomes; limiar de área (0,04 % aqui, dedo no celular); edição que preserva o card e o histórico dos grupos que continuam (`planCards`) | Adaptação |
| image-occlusion-in-browser (krmanik, MIT) | `normal.js`/`group.js`: para cada `rect`, gera SVG de pergunta (alvo colorido) e de resposta; ignora bbox zero; grupos viram uma nota só | Grupo de máscaras = 1 card; estados alvo/oculto calculados por função pura em vez de gerar SVG por card | Adaptação |
| Anki IO nativo (ankitects/anki, AGPL-3; só ideias) | `rslib/src/image_occlusion/imageocclusion.rs` (formato `rect:left=.23:top=.32…`, normalizado 0–1, `oi=1` = ocultar inativas), `ts/routes/image-occlusion/shapes/to-cloze.ts` (ordinais: preenche buracos, mantém existentes), `review.ts` (desenho em canvas sobre a imagem, proporção da imagem) | Máscaras como dado em coordenadas 0–1; ordinais como grupo; renderização por cima da imagem com a proporção dela | Inspiração (licença AGPL: nada copiado) |
| Spatial Lingo (oculus-samples, MIT) | `AssistantAI.cs`: substantivo com artigo de gênero, 3 adjetivos concordando e 2 verbos no infinitivo por objeto; descrição da cena em 3ª pessoa; frases de 4–6 palavras para levar o usuário a olhar ao redor; árvore de lições | Prompt do pacote de idioma (artigo obrigatório, frases curtas, instrução "toque no que…"); a descrição curta da cena virou a atividade Lembrar | Inspiração pedagógica |
| Segment Anything (Meta, Apache-2) | README e API de prompts (ponto/caixa → máscara); modelo ViT de centenas de MB | Fora do runtime (D-01). Útil só como ferramenta de autoria fora do app: gerar máscaras de uma foto numa sessão do Claude e gravar no `db` | Pesquisa |
| Influent (Three Flip Studios, jogo comercial) | Sem código; página da Steam e resenhas (Tofugu) | Explorar um ambiente tocando objetos para ouvir o nome e modo contra o relógio para achar o objeto falado → Explorar e Ouvir e tocar | Inspiração pedagógica |
| Word Atlas (designfuchen/word-atlas, código MIT, dados CC BY 4.0) | `src/store/session.ts`: revisões antes, novas em grupos de 5 ("conhecer 5, depois lembrar os 5 em outra ordem"); `gradeFor` (errou → Again; usou dica → Hard; lento → Hard) | Ordem das atividades (Explorar → Ouvir → Nomear) e regra de dica que rebaixa a nota; um desenho por palavra só quando o desenho é a pista | Inspiração (UX) |
| KMind Palace (suka233/kmind-palace, MPL-2.0) | `core/src/route.ts`: rota padrão = vizinho mais próximo a partir da porta + 2-opt; `stories.ts`: história de memória por locus, escrita ou gerada; recall parada a parada com nota 1–4 | Palácio da memória experimental: rota automática pelos objetos da cena, 1 palavra por locus, história curta, recall em ordem | Inspiração |
| Carpenter & Olson 2012 (JEP:LMC 38(1), "Are pictures good for learning new vocabulary in a foreign language? Only if you think they are not") | Artigo | Imagem dá sensação de domínio maior que a memória real; por isso todo card visual pede **produção** antes de virar e as atividades começam com recuperação, não reconhecimento | Pesquisa (regra de design) |
| Paivio (codificação dual) e Mayer (princípios multimídia: coerência, contiguidade, sinalização) | Literatura | Regra "sem a imagem o card fica mais fraco?"; nada de imagem decorativa (D-35); rótulo perto do objeto (contiguidade); destaque só no alvo (sinalização) | Pesquisa (regra de design) |
| TPR, Total Physical Response (Asher 1969) | Literatura | "Seguir instrução": a frase no idioma-alvo pede uma ação (tocar) e a compreensão é medida pela ação, sem tradução | Pesquisa (regra de design) |
| Método da palavra-chave (Atkinson & Raugh 1975) | Literatura | Mnemônico visual: palavra-chave em português parecida no som + imagem que liga as duas | Pesquisa (regra de design) |
| Neurako (produto fechado; indiehackers.com/post/turn-the-world-into-flashcards-why-we-built-neurako) | Sem código; texto dos autores | "Transformar o mundo em flashcards" a partir de fotos: no app, é a oclusão sobre fotos do próprio Caio (sem reconhecimento automático, D-01) | Inspiração (UX) |
| LangTrainer modo Images (raydac/langtrainer, Apache-2.0) — fatia 3 | `langtrainer-app/.../modules/images/ImagesModule.java`: etapas `STAGE_SIZE = 6`; `nextStageStart` repete 1–2 itens da etapa anterior (`repeatCount = 1 + random(min(2, n))`) e prende a última etapa no fim da lista; arrastar rótulos para as figuras, conferência só quando tudo está posto (`isSolved`), botão de ajuda mostra os rótulos | Pares figura ↔ palavra com a mesma lógica de etapas (`pairStages`); toque em vez de arrasto (celular), retorno por par e resposta só no 2º erro (D-35); figura recortada da própria cena (`objectSvg`) | Adaptação |

## W05 · bases estudadas no código e referências extras (2026-12-03)

| Base | Link · licença | Tipo | Uso | O que veio dela |
|---|---|---|---|---|
| raydac/langtrainer (obrigatória) | https://github.com/raydac/langtrainer · Apache-2.0 | Código (Java) | Adaptação | `BricksPhraseSupport`: pontuação final fixa, rótulos sem maiúscula para não entregar a 1ª palavra, blocos iguais intercambiáveis. `CrosswordModule.canPlace`: célula vazia ou letra igual, vizinhos perpendiculares limpos, cabeças livres; RTL espelhando colunas. `FlyLeitnerSession`: baldes de 7, caixas 0–2, erro volta à 0 → "Rajada". `TypingComparisonUtils`/`PhraseWordSupport`: dica com 1ª e última letra |
| Loopky (obrigatória) | https://github.com/jvsena42/loopky · ver LICENSE do repo | Código (Kotlin) | Adaptação | `AnswerMatcher`: estrito × tolerante, quase-acerto só por acento, parênteses não contam, CJK sem espaços, hífen deixa o espaço por conta de quem escreve, e a regra "a correção não escolhe a nota do SRS" |
| Klappa (obrigatória) | https://klappa.app · fechado | Site | Inspiração | Quatro modos sobre o mesmo baralho (flashcards, escolha, escrever, teste) e FSRS-6; não descreve rotação nem correção, então a rotação por evidência é [IDEIA ORIGINAL] |
| Anki `typeanswer.rs` (extra) | https://github.com/ankitects/anki · AGPL-3.0 | Código (Rust) | Inspiração | NFC, marcas combinantes, diff por caractere na resposta digitada → `charDiff` por grafema |
| h5p-crossword (extra) | https://github.com/otacke/h5p-crossword · MIT | Código (JS) | Adaptação | Colocação em grupos: palavra que não cabe vai para a rodada seguinte; várias tentativas, fica a melhor grade |
| Etude (adendo Meta) | https://github.com/Zibhelina/etude · AGPL-3.0 | Código (TS) | Inspiração arquitetural | Tipo de card = pasta com `type.json`, `prepare` (semente → vista + gabarito) e `grade` (score 0–1). "Hint instead of grade": resposta certa na forma errada não conta tentativa → `retry` na lacuna quando o aluno escreve a forma de dicionário. Import de `.apkg` via sqlite-wasm → base da D-16. Nenhum código copiado (AGPL) |
| Nutation (adendo Meta) | https://github.com/xiongdy54/Nutation · ver LICENSE | README | Inspiração | CardLint (princípio da informação mínima, vazamento de pista) → `leaks()`: card cuja resposta aparece de novo na frase não vira lacuna |
| MemoCard (adendo Meta) | https://github.com/kubk/memo-card · MIT | README | Prospecção | Existe (Telegram, FSRS, cards com respostas prontas); nada novo além do que Loopky/Klappa já dão |
| Tipos de nota do Anki e AnKing (adendo Meta) | https://docs.ankiweb.net/editing.html#adding-a-note-type · https://www.ankihub.net/anking-notetypes | Documentação | Inspiração | Basic, reversed, cloze, type-in, occlusion; AnKing acrescenta campos de dica revelados sob demanda → a escada de dicas (D-35) |
| WanaKana (extra) | https://github.com/WaniKani/WanaKana · MIT | Código (JS) | Rejeitada por ora | Romaji→kana no campo de digitação. O IME do sistema já resolve; dependência a mais no HTML único |
| Kang, McDermott & Roediger 2007, "Test format and corrective feedback" (extra) | https://doi.org/10.1080/09541440601056620 | Artigo | Pesquisa | Teste de resposta curta (recuperação) com feedback rende mais que múltipla escolha → a escada sobe de reconhecer para recuperar e produzir; escolha só no primeiro degrau |


## Contribuição do Amazon Ergo (ER), incorporada em 2026-12-03

Recebida depois das W01–W13. Situação, bloqueio e onde cada uma foi útil: [docs/INSIGHTS-CHECKLIST.md](docs/INSIGHTS-CHECKLIST.md), seção 2. Nada foi implementado nesta incorporação; o W16 estudou LibreLingo, VocabSieve, Level Up XP e LanguageTool no código (seção W16 abaixo).

| ID | Ideia | Destino |
|---|---|---|
| I-109 | LibreLingo: separar conteúdo (cursos, lições, exercícios) da plataforma | Já é o padrão do app (missões, cenas e pacotes como dados); estudar o repo é opcional |
| I-110 | duolingo-clone como referência de XP, corações e progresso | REJ (D-10, D-35) |
| I-111 | H5P + h5p-standalone para atividades prontas (Flashcards, Dialog Cards, Memory Game, Question Set) | REJ: vários arquivos e jQuery fora do HTML único (D-01); W05 já cobre os tipos |
| I-112 | Lute e LWT para leitura e vocabulário | JÁ (W03) |
| I-113 | Anki/Mnemosyne só como referência; usar biblioteca FSRS | JÁ (W02) |
| I-114 | Moodle Level Up XP como modelo de regras de pontos e níveis | Prospecção; baixa aplicabilidade (D-03) |
| I-115 | VocabSieve: cards a partir do conteúdo encontrado | JÁ parcial (Ler, Estúdio); estudar o repo é opcional |
| I-116 | LanguageTool para feedback gramatical na escrita | Fora do app (opção B de D-01) via caixa de entrada do W12; no app o recast do Claude |
| I-117 | Tatoeba, Kaikki/Wiktextract, Common Voice e OPUS como fontes de conteúdo | W10 (reforça I-61); bloqueados pela rede da nuvem ou por cadastro |
| I-118 | Importador do Tatoeba que valida idioma, tamanho e tradução/áudio | W10, depois de I-117 |
| I-119 | Gamificação própria (XP, níveis, sequência, missões, conquistas) | JÁ (W08), com sequência semanal (I-101) e sem conquistas por volume (D-35) |
| I-120 | Ranking opcional por temporadas | REJ (I-101, D-35) |
| I-121 | Modelo Course → Unit → Lesson → Exercise → Attempt | REJ: o app não é por lições; o log de eventos (D-04) faz o papel de Attempt/XpEvent |
| I-122 | Eventos alimentam a gamificação, com XP idempotente | JÁ (W01 ids idempotentes, W08 `xpLedger`) |
| I-123 | Cuidados de licença, marca, fork e manutenção | JÁ (marcas nas specs, D-38) |

| Base (ER) | URL | Uso previsto |
|---|---|---|
| LibreLingo | https://github.com/LibreLingo/LibreLingo | Inspiração (estudado no código no W16) |
| duolingo-clone | https://github.com/adrianhajdin/duolingo-clone | Rejeição |
| H5P / h5p-standalone | https://github.com/h5p/h5p-standalone | Rejeição (peso e formato) |
| Lute v2 / LWT | https://github.com/jzohrab/lute · https://github.com/HugoFara/lwt | Já estudados no W03 (Lute v3) |
| Mnemosyne | https://github.com/mnemosyne-proj/mnemosyne | Referência, sem uso |
| Moodle Level Up XP | https://github.com/FMCorz/moodle-block_xp | Rejeição após estudo no código (W16) |
| VocabSieve | https://github.com/FreeLanguageTools/vocabsieve | Inspiração (estudado no código no W16) |
| LanguageTool | https://github.com/languagetool-org/languagetool | Adaptação fora do app (W16, D-53) |
| OPUS | https://opus.nlpl.eu/ | Dados (host bloqueado na nuvem) |

## W16 · repositórios do Ergo e do LangTrainer estudados no código (2026-12-03)

Clonados e lidos nesta sessão (commit da `main` de cada um em 2026-12-03). Classificação como nas outras seções.

| Base | Licença | O que foi lido | Classificação | O que aproveitamos |
|---|---|---|---|---|
| LangTrainer `flygame/*`, `dialog/*` (https://github.com/raydac/langtrainer) | Apache-2.0 | `FlyGameModule` (relógio de 50 ms, voo de 20 s, `onMissedDeadline` mostra a resposta 5 s e reinicia a mesma palavra, tiro errado registra falha sem parar o voo), `DialogModule`, `DialogPhraseInputSupport` (`allowedTypoCount`: 0 até 4 letras, depois len/10 com teto 4), `InputEquivalenceSupport` (mapa de teclado e zona de dica pela próxima letra) | Adaptação | Voo e Diálogo da aba Jogos (I-31, D-51). A equivalência de teclado (digitar `a` para `ä`) já existia no `normalize` tolerante do W05 |
| LibreLingo (https://github.com/LibreLingo/LibreLingo) | AGPL-3.0 | `librelingo_yaml_loader` (curso → módulo → skill em YAML: `New words`, `Phrases`, `Alternative versions`, `Also accepted`, `Mini-dictionary`), `librelingo_json_export/challenge_types.py` (cada palavra/frase gera vários desafios por função; id opaco por item+tipo; `chips` com distratores escolhidos pela menor distância de edição às peças certas, `max(n−1, 2)` distratores), `utils.calculate_number_of_levels` (1 + palavras/7 + frases/5) | Inspiração (AGPL: nada copiado) | (1) "versões alternativas" de uma fala → `alts` no diálogo; (2) distratores por distância de edição nos Blocos: proposta registrada, não feita (mexe na UI dos Blocos); (3) a separação conteúdo × plataforma já é o padrão do app (missões, cenas, pacotes), confirma I-109 sem trabalho novo. Rejeitado: o modelo de níveis por lição (I-121) |
| VocabSieve (https://github.com/FreeLanguageTools/vocabsieve) | GPL-3.0 | `analyzer/BookAnalyzer.py` (classifica frases por número de palavras-alvo desconhecidas: 0T, 1T, 2T, ≥3T, em janelas de 80 frases, e simula quanto se aprende minerando as 1T), `tools.compute_word_score` e `getWordActionWeights` (palavra "conhecida" por pontos: visto 8, consultado 15, Anki maduro no contexto 30 / como alvo 70, jovem 20/40; limiar 100, e 25 para cognatos), importadores de destaques do Kindle e KOReader | Inspiração (GPL: nada copiado) | (1) a seleção do W04 (`mining/select.ts`) já prefere frases 1T (i+1); o histograma 0T/1T/2T/≥3T está em `words.ts` (`tBands`) e aparece no Estúdio e no Ler; (2) limiar menor para cognatos: relevante para o Caio (português, alemão e inglês) e para o EncounterLog (I-88): proposta registrada; (3) importar destaques do Kindle/KOReader: fora do Artifact (arquivo local), registrado |
| Moodle Level Up XP (https://github.com/FMCorz/moodle-block_xp) | GPL-3.0 | `algo_levels_info` (níveis por fórmula: base 120, coeficiente 1,3, métodos flat/linear/relativo), `course_world_collection_strategy::can_capture_event` (anti-trapaça: no máximo 10 ações em 60 s e a mesma ação ignorada por 180 s), `default_course_world_config` (ranking, vizinhos no ranking) | Rejeição, com checagem | O W08 já é mais estrito que o anti-trapaça do Level Up (a mesma chave (tipo, item) paga uma vez por dia, `xpLedger`). Níveis por soma de pontos e ranking premiam volume (D-03, D-35): rejeitados. Nada a portar (I-114) |
| LanguageTool (https://github.com/languagetool-org/languagetool) | LGPL-2.1 | `languagetool-core` (`Categories`: GRAMMAR, TYPOS, CASING, COMPOUNDING, CONFUSED_WORDS, PUNCTUATION, STYLE, TYPOGRAPHY…), módulo `de` (`AgreementRule` = `DE_AGREEMENT` em GRAMMAR, `CaseRule` = `DE_CASE` em CASING, ou seja, maiúscula e não caso gramatical; `grammar.xml` com ~1.080 regras; dicionários Morfologik binários), lista de módulos (31 idiomas; 14 batem com os do app) | Adaptação fora do app | Ponte em lote → caixa de entrada (I-116, D-53). Rodar na página: rejeitado (Java + dicionários, sem rede). O servidor público respondeu 403 pelo proxy da nuvem |

## W17 · fila de pesquisa sem dono (2026-12-03)

| Base | Licença | O que foi lido | Uso | O que mudou no app |
|---|---|---|---|---|
| Psittacus (https://github.com/aiman-al-masoud/psittacus) | GPL-3.0 | README, `palg/src` (gerador de lições: tradutor, dicionário do Wiktionary, síntese de voz) | Inspiração (GPL: nada copiado) | Nada novo: lição como arquivo compartilhável de frases com áudio e glosa por palavra, o que o Estúdio e a caixa de entrada já cobrem |
| Lector (https://github.com/heuwels/lector) | AGPL-3.0 | README, `anki-addon/lector/notetypes.py`, `src/lib/cefr.ts`, `src/app/practice/utils.ts` | Inspiração (AGPL: nada copiado) | (1) campos do note type (`Word`, `Sentence`, `Translation`, `Meaning`, `Text`) no importador do I-91; (2) `<bdi>` em volta do texto-alvo para frases em árabe e hebraico não embaralharem a pontuação: proposta para a thread visual; (3) nível CEFR por faixas de palavras conhecidas (500/1500/3000/5000/8000): mais fraco que o estimador do W13, não adotado |
| Xenolexia (https://github.com/hsnamr/xenolexia-objc) | AGPL-3.0 | README | Inspiração | Traduzir algumas palavras de um livro na língua materna (diglot weave): o oposto do método do app (input no idioma-alvo a ~98 %); registrado, não adotado |
| Lingotown (https://github.com/TobiObeck/lingotown) | sem licença | árvore do projeto Unity (só scripts de exemplo do TextMesh Pro) | — | Sem código próprio de aprendizado para estudar |
| Nihongo Quest, Phrasing, Murmur Falls, MiningCat | — | busca no GitHub | — | Nenhum repositório identificável com esses nomes (resultados homônimos sem relação) |

## W18 · itens postergados do checklist (2026-12-03)

| Base | Licença | O que foi lido | Uso | O que mudou no app |
|---|---|---|---|---|
| CardOverflow (https://github.com/dharmaturtle/CardOverflow; o link antigo `CardOverflow/CardOverflow` não existe, por isso o clone pedia login) | sem licença declarada | README, `CardOverflow.Pure.fsproj`, `Example.fs`, `Stack.fs`, `Projection.fs` | Referência (sem licença: nada copiado, I-123) | Confirma a D-15 e a D-04: o conteúdo (`Example`) é um fluxo de eventos com revisões numeradas, resumo da edição e `ParentId` para derivar de outro; o estado do usuário (`Stack`) é outro fluxo que aponta para uma revisão e só muda de revisão por evento explícito (`RevisionChanged`); idempotência por `CommandId`; snapshots compactam o fluxo. Proposta registrada, não adotada: quando um agente reescrever um card pela caixa (W12), guardar a revisão anterior e deixar o Caio escolher manter a antiga, como o `RevisionChanged`. O sync por CouchDB/PouchDB do registro antigo não aparece no código atual (Postgres + Equinox) |
| Open Multilingual Wordnet (https://github.com/omwn/omw-data) | licença de cada wordnet; todas permitem redistribuição | `wns/*/wn-data-*.tab` dos 25 idiomas (OMW 1.x e extraídos do Wiktionary), OpenWN-PT e Princeton | Reuso direto dos dados | Sentidos por lema com glosa PT na ficha (D-72); `docs/data/lex.md` tem a cobertura por idioma |
| CEFR-J Vocabulary Profile 1.5 + Octanove C1/C2 (https://github.com/openlanguageprofiles/olp-en-cefrj) | uso livre com citação; Octanove CC BY-SA 4.0 | os dois CSV | Reuso direto | Nível CEFR do inglês por lema (5.058 lemas) na ficha, ao lado do KELLY |
| UD (mesmos treebanks do pacote) | a de cada treebank | árvores de dependência | Reuso direto | Colocações por lema (D-72) |

## W20 · Corpus Engine: proposta do GPT sobre a `main` (2026-12-03)

O Caio trouxe uma análise do GPT que leu `docs/data/matriz.md`, `packs.md`, `extras.py`, `sources.py`, `pack.ts` e a spec do W10. Itens viraram I-124 a I-145; destino na spec [W20](docs/specs/W20-corpus-engine.md) e regra na D-78. Conferências desta thread:

| ID | Ideia | Destino | O que a checagem achou |
|---|---|---|---|
| I-124 | Corpus Engine separado dos pacotes: frase como entidade, Postgres + armazenamento de áudio | W20, D-78 | adotado; Postgres do magalu já é a fonte única (D-75) |
| I-125 | Abstrair fonte e licença por item; desacoplar `tx`/`realCardFront` do Tatoeba | W20 P0 | `SourceRef`, `cx`, registro `sources.json` |
| I-126 | Corrigir segmentação/lematização de ko, th, vi antes de importar mais | W20 P0, W10 | causa real: eojeol × morfema (ko), corte de 6 letras e pacote sem POS (th), sílaba × palavra e POS ausente (vi); corrigido com kiwipiepy, PyThaiNLP e underthesea |
| I-127 | Vários contextos por lema, não um | W20 | `lemmas[]` com índice GIN e busca por lema |
| I-128 | Dificuldade ≠ frequência: estrutura, chunks, velocidade, registro, dificuldade observada | W20, W13 | parcial: estimativa por tamanho, rank e desconhecidas; estruturas por regra no alemão |
| I-129 | FLEURS (CC BY 4.0, 102 idiomas, mesmas frases) | W20 fatia 1 | baixa da nuvem a ~70 MB/s; tradução PT humana pelo mesmo id (pt_br) |
| I-130 | Lingua Libre (voz de palavra) | W20 fatia 1 | dump parado desde 2022 (Help:Download_datasets); lido pela categoria do Commons |
| I-131 | CoVoST 2 | bloqueado | áudio é Common Voice: obtido pelo MDC, que proíbe re-hospedar |
| I-132 | FSI/DLI | W20 P2 | domínio público em geral, mas conferir cada edição e gravação |
| I-133 | Wikivoyage phrasebooks para os cenários | W20 P2, W06 | CC BY-SA 4.0 no texto |
| I-134 | DRAL (conversa es-en) | W20 P2 | licença a conferir no pacote |
| I-135 | Multilingual LibriSpeech | W20 P3 | CC BY 4.0, 8 idiomas |
| I-136 | VoxPopuli | W20 P3 | CC0, B2+ |
| I-137 | FLORES+ só para avaliação; separação física estudo/avaliação | W20, W13 | tabela separada + guarda de vazamento; FLEURS test já vai para avaliação |
| I-138 | OPUS por subcorpus licenciado | W20 P4 | sem resposta também do Mac (W10) |
| I-139 | Common Voice: CC0 não autoriza re-hospedar pelo MDC | D-78 | confirmado nos termos de 06/05/2026; o repositório do HF está vazio desde out/2025 |
| I-140 | IA como curadora: classificar, enriquecer, traduzir, sem apagar a distinção original/derivado/sintético | W20 | campo `kind` em tradução, gravação e proveniência |
| I-141 | Matriz mensurável dos 25 idiomas por fonte | W20 | `scripts/corpus/report.mjs` → `docs/data/corpus.md` |
| I-142 | Integração só conta quando o aluno aprende e há evidência | W20, D-78 | ditado grava `dictation` |
| I-143 | Busca pedagógica adaptativa pelo diretor | W20 → W09 | a API tem os filtros; o diretor ainda não chama |
| I-144 | Mesma frase, várias habilidades, nota por habilidade | W20 → W05 | ausente |
| I-145 | Metas progressivas (~20 mil frases/idioma, 40 % com áudio, ~10 GB) | W20 | processo; gatilho do bucket na D-78 |

## W08 fatia 5 · RPG do mentor-residencia (MR, 2026-12-03)

Fonte: o repo `caiooliveirac/mentor-residencia` do próprio Caio (`src/lib/rpg.ts`, `src/app/missoes/`, `src/lib/missions.ts`), lido em 63e80c7. Decisão D-81.

| ID | Ideia | Destino | O que a checagem achou |
|---|---|---|---|
| I-146 | MVP semanal com HP e registro de dano por tipo de evidência | W08 fatia 5 | implementado: fera da semana, dano = XP de maestria × multiplicadores |
| I-147 | Chefe rotativo por tema (banca), com fraqueza | W08 fatia 5 | implementado: 5 feras, uma por trilha, fraqueza ×1,5 gira por semana e idioma |
| I-148 | Build escolhida que amplifica um tipo de evidência | W08 fatia 5 | implementado: foco da semana ×1,35, travado até domingo |
| I-149 | Combos de sinergia semanais (variedade, ciclo do erro, transferência, calibração, chefe) | W08 fatia 5 | implementado sem XP: tríade, ciclo do erro, ouvido→boca, memória longa, chefe |
| I-150 | Equipamento em 5 slots × 3 graus com "próximo item" e requisito | W08 fatia 5 | implementado: um slot por trilha, grau por territórios, patrulha enferruja |
| I-151 | Álbum de cartas colecionáveis permanentes, com raridade | W08 fatia 5 | implementado como bestiário; as 18 conquistas já cobriam o resto |
| I-152 | Turma simulada: rivais fictícios calibrados ao seu ritmo | W08 fatia 5 | trocado pelo ritmo do próprio aluno (HP e "à frente/atrás do seu ritmo"); rivais inventados rejeitados (D-35) |
| I-153 | Base Lv por XP e Job Lv por skills/cartas | — | rejeitado: nível por pontos (I-114); o posto por territórios já existe |
| I-154 | Avatar customizável com equipamento visível | W08 | postergado: sem arte própria ainda (D-05) |
| I-155 | Calibração por confiança declarada (certeza/dúvida/chute) e "acerto firme" | W05/W08 | ausente: o app não pergunta confiança; seria campo novo opcional no evento |
| I-156 | Skills passivas com nível derivado dos atributos | W08 fatia 5 | absorvido pelo bônus do equipamento (uma camada a menos de número) |

## W08 fatia 6 · Cidade 2.5D e níveis do mentor-residencia (MR, 2026-12-03)

Fonte: `caiooliveirac/mentor-residencia` em fb5c43e (`src/components/HospitalHub.tsx`, `src/components/SkillTree.tsx`, `src/lib/rpg.ts`). Decisão D-84.

| ID | Ideia | Destino | O que a checagem achou |
|---|---|---|---|
| I-157 | Mapa isométrico 2.5D andável com alas que abrem as páginas | W08 fatia 6 | implementado: cidade do idioma em canvas, 6 prédios com pendências |
| I-158 | NPCs 2D com balão de fala | W08 fatia 6 | implementado como moradores que entregam desafios reais (missão, combo, sanguessuga, fera) |
| I-159 | Stats cumulativos 1–99 com regra de subida escrita | W08 fatia 6 | implementado: 6 stats por XP de maestria da trilha e por retenção |
| I-160 | Árvore de skills por classe com pré-requisitos e ultimate | W08 fatia 6 | implementado: 5 classes × 3 tiers, pré-requisitos de evidência |
| I-161 | Base Lv e Job Lv | W08 fatia 6 | implementado sobre XP de maestria (D-84 revê a rejeição I-153) |
| I-162 | Equipamento visível no boneco | W08 fatia 6 | implementado: fone, livro, pena e microfone aparecem com o grau 2 da trilha; aura pela Base Lv |
| I-163 | Campanha em 3D com boneco animado, cenário por idioma e moradores no idioma-alvo | W21 | implementado: fatia do alemão (D-85) |
| I-164 | Morador de missão abre o cenário do W06 dentro da cidade | W21 | implementado: Notaufnahme (consulta), Gründerzentrum (pitch), Wochenmarkt (mercado) |
| I-165 | Humanos do Quaternius com médica e mulheres em roupa civil | W21 | implementado: 6 humanos CC0 via Hugging Face (D-85, adendo 2); médica = terno recolorido como jaleco |
| I-172 | Render de qualidade: céu HDRI, texturas PBR, AO e bloom | W21 | implementado: Poly Haven CC0; pós-processamento só no modo alto de desktop |
| I-173 | Casas e objetos fotográficos no site (Objaverse CC-BY + Poly Haven CC0) | W21 | implementado: pacote HD em /world/hd (D-85, adendo 3) |
| I-174 | Pessoas realistas (escaneadas) no lugar dos humanos Quaternius | W21 | implementado no pacote HD: corpos MakeHuman CC0 e animações Quaternius CC0 (o Objaverse CC0/CC-BY não tinha rig com parado/andar/correr/aceno); Artifact fica no kit |
| I-166 | Interior da Notaufnahme para a missão consulta | W21 | aberto |
| I-167 | Cenário próprio para os idiomas do grupo A | W21 | aberto: um PR por idioma |
| I-168 | Fala do morador com a voz fixa do idioma em mp3 | W21 | aberto: depende de D-76/D-79 |
| I-169 | Moradores com rotina pela hora do dia | W21 | aberto |
| I-170 | Placas e cartazes com lemas i+1 do aluno | W21 | aberto |
| I-171 | Teste de desempenho num Android médio | W21 | aberto: meta 30 fps no modo leve |

## W22 · PWA do site (2026-12-04, issue #126)

Fonte: pedido do Caio na #126 e leitura do código atual (`static.mjs`, `events.ts`, `sync.ts`, `store.ts`, `index.html`, `manifest.webmanifest`). Decisão D-88. Spec: `docs/specs/W22-pwa.md`.

| ID | Ideia | Destino | O que a checagem achou |
|---|---|---|---|
| I-175 | SW à mão, versão = commit + hash do shell, meta `idiomas-build` conferido no `install` | W22 parte A | feito (#132, revisado #151): shell único pré-cacheado com conferência do meta |
| I-176 | Um cache por tipo com teto em MB e LRU por bytes (fontes 30, lang 60, áudio 60, mundo 150) | W22 parte A | feito (#132, revisado #151): LRU por bytes em IndexedDB validado com 72 MiB forçados no Chromium |
| I-177 | `206` montado do blob em cache e `Range` no `static.mjs` | W22 parte A | feito (#132, revisado #151): `206`/`416` no servidor e no SW; falta validar no Safari do iPhone |
| I-178 | Telas de abertura do iPhone (11 × claro/escuro) e atalhos Estudar/Campanha/Mundo | W22 parte B | feito (#136, revisado #151): 22 PNGs `< 1 MB` e 3 atalhos no manifest; falta conferir no iPhone real |
| I-179 | Lembrete por Web Push com VAPID e agendador lendo `sync_doc` | W22 camada 2 | adiado com gatilho (D-88). É o único caminho até o iPhone fechado |
| I-180 | Sessão do Cloudflare Access vencida no app instalado: código `login` no sync e escape `/?entrar` | W22 partes A e B | feito (#132, #136): o `SyncPanel` mostra "Sessão do site expirou: toque para entrar" |
| I-181 | Duas abas do site abertas: cada uma regrava `l-<lang>/days/<dia>` com a própria cópia a cada 15 s (tempo por habilidade), e a última apaga as revisões contadas pela outra. Visto no teste de navegador da W22 parte B; os cards e os eventos não são afetados | a definir (W19 ou W17) | aberto. Ideias: fundir o dia por máximo de cada campo ao gravar, ou ouvir o evento `storage` |

Achados no código que o PWA corrige: `manifest.webmanifest` sai com `immutable` por 1 ano e `octet-stream`; sem `dist/sw.js`, o fallback do `static.mjs` devolveria `index.html` como script; o `<link>` das fontes sem `crossorigin` gera resposta opaca (~7 MB de cota cada no Chrome); o estado do sync é gravado com 800 ms de atraso e pode perder a marca de "sujo" se o iOS matar o app.

| Referência | Uso |
|---|---|
| GoogleChrome/workbox (`workbox-range-requests`, `workbox-expiration`), MIT | desenho do 206 e do índice LRU no IndexedDB; sem a dependência |
| vite-pwa/vite-plugin-pwa (`registerType: 'prompt'`, ReloadPrompt), MIT | fluxo `waiting` → aviso → `SKIP_WAITING` → `controllerchange` |
| jakearchibald/svgomg, MIT | cache do shell nomeado pela versão, apagado no `activate` |
| elegantapp/pwa-asset-generator, MIT | tabela de tamanhos do `apple-touch-startup-image` com claro/escuro; não entra como dependência (Puppeteer) |
| web-push-libs/web-push, MIT | VAPID e `aes128gcm` para a camada 2 |

## Referências de arquitetura do W24 (mundo conectado; na branch era W22)

A seleção parte dos exemplos de código estudados na [pesquisa #124, §2.4](docs/pesquisa/issue-122-mundo-e-arte.md#24-referências-públicas-open-source-verificadas-o-que-aproveitar-de-cada-uma) e das medidas da [pesquisa #123](docs/pesquisa/issue-122-tecnica.md).

| Referência | Uso no W22 |
|---|---|
| marginsystems/the-lost-storm | Grafo de zonas e atlas em dados, bordas de cena que preservam a leitura da câmera em ângulo |
| orion3dgames/t5c | Superfície navegável independente da malha visual, delimitada por zona |
| NASA-AMMOS/3DTilesRendererJS | Cancelamento de downloads obsoletos e descarte explícito ao sair da zona |
| playcanvas/engine | Pipeline glTF com Meshopt para malhas e Basis/KTX2 para texturas no site |

## W24 · #381 — viagem contextual entre os dois idiomas

- Ao encenar a travessia, encontramos um ponto de mistura que não estava no grafo: o temporizador de 15 s de `App.tsx` contabilizava todo o tempo de Jogar/Campanha no caderno ativo, mesmo em visita francesa. D-107 acrescenta o contexto local `notebookClock` (sem trocar o idioma); mantém as atividades deliberadas do caderno e não atribui minutos estrangeiros. A evidência explícita já segue a língua da fala em D-91.
- Reaproveitamento das bases de streaming estudadas na #122: antecipar apenas bytes (`prefetchTo`) e desmontar a região antes do mount; o interlúdio de vagão é SVG/CSS para não pagar uma terceira cena/novas malhas. A estação está na planta e o atlas indica o caminho a pé, sem novo gatilho automático.
