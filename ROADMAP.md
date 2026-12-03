# ROADMAP — programa de evolução do app de idiomas

Arquivo vivo. Consolida as contribuições de Grok, Gemini, GPT e Meta registradas em [FINDINGS.md](FINDINGS.md), com as decisões de [DECISIONS.md](DECISIONS.md). Estado legível por máquina: [docs/program-state.json](docs/program-state.json). Medicina: [docs/residencia-ideias.md](docs/residencia-ideias.md).

**Critério de sucesso (Meta, I-107):** ler um texto real, gerar frases i+1, jogar 1 cenário por dia e lembrar as palavras 7 dias depois sem reencontrá-las nos cards.

**Objetivo permanente:** o Caio entender vídeos sem legenda e podcasts de tecnologia e medicina, e chegar ao B1 nos idiomas escolhidos (alemão rumo ao C1). Tecnologia serve a isso. O método fica: i+1 com ~98 % de cobertura, narrow input, FSRS, recast e escuta diária.

## Regras para toda thread (resumo de D-07 e D-08)

1. Antes de codar: ler este arquivo, DECISIONS.md, FINDINGS.md, CLAUDE.md e o código que vai tocar. Criar `docs/specs/Wnn-<nome>.md` com escopo, dados, contratos, testes, critérios e checklist.
2. Estudar as **bases obrigatórias** do workstream no código (não só README) e buscar 3–5 extras. Registrar em FINDINGS.md.
3. Implementar em fatias verticais pequenas, cada uma com PR mergeado e Artifact publicado.
4. Dois ciclos de crítica e refino no mínimo, registrados na spec.
5. **Anti-parada prematura:** não pare porque o build passou, porque um PR foi mergeado, porque a UI ficou bonita ou porque o contexto está grande. Pare só quando todos os itens do workstream estiverem `[x]` ou rejeitados com motivo. Se o contexto apertar, atualize a spec (checklist, próxima ação exata) e continue; se a sessão acabar, a próxima retoma pela spec.
6. Ao fim de cada sessão, a spec registra: feito, evidência, arquivos, testes, decisões, limites, pendências, próxima ação.
7. Só edite os arquivos que o workstream possui (tabela abaixo). Arquivos compartilhados: mudanças pequenas e aditivas.

## Ondas e dependências

```
Onda 0  W01 Eventos + log de revisões + harness de testes   (desbloqueia tudo que mede)
Onda 1  paralelas, sem depender de W01 para começar:
        W03 Léxico   W04 Mineração   W05 Formatos/minijogos   W06 Cenários/missões
        W07 Cenas visuais   W10 Dados linguísticos   W11 Fala   W13 CEFR + N-of-1 (pesquisa)
Onda 1b dependem do log do W01 (podem fazer pesquisa e spec antes):
        W02 FSRS-6 + agenda + otimizador   W08 Gamificação por competência
        W09 Domínio + misconceptions + diretor   W12 API para agentes
```

W02, W08, W09 e W12 podem começar já pela pesquisa e pela spec, e codar quando o W01 mergear. Todas as threads de código que criarem testes antes do W01 mergear devem usar o mesmo vitest; se o W01 ainda não existir, esperem por ele para a parte de testes ou combinem com a thread W01.

## Propriedade de arquivos

| WS | Possui (cria/edita livremente) | Toca com cuidado (aditivo) |
|---|---|---|
| W01 | `src/lib/events.ts`, `vitest.config.ts`, `src/**/*.test.ts` do próprio WS, script `check` | `package.json`, `state.tsx` (gravar eventos), `Cards.tsx` (hook de revisão) |
| W02 | `src/lib/fsrs.ts`, `src/lib/schedule/*`, `src/views/Cards.tsx` | Progresso (config de agenda) |
| W03 | `src/lib/words.ts`, `src/lib/lexicon/*`, `src/views/WordSheet.tsx`, `XRay.tsx` | `Read.tsx` (cores), `prompts.ts` (prompt de explosão) |
| W04 | `src/views/Studio.tsx`, `src/lib/subs.ts`, `src/lib/mining/*` | `fsrs.ts` tipo Card (campo `ctx`), combinar com W02 |
| W05 | `src/lib/formats/*`, `src/views/Drill*.tsx` | `Cards.tsx` (render por formato), combinar com W02 |
| W06 | `src/lib/scenario/*`, `src/views/Missions.tsx`, `src/data/missions/*` | `Produce.tsx` (conversa com papel migra), `prompts.ts` |
| W07 | `src/lib/visual/*`, `src/views/Scenes.tsx`, `src/data/scenes/*` | `Cards.tsx` (card de oclusão), combinar com W05 |
| W08 | `src/lib/game/*`, `src/views/Campaign.tsx`, `src/lib/input.ts` | `Today.tsx` (selo), `Progress.tsx` |
| W09 | `src/lib/mastery/*`, `src/lib/director.ts` | `Today.tsx` (lista do dia), `polyglot.ts` (interferência) |
| W10 | `scripts/data/*`, `docs/data/*`, `src/data/lang/*` | `languages.ts` |
| W11 | `src/views/Train.tsx`, `src/lib/speech/*` | `claude.ts` (ditado/voz) |
| W12 | `docs/agent-api.md`, `src/lib/agentInbox.ts` | `state.tsx` (ler caixa de entrada) |
| W13 | `docs/experiments/*`, `src/lib/experiments.ts`, `src/lib/cefr/*` | `Progress.tsx` |

Arquivos compartilhados por todos: `App.tsx` (rotas/abas), `state.tsx`, `prompts.ts`, `package.json`, FINDINGS.md, `docs/program-state.json`.

---

## W01 · Eventos de aprendizagem, log de revisões e harness de testes
**Por quê.** O app não guarda histórico de revisões. Sem ele não há otimizador FSRS, knowledge tracing, experimentos nem gamificação por retenção (FINDINGS, lacuna 1). Também não há testes, que o DoD exige.
**Entra.** Vitest + `npm run check` (tsc + testes). `src/lib/events.ts` com tipo `LearningEvent {id, t, lang, kind, item?, modality, result, grade?, ms?, hints?, cefr?, src, v}`; kinds iniciais: `review`, `mark_word`, `read_done`, `listen`, `output_recast`, `dictation`, `shadowing`, `mine`, `roleplay_turn`. Gravação em lote no `db` (`l-<lang>/events/...`) com fila idempotente e tolerância a offline. Log de revisão no formato do FSRS (card_id, rating, state, elapsed_days, scheduled_days, review time) exportável em CSV compatível com o otimizador. Instrumentar Cards, Ler, Ouvir, Estúdio, Falar e Treino. Testes de serialização, idempotência e reconstrução.
**Não entra.** Otimizador (W02), cálculo de domínio (W09), UI nova além de um contador em Progresso.
**Bases obrigatórias.** Formato de revlog do Anki e do `fsrs-rs`/`ts-fsrs` (campos do `ReviewLog`); GP §15 (Learning Event Store); padrões de event sourcing leves.
**Pronto quando.** Toda revisão desde o merge gera evento; export CSV abre no otimizador de referência; `check` roda no CI local; documentação do schema em `docs/specs/W01-eventos.md`; PR mergeado e Artifact publicado.

## W02 · FSRS-6, agenda inteligente e otimizador pessoal
**Entra.** Auditar `fsrs.ts` contra `ts-fsrs`; migrar para FSRS-6 (ou versão estável atual) **sem perder estado** (migração testada com cards reais exportados). Retenção desejada por idioma. Middlewares: prova-prazo usando `examDate` (nada vence depois; revisão final na semana anterior), balanceamento de carga com teto diário, easy days e **dias de plantão** (datas bloqueadas ou reduzidas, revisões antecipadas para dias livres). Otimizador pessoal: avaliar `fsrs-browser`/WASM no bundle vs rodar fora (sessão do Claude lê eventos com ArtifactData, otimiza com `py-fsrs`, grava pesos no perfil). Métricas de calibração (log loss, RMSE por bins) em Progresso.
**Não entra.** Gamificação, formatos de card.
**Bases obrigatórias.** `ts-fsrs`, `fsrs-rs` (otimizador), `py-fsrs`, `awesome-fsrs`, `srs-benchmark`, wiki do algoritmo (modelo DSR), add-ons de load balancing citados no awesome-fsrs.
**Pronto quando.** Testes reproduzem intervalos de referência do `ts-fsrs` para sequências fixas; migração testada; prova-prazo e plantão com testes de borda; otimizador produz pesos a partir do log (mesmo que precise de N mínimo de revisões, com aviso na UI); decisão do otimizador registrada em DECISIONS.md.

## W03 · Léxico com estados e Sentence Explosion
**Entra.** Evoluir `lex: Set` para léxico por lema com estados 0 novo, 1–3 aprendendo, 4 conhecido, 5 ignorado (migração automática do Set atual), formas flexionadas ligadas ao lema, sentido e registro quando disponíveis. Cores por estado no Ler e no Estúdio. Sentence Explosion: tocar numa frase gera JSON {tradução contextual, quebra gramatical, nuance nativa, colocações, dica mnemônica} reaproveitando o Raio-X. Cobertura i+1 passa a usar o léxico novo (ganho de precisão).
**Não entra.** Datasets externos (W10 fornece depois), mineração de mídia (W04).
**Bases obrigatórias.** LUTE v3 (modelo de termos, status, relações pai/filho), LinguaCafe, LingKuma, LingQ (como referência de UX), Kaikki/Wiktextract (formato de lema e flexões).
**Pronto quando.** Migração sem perda testada; cores funcionam em de, ja (sem espaços) e ar (RTL); explosão em cache por frase; cobertura recalculada bate com a antiga em textos de teste.

## W04 · Mineração 2.0 em mídia real
**Entra.** Frase minerada rica: texto, tradução, lema(s), contexto anterior e posterior, timestamp, fonte, licença, dificuldade estimada, motivo da escolha. Pré-ensino antes do consumo (as 5–10 palavras de maior valor). Regras de seleção: valor informativo, frequência, relevância pessoal, ligação com erros; limite diário. Recorte de áudio quando houver mídia local carregada (Web Audio no navegador, sem FFmpeg). Importar EPUB/PDF de texto se couber no bundle. Prioridade de conteúdo: podcasts e vídeos de tecnologia/IA e medicina.
**Não entra.** OCR de jogos (registrar pesquisa), formatos de treino (W05).
**Bases obrigatórias.** asbplayer (fluxo de mineração, sincronização, contexto), GameSentenceMiner, topic sentence-mining, topic immersion-learning, doc de pesquisa do PR #10.
**Pronto quando.** Uma sessão real do Estúdio produz cards com contexto e fonte; pré-ensino visível antes do play; testes do seletor; funciona com legenda ja e de.

## W05 · Um item, vários formatos, e laboratório de minijogos
**Entra.** Renderizadores por formato para o mesmo item: frente/verso, cloze, digitar, ditado, ouvir-e-escolher, reconstrução por blocos (bricks), pares (matching), palavras cruzadas pequenas, produção de frase equivalente. Rotação de formato guiada por evidência (o que o item ainda não provou). Cada formato grava evento com a modalidade.
**Não entra.** Agendador (W02 continua agendando o item; o formato é escolhido na hora).
**Bases obrigatórias.** raydac/langtrainer (bricks, matching, crossword, fly game, diálogo tolerante a erro), Loopky, Klappa.
**Pronto quando.** Pelo menos 6 formatos com testes de correção de resposta (inclusive respostas alternativas válidas e acentos); escrita não latina funciona; rotação explicada na UI.

## W06 · Motor de cenários, missões e personagens persistentes
**Entra.** Motor próprio mínimo em TS (comparar com inkjs e XState e decidir em DECISIONS.md): definição de cenário em JSON (local, personagens, objetivos comunicativos verificáveis, estado, transições), runtime com o fluxo de GP §10 (carregar estado → ação aberta → interpretação pelo Claude → validação em código → transição → resposta → evidência → debriefing). Personagens com memória narrativa separada da pedagógica, que reaparecem dias depois. Diretor pedagógico que pede ao Claude para criar oportunidades de usar construções-alvo sem forçar. Avaliador pós-sessão: erros gramaticais/pragmáticos e "transformar em cards". Biblioteca inicial: 6 missões (consulta médica, aluguel/burocracia, aeroporto, congresso, pitch de startup, detetive/interrogatório). Migrar a "conversa com papel" para o motor. Voz quando houver (W11).
**Não entra.** Arte elaborada (W07 fornece cenas), 3D.
**Bases obrigatórias.** COSYworld, inkjs, H5P Branching Scenario, Twine, XState; Noun Town e Influent como referência pedagógica; FreeLingo/Tlum/OpenMAIC para tutores.
**Pronto quando.** Testes de caminhos dos cenários (estado não muda sem transição válida); retomada após fechar o app; uma missão completa em alemão (Protótipo A do GP) e a mesma missão rodando em outro idioma sem mudar código.

## W07 · Cenas visuais multilíngues e image occlusion
**Entra.** Formato de cena (ID, ambiente, objetos com regiões, ações, relações espaciais, vocabulário por idioma, proveniência). Cenas em SVG gerado pelo Claude com IDs de região (D-05), validadas (toda região nomeada existe). Atividades: ouvir e tocar o objeto, nomear, seguir instrução, descrever relação espacial, descrever a cena após escondê-la. Image occlusion sobre imagem carregada (máscaras 0–1, grupos, hide one/hide all) gerando cards. Mnemônicos visuais simples para palavras difíceis.
**Não entra.** Bitmap gerado por IA, segmentação automática no runtime.
**Bases obrigatórias.** image-occlusion-enhanced, image-occlusion-in-browser, Influent, Spatial Lingo, Segment Anything (pesquisa de anotação fora do runtime).
**Pronto quando.** 5 cenas reutilizadas em pelo menos 3 idiomas (Protótipo C do GP); editor de oclusão com testes de geometria; cards de oclusão revisados no FSRS.

## W08 · Gamificação por competência
**Entra.** Motor desacoplado que lê eventos (W01) e devolve estado de campanha. Moedas no espírito do Retention Royale (revisões × retenção real × fator). Mapa/campanha por idioma e por habilidade (ouvir, ler, falar, escrever, vocabulário). Chefes semanais que só caem com evidência (itens inéditos, recuperação sem pista, reavaliação posterior) e que se desbloqueiam ao zerar o atraso. Escudo de plantão integrado ao congelamento já existente. Integrar marcos de horas de input (`input.ts`).
**Não entra.** Rankings sociais, XP por volume.
**Bases obrigatórias.** Retention Royale (paper e add-on), askesis-project, gami.fied, Carden, topic gamified-productivity; literatura de motivação (autodeterminação) para evitar burnout.
**Pronto quando.** Testes da economia (não dá para farmar moedas com cards fáceis); chefe com critérios de evidência testados; nada de domínio é declarado só por esforço (D-03).

## W09 · Domínio, misconceptions e diretor do dia
**Entra.** Estimativa por item/construção com níveis de evidência (reconhece, recupera, compreende, produz, transfere, retém) e incerteza. Começar simples e interpretável (BKT ou PFA/Elo), comparar com dados do log. Motor de misconceptions ligando `gaps`, `interf` e erros do recast a pares confundidos. Diretor determinístico que monta o Hoje considerando tempo, revisões vencidas, domínio, incerteza, modalidades pouco treinadas, fadiga e objetivo, e mostra o porquê de cada atividade.
**Não entra.** Deep knowledge tracing (registrar pesquisa, só um aluno).
**Bases obrigatórias.** pyBKT, pyKT, literatura PFA/IRT/Elo, ASSISTments/EdNet para testar.
**Pronto quando.** Testes com sequências sintéticas; o Hoje explica cada sugestão; "sem evidência" é diferente de "não sabe" na UI.

## W10 · Engenharia de dados linguísticos
**Entra.** Matriz de cobertura: 25 idiomas × bases (Tatoeba, Kaikki/Wiktextract, UD, UniversalCEFR, OPUS, SUBTLEX/frequência, Leipzig, UniMorph, OMW, CEFR-J, Common Voice, FLEURS) com URL oficial, versão, licença, formato, volume, aplicações e restrições (`docs/data/matriz.md`). Pipeline em `scripts/data/` que roda **fora** do app (sessão do Claude ou máquina local) e gera pacotes compactos por idioma (lista de frequência, lemas e flexões, frases exemplo licenciadas). Decidir como entram no app: embutidos por idioma, carregados sob demanda como arquivos do Artifact, ou gravados no `db`. Primeiro idioma: alemão.
**Não entra.** Baixar tudo indiscriminadamente (GP §6.7).
**Bases obrigatórias.** As listadas acima; checar licença de cada uma (áudio do Tatoeba é por gravação).
**Pronto quando.** Matriz completa para os 25; pacote de alemão em uso pelo W03 ou pelo medidor de vocabulário; tamanho medido e dentro do orçamento definido em DECISIONS.md.

## W11 · Fala, pronúncia e escuta ativa
**Entra.** Shadowing com pontuação honesta: transcrição do `dictation` comparada ao alvo (palavras perdidas, ordem, velocidade) + autoavaliação, sem tratar confiança de ASR como pronúncia. Alternância Ouvir/Falar/Digitar do mesmo item. Gravação local para se ouvir (MediaRecorder, se o runtime permitir). Modo conversa por voz para as missões do W06.
**Não entra.** Modelo acústico próprio.
**Bases obrigatórias.** Loopky, Common Voice e datasets de avaliação de pronúncia (pesquisa), literatura de shadowing.
**Pronto quando.** Testes da comparação de transcrição em de, ja e ar; fluxo funciona no celular.

## W12 · API para agentes (ArtifactData) e tarefas agendadas
**Entra.** `docs/agent-api.md`: contrato para sessões do Claude lerem e escreverem o `db` (criar cards, ler pontos fracos, ler eventos para o otimizador, enfileirar textos/missões, registrar revisão conversacional). Caixa de entrada no app (`l-<lang>/inbox/*`) que o app valida antes de aplicar (D-02). Tarefas agendadas úteis (ex.: semanal: otimizador W02; diário: textos reais já existe).
**Não entra.** Servidor MCP próprio (D-06).
**Bases obrigatórias.** Engram, spacedrep, padrões de servidores MCP para SRS; a tarefa diária existente.
**Pronto quando.** Uma sessão do Claude cria cards via inbox e o app aceita/rejeita com validação testada; documentação com exemplos.

## W13 · Avaliação CEFR e experimentos N-of-1
**Entra.** Calibração de dificuldade dos textos (gerados e reais) com UniversalCEFR e listas de frequência, sem supor que vocabulário basta. Avaliações periódicas por habilidade. Experimentos N-of-1 simples: itens equivalentes estudados por modalidades diferentes, recuperação a 1/7/30 dias, registrados em `docs/experiments/`. Painel em Progresso com competência por minuto (D-03).
**Não entra.** Afirmações de eficácia geral.
**Bases obrigatórias.** UniversalCEFR data directory, CEFR-J, literatura de retrieval practice, spacing, interleaving, output hypothesis (GP §21), com nível de evidência declarado.
**Pronto quando.** Um experimento rodando com protocolo escrito; estimador de nível de texto validado contra textos rotulados.

---

## Fila de pesquisa contínua (sem dono fixo)
- Ler a contribuição do Meta quando o Caio colar o texto e acrescentar as ideias em FINDINGS.md.
- Prospecção de jogos de idiomas indie (Lingotown, Xenolexia, Nihongo Quest, Phrasing, Murmur Falls, Lector, MiningCat) e de mecânicas de jogos não educacionais (GP §5.2, §9).
- Ciência da aprendizagem com nível de evidência (GP §21), alimentando W09 e W13.

---

## Adendos do Meta por workstream (2026-12-03)
Somam-se ao escopo de cada W. Detalhe e IDs em FINDINGS ("Contribuição do Meta"); regras em D-30 a D-36. Toda spec ganha a seção **Handoff** de D-31.

- **W01:** ReviewLog append-only para sempre (D-32); novo tipo de evento `encounter` (palavra vista em leitura, frase, Estúdio ou missão) para o EncounterLog; merge por união com IDs idempotentes; contratos reexportados de `src/contracts/`.
- **W02:** separar `Card` (conteúdo) de `CardState` (memória) com migração; scheduler puro `nextState(state, rating, now, params)` que ignora o tipo do card; `maxIntervalDays`; otimizador com relatório de hold-out e snapshot dos pesos; simulador de carga 7/30 dias comparando 0,85 e 0,90 (D-33); curva de esquecimento por card; leech: suspender após 3 erros seguidos com motivo e sugerir dividir; uso experimental do EncounterLog na retrievability. Bases extras: FSRS-Optimizer, SSP-MMC-FSRS, simulador FSRS, Exam Turtle.
- **W03:** emitir `encounter` ao ler e tocar palavras; estudar Orbit/Quantum Country (perguntas de revisão dentro do texto) e HSK Nest; Lexidesk e Ordkort como prospecção.
- **W04:** regra 1 card = 1 palavra nova ou 1 estrutura (nunca 3 novas); frase real antes de inventada; critério de teste: texto de 2000 palavras → 20 frases i+1 com 1 palavra nova cada e 0 com 3+, áudio por frase; bases extras subs2srs, LingQ, HSK Nest Reading Mode.
- **W05:** card engine programável (cada tipo numa pasta, o scheduler só recebe Rating); tipos mínimos cloze, audio-cloze, contrastivo (vizinhos confundíveis); 5 variações por seed sem quebrar o corretor; escada de dicas: dica após 1 tentativa, resposta após 2 ou pedido (D-35); avaliar import de `.apkg`; bases extras Etude, tipos de nota do Anki, AnKing, MemoCard, Nutation.
- **W06:** nota por dimensão calculada em código (D-34); nó com escolhas, feedback imediato e caminho de volta; missão de 8 turnos com correção sem resposta pronta e 2 cards de frase ao fim; formato JSON + player no espírito Twine/SugarCube; prospecção LingoQuest, LingoLooper, Langtopia, AI LingoPlay.
- **W07:** regras de dual coding (Paivio, Mayer) e checklist "sem a imagem o card fica mais fraco?"; proibido imagem decorativa; card de palavra-chave (keyword method); palácio da memória experimental (rota + 1 cena por locus); máscaras como dado; bases extras Word Atlas, Neurako, Anki Image Occlusion, repositórios de memory palace.
- **W08:** XP só por maestria na 1ª tentativa (10 / 3 após dica / 0 no erro); avaliar trocar a sequência diária por "sessões na semana" 0–7 com 1 congelamento semanal; quebrar sequência não apaga nada nem pune; sem ranking global; progresso como grafo ou galáxia de tópicos dominados; bases extras Word Atlas, Boot.dev, Duolingo como contraexemplo.
- **W09:** grafo de pré-requisitos em DAG com validação de ciclo (lista o caminho), desbloqueio por estabilidade ≥ limiar ou maestria ≥ 0,8, visual em grafo; construtor de sessão com intercalação (no máx. 5 seguidos do mesmo tópico), ~20 % novos só com pré-requisitos liberados, 1 missão curta ou leitura graduada por sessão; métrica de acerto na 1ª tentativa por tópico; vizinhos confundíveis no motor de misconceptions; bases extras Armin, Math Academy, *Make It Stick*.
- **W10:** sem adendo novo; os dados de frequência alimentam a regra "1 palavra nova por card" do W04.
- **W11:** emitir `encounter` em ditado e shadowing; sem adendo de escopo.
- **W12:** operações equivalentes ao MCP do Meta (listar, criar card, criar cards a partir de texto/PDF, criar cenário a partir de texto, ver vencidos, ver grafo) pela caixa de entrada; conteúdo de agente nasce `needsReview`; exportação completa em 1 clique em JSON/CSV (D-36); bases extras Armin MCP, llm-tutor, CardOverflow, Mochi.
- **W13:** relatório semanal (tópicos que mais caíram, confusões, frases que mais erram) em markdown; medir o critério de sucesso dos 7 dias; testar se o EncounterLog melhora a previsão.

## Fase de integração (sem thread ainda)
Quando as W01–W13 fecharem: fluxo de ponta a ponta importar texto → frases → sessão → missão → analytics → exportar, sem erro, com feedback de uso real do Caio por uma semana (I-108).

