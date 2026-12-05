# DECISIONS — decisões de arquitetura (ADRs curtos)

Arquivo vivo. Toda decisão relevante entra aqui com data, motivo e o que a reverteria. Decisões novas são acrescentadas no fim; não reescreva uma antiga, marque-a como "substituída por D-xx".

---

## D-01 · O app continua um Artifact do claude.ai (2026-12-03)
**Decisão.** Ficamos na opção A do GPT (Artifact puro). Nada de servidor próprio, API paga ou app separado por enquanto.
**Motivo.** Usa a assinatura do Caio sem chave, guarda dados no `db` privado, funciona no celular e no desktop, e já entrega leitura, escuta, cards, fala e Estúdio. O custo de migrar é alto e o ganho ainda não foi demonstrado.
**Consequências (limites que todo workstream respeita).**
- A página **não tem rede arbitrária**: nada de Whisper, FFmpeg, spaCy, Edge TTS ou download de dataset em runtime. Fala → `dictation`; voz → `tts` e voz do sistema; texto real → biblioteca no `db` alimentada por sessões do Claude e pelo navegador do app desktop.
- O LLM vem só de `sample` (texto/JSON). Geração de imagem bitmap não existe; ver D-05.
- Tudo vai num HTML único (`vite-plugin-singlefile`, limite 16 MB). Dependência nova precisa justificar o peso.
- Dados pessoais em `data/users/<uid>/l-<lang>/…`; nunca misturar idiomas.
**Gatilho para rever.** Um recurso de alto valor comprovado que exija rede ou processamento pesado (ex.: alinhamento palavra a palavra de áudio real). Nesse caso, primeiro a opção B (processar fora, numa sessão do Claude ou script local, e gravar o resultado no `db`).

## D-02 · O software é dono do estado; o LLM interpreta e narra (2026-12-03)
Vale para agenda, cenários, missões, gamificação e domínio. O Claude pode interpretar uma ação aberta, escrever falas, avaliar uma produção e sugerir, mas nunca altera estado sem passar por uma transição validada em código. Fonte: GP §10, GK, GM.

## D-03 · Métrica principal é competência por minuto (2026-12-03)
XP, moedas, sequência e minutos são métricas de motivação. Domínio e desbloqueios de competência dependem de evidência (eventos do W01, estimativas do W09). Recompensa narrativa pode reconhecer constância, mas não declarar domínio. Fonte: GP §3 e §16, GK (Retention Royale paga por retenção, não volume).

## D-04 · Eventos primeiro: um log único de aprendizagem (2026-12-03)
Toda modalidade grava eventos imutáveis num log por idioma (`l-<lang>/events/<yyyy-mm>` em lotes, ou documento por evento; W01 decide pelo custo do `db`). O log de revisões do FSRS é um tipo de evento. Estado derivado (cards, lexicon, mastery, campanha) pode ser reconstruído a partir dele. Gamificação, mastery e diretor só leem eventos; não acoplam a views.

## D-05 · Visual sem gerador de imagem: SVG, mídia do usuário e bases licenciadas (2026-12-03)
Cenas e mnemônicos visuais são **SVG gerado pelo Claude** (desenho simples, com IDs de regiões que viram hotspots) ou imagens que o Caio carrega. Image occlusion trabalha sobre qualquer imagem com máscaras em coordenadas normalizadas 0–1. Bitmaps gerados por IA ficam fora até haver capacidade no runtime.

## D-06 · "MCP" = ArtifactData + tarefas agendadas (2026-12-03)
Em vez de um servidor MCP, agentes externos (sessões do Claude, tarefas agendadas) leem e escrevem o `db` do Artifact com a ferramenta ArtifactData, seguindo um contrato documentado (W12). Já é assim na busca diária de textos reais.

## D-07 · Definição de pronto comum a todo workstream (2026-12-03)
Uma tarefa só termina quando:
1. `npm run build` passa e `npm run check` (typecheck + testes, criado no W01) passa.
2. Há testes automatizados para toda lógica pura nova (agenda, pontuação, máquina de estados, parsers).
3. Cada critério de aceitação da spec foi verificado e marcado, com evidência (saída de teste, captura de tela ou passo manual descrito).
4. Pelo menos **dois ciclos** de implementar → criticar contra as bases estudadas → refinar foram feitos e registrados na spec.
5. O workstream estudou de verdade as bases obrigatórias (código, não só README) e buscou **3–5 referências extras**, registrando tudo em FINDINGS.md com a coluna "Uso".
6. A feature funciona em pelo menos três idiomas de escritas diferentes (sugestão: de, ja, ar) ou explica por que não se aplica.
7. A UI está em português, conteúdo no idioma-alvo, glosas em PT até o A2 (CLAUDE.md).
8. O app foi publicado na URL do Artifact com as capacidades completas (CLAUDE.md + memória do projeto), e o PR foi mergeado.
9. A spec tem "Próxima ação" e "Pendências"; o `docs/program-state.json` foi atualizado.
Terminar uma tarefa não termina o workstream: o workstream só fecha quando todos os itens do roadmap dele estão concluídos ou rejeitados com motivo. Mudança de alto impacto (formato de dados, agendador) pede revisão independente por outra thread ou pelo Caio antes do merge.

## D-08 · Como as threads trabalham em paralelo (2026-12-03)
- Uma branch por thread (no ambiente cloud, a branch que a sessão recebe). Worktree local quando houver.
- Cada workstream mantém `docs/specs/Wnn-<nome>.md` com: escopo (entra / não entra), dados e caminhos no `db`, contratos, plano de testes, critérios de aceitação e checklist `- [ ]`. Se o contexto acabar, a próxima sessão retoma pelo primeiro item não marcado.
- **Propriedade de arquivos** (ROADMAP.md) evita conflito: cada thread só edita os arquivos dela; mudanças em arquivo compartilhado (`state.tsx`, `App.tsx`, `prompts.ts`, `package.json`) são pequenas, aditivas e entram por PR curto.
- FINDINGS.md e program-state.json são compartilhados: acrescente, não reescreva; faça `git pull` antes de editar.

## D-09 · Medicina fica fora deste repo (2026-12-03)
Ideias de residência (GO/ENARE) vão para `docs/residencia-ideias.md` como registro e não são implementadas aqui. O próprio GP recomenda não unificar os dois repositórios nem os bancos sem justificativa concreta.

## D-10 · Rejeições registradas (2026-12-03)
| Ideia | Motivo |
|---|---|
| Whisper + FFmpeg + spaCy no app (I-25) | Sem rede/CPU no Artifact (D-01). Alternativa: legendas, ditado do navegador, `Intl.Segmenter`, análise pelo Claude |
| Edge TTS (I-29) | Já temos `tts` do Artifact e voz do sistema |
| Mundo 3D, Phaser, RPG-JS como base | Peso no HTML único e custo alto; 2D ilustrado com SVG basta (o próprio GP diz que 3D não é obrigatório). Reavaliar se W06 provar necessidade |
| Clones de Duolingo como modelo de gamificação | Premiam volume; contrariam D-03 |
| Usar confiança de ASR como nota de pronúncia | Medida inválida (GP); W11 usa comparação de transcrição + autoavaliação |

## D-11 · Cenários: motor próprio mínimo, não inkjs nem XState (2026-12-03, W06)
**Decisão.** O motor de missões é código próprio em `src/lib/scenario/` (~300 linhas, sem dependência): missão como dados (`src/data/missions/*`), `step()` puro que valida a proposta do Claude e devolve próximo estado + recusas + eventos.
**Motivo.** inkjs resolve histórias *autoradas* (texto escrito à mão, escolhas fechadas); aqui o texto é gerado no idioma da sessão e a fala é aberta, então o runtime do ink (~150 KB) ficaria sem uso. XState v6 dá `transition()` puro e guardas, mas o nosso estado é pequeno e plano (fase, objetivos, slots, variáveis): uma máquina hierárquica adicionaria peso e um vocabulário que a missão não precisa. Pegamos as ideias: estado serializável e versionado (ink `StoryState.ToJson`), transição pura com "não tratado" explícito (XState `transition`/`isUnhandled`), enumeração de caminhos até finais (H5P `scoring.js`) e detecção de referências quebradas (Twine `parse-links.ts`).
**Regras do motor (D-02 aplicado).** O Claude só propõe objetivos cumpridos com **citação literal** da fala do aluno; o código confere a citação (normalização para qualquer escrita), a fase, os pré-requisitos e, quando a missão exige, que o nome/valor certo foi dito (`mustMention`). Slots ocultos só se revelam quando a condição em código vale. Variáveis têm passo e faixa limitados; relação ±1 por turno. Cada recusa fica no log da sessão.
**Gatilho para rever.** Se as missões passarem a precisar de estados paralelos ou hierárquicos (ex.: duas cenas simultâneas), reavaliar XState; se o Caio quiser escrever cenas à mão com escolhas fechadas, reavaliar ink.

## D-12 · Fala: medir o que o reconhecedor permite, sem simultaneidade (2026-12-03)
**Decisão.** O W11 mede fala comparando a transcrição do `dictation` com o alvo (Levenshtein, WER/CER, ordem, ritmo) e chama isso de "o que o reconhecedor entendeu", nunca de pronúncia. Shadowing simultâneo (falar com o áudio tocando) é treinado sem nota; a etapa medida é a repetição logo depois do áudio. Japonês, chinês e tailandês comparam por caractere. O modo conversa por voz exige um toque por turno. A gravação para se ouvir usa MediaRecorder só quando a moldura libera o microfone, e o áudio nunca sai da página.
**Motivo.** O contrato do runtime: o ditado entrega texto, não som nem confiança; `start()` só com gesto; `tts` rejeita `busy` enquanto o ditado escuta. Pronúncia exige modelo treinado com nota humana (speechocean762), que não cabe no Artifact (D-01). Fonte: GP (I-33), GM (I-32), literatura de shadowing (Hamada, Kadota).
**Gatilho para rever.** O runtime passar a entregar áudio ou confiança por palavra, ou permitir ditado e voz ao mesmo tempo; ou uma opção B (processar fora) com modelo de pronúncia aberto para os idiomas do Caio.

## D-13 · Agendador: FSRS-6 agora, FSRS-7 só com histórico completo (2026-12-03, W02)
**Decisão.** O app passa a usar FSRS-6 (21 pesos, porte próprio em `src/lib/fsrs.ts`, paridade testada contra o `ts-fsrs`). Cards antigos mantêm S, D, due, reps e lapses; ganham `v: 6` na primeira revisão. Elapsed passa a ser contado em dias de calendário locais com virada às 4 h, e o due de uma revisão é o início do dia.
**Motivo.** O FSRS-7 (padrão do ts-fsrs 6) precisa reconstruir a memória a partir do histórico completo de cada card, e o guia de migração do próprio ts-fsrs manda deixar no FSRS-6 os cards sem histórico. Nossos cards não têm histórico antes do W01. A migração FSRS-5 → 6 é quase exata: nos dois modelos S é o intervalo em que R = 90 %, então com retenção 0,9 o próximo intervalo não muda; muda só a forma da curva.
**Gatilho para rever.** Alguns meses de log completo do W01 (cards criados depois do log) e um ganho de log loss medido com os nossos dados (`evaluate` do W02).

## D-14 · Otimizador FSRS roda no app, em TypeScript (2026-12-03, W02)
**Decisão.** Porte enxuto do método do `fsrs-rs` (pré-treino de S0, Adam com L2 para os pesos padrão, limites, recência, só aceita se a perda melhora) em `src/lib/schedule/optimize.ts`, rodando no navegador com o log do W01. Pesos por idioma só com dados suficientes; antes disso um ajuste global com todos os idiomas. O caminho externo continua aberto: uma sessão do Claude pode rodar `py-fsrs` e mandar pesos pela inbox (`fsrs.params`, W12); vale o ajuste mais recente.
**Motivo.** `fsrs-browser` exige memória WASM compartilhada (`crossOriginIsolated`) e worker separado, que o Artifact não oferece; `@open-spaced-repetition/binding` é nativo. O volume de um aluno (milhares de revisões) cabe em segundos no navegador. Rodar fora dependeria de tarefa agendada e de exportar dados pessoais.
**Gatilho para rever.** Otimização lenta (> 10 s) ou pesos que não batem com os do `py-fsrs` nos mesmos dados.

## D-15 · Card e CardState separados nos tipos, juntos no db (2026-12-03, W02)
**Decisão.** `src/lib/fsrs.ts` define `CardContent` (o que se estuda) e `CardState` (memória e agenda); `Card = CardContent & CardState`. O agendador puro `nextState(state, nota, agora, opções)` só lê e devolve `CardState` (`stateOf` extrai os campos de `STATE_KEYS`). No `db` cada card continua num único documento `l-<lang>/cards/<id>`: não há migração de dados.
**Motivo.** O adendo do Meta pede o scheduler independente do conteúdo, o que os tipos já garantem. Partir o documento em dois dobraria as escritas a cada revisão e abriria a chance de conteúdo e estado ficarem dessincronizados entre aparelhos (D-36), sem ganho para um usuário só. O schema do ReviewLog (D-32) não muda.
**Gatilho para rever.** Cards compartilhados entre pessoas (conteúdo comum, estado por pessoa) ou um baralho grande o bastante para que ler só os estados pese.

## D-16 · Importar `.apkg` do Anki: não no app por ora (2026-12-03, W05)
**Decisão.** O app não lê `.apkg`. O caminho é fora do app: uma sessão do Claude (ou script local) abre o pacote com `sqlite3`/`zstd`, converte notas em cards (frente com **marca**, `pt`, `lemma`) e os entrega pela caixa de entrada do W12 como `needsReview` (D-35).
**Motivo.** Um `.apkg` é um zip com SQLite (`collection.anki2`, ou `collection.anki21b` comprimido com zstd no formato novo) e mídia. Ler no navegador exige SQLite em WASM (o Etude usa `@sqlite.org/sqlite-wasm`, ~1 MB de WASM, ~1,3 MB em base64 no HTML único), um descompressor zstd e unzip, para um uso raro. O Etude também mostra o custo real: notetypes com templates, add-ons e `{{type:}}` precisam de tradução caso a caso. Cards do Anki de outras pessoas ainda costumam ter vários fatos por card (proibido em D-35).
**Gatilho para rever.** O Caio ter um baralho próprio grande do Anki para migrar; nesse caso, primeiro o conversor fora do app, e só se for recorrente carregar o WASM sob demanda.

## D-17 · PDF fica fora do HTML único; EPUB entra sem dependência (2026-12-03, W04)
**Decisão.** O Estúdio importa EPUB com um leitor de ZIP próprio e o `DecompressionStream` do navegador (zero KB de dependência). PDF não: o `pdfjs-dist` 6.5 custa ~1,75 MB minificado (`pdf.min.mjs` 474 KB + `pdf.worker.min.mjs` 1,27 MB), quase 3,6× o app inteiro (670 KB), carregado a cada abertura, inclusive no celular.
**Alternativa.** PDF de texto: abrir, selecionar tudo e colar no Estúdio (vira texto puro, frase a frase). A dica aparece na tela inicial do Estúdio.
**Gatilho para rever.** Uso frequente de PDF pelo Caio, ou carregar o pdf.js sob demanda pela capacidade `assets` (um arquivo JS guardado no artifact, só baixado quando o usuário escolhe um PDF).
*Antes D-13b (número duplicado; renumerada em 2026-12-03, P4).*

## D-18 · Formatos de card: um tipo por pasta, o agendador só recebe a nota (2026-12-03, W05)
**Decisão.** Cada tipo de exercício mora em `src/lib/formats/types/<id>/index.ts` e declara `available`, `prepare(card, ctx, seed)` (vista + gabarito, determinístico pela semente, até 5 variações) e `grade` (correção pura). O FSRS não conhece o tipo: o aluno confirma a nota sugerida e só ela entra no `schedule()`. O formato é escolhido na hora pela evidência por formato (`card.fx`) numa escada reconhecer → distinguir → recuperar → compreender → produzir. Minijogos (pares, cruzadas, rajada, blocos) não reagendam: só somam evidência e eventos `drill`.
**Motivo.** É o "card engine programável" do Meta (I-85, I-90) e o modelo do Etude (type.json/prepare/grade), sem rodar código de terceiros: tipos são módulos TypeScript do próprio repo, testados. A nota nunca é decidida pela máquina (Loopky: "nothing here picks an SRS grade"); a sugestão nunca é "Fácil", porque acertar digitando não mede facilidade e "Fácil" infla o intervalo.
**Gatilho para rever.** O W13 mostrar que algum formato prevê pior a retenção (ex.: escolha múltipla dá falsa segurança); aí o formato perde peso na escada.
*Antes D-15b (número duplicado; renumerada em 2026-12-03, P4).*

*D-30 a D-36 vêm da contribuição do Meta (FINDINGS, I-80 a I-108). A faixa D-30+ foi reservada para não colidir com decisões que as threads W01–W13 acrescentam em paralelo.*

## D-30 · Não reiniciar o programa com T00–T14 (2026-12-03)
O Meta sugeriu 15 threads novas começando por uma auditoria isolada. As W01–W13 já rodam e cobrem os temas; a equivalência está em FINDINGS ("Contribuição do Meta"). Os temas só de residência (T05, T07) foram para `docs/residencia-ideias.md`.

## D-31 · Handoff obrigatório dentro da spec (2026-12-03)
Toda spec `docs/specs/Wnn-*.md` ganha uma seção **Handoff**, atualizada ao fim de cada sessão: arquivos alterados; testes rodados (comando + saída resumida); o que não foi feito; o que a próxima sessão precisa saber; **5 formas de a solução falhar**; **3 pontos fracos** e como mitigar; próximo passo exato. Marcar `[IDEIA ORIGINAL]` (com trade-off), `[INSPIRADO EM: nome + link + licença]` e `[MELHORIA]` (com evidência) no texto da spec. Não criar HANDOFF.md/STATE.md na raiz, para não haver conflito entre threads. Recomendação ao coordenador: tarefas de execução podem ir para modelo mais barato; revisão de DoD e conflitos entre threads, para o modelo mais forte.

## D-32 · Contratos de dados (2026-12-03)
Tipos compartilhados (`ReviewLog`, `LearningEvent`, `CardState`, item de caixa de entrada) ficam em `src/contracts/` (ou no arquivo onde o W01/W12 já os definiu, reexportados de lá). Mudar a semântica de um contrato, o significado de uma nota (Rating) ou o schema do ReviewLog exige uma entrada nova neste arquivo, marcada **BLOQUEADO POR DECISÃO** até revisão independente (outra thread ou o Caio). O ReviewLog é append-only: só se acrescentam campos opcionais.

## D-33 · Retenção padrão continua 0,90 (2026-12-03)
O Meta sugere 0,85 por padrão. Mantemos 0,90 até o W02 ter o simulador de carga e dados do log; a troca vira decisão com o trade-off medido ("0,90 custa +X % de revisões").

## D-34 · Quem dá a nota nos cenários (2026-12-03)
Conciliação entre o Meta (LLM nunca decide a nota) e o GP (LLM interpreta ação aberta). Regra: estado, transições, objetivos cumpridos e nota por dimensão são calculados em código a partir de critérios explícitos do cenário. O Claude pode interpretar a fala do aluno em uma intenção estruturada e apontar erros de língua (recast), e isso fica registrado com a versão do prompt avaliador, mas a nota final é uma função determinística dessas evidências. Nenhuma missão trava por erro: há feedback e caminho de volta.

## D-35 · Proibidos (2026-12-03)
Valem para todo workstream: pontos, medalhas ou ranking por completar lição; vidas/corações que punem erro; XP por clique, tempo de tela ou abrir o app; card com vários fatos (1 card = 1 palavra nova **ou** 1 estrutura); imagem decorativa; IA que mostra a resposta antes de o aluno tentar (dica só após 1 tentativa, resposta após 2 ou pedido explícito); mudar o schema do ReviewLog; quebra de sequência que apague progresso ou mostre mensagem punitiva. Conteúdo gerado por agente entra como `needsReview` (W12).

## D-36 · Sync e mídia (2026-12-03)
Rejeitado por ora: SQLite local, relógio de Lamport e servidor de sync. Motivo: um só usuário e o `db` do Artifact já persiste entre aparelhos. Adotado: ReviewLog com merge por união (eventos com ID idempotente, W01), exportação completa em 1 clique em JSON/CSV (W12) e mídia identificada por hash SHA-256 se algum workstream passar a guardar mídia. Rever se aparecer perda de dados entre aparelhos. A D-73 abre só o espelho no Postgres do magalu; não é um servidor de sync e a página continua sem rede.

## D-37 · Lista canônica de capacidades do Artifact (2026-12-03)
**Decisão.** Toda publicação do app passa exatamente:
`{"db": {}, "user": {}, "sample": {}, "tts": {}, "dictation": {}, "downloads": true, "mcp": {"servers": [{"server": "host:claude_browser", "tools": ["preview_start", "get_page_text"]}, {"server": "idiomas", "tools": ["idiomas_ping", "idiomas_sync"]}]}}`
**Motivo.** O parâmetro `capabilities` da ferramenta Artifact é uma declaração completa: o que não for repetido é revogado. Uma publicação com lista parcial tirou o `mcp` e desligou o “Ler direto de um link”. `downloads` entra para exportar arquivos (W01/W12); sem ela, o export cai para copiar o texto.
**Como aplicar.** Publique a partir da `main` atual com este objeto inteiro. O servidor `idiomas` (W19, D-75) é o conector personalizado do Caio; sem ele adicionado no claude.ai, a sincronização mostra o aviso no painel e o resto do app segue igual. Para adicionar ou remover uma capacidade, mude este item, a tabela do `README.md` e o `CLAUDE.md` no mesmo PR. Omitir `capabilities` num republish mantém o que está guardado, mas não corrige uma lista errada.

## D-38 · Dados linguísticos: um arquivo por idioma publicado ao lado do Artifact (2026-12-03, W10)
**Decisão.** Os pacotes de dados (frequência, lemas, frases exemplo, pseudopalavras) são gerados fora do app por `scripts/data/build_pack.py`, versionados em `src/data/lang/packs/<lang>.json` e publicados como arquivos extras do mesmo Artifact (`lang/<lang>.json`, campo `files` da publicação). A página busca só o idioma em uso, sob demanda, e cai no comportamento anterior (Claude) se o arquivo faltar.
**Alternativas descartadas.** (a) Embutir no HTML: 25 × ~600 KB = ~15 MB, perto do limite de 16 MB e pesando a abertura de todo idioma. (b) Gravar no `db`: é dado público igual para todos, ocuparia a cota pessoal e exigiria escrita via ArtifactData a cada atualização.
**Orçamento.** ≤ 1 MB por pacote (testado no vitest) e ≤ 20 MB somando os 25; o HTML principal não cresce. Hoje: ~0,6 MB por idioma (docs/data/packs.md).
**Republicação.** Arquivos extras de um Artifact persistem quando outra thread republica só a página; quem regerar um pacote publica de novo com `files: {"lang/<c>.json": "src/data/lang/packs/<c>.json"}`.
**Licenças.** Os pacotes derivam de dados CC BY-SA (wordfreq, UD, UniMorph) e, em it/ar/hu/pl, de treebanks CC BY-NC-SA: uso pessoal e não comercial; a tela que usa os dados mostra a atribuição. Se o app virar produto, trocar esses treebanks.
**Gatilho para rever.** Se o runtime do Artifact bloquear `fetch` de arquivos irmãos, embutir só o pacote do idioma em foco.

## D-41 · Nível de texto: modelo leve calibrado por idioma, com erro exposto (2026-12-03, W13)
**Decisão.** O nível de um texto vem de traços medidos no aparelho (frase, subordinação, palavra, diversidade, kanji) num ridge ajustado fora do app em textos rotulados (ReadMe++, DEplain, OpenJLPT) e embutido como coeficientes (`src/lib/cefr/calib.ts`, 4 KB). Idiomas sem rótulo usam a calibração conjunta dos alfabéticos marcada como "emprestada" (faixa ≥ ±1,2); th, zh e ko ficam sem estimativa local. A opinião do Claude entra como segundo avaliador, com peso maior onde o local é fraco (alemão).
**Motivo.** Cabe no HTML único e roda offline (D-01); validação em `docs/experiments/cefr-validacao.md`. Rejeitados: classificador TF-IDF/SVM (peso, não reproduzível), modelo neural no navegador (peso), só o Claude (sem medida de erro).
**Gatilho para rever.** Lista de frequência do W10 disponível (reajustar com o traço `rare`) ou acesso ao Hugging Face para as outras bases do UniversalCEFR.

## D-42 · Objetivo de missão por voz conta na trilha Falar (2026-12-03, W15)
**Decisão.** Na campanha (W08, `src/lib/game/tracks.ts`), um evento `roleplay_turn` com `modality: 'speak'`, `meta.w06 = 'objective'` e `meta.quote` não vazia conta como uma fala reconhecida na trilha Falar (`missionSpeak`). Turnos, revelações, fins de missão e objetivos cumpridos por texto não contam.
**Motivo.** A trilha só aceitava `meta.score ≥ 0,85`, que as missões não gravam (a nota delas é por objetivo, D-34): missões nunca avançavam Falar. O objetivo aceito já é evidência validada em código: o motor do W06 só aceita com citação literal da fala transcrita do aluno, na fase certa e com o que precisava ser dito (D-11). XP (W08) não muda.
**Contratos (D-32).** Nenhum schema muda: `roleplay_turn` e `toEventInput` ficam como estão; muda só a leitura que a trilha faz de eventos que já existem. Por isso não fica BLOQUEADO; a revisão independente pode reverter só esta leitura.
**Gatilho para rever.** Se o W11 passar a comparar a transcrição da missão com um alvo (score), trocar o critério para o score; se objetivos curtos demais inflarem a trilha, exigir citação com ≥ 4 palavras.

## D-43 · Revisão automática antes do merge em agendador, log e contratos (2026-12-03, P4)
**Decisão.** PR que toca `src/lib/fsrs.ts`, `src/lib/schedule/**`, `src/lib/events.ts`, `src/contracts/**` ou `src/lib/agentInbox.ts` só mergeia depois de (1) o workflow `check` passar e (2) a revisão automática do Codex ter comentado no PR **e** cada achado estar corrigido ou respondido no próprio PR com o motivo. Se a revisão não vier em 30 min, outra thread (ou o Caio) revisa no lugar e registra em `docs/reviews/`. Mudança de semântica de contrato continua exigindo entrada BLOQUEADO POR DECISÃO (D-32). Demais PRs: basta o `check` verde.
**Motivo.** #24, #27 e #62 (W01 e W02) mergearam em 9 s a 5 min, antes da revisão do Codex; os achados do #62 ficaram sem tratamento até a revisão P4 (`docs/reviews/2026-12-03-P4-W01-W02.md`). A D-07 já pedia revisão independente, mas sem regra prática ninguém esperava.
**Como aplicar.** Antes do merge, conferir com `gh api repos/caiooliveirac/idiomas/pulls/<n>/reviews` e `/comments`. Não vale empurrar commit vazio nem fechar e reabrir o PR para chamar a revisão.
**Gatilho para rever.** Se a espera travar o trabalho paralelo com frequência, trocar por revisão por outra thread em lote, uma vez por onda.

## D-44 · Lint com oxlint, só regras de correção; CI em cada PR (2026-12-03, P4)
**Decisão.** `npm run check` = `tsc` + `npm run lint` + `vitest`. O lint é o **oxlint** (`.oxlintrc.json`): categoria *correctness* como erro, mais `rules-of-hooks`; nada de estilo. Desligadas por ruído neste código: `exhaustive-deps` e as regras do React Compiler (`immutability`, `purity`, `refs`, `set-state-in-effect`, `preserve-manual-memoization`), porque o app muda estado global e chama `bump()` de propósito; `no-unused-vars`, `no-useless-escape` e `no-unused-expressions` (estilo). O workflow `.github/workflows/check.yml` roda `npm ci`, `npm run check`, `npm run build` e confere o HTML abaixo de 16 MB em cada PR e push na `main`.
**Motivo.** O DoD do Gemini pedia lint zerado e o repo não tinha lint nem CI. O ESLint com `typescript-eslint` não roda aqui: o parser exige `typescript < 6.1` e o repo usa o TypeScript 7 (compilador nativo, sem a API JS que o parser carrega). O oxlint lê TS/TSX sozinho, implementa as regras do ESLint, React e TypeScript com os mesmos nomes, não tem dependência e roda em menos de 1 s. O primeiro passe achou um hook dentro de ramo (`Studio.tsx`) e um `t * DAY * 0` num teste.
**Gatilho para rever.** `typescript-eslint` suportar o TS 7, ou uma regra que só exista no ESLint fazer falta.

*D-50 a D-53 vêm do W16 (P5 da auditoria). A faixa D-50+ foi usada para não colidir com D-45 a D-49 de threads em paralelo.*

## D-50 · Quatro famílias de jogo novas, com a regra de cada uma em código (2026-12-03, W16)
**Decisão.** Escape room, mercado com orçamento, negociação e entrevista entram como missões de dados (`src/data/missions/*`), no formato do W06. O que decide o jogo é sempre estado em código: código da porta por `mustMention`, orçamento e distância entre as partes como variáveis com passo limitado, revelações por `revealAfter` (D-02, D-34). O validador passa a tratar variável "ruim" (`bad`) no mínimo ao verificar se o sucesso é alcançável.
**Motivo.** I-45 (GP). O detetive já mostrava o padrão; as outras famílias eram texto no FINDINGS.
**Gatilho para rever.** Uso real mostrar que o Claude não propõe o gasto do mercado com consistência; aí o preço vira slot numérico e o gasto passa a ser calculado em código a partir das quantidades.

## D-51 · Voo e diálogo são minijogos, não formatos de card (2026-12-03, W16)
**Decisão.** "Voo" (LangTrainer FlyGame) e "Diálogo" (LangTrainer Dialog) ficam na aba Jogos e gravam só eventos `drill` (D-15). O Voo soma evidência por formato no card, no degrau "recuperar", como a Rajada. O diálogo não é item de card: registra `item = dlg:<id>:<linha>` e fica fora da escada. A tolerância a erro de digitação do diálogo é a do LangTrainer (0 até 4 letras, 1 a cada 10, teto 4), só ali; os Cards continuam com o `judge` do W05, mais estrito.
**Motivo.** I-31. Frase inteira digitada pede tolerância a erro de digitação; card de palavra não.
**Gatilho para rever.** O W13 mostrar que acerto no Voo não prevê retenção (tempo curto mede velocidade, não memória); aí o Voo sai da escada.

## D-52 · Lembretes do N-of-1 pelo calendário do aparelho (2026-12-03, W16)
**Decisão.** O E01 se oferece no Hoje (`labInvite`) e, depois do estudo, oferece um `.ics` com os testes de 1, 7 e 30 dias (UID estável, alarme às 9h). Nada de notificação do navegador nem servidor.
**Motivo.** I-16: o experimento não pode depender de o Caio lembrar. O Artifact não tem rede nem push (D-01); o calendário do aparelho já notifica. Alternativas descartadas: Notification API (pede permissão e só funciona com a página aberta), tarefa agendada que escreve na caixa de entrada (o app só lê a caixa quando abre, então não lembra ninguém).
**Gatilho para rever.** Se o Caio não abrir o arquivo ou perder testes mesmo assim: uma tarefa agendada do Claude que manda e-mail no dia do teste.

## D-53 · LanguageTool só por fora do app, em lote, pela caixa de entrada (2026-12-03, W16)
**Decisão.** O LanguageTool (I-116) não roda na página: precisa de servidor Java e dicionários morfológicos de centenas de MB, e a página não tem rede (D-01). Uma sessão fora do app (Mac do Caio com `docker run erikvl87/languagetool`, ou o servidor público com até 20 pedidos/min) checa as produções com `scripts/lt/check.ts`, e `src/lib/agents/languagetool.ts` transforma as correções em pedido `cards.add` da caixa de entrada (W12), que nasce para revisão. Cobre 14 dos 25 idiomas do app. No app, o feedback continua sendo o recast do Claude.
**Motivo.** O LanguageTool é um segundo avaliador baseado em regras, barato e reproduzível, bom para o alemão, onde o Claude é o único avaliador hoje. Servidor local evita mandar texto do Caio para fora.
**Gatilho para rever.** O app passar a guardar as produções inteiras (hoje só os erros do recast ficam em `gapEx`); aí o lote pode ler do banco em vez de um arquivo colado.

*D-60 e D-61 vêm do W17 (pendências do checklist). A faixa D-60+ foi escolhida para não colidir com as threads de gamificação e visual, que rodam em paralelo.*

## D-60 · Importar cards pela caixa de entrada, nunca direto (2026-12-03, W17)
**Decisão.** CSV/TSV, JSON e o "Notas em texto puro" do Anki entram pela aba Progresso → Exportar e importar, mas o importador (`src/lib/importCards.ts`) só escreve pedidos `cards.add` em `l-<lang>/inbox` do idioma atual. A caixa do W12 valida e os cards nascem `needsReview`. Linhas marcadas com outro idioma ficam de fora. O estado do FSRS de um backup não é restaurado: o card volta novo.
**Motivo.** Um caminho só de entrada de conteúdo, com as mesmas regras de escrita, glosa até o A2 e duplicatas (D-35), e nada de misturar idiomas. Restaurar estado de memória de outro programa daria intervalos que o modelo deste app não produziu e contaminaria o otimizador.
**Gatilho para rever.** Migração de um baralho grande do Anki com histórico (aí o caminho é o da D-16: conversor fora do app gravando `review.log`).

## D-61 · Benchmark de algoritmos só lê (2026-12-03, W17)
**Decisão.** "Comparar algoritmos" mostra FSRS-6, os pesos em uso, FSRS-5, SM-2 e a média de acertos nas revisões do idioma, sem trocar nada. Trocar pesos continua sendo só pelo otimizador do W02, com hold-out.
**Motivo.** Com poucas revisões a ordem é ruído; a comparação serve para ver se o FSRS ganha do piso nos dados do Caio, não para escolher agendador.
**Gatilho para rever.** Mais de 1.000 revisões em um idioma com o SM-2 ganhando do FSRS no log loss.

## D-62 · Conquistas, missões do dia e personagem só por evidência (2026-12-03, W08 fatia 4)
**Decisão.** A campanha ganha (1) conquistas por maestria derivadas do log e gravadas com a data da 1ª vez em `l-<lang>/game/trophies` (não se perdem); (2) até 3 missões do dia (1 em dia de plantão), sorteadas por (idioma, dia) a partir do estado da campanha e gravadas em `l-<lang>/game/quests-<dia>`; (3) ficha de personagem cujo posto e atributos são territórios conquistados, nunca XP; (4) mapa de territórios em colmeia; (5) chefe das sanguessugas, permanente, domado só por acerto de 1ª tentativa ≥ 7 dias depois do último erro.
**Motivo.** O pedido era aprofundar a gamificação (RPG, quests, bosses, conquistas) sem cair em D-35. Por isso: missão **não paga nada à parte** (a evidência que a cumpre já rende o XP normal), conquista nenhuma conta lição, minutos ou dias abertos, e o nível do personagem não sobe por pontos (I-114 rejeitado continua rejeitado). Nenhum schema muda (D-32): tudo lê eventos e cards existentes.

## D-70 · Ciclos de crítica e repositórios viram teste (2026-12-03, W18)
**Decisão.** `src/lib/specs.test.ts` roda no `npm run check` e exige de cada `docs/specs/Wnn-*.md` ao menos 2 ciclos de crítica (`### Ciclo N` ou `**Ciclo N`) e 3 repositórios distintos em marcas `[INSPIRADO EM: …]`, ou uma linha `Repos extras:` dizendo por que não havia 3 relevantes. As specs fechadas antes da regra ficam numa lista congelada que só encolhe: o teste falha se uma delas passa a cumprir a regra e o nome continua na lista.
**Motivo.** I-75 (Grok) era só recomendação, e as specs antigas tinham ciclos curtos ou nenhum. Uma regra que o CI verifica não depende de memória da próxima thread; reescrever ciclos antigos que não aconteceram seria inventar histórico.
**Gatilho para rever.** Spec de tarefa pequena demais para 3 repositórios: usar a linha `Repos extras:` com o motivo, não afrouxar o teste.

## D-71 · PDF de texto entra no Estúdio com leitor próprio (2026-12-03, W18; revê a D-17)
**Decisão.** O Estúdio abre PDF com `src/lib/mining/pdf.ts` (~11 KB no bundle, zero dependência): objetos e object streams, filtros Flate/ASCII85/ASCIIHex pelo `DecompressionStream` nativo, CMap ToUnicode para fontes CID e WinAnsi para fontes simples, operadores Tj/TJ/'/". O texto sai em blocos de ~1.500 palavras, tratados como os capítulos do EPUB (cobertura antes de abrir). Sem cabeçalho e rodapé corridos. PDF cifrado, escaneado ou com fonte sem mapa de caracteres é recusado com a dica de colar o texto.
**Motivo.** A D-17 recusou o pdf.js (~1,75 MB). A variante compatível com o HTML único é ler só o texto, que é o que o Estúdio usa. Testado em PDFs do Chrome, do LibreOffice e do ReportLab.
**Gatilho para rever.** PDFs de duas colunas ou com fontes Type3 frequentes no uso do Caio: aí ordenar por posição ou carregar o pdf.js sob demanda pela capacidade `assets`.

## D-72 · Sentidos, colocações e registro num arquivo à parte por idioma (2026-12-03, W18)
**Decisão.** `scripts/data/build_lex.py` gera `src/data/lang/lex/<c>.json`, publicado como `lang/<c>.lex.json`: até 3 sentidos por lema do Open Multilingual Wordnet com glosa em português (OpenWN-PT + Wiktionary PT; inglês só quando o sentido não tem PT ou é o dominante), até 4 colocações do UD (adjetivo + substantivo, verbo + objeto, verbo + preposição + substantivo, com contagem ≥ 2 e logDice), registro das tags do Kaikki (só quando todos os sentidos têm a mesma marca) e, no inglês, o nível do CEFR-J. A ficha da palavra baixa o arquivo na primeira vez que abre. Teto de 400 KB por idioma.
**Motivo.** I-21 pedia sentido, registro e colocação estruturados. Os pacotes já estão perto de 1 MiB (de 910 KB, el 947 KB) e são regerados no Mac; um arquivo indexado pelo lema, não pela posição, não colide com essa regeração nem estoura o teto. Glosa PT segue a regra da UI (glosas em português até o A2).
**Gatilho para rever.** Sentidos errados frequentes no uso (o Wiktionary liga sentidos com ruído): trocar a ordem por frequência de sentido de um corpus anotado, ou deixar o Claude reordenar sob demanda.

## D-73 · Ponte entre o Artifact e o Postgres do magalu (2026-12-03; revê a D-36 só neste espelho)
**Decisão.** O `db` do Artifact continua a autoridade do FSRS, e a página continua sem rede (D-01). Um mensageiro fora da página (`scripts/bridge/apply.ts`) lê um snapshot — o JSON de "Baixar tudo" ou um `BridgeSnap` v1 — funde com o Postgres `idiomas` no magalu e grava os dois lados. O merge é puro e idempotente (`src/lib/bridge.ts`): quem tem mais `reps` leva o agendamento e o empate fica com o Artifact; evento une por id; áudio une por hash; `gone` é lápide e impede o card de voltar. A volta ao Artifact é só `cards.add` na caixa, para card cujo id o Artifact ainda não tem (D-60). Estado de FSRS não volta pela caixa: não há `cards.update`, e esta decisão não mexe em `agentInbox.ts` (D-43). A migration `db/migrations/001_bridge.sql` é manual; o auto-promote não a roda. A página estática sobe em idiomas.mnrs.com.br (D-74). A ponte não tem rota HTTP, e um timer no magalu não alcança o claude.ai. "Sempre" quer dizer que cada corrida do mensageiro converge, e o Artifact aplica a caixa na próxima abertura.
**Motivo.** A D-36 recusou um servidor de sync porque um usuário e o db do Artifact já sincronizam aparelhos. O que o Artifact não faz (cache de áudio, registro de geração, teto de gasto) precisa de um Postgres, e os dois bancos têm de contar a mesma história de cards e eventos, sem um segundo agendador.
**Gatilho para rever.** Revisão perdida entre uma exportação e a corrida seguinte, ou necessidade de devolver estado de FSRS ao Artifact. Nesse caso o caminho é um tipo novo de caixa, com a revisão da D-43.

## D-74 · A página também abre em idiomas.mnrs.com.br (2026-12-03)
**Decisão.** `server/static.mjs` serve o build do Vite em `127.0.0.1:3160`. O nginx e o DNS `idiomas.mnrs.com.br` (A proxied, o mesmo destino dos outros apps) apontam para lá. Fora do Artifact o app usa localStorage. `/lang/<c>.json` e `/lang/<c>.lex.json` saem dos arquivos do repositório. Não há rota da ponte: a web não escreve no Postgres. O `labctl` promove a `main`; commit que mexe em `db/migrations` fica de fora do auto-promote. Os mp3 já gerados entram por D-76; o servidor continua sem chamada à ElevenLabs.
**Motivo.** O nome público precisava existir, e a página já abre sem o `db` do Artifact. A ponte continua um mensageiro porque o claude.ai não é alcançável pelo servidor.
**Gatilho para rever.** A página no magalu passar a gravar no Postgres. Aí a rota nasce com autenticação, não aberta na internet.

## D-75 · Uma fonte de progresso para o Artifact e o site (2026-12-03, W19; aprovada pelo Caio, revê D-01 e D-36)
**Decisão.** O Postgres do magalu passa a ser a autoridade de cards, revisões, eventos e perfil. O site grava nele por `/api` com login; o Artifact grava pelo `/mcp` do mesmo servidor, como conector personalizado chamado pela capacidade `mcp`. O `db` do Artifact e o `localStorage` do site viram cache com fila de eventos idempotentes. O agendamento é recalculado do log no servidor. Toda a voz do ElevenLabs sai do servidor, com um `voice_id` fixo por idioma em `src/lib/voices.ts`. Até o Caio escolher o login, `/api/sync` e `/mcp/<token>` exigem o `IDIOMAS_TOKEN` do `.env` do servidor; o token vai no caminho do `/mcp` porque o conector personalizado não manda cabeçalho. A fusão é por tipo de documento (card por revisões, dia por contador, eventos por união, resto pelo mais recente), não um recálculo do FSRS no servidor. **Login (2026-12-03, escolha do Caio).** O site inteiro fica atrás do Cloudflare Access (app "Idiomas", só o e-mail do Caio, sessão de 30 dias). Desde 2026-12-04 a entrada é só pelo Google (provedor "Google" do Access, cliente OAuth no projeto `idiomas-login` do Google Cloud, em modo de teste com o Caio como único usuário) e o Access redireciona direto para ele. `/mcp` e `/health` ficam num segundo app de bypass ("Idiomas conector (sem login)"), porque o conector do claude.ai não passa por tela de login; o `/mcp/<token>` continua exigindo o token. O token do `/api/sync` também continua: o Access é a porta, o token é a segunda camada.
**Motivo.** O site passou a ser uma segunda porta de estudo (D-74), e cada porta guarda o progresso num lugar. A ponte D-73 só converge quando alguém roda e não vê o `localStorage`.
**Gatilho para rever.** Conector personalizado não funcionar dentro do Artifact (aí o Artifact segue autoridade e o site lê pela ponte), ou o Caio preferir só uma das portas.

## D-76 · Áudio gerado uma vez, servido como arquivo (2026-12-03)
**Decisão.** Frase sem gravação licenciada (Tatoeba) ganha um mp3 gerado uma vez, fora da página, e o arquivo entra no git. O teste de ouvido em alemão está em `audio/de/` e abre em `https://idiomas.mnrs.com.br/audio/de/`. `server/static.mjs` só entrega `/audio/<idioma>/…` com sufixo `.mp3`, `.html` ou `.json`; o resto desse prefixo responde 404. O modelo deste lote é `eleven_v4`. A narração é Alexander Stein (`Seca2SXp7hIZ3wdrjhWc`); a segunda voz é Leonie (`uvysWDLbKpA4XvpD3GI6`). Quem gera é `scripts/audio/generate.mjs`, no Mac, com o MCP OAuth já autorizado. Não há chave no repositório nem no HTML. A página e o Artifact não chamam a ElevenLabs. Isto não fecha a W19: `voices.ts`, a chave no servidor e o cache em `bridge_audio` continuam no checklist. Este lote é o arquivo que evita pagar a mesma frase de novo. Scribe não vira nota de pronúncia (D-12). Um agente da ElevenLabs não guarda o estado da missão (D-02). A prática e o teto da conta estão em `docs/audio-elevenlabs.md`.
**Motivo.** O link da geração expira, e gerar de novo a cada toque estoura uma conta paga por uso (não é o plano Creator). O arquivo no site é o cache. O ouvido julga a voz alemã em cima de um mp3 público, não de um link que some.
**Gatilho para rever.** O Caio rejeitar o som do `eleven_v4` (aí um arquivo novo com `eleven_multilingual_v2`, sem apagar o antigo), a conta passar do teto, o Tatoeba licenciado cobrir a mesma frase, ou a W19 passar a gerar no servidor. Os arquivos deste lote ficam.

## D-77 · Gravação humana entra quando a licença deixa republicar o arquivo (2026-12-03)
**Decisão.** Frase do pacote que tem gravação no Tatoeba com licença de republicação ganha o mp3 original em `audio/<idioma>/human/<id>.mp3` e uma linha em `audio/<idioma>/human.json` (autor, licença, id do áudio, sha256). A página toca esse arquivo em Ouvir ("Vozes humanas") e na ficha da palavra, e mostra o autor e a licença. O texto da frase continua CC BY 2.0 FR. A gravação é outra licença, por autor. Entram CC0, CC BY, CC BY-SA, CC BY-NC e as variantes ND (3.0 e 4.0). ND entra porque o arquivo publicado é o original, sem corte nem recompressão, e o site não vende o áudio. Licença vazia, "licensing issue" e qualquer outra ficam de fora: no Tatoeba, vazio quer dizer sem uso fora do site. O primeiro lote é o alemão, só as frases que já estão no `tx` do pacote. Quem repete o lote é `scripts/data/human_audio.py`. Isto não mexe no lote da ElevenLabs (D-76) nem fecha a W19. Common Voice, Lingua Libre e FLEURS ficam descritos em `docs/audio-humano.md` e não entram neste lote.
**Motivo.** O Caio pediu áudio de falante, com a licença, em vez de só voz gerada. O pacote de alemão já tinha as frases e a tradução. O export `sentences_with_audio.csv` traz a licença de cada gravação.
**Gatilho para rever.** O Caio abrir conta no Common Voice (CC0) ou pedir a pronúncia de palavra da Lingua Libre. Aí soma o idioma, com a mesma regra: arquivo original, crédito na tela, licença vazia de fora.

## D-78 · Corpus Engine: frase como entidade, fonte e licença por item, áudio fora do git (2026-12-03, W20)
**Decisão.** Além dos pacotes lexicais (D-38, que continuam compactos), o app ganha um corpus de frases e gravações no Postgres do magalu (tabelas `corpus_*`, migration 003, manual). Cada frase tem id estável pelo texto normalizado; tradução, gravação e proveniência são linhas próprias com licença, autor e `kind` (original, derived, synthetic). As fontes ficam num registro único, `src/lib/corpus/sources.json`, com `redistribute` e `role`. O áudio mora em `IDIOMAS_MEDIA_DIR` no servidor, pela chave `corpus/<lang>/<fonte>/<aa>/<sha256>.<ext>`, que um bucket herda sem mudar o banco. Nunca no git (diferente da D-76/D-77, que são lotes pequenos). Avaliação fica em `corpus_eval_sentence`, que a API de estudo não lê; texto que está na avaliação sai do estudo. A API (`/api/corpus/*`, `/media/corpus/*`) só lê e não pede token: serve conteúdo aberto e nenhum dado do aluno. A primeira fatia é FLEURS (frase + voz + tradução PT humana) e Lingua Libre (voz da palavra), no alemão. Common Voice e o áudio do CoVoST 2 ficam `redistribute: false`: os termos do Mozilla Data Collective proíbem hospedar o dataset fora da plataforma, mesmo CC0. Uma fonte só conta como integrada quando uma tela ensina com ela e grava evento (W01).
**Motivo.** Uma frase por lema e o `tx` amarrado ao Tatoeba não deixam o diretor escolher contexto, estrutura, voz e dificuldade; e coreano/tailandês/vietnamita ficavam quase sem frase por segmentação, não por falta de dado (corrigido em `scripts/data/seg.py`).
**Gatilho para rever.** Mídia passar de ~10 GB no disco do magalu (ir para bucket), o Artifact precisar do corpus (rota pelo `/mcp`), ou o Caio querer o app como produto (rever fontes NC e a API aberta).

## D-79 · Uma voz fixa por idioma, escolhida ouvindo a prévia (2026-12-03, W19)
**Decisão.** `src/data/voices.json` guarda, para cada um dos 25 idiomas, três a quatro vozes nativas do catálogo da ElevenLabs (nome, gênero, descrição curta, `voice_id` e o link da prévia pública). A lista saiu de `creative_list_voices`, que não gasta crédito. Em Progresso, o painel "Voz do <idioma>" toca a prévia e marca a narração e uma segunda voz opcional. A escolha fica em `l-<lang>/voice` (`{narr, second?, t}`) e sincroniza pela fonte única (D-75). O alemão já vem escolhido pela D-76 (Alexander Stein na narração, Leonie como segunda voz). Quem gera mp3 (D-76, `scripts/audio/generate.mjs`) usa a voz escolhida do idioma no manifesto, e um agente de conversa usa a mesma voz. A prévia não toca dentro do Artifact, porque a página não alcança áudio de fora; no site toca.
**Motivo.** O Caio pediu voz "bem reconhecível". Isso pede a mesma voz em card, leitura e conversa de um idioma. Ouvir a prévia custa zero, e gerar três frases de teste por idioma custaria crédito a cada troca.
**Gatilho para rever.** A conta pay as you go tem `voice_limit` 3: uma voz da biblioteca precisa entrar na conta para gerar. Se o Caio estudar mais de dois idiomas com voz gerada ao mesmo tempo, ou trocar menos é impossível, aí vale um plano com mais vagas ou uma voz multilíngue única para os idiomas de baixa prioridade.

## D-80 · Voz ao vivo: Forvo e Wikimedia, sem copiar o arquivo (2026-12-03)
**Decisão.** A ficha da palavra, no site, ganha "Outras vozes". `GET /api/speak?lang=&w=` pergunta dois provedores e devolve o link. O mp3 não entra no git nem em `IDIOMAS_MEDIA_DIR`. Forvo: a chave `FORVO_KEY` fica no `.env` do servidor; o link que a API devolve vale cerca de 2 h e o termo deles proíbe cache. Wikimedia: arquivo convencional do Wiktionary (`De-Hund.ogg`) e a categoria Lingua Libre no Commons; a licença é a do arquivo, e só entra CC BY, CC BY-SA, CC0, domínio público ou GFDL. A página só toca `apifree.forvo.com`, `apicommercial.forvo.com`, `audio.forvo.com` e `upload.wikimedia.org`. Há um teto de 40 buscas por minuto. Sem a chave, o Forvo diz "sem chave no servidor" e o Wikimedia segue.
**Motivo.** O Caio quer pronúncia de falante no app fechado pelo Cloudflare Access. Copiar o Forvo para o servidor continua fora do termo, com ou sem login. Tocar o link deles é o uso que a API descreve.
**Gatilho para rever.** O Forvo passar a bloquear o link fora do site deles (aí um repasse sem gravar em disco, ainda sem cache), ou a chave existir e o som não tocar.

## D-81 · Camada RPG do mentor-residencia, só sobre o XP de evidência (2026-12-03, W08 fatia 5)
**Decisão.** A Campanha ganha, vindo do RPG clínico do repo `mentor-residencia` do Caio (`src/lib/rpg.ts` de lá): (1) **fera da semana** com HP e registro de dano, uma fera por trilha com fraqueza que gira por (semana, idioma); o dano é o XP de maestria da semana (já só de evidência) vezes fraqueza ×1,5, foco ×1,35 e equipamento +10/+20 %, e cada combo fechado tira 10 % do HP; (2) **HP = o seu ritmo**, a média de XP das 4 semanas fechadas, piso 60, menos 12 % por dia de plantão (até 45 %); (3) **foco da semana** (build) declarado e travado até domingo em `l-<lang>/game/focus`; (4) **combos de sinergia semanais** (tríade de trilhas, ciclo do erro, receptivo→produtivo, memória longa ≥ 21 dias, chefe); (5) **equipamento** por trilha em 3 graus pela fração de territórios, enferrujado quando há patrulha; (6) **bestiário** das feras derrubadas em `l-<lang>/game/bestiary`, que não se apaga. Código em `src/lib/game/rpg.ts`.
**Motivo.** O pedido era copiar o que vale do mentor sem quebrar D-03/D-35/D-62. Nada disso paga XP: dano, combo e equipamento só reorganizam evidência que já pagou. Rejeitados do mentor: Base Lv por XP (I-114 continua rejeitado), Job Lv (o posto por territórios já existe), liga com rivais fictícios (ranking e gente inventada; trocada pelo ritmo do próprio aluno, dito como tal), avatar com customização de cabelo/pele (fica para quando houver arte própria, D-05) e calibração por confiança declarada (o app não pergunta "certeza/dúvida/chute"; registrado como ideia).
**Gatilho para rever.** Se a fera cair toda semana sem esforço (HP baixo demais) ou nunca cair por 4 semanas, recalibrar o fator do HP com o W13.

## D-82 · Tatoeba entra na voz ao vivo, sem copiar o mp3 (2026-12-03)
**Decisão.** "Outras vozes" também pergunta o Tatoeba. A busca é `api.tatoeba.org/v1/sentences` com a palavra exata, `has_audio=yes`, as frases mais curtas primeiro. Entra a gravação cuja licença está na lista da D-77 (CC0, CC BY, CC BY-SA, CC BY-NC e as variantes ND). Licença vazia e "Licensing issue" ficam de fora. O link tocado é `https://tatoeba.org/en/audio/download/<id>`, que devolve o mp3. O arquivo não é copiado. A tela mostra o autor, um pedaço da frase e a licença, com o link da sentença.
**Motivo.** Enquanto a chave do Forvo não existe, esta é a fonte de frase falada que já sabemos licenciar. O CSV antigo mente sobre o id do áudio; a API atual traz a licença da gravação.
**Gatilho para rever.** O download público passar a exigir login, ou a licença na API divergir da página da frase.

## D-83 · O Wiktionary aponta as outras gravações da mesma palavra (2026-12-03)
**Decisão.** Além do nome convencional (`De-Hund.ogg`), "Outras vozes" lê a página do Wiktionary daquele idioma e pede ao Commons os áudios que são a própria palavra (`De-Hund2.ogg`, `De-at-Hund.ogg`, `En-us-ne-dog.ogg`). Frase de exemplo e áudio de outro idioma na mesma página ficam de fora. A licença continua a do arquivo no Commons. O mp3 não é copiado.
**Motivo.** O nome convencional acha uma gravação. A página do verbete lista as outras, de outro falante ou de outra região, e o chute do nome não as vê.
**Gatilho para rever.** O Wiktionary mudar o formato do nome do arquivo a ponto de a lista voltar vazia numa palavra que a página mostra.

## D-84 · Cidade 2.5D, NPCs com desafio, stats 1–99, Base Lv e Job Lv por evidência (2026-12-03, W08 fatia 6; revê parte da D-81)
**Decisão.** A Campanha abre com a **cidade do idioma** em canvas isométrico (sem dependência), vinda do `HospitalHub` do mentor-residencia: anda-se por clique, setas/WASD ou controle na tela, Q/E giram; seis prédios levam às abas (Arquivo, Biblioteca, Rádio, Praça, Ginásio, Arena) e mostram pendências. **NPCs** cumprimentam no idioma-alvo e entregam desafios tirados do estado (missões do dia, primeiro combo aberto, sanguessuga, fera); não há rivais inventados. A **ficha** ganha seis stats cumulativos de 1 a 99 (Memória, Ouvido, Leitura, Voz, Pena = XP de maestria da trilha em curva 0,8; Retenção = erros recuperados e lembranças ≥ 21 dias), **Base Lv** pelo XP de maestria total em curva crescente (50·(L−1)^1,6), e **Job Lv** = 1 + soma dos níveis de 15 skills (5 classes × 3 tiers: passiva, ativa, ultimate), cada uma com pré-requisito de evidência visível. As skills da classe em foco somam dano na fera (3/4/10 % por nível). Código em `src/lib/game/{levels,city}.ts` e `src/views/CityMap.tsx`.
**Motivo.** O Caio pediu de volta Base Lv e Job/Skill Lv. A D-81 os tinha rejeitado por "nível por pontos" (I-114), mas o que a I-114 proíbe é nível por pontos de **volume**; aqui o único insumo é o XP de maestria, que já só paga 1ª tentativa, pesa pela incerteza e não paga repetição no mesmo dia. Teste: 800 leituras sem nota e 50 falas autoavaliadas deixam tudo no nível 1. Continua fora: ponto para distribuir, loja e ranking.
**Gatilho para rever.** Se a Base Lv passar de 30 no primeiro mês ou ficar parada com estudo real, recalibrar `BASE_K`/`BASE_EXP` com o W13.


## D-85 · A Campanha vira um mundo 3D por idioma, com kit CC0 e motor three.js próprio (2026-12-03, W21)
**Decisão.** A cidade da D-84 passa a abrir em 3D (`src/views/World3D.tsx`, `src/views/world3d/`), com three.js puro carregado só na Campanha; a cidade 2.5D continua como fallback (sem WebGL, erro no motor ou escolha do aluno). Cada idioma tem uma planta pura em `src/lib/world/worlds.ts`; o alemão é a fatia vertical ("Altstadt am Markt": enxaimel, Klinikum com Notaufnahme, Gründerzentrum, Litfaßsäule, U-Bahn, Wochenmarkt, arena), e os outros 24 abrem uma cidade genérica sem placa em alemão até ganharem cenário. Os modelos são arquivos CC0 (Quaternius e Kenney) em `public/world/kit/`, com autor, origem, bytes e sha256 em `src/lib/world/kit.json` e um teste que confere os três; prédios, telhados, placas e cartazes são geometria e canvas do próprio código. No site, `/world/` lê `IDIOMAS_WORLD_DIR` (ex.: `/dados/world`, para modelos pesados) antes de `public/world`. No Artifact, os `.glb` são arquivos extras do mesmo artefato, como os pacotes `lang/*` (D-38); sem eles a cena usa bonecos simples. Os moradores entregam os desafios do `city.ts` e as missões do W06 (embutidas abaixo da cena); falam o idioma-alvo e o desafio aparece em português. Nada no mundo paga XP.
**Motivo.** O Caio pediu boneco 3D de qualidade, mobilidade, cenário com a cultura do idioma e NPCs no idioma com os casos de uso que já existem. CC0 deixa redistribuir no Artifact e no site sem crédito obrigatório. three.js puro evita react-three-fiber no arquivo único e cabe no orçamento do celular (kit de 1,5 MB, Artifact de 2 MB).
**Gatilho para rever.** O Artifact não servir `.glb` como arquivo extra (aí o 3D completo fica só no site), o celular do Caio não passar de 30 fps no modo leve, ou o pacote de humanos do Quaternius entrar pelo `/dados/world` (aí o kit do Artifact e o do site se separam).
**Adendo (2026-12-03, v56).** O Artifact recusou `.glb` como arquivo extra. O kit passa a ir embutido em base64 só no `dist/artifact.html` (`scripts/artifact.mjs`, `window.__IDIOMAS_KIT`; a página foi de 2,0 para 4,1 MB, limite 16 MB). O site continua buscando `/world/kit/*.glb` e não carrega esse peso. Modelo que não couber no orçamento do Artifact fica só no site.
**Adendo 2 (2026-12-03, qualidade gráfica).** O Caio achou a primeira versão bela mas pediu um salto de render. O kit ganhou humanos realistas do Quaternius (Animated Men/Women, CC0, via Hugging Face, porque quaternius.com não abre da nuvem: a I-165 saiu sem o Mac), texturas PBR do Poly Haven (paralelepípedo, telha, tijolo, grama, reboco a 512 px) e o céu HDRI "Kloppenheim 06" como fundo e luz de ambiente. O motor passou a usar ambiente PMREM, sombra suave, vidro com mapa de rugosidade que reflete o céu e, só no modo alto de desktop, pós-processamento (GTAO lendo a profundidade da cena, bloom e MSAA); a qualidade automática desliga primeiro o pós e depois a sombra. Kit de 3,9 MB; `artifact.html` de 7,4 MB (limite 16). O celular continua sem pós-processamento.
**Adendo 3 (2026-12-03, alta definição no site).** O Caio achou o resultado ainda com cara de Minecraft e escolheu o caminho realista no navegador, servido pelo site, e liberou CC-BY com crédito. O site ganhou um pacote HD em `/world/hd/` (de `IDIOMAS_WORLD_DIR`, fora do git e do Artifact): 40 objetos fotoescaneados do Poly Haven (CC0; postes, árvores, café, barris, caixotes, vasos, lixeiras, hidrante) e casas com fachada de foto do Objaverse (Lost_Gecko, CC BY 4.0: casas de enxaimel de Troyes e um chafariz-obelisco de Nivelles), baixadas pelo `scripts/world/hd_buildings.mjs` (spec-gloss → metal-rough, gltfpack). Quatro casas de enxaimel trocam o volume desenhado pela casa fotográfica (a placa continua) e outras fecham a praça como fundo. Sem `/world/hd/manifest.json` (Artifact), a cena fica como no adendo 2. Árvores HD (300 mil triângulos) só fora do celular. Créditos em `/world/CREDITS.md`, com link abaixo da cena.
**Adendo 4 (2026-12-04, I-174).** As pessoas do pacote HD passam a ser corpos MakeHuman (system assets, CC0) com as animações CC0 da Universal Animation Library do Quaternius retargetadas no esqueleto `game_engine` (`scripts/world/hd_people.mjs`). O Objaverse, em CC0 e CC BY, não tinha humano realista com esqueleto e os clipes parado, andar, correr e aceno. Entram seis aparências (homem e mulher, idades e tons de pele diferentes) nos lugares `man`, `shirt`, `suit`, `woman`, `alt` e `dress`. No catálogo, `gender` é a escala do MakeHuman: 0 mulher, 1 homem. Viajante, capuz e trabalhador ficam no kit estilizado. Sem o manifest, ou se o GLB falhar, o motor usa o humano do Quaternius. O Artifact não recebe esses GLB.

## D-86 · Rodapé mostra a versão no ar (2026-12-04, issue #109)
**Decisão.** O `vite build` grava `__BUILD_COMMIT__` (hash curto de `git rev-parse --short HEAD`, com `+` se há arquivo rastreado modificado) e `__BUILD_TIME__` (ISO UTC) via `define`; sem git vira `dev`. O rodapé do app mostra `versão <hash> · dd/mm/aaaa hh:mm (Brasília)`, formatado em `America/Sao_Paulo` por `src/lib/buildInfo.ts`, igual no site e no Artifact (mesmo bundle).
**Motivo.** O Caio quer abrir no celular e saber se a última mudança já chegou.

## D-87 · Russo pelo Shtooka e inglês UK/US, sem copiar o mp3 (2026-12-04)
**Decisão.** "Outras vozes" ganha duas fontes de um idioma só. Russo: `api.openrussian.org/read/ru/<palavra>` só entra se o redirect for `https://s3.eu-central-1.amazonaws.com/openrussian/audio/shtooka/<hex>.mp3`, sem query. A licença e o falante saem do ID3 (TXXX `LICENSE` ou `SWAC_COLL_LICENSE`, e `SWAC_SPEAK_NAME`). Sem a frase Creative Commons no arquivo, o clipe fica de fora. O mp3 não é copiado. Inglês: `api.dictionaryapi.dev` devolve as gravações UK e US, com a licença do registro e a página do Commons quando houver. Outro caminho nesse host fica de fora. Thorsten-Voice continua só no importador: a busca passou de 12 s e o conjunto é cerca de 8 GB. FLEURS, Common Voice, o DWDS e o pacote Shtooka inteiro continuam de fora.
**Motivo.** O Caio pediu as fontes interessantes mesmo quando cobrem um idioma só, desde que sejam dos importantes. Russo e inglês estão nesse grupo. Tocar o arquivo no endereço de origem não baixa o corpus.
**Gatilho para rever.** O OpenRussian deixar de apontar para `/audio/shtooka/`, o ID3 deixar de trazer a licença, ou o dictionaryapi.dev tirar a licença do registro.

## D-88 · O site vira PWA com service worker à mão; o Artifact continua sem SW (2026-12-04, W22, issue #126)
**Decisão.**
- **SW e versão.** Só o site registra service worker: `/sw.js`, escopo `/`. O registro (`src/lib/pwa.ts`) não acontece quando existe `globalThis.claude` ou `window.__IDIOMAS_KIT`, fora da janela de topo, fora de contexto seguro, ou com `?sw=0`. O SW é escrito à mão em `src/sw/` (TypeScript, partes puras testadas no vitest) e compilado no build por `scripts/sw.mjs` com a API do próprio Vite, sem Workbox nem dependência nova. A versão é `VER = <commit>-<sha256 do dist/index.html, 10 caracteres>`. Ela vai para o `sw.js` e para o meta `idiomas-build` do `index.html`. O `install` só grava o shell se o meta bater com a `VER`.
- **Caches e tetos.**
  - `idiomas-shell-<VER>`: navegação para `/` cache-first; as versões velhas saem no `activate`.
  - `idiomas-fontes-v1`, 30 MB: CSS do Google em stale-while-revalidate, buscado em modo CORS; woff2 cache-first.
  - `idiomas-lang-v1`, 60 MB: `/lang/*` e `human.json`; cache-first dentro da mesma versão, rede na primeira leitura depois de atualizar.
  - `idiomas-audio-v1`, 60 MB e até 2 MB por arquivo: mp3 de `/audio` e `/media/corpus`, só o que foi tocado.
  - `idiomas-mundo-v1`, 150 MB e até 30 MB por arquivo: `/world/**`, só o que foi aberto.
  - `idiomas-meta-v1`: agenda e preferência do lembrete.

  O despejo é LRU por bytes, com índice no IndexedDB `idiomas-sw`. Os tetos caem na proporção da cota quando `storage.estimate().quota` for menor que 600 MB. A página pede `storage.persist()` no app instalado. Pedido com `Range` recebe `206` recortado do blob, e o servidor passa a entender `Range` em `/audio` e `/media`.
- **Fora do cache.** O SW nunca responde (nem guarda):
  - método diferente de `GET`;
  - `/api/*`, `/mcp*`, `/health` e `/sw.js`;
  - pedido com `Authorization`;
  - outra origem que não as fontes do Google (os mp3 da voz ao vivo seguem a D-80, D-82 e D-87);
  - navegação que não seja para `/`;
  - resposta redirecionada, opaca, parcial ou com tipo inesperado (a tela do Cloudflare Access).
- **Fila offline.** A fila são o `events.ts` e o `sync.ts` que já existem: eventos por id e caminhos sujos com rodada idempotente. O SW não reenvia `POST` e não usa Background Sync de pedidos. A parte que falta é só do `sync.ts`: gravar o estado na hora em `pagehide`/`hidden`, rodar em `pageshow` e reconhecer sessão vencida do Access (código `login`, escape `/?entrar`). `events.ts` e `src/contracts` não mudam.
- **Atualização.** O SW novo espera em `waiting`. A página mostra "Nova versão. Toque para atualizar." `SKIP_WAITING` só sai do toque. Durante uma sessão (`sessionGuard`), a atualização fica para o fim da sessão. Antes de recarregar, a página grava eventos, `store`, estado do sync e rascunho. Só a aba que pediu recarrega. Nada recarrega sozinho.
- **iPhone e atalhos.**
  - `mobile-web-app-capable` e `apple-mobile-web-app-capable`; barra `default`;
  - 22 telas de abertura em retrato (11 tamanhos de iPhone × claro/escuro), geradas pelo ImageMagick e commitadas;
  - atalhos `/?aba=estudar|campanha|mundo` lidos pelo `App.tsx` e trocados por `#<aba>`.
- **Lembrete.**
  - Camada 1 entra agora: a página grava a agenda no `idiomas-meta-v1`. O SW notifica por `periodicsync` (Chromium instalado), ou a página notifica por timer quando está aberta. A notificação só sai na hora escolhida, uma vez por dia, só com revisão vencida, e a permissão só é pedida por toque. No iPhone, há um `.ics` diário (padrão D-52).
  - Camada 2 fica para depois: Web Push com VAPID e agendador no servidor lendo os cards do `sync_doc`.

  O lembrete não grava estado nem fala com a caixa dos agentes. A D-52 continua para o E01.

Detalhe e checklist: `docs/specs/W22-pwa.md`. Desenho e descartes: `docs/missoes/issue-126/t1.md`.

**Motivo.** O Caio pediu o site instalável que estuda sem rede, sem perder revisão nem sessão. O shell já é um arquivo só (2,1 MB), então o pré-cache é um único pedido e não há pedaço de JS para sumir entre versões. Um SW à mão cabe em ~300 linhas e dá o que o Workbox não dá: teto em MB. Também prende a versão ao conteúdo do shell e conhece o Cloudflare Access na frente do site. A fila já era idempotente por desenho (W01, W19). Duplicá-la no SW criaria uma segunda fonte de verdade sem acesso ao `localStorage`. A camada 2 do lembrete pede migration manual e chave no magalu, que estão fora do auto-promote (D-74).

**Alternativas descartadas.**
- `vite-plugin-pwa`/Workbox: dependência pesada e expiração só por contagem.
- Navegação network-first: a versão nova chegaria sem o aviso e o app baixaria 650 KB a cada abertura.
- Background Sync de `POST /api/sync`: reenvio cego, fora do `SyncEngine`, e inexistente no Safari.
- Cache de todo `/world/` e `/audio/` no `install`: dezenas a centenas de MB.
- `black-translucent` na barra: texto branco sobre fundo claro.
- Web Push já nesta W: depende do magalu e do sync ligado.

**Parte B (#136), o que foi fechado na implementação.**
- A guarda de sessão solta com 1,2 s de folga, para a pausa entre dois cards não liberar a troca de versão.
- Antes de recarregar, as gravações com atraso são enfileiradas (`store.flushDelayed`). O rascunho do Falar e escrever fica no `localStorage` do aparelho a cada tecla, fora do sync.
- "Estudar agora" usa a fila do dia (vencidos e novos liberados) e troca para o idioma que tem fila quando o aberto não tem.
- O toque na notificação com o app aberto troca a aba por mensagem do SW, sem navegar.
- Com o lembrete desligado, a página não grava agenda nem liga timer.

**Gatilho para rever.**
- Shell passar a ter mais de um arquivo (code splitting): o pré-cache passa a ser uma lista.
- iPhone apagar os caches mesmo instalado.
- O Caio usar o PWA no iPhone e o `.ics` não bastar: Web Push (camada 2, I-179).
- O teto de 150 MB do mundo não comportar o HD que ele usa.
- Algum navegador recusar o `206` montado pelo SW.

## D-89 · Interface de jogo sobre o mundo 3D, sem rolar a página (2026-12-04, W23)
**Decisão.** A Campanha 3D ganha o modo Jogar: a cena em tela cheia com o HUD por cima (retrato com Base/Job Lv e semana, minimapa, rastreador de fera e missões, barra de skills por trilha, balão de fala preso à cabeça do morador) e janelas de ficha, skills, fera, mapa, diário e ajustes. Entrar numa casa, aceitar um desafio ou começar uma missão abre a atividade dentro do mundo, com uma transição de porta e "Voltar à praça"; o canvas some e o motor pausa enquanto você está dentro. O motor só ganhou `pose()`, `walkTo()` e `project()`. Os números vêm do que já existe (D-81, D-84): nada no HUD paga XP nem cria moeda.
**Motivo.** O Caio achou que a parte em volta do mundo não parecia jogo: para ver missão, ficha, skills e mapa era preciso rolar a página. Num MMORPG isso fica na tela, por cima do mundo.
**Gatilho para rever.** O Caio achar a tela cheia apertada no celular, alguma aba aberta dentro da casa quebrar por depender da página inteira, ou o iframe do Artifact recusar a tela cheia de um jeito que atrapalhe.
**Adendo (2026-12-04, estudar dentro do jogo).** O Caio pediu que card e áudio abram em tela de jogo, sem trocar de aba. Revisar cards (Arquivo, skill 1) e ouvir o episódio (Funkhaus, skill 2) viram encontros sobre a cena, com a carta e as teclas em relevo. A nota e a escuta passam pelas mesmas funções das abas (`src/views/reviewCore.ts`, `src/views/listenCore.ts`), então a evidência e o XP não mudam; o evento leva `meta.where = 'mundo'`. Ler, Falar e escrever e Treinar continuam abrindo a aba inteira dentro do mundo. O morador abre a conversa com uma frase real gravada por uma pessoa (Tatoeba publicado, D-77; no site, também o Corpus Engine, W20), tocada antes de o texto aparecer; a voz sintética (D-90) fica para a fala que o app monta.

## D-90 · Voz ElevenLabs gerada no servidor, paga uma vez por frase (2026-12-04, W19; revê parte da D-76)
**Decisão.** O site ganha `GET /api/tts?lang=&v=&t=` (`server/tts.mjs`). O servidor chama a ElevenLabs com a chave do `.env` (`ELEVENLABS_API_KEY`, nunca no git, no HTML ou no chat) e guarda o mp3 em `<IDIOMAS_MEDIA_DIR>/tts/<lang>/<aa>/<sha256>.mp3`, com a chave = sha256(modelo, voz, idioma, versão dos ajustes, texto). A segunda vez sai do disco e não gasta crédito. Só passam idioma do app, voz do `voices.json` daquele idioma (candidatas e elenco) e frase de até 400 caracteres. Há teto diário e mensal de caracteres pagos (`ELEVENLABS_DAILY_CHARS`, padrão 20.000; `ELEVENLABS_MONTHLY_CHARS`, padrão 200.000), gravado em `ledger.json` na mesma pasta, e no máximo 20 frases novas por minuto. O modelo é `eleven_v4` (o da D-76), trocável por `ELEVENLABS_MODEL`. Na página, `speak()` tenta essa voz primeiro quando está no site e a `/api/tts/status` diz que está ligada; qualquer falha na primeira linha cai na voz de antes (voz do Claude no Artifact, voz do sistema no site). Cada idioma pode ter um elenco (`cast`) de vozes nativas e um mapa `npcs`; um morador do mundo 3D fala sempre com a mesma voz (`npc:<id>`), escolhida pelo mapa ou pelo hash do id. Diálogos com falantes nomeados ganham narração, segunda voz e depois o elenco, em ordem de entrada. O alemão já tem 8 vozes no elenco e 3 moradores fixos (Dr. Weber, Lena, Frau Yilmaz).
**Motivo.** O Caio assinou um plano pago da ElevenLabs para o desenvolvimento andar (2026-12-04). Gerar lote à mão no Mac (D-76) não alcança frase de NPC, diálogo nem texto novo. O cache por hash faz a conta crescer com frases distintas, não com toques.
**Gatilho para rever.** O teto estourar com uso normal, voz de biblioteca recusar chamada pela API sem estar em "My Voices", o Artifact passar a alcançar o servidor (aí o `/mcp` entrega o mp3), ou gravação humana licenciada cobrir a mesma frase (ela continua preferida). Os mp3 da D-76 ficam no git.

## D-91 · Moeda e loja no RPG do mundo, separadas da maestria (2026-12-04, RPG-06/16/22; revê parte da D-84)
**Decisão.** O Caio liberou moeda gastável e compra no jogo (2026-12-04, thread "Executar propostas do GPT para o jogo", resposta ao mapa das propostas do `docs/rpg-visao-backlog.md`). A moeda é o euro de cada região (`euro` no catálogo de `src/lib/rpg/`), um item do inventário do personagem, que é um só para todas as regiões e fica em `rpg/*` fora de `l-<lang>/`. O inventário é o ledger: cada entrada e saída é uma operação com id, atômica e idempotente (`applyOp`). Ganha-se euro só por ação no mundo (trabalho, encomenda, venda de item não protegido); estudo, revisão, XP e evidência nunca rendem euro, e euro nunca compra XP, nível, stat, skill, pista de desafio nem nota. Preço é fixo no conteúdo; nada de sorteio pago nem loot box. Uma quest indispensável nunca depende só de dinheiro: o validador trata o euro como item não protegido e reprova a quest se perdê-lo ou gastá-lo trava o jogador. A evidência linguística das quests vai para `l-<lingua>/events` como `encounter` (rende zero XP), com a marca de independente ou assistida.
**Motivo.** O backlog pede economia de suporte ao loop de exploração (RPG-06), compra como uma das rotas de quest multirrota (RPG-22) e utilidade visível para o que se coleta (RPG-16). A D-84 deixava loja fora da Campanha para não misturar recompensa com maestria (D-03, I-114); separar as moedas preserva isso.
**Gatilho para rever.** Euro virar o motivo principal de jogar (playtest RPG-14 mostrar repetição de rota pelo maior pagamento), aparecer qualquer caminho de euro para XP ou de XP para euro, ou o multiplayer exigir mercado entre jogadores.

## D-93 · Conversa por voz com NPCs âncora pelos agentes da ElevenLabs (2026-12-05, RPG-05/13/29; completa a D-90)
**Decisão.** A conversa livre com um NPC âncora usa um agente da ElevenLabs por idioma (`scripts/audio/convai_setup.mjs`), com STT, LLM, TTS, interrupção e turnos no próprio agente. O servidor (`server/convai.mjs`) guarda a chave, monta a persona de `src/data/personas.json` (fatos com fonte e data, histórias marcadas como ficção, jeito de falar, opiniões, limites, aberturas de primeira vez e de volta), a memória resumida do NPC e as regras do nível do jogador, e entrega ao navegador só uma URL assinada de uso único, a voz fixa do NPC (voices.json) e a velocidade do nível. O cliente não pode trocar o prompt: só voz, velocidade, modo texto e palavras de reconhecimento são sobrescrevíveis. Teto em segundos (padrão 20 min/dia, 300 min/mês, 5 min por conversa), reservado no início e acertado pela duração real. Memória: a análise de cada conversa (coleta de dados do agente) vira até 6 notas, assuntos já falados e as últimas aberturas, em `$IDIOMAS_MEDIA_DIR/convai/memory.json`. O LLM nunca dá item, euro nem XP (D-84, D-91). Ajuda em degraus: tocar na palavra, frases prontas para destravar, legenda em português até A2 (ferramenta de cliente `legenda`), repetir com a voz do NPC; ajuda usada vai no evento `roleplay_turn` (`hints`, `assistida`). Só no site; o Artifact segue com fala pronta e texto (D-90). O SDK do navegador sai do bundle (`scripts/vendor.mjs` → `dist/vendor/elevenlabs.js`).
**Qualidade editorial é frente própria.** Toda conversa real é julgada por 5 critérios do agente (algo a dizer, sem pergunta genérica, personagem, nível, sem fato inventado) e pelo verificador determinístico `server/convaiQuality.mjs` (pergunta genérica no fim, saudação repetida, elogio de professor, fala de professor, menção a IA, fala longa para o nível, várias perguntas, tags demais, idioma errado, frase repetida), registrada em `$IDIOMAS_MEDIA_DIR/convai/log/<mês>.jsonl`. `scripts/audio/convai_eval.mjs` roda testes simulados (jogador de primeira vez, que não entende, que volta) por NPC × nível e escreve o relatório em `docs/evidencias/voz-conversa/`. Guia em `docs/voz-conversa.md`.
**Motivo.** A pesquisa da #168 (PR #189) recomendou o híbrido com árvore e fala pronta para custo; o Caio pediu conversa bidirecional de verdade, com interrupção, ajuda e memória (direção criativa, item 7, 2026-12-05). O agente entrega isso sem LLM contratado à parte e sem montar STT/TTS próprio; a fala pronta continua no balão (D-90) e a conversa entra como opção "Conversar".
**Gatilho para rever.** Latência p95 acima de 2,5 s por turno no celular, custo por minuto acima do teto, nota editorial média abaixo de 80 em duas rodadas seguidas, ou a ElevenLabs mudar a cobrança de agentes.

## D-94 · Mundo conectado por regiões pequenas na Campanha (W24) (registrada na mission/122 como D-88/W22; renumerada na integração com a main, onde D-88 a D-93 e W22/W23 já estavam em uso)

**Decisão.** O [W22](docs/specs/W22-mundo-conectado.md) revê a rejeição de streaming do W21 para permitir um grafo de regiões pequenas com estradas, portais e mapa-múndi. A opção «Mundo (beta)» é opt-in por idioma, com fallback 3D W21 → cidade 2.5D. O three.js carrega uma cena na GPU e antecipa os bytes de uma vizinha. A primeira fatia liga Alemanha e França com fade e chegada navegável; atravessar a fronteira abre visita cultural, mantendo o idioma de estudo e seus dados isolados. Plantas puras e grade A* sustentam o controle por clique, teclado e joystick. O beta usa arte pictórica PBR modular, com teto de 3 MB no Leve e 5 MB no Alto por região do site. O Artifact usa receitas locais e o kit existente, com teto de 3 MB referenciados por região e 16 MB para o HTML. Exploração e conversa ambiental não pagam XP.

**Motivo.** As duas pesquisas da #122 convergem em melhorar volume, contato com o chão e enquadramento antes de ampliar efeitos. O GTAO e o MSAA do Alto atual custaram 5,76× o Leve no ensaio desktop; a auditoria encontrou estilos incompatíveis e 6,52 milhões de triângulos na cena HD espanhola. A primeira fatia usa regiões ligadas para manter a travessia a pé, limitar memória e reservar o fluxo principal ao estudo. [Pesquisa técnica](docs/pesquisa/issue-122-tecnica.md) · [Pesquisa de mundo e arte](docs/pesquisa/issue-122-mundo-e-arte.md)

**Gatilho para rever.** O Leve ficar abaixo de 30 fps no Android médio físico após redução de qualidade, a travessia deixar recursos acumulados em dez idas e voltas, o build ultrapassar o teto do Artifact ou uma fronteira interferir no caderno ativo. Rever também se uma nova região exigir superfícies navegáveis sobrepostas que a grade de altura única não modele.

## D-95 · Lugares, portas e checkpoint de exploração do Mundo (beta) (2026-12-05, #317/#327; complementa a D-94)

**Decisão.** `places.ts` dá identidade persistente a país, cidade, bairro, estabelecimento e interior. Interior é região pequena ligada por par de portas ao lote da região pai; entra por ação explícita e sai à calçada da mesma porta, com orientação para a rua. Reusa grade, streaming e descarte da D-94; o atlas continua de regiões externas. Revê a frase «o mundo não guarda posição»: guardar checkpoint versionado do local seguro, orientação e pilha de retorno em `localStorage`, `l-<lang>/game/world-location` do **caderno ativo** (como a preferência de vista), inclusive durante visita. Validar ao carregar; IDs removidos ou ponto inseguro retornam a `home`. Não sincroniza a coordenada entre dispositivos, não altera o idioma ativo, não grava o caderno visitado nem paga XP. Primeira fatia Apotheke, dados e arte procedurais, atividade local offline. [Contrato e checklist](docs/specs/W22-mundo-conectado.md#lugares-interiores-e-persistência-317).

**Motivo.** O jogador deve reconhecer estabelecimentos e retomar a exploração de onde parou, inclusive dentro de uma sala; preservar identidade e retorno sem confundir visita com estudo. Separar entrada espacial de aba de estudo permite novas salas e atividades sem ramificações na UI central.

**Gatilho para rever.** Necessidade comprovada de sincronizar local entre dispositivos, várias entradas para o mesmo interior/andares sobrepostos ou medição em hardware que exija rever o orçamento do streaming. Enquanto isso, coordenadas são locais ao aparelho, IDs e contratos são extensíveis e W21 permanece fallback.

**Adendo #359 (r2t4 da #317).** Exploração/visita passiva continua sem alterar o idioma de estudo. Se o jogador **escolhe** uma ação narrativa no palco, `world/story/bridge.ts` usa as opções/efeitos do mesmo grafo e save D-91 (inclui procedência, vínculos, skills e `roleplay_turn` da língua real da fala, inclusive inscrição francesa em Freiburg, sempre zero XP). Estado visual é projeção da quest/inventário, não um segundo checkpoint de história. A condição `worldNow` da sala lateral é revalidada na entrada; dentro, ler/sair continua possível depois da feira. [Contrato de palco](src/lib/world/story/README.md).

## D-96 · Linha de trem contextual e checkpoint de viagem do Mundo (beta) (2026-12-05, #317/#381; complementa D-94/D-95)

**Decisão.** Freiburg e Saint-Claire têm plataformas e spawns fixos registrados por ID (`travel/rail.ts`, catálogo de lugares). A estrada e o atlas continuam alternativas de exploração; só embarcar na plataforma aciona a aresta narrativa de viagem. O estado puro da linha reduz intenção de partida → a bordo → desembarque. É um campo opcional `rail` do `world-location` v1 de D-95, sob o caderno ativo: ausência = save antigo/exploração normal. Enquanto a viagem está em curso, a posição segura é a da plataforma de origem; o ID do trajeto referencia a plataforma e o spawn de retorno, e o vagão guarda sua interação/anúncio. Gravar intenção antes de `actOnStage` permite repetir o passo idempotente ou reconhecer o nó de chegada já gravado após reload; sem copiar quest, passagem ou inventário para o estado da viagem. Somente o mount confirmado do destino encerra a viagem no mesmo documento que grava o novo local. Falha de streaming preserva a origem e o retry. Após uma chegada confirmada, qualquer nova viagem desse caderno pode pular a cena. A cena de vagão é um interlúdio vetorial interativo, com paisagem, passageiro e anúncios do roteiro, sem segunda cena WebGL, binários ou dependências. Caminhar, entrar em portas, viajar e voltar mantêm `app.global.current`; a língua/nível da fala e o namespace de evidência são da região/linha, não do caderno ativo. O save D-91 de personagem continua único e todas as atividades de estudo normais continuam no caderno apropriado.

**Motivo.** A viagem deve ser percebida e ter motivo narrativo, sem mapa obrigatório, grind, risco de perder a passagem ou travar a exploração por falta de pista. O mesmo checkpoint deve retomar a sala ou o vagão sem misturar a escolha com o estado da renderização. Reusar as duas plantas com destinos definidos é mais barato que criar uma terceira cena GPU em movimento num aparelho modesto.

**Gatilho para rever.** Viagens com paradas intermediárias reais, múltiplas linhas ou necessidade comprovada de sincronizar local entre dispositivos. Se houver suporte a múltiplas abas concorrentes do mesmo personagem, a escrita do RPG e do checkpoint precisará de um contrato de concorrência próprio (a atual D-95 é single-player/local ao aparelho). Não prometer recuperação de save com storage bloqueado ou migração de região removida. A linha, horários, estação composta e história são ficcionais, não informação de transporte real.
