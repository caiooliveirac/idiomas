# Missões propostas — roadmap de fronteira (#137)

**Ordem decidida em 05/12/2026, a partir do pedido de 04/12.** Horizonte: até 05/03/2027. O objetivo não é aumentar o número de telas: é o Caio estudar de verdade as 25 línguas (B1, alemão rumo ao C1) e ter um mundo 3D em nível de jogo. Para disparar uma issue, copiar a seção M correspondente junto das regras comuns de disparo e propriedade abaixo; M é um identificador desta lista, não uma nova numeração de workstream. Fontes: [diagnóstico](fronteira/diagnostico.md), [debate](fronteira/debate.md), [visão e metas G1–G5](fronteira/visao-metas.md), [ROADMAP](../ROADMAP.md).

| Ordem / janela alvo | Missão | Impacto | Esforço | Risco | Tamanho | Depende de (para aceite; marcos abaixo) | Metas |
|---|---|---:|---:|---:|---|---|---|
| 1 · 05–19/12 | [M1 · Instale o portão de qualidade](#m1--instale-o-portão-de-qualidade) | 5 | 2 | 2 | M | Nenhuma; reaproveita #126 e #122 | G1, G2, G4 |
| 2 · 12/12–09/01 | [M2 · Proteja e recupere o progresso](#m2--proteja-e-recupere-o-progresso) | 5 | 4 | 5 | G | M1, #126, saves do RPG/#168 | G1 |
| 3 · 12/12–23/01 | [M3 · Faça Hoje/Jogar entregar uma sessão](#m3--faça-hojejogar-entregar-uma-sessão) | 5 | 3 | 3 | G (2 fatias M) | M1, contrato e prova M2, #126; interface com #122/#168 | G2, G5 |
| 4 · 19/12–20/02 | [M4 · Dê um piso de estudo aos 25 idiomas](#m4--dê-um-piso-de-estudo-aos-25-idiomas) | 5 | 4 | 3 | G | M1, esquema M3, download #126 | G2, G3 |
| 5 · 09/01–20/02 | [M5 · Faça o corpus ensinar com voz](#m5--faça-o-corpus-ensinar-com-voz) | 5 | 4 | 4 | G | M2, atividade M3, lotes M4, #126 | G2, G3 |
| 6 · desde 05/12, aceite 27/02 | [M6 · Entregue duas regiões e Freiburg em nível de jogo](#m6--entregue-duas-regiões-e-freiburg-em-nível-de-jogo) | 5 | 4 | 4 | G (frente existente; complemento M) | #122, #168/#141 e frentes RPG, M1, M2, M3, M5, #126 | G4, G1, G2 |
| 7 · coleta cedo, aceite 05/03 | [M7 · Comprove uso e memória real](#m7--comprove-uso-e-memória-real) | 5 | 2 | 3 | M + observação | M1–M3 para piloto; M4–M6 para verificação final | G5; confirma G1–G4 |

Notas de 1 a 5: maior é mais benefício, trabalho ou chance/custo de falha. Impacto/(esforço × risco) é referência, não substitui dependência nem integridade dos dados. P = poucos dias; M = 1–2 semanas; G = 2–4 semanas em fatias, não duração de toda a janela de espera. Após o arranque, reservar cerca de 50% da capacidade a estudo/dados/piloto, 30% ao jogo nas frentes existentes, 20% a confiabilidade/entrega.

**Grafo de dependências (→ libera o marco seguinte; + = todos os insumos):**

```text
#126 (PWA/cache) ─┬─> M1 (gate inicial até 12/12) ─┬─> M2 (contrato → prova)
                 │                                └─> M3 (contrato → piloto)
                 ├──────────────────────────────────> M2, M3
                 └──────────────────────────────────> M4, M5, M6
M2: contrato ──> M3; M2: prova ──> aceite M3
M1 + M3: esquema até 19/12 ──> M4 (lotes de conteúdo)
M2: ambiente + M3: atividade + M4: lotes ──> M5 (áudio/dados)
#122 + #168/#141/RPG ──> M6 (preparo desde já)
M1: medição + M2: saves + M3: rotas + M5: áudio ──> aceite M6
M1 + M2 + M3: piloto ──> M7 (coleta; iniciar E01/coorte até 24/01)
M4 + M5 + M6 ──> M7: prova final G2–G4 ──> relatório 05/03
```

As setas são dependências de entrega, não obrigação de esperar a missão anterior inteira para pesquisar ou preparar testes. M4 fecha conteúdo, M5 fecha áudio; G3 exige os dois. M3 fecha o caminho dos três pilotos; G2 exige ainda os 25 após M4/M5 e confirmação M7 até 27/02. O primeiro ensaio M6 começa junto de M1, sobre a frente já em curso, e o piloto M7 não espera o fim do trimestre.

## Regras de disparo e de propriedade

- **Base:** no começo de cada issue, atualizar a visão de `origin/main` e das frentes que a tocarão; registrar hash e versão D-86. Nesta lista, caminhos curtos de telas e regras remetem respectivamente a `src/views/` e `src/lib/`. As medições de A/B são de `716f397`, com código quase igual à integração #137 em `fb14668`. Na conferência de 05/12, `origin/main` em `358edb1` já contém #126 (`1d839e4`, PR #164) e #122 (`9b6b6ef`, PR #237); isso não afirma publicação nem encerramento remoto. Verificar evidências entregues antes de criar parte de implementação: se satisfazem um aceite na versão nova, citar o laudo e encurtar o escopo.
- **Não duplicar:** #126/W22 é dona do worker, cache, atualização, instalação e lembrete; sua spec é `docs/specs/W22-pwa.md`, laudo `docs/reviews/2026-12-04-W22-pwa.md`. #122/W24 (nome histórico `docs/specs/W22-mundo-conectado.md`, D-94 na main) é dona das regiões, atlas e streaming. #168/Freiburg, #141 e as sete frentes do RPG conservam o design e os requisitos RPG-01…31 (`docs/rpg-visao-backlog.md`, `docs/rpg-mapa-execucao.md`, na main); não renumerar seus requisitos nesta missão. Consultar arquivos ausentes na base antiga com `git show <hash>:<caminho>`.
- **Um escritor por arquivo:** a arquitetura entrega interfaces e dados de exemplo antes da implementação paralela. M1 mantém os roteiros/infra de teste; demais missões entregam casos em arquivos próprios. M2 é a única frente de estado/sync/backup; M3 é dona da navegação e do diretor; M4 dos dados compactos e textos/cenas/situações; M5 do corpus e telas/serviços de escuta; M6 só da integração de jogo sob os donos de #122/W21/W23/RPG; M7 da medição/experimentos. Nenhuma missão altera arquivo de outra em paralelo: o dono integra a mudança em PR curto, ou passa a propriedade explicitamente após fechar a fatia. A tabela abaixo detalha os cruzamentos.
- **Ao abrir a issue:** abrir spec no próximo W livre se for trabalho novo; se for fatia, atualizar a spec do W existente (D-07/D-08). Guardar checklist, ciclos de crítica, testes e próxima ação. A equipe sugerida é uma composição de partes, não obrigação de usar todos os fornecedores: o roteador escolhe entre Codex, Claude, Gemini, Grok e Meta conforme especialidade e disponibilidade. Pesquisa ou torneio compara o mesmo caso fixo antes de escolher uma implementação; não produz cinco forks de produto.
- **Aceite comum a todas:** `npm run check && npm run build` com saída 0, critérios da spec verificados (pendência explicitada não equivale a aceite); revisão independente antes do merge para log, agendador, contratos e inbox (D-43), além de estado/sync nesta rodada. Laudo em `docs/evidencias/issue-<n>/` com hash D-86, comandos, casos esperados/observados, capturas quando cabíveis. Dizer separadamente implementado, testado no fluxo, disponível na versão publicada e uso comprovado; marcar o que falta com dono e data. Nenhum dado privado/credencial nos commits, nenhum gasto novo sem autorização, e nenhum dado real como fixture. Operador autorizado é quem publica/faz deploy e configura; Caio usa aparelho/Artifact e participa de estudo quando puder. Testes locais descartáveis não substituem esses aceites. Janela do operador até 09/01, primeiro teste do Caio/aparelhos até 23/01, verificação final até 27/02, resultado até 05/03; se indisponível, registrar bloqueio, responsável e próxima data, entregando a parte independente.

| Arquivo/contrato de fronteira | Escritor durante o paralelo | Como as outras partes contribuem |
|---|---|---|
| `package.json`, infra CI, harness `scripts/pwa/` | M1 no gate de estudo, em coordenação com #126 (dona do harness PWA) | M2–M7 entregam roteiro/fixture próprio; M1 incorpora após revisão, sem outro harness. |
| `src/state.tsx`, `src/lib/{store,sync,events}.ts`, `src/contracts/`, `server/static.mjs` | M2 na fatia de persistência, só alterações de integração necessárias; servidor compartilhado por PR serial | M3 fornece contrato de sessão/eventos, M5 pedido de roteamento, M6 inventário de saves, M7 necessidades de leitura. M2 integra ou libera arquivo em marco explícito; contrato e revisão D-43. |
| `src/App.tsx`, `src/index.css`, `src/lib/{director,polyglot}.ts`, `src/lib/cefr/report.ts`, `Today.tsx` | M3 durante as duas fatias | M5 fornece função de busca em `lib/corpus/` para o dono chamar; M6 fornece rota/ação; M7 fornece especificação de métricas, segue só com relatório/experimento. Depois do aceite M3, M5 recebe `director.ts` se ainda faltar encaixe da busca; M7 recebe `report.ts` se necessário. |
| `src/data/lang/`, `scripts/data/`, `src/data/{scenes,missions}/` | M4 | M3 define esquema de atividade sem escrever packs; M5 lê IDs/segmentação, entrega necessidades de dados a M4, não regenera os mesmos arquivos. |
| `src/views/{Listen,CorpusDictation,HumanVoices,WordSheet}.tsx`, `src/lib/corpus/` | M5 | M3 liga o destino e define conclusão pela interface, M4 fornece textos/IDs, M6 chama a atividade comum. Voz existente D-90/D-93 fica com a frente de voz; qualquer ajuste compartilhado entra com ela, não em duas branches. |
| `src/views/{world3d,worldConnected,rpg}/`, `src/lib/{world,rpg}/`, `CampaignRpg.tsx`, `World3D.tsx`, `public/world/` | #122, W21/W23 e frentes RPG já responsáveis, de acordo com seu mapa de execução | M6 coordena os aceites e pede um único PR ao dono para a integração faltante; M2/M3/M5 não editam o motor ou os packs RPG. |
| `src/views/Lab.tsx`, `src/lib/experiments*.ts`, `docs/experiments/` | M7 | Demais partes só fornecem dados pelo contrato já existente. |
| ROADMAP, DECISIONS, FINDINGS, program-state, spec compartilhada | Coordenador, mudança curta e aditiva no fechamento de cada fatia | Cada parte entrega o texto/estado/IDs/evidência; sem reescrever história. |

---

## M1 — Instale o portão de qualidade

**Objetivo:** transformar uma entrega que compila em uma entrega que o aluno consegue abrir e usar; criar uma rede de proteção pequena e reaproveitável para as próximas seis missões.

**Por que agora:** na base auditada, `vitest.config.ts` e `src/lib/integration.test.ts` verificam lógica, não a sessão no navegador; 39 caixas realmente abertas nas specs não são 39 bugs. #126 já entregou `scripts/pwa/revisao-e2e.mjs`; começar por ele e pelas evidências #122, não por um mês de infraestrutura.

**Critérios de aceite:**
- [ ] Criar/ampliar roteiros executáveis de navegador no harness existente. Com `npm run build`, servidor local descartável (`PORT=3160 node server/static.mjs`, ou porta livre + `IDIOMAS_E2E_URL` apontando para ela) e o comando documentado no laudo (na base #126: `CHROMIUM_EXECUTABLE=<binário-do-Chromium> npx --yes -p playwright-core -c 'node scripts/pwa/revisao-e2e.mjs'`, com binário local conforme cabeçalho do script), executar **≥12 casos distintos**, todos verdes. Cobrir leitura/importação, alvo marcado e card com fonte, revisão, recarga com evento persistido, troca de idioma sem vazamento, capacidades sem sample e sem voz, situação disponível ou alternativa explícita, ida/volta da Campanha, offline, retomada de rede, atualização com resposta em curso. Asserir resultado e dados do perfil descartável, não só código HTTP ou aba aberta. Casos de funcionalidade nova ainda não entregue passam como novos critérios das missões correspondentes (não desabilitar teste de regressão existente nem contar aviso como situação cumprida).
- [ ] Matriz dos 12+ casos com de/ja/ar, desktop 1280 px e celular 390×844, site sem IA, capacidades do Artifact simuladas, rede cortada, versão da aplicação. Gravar captura da primeira tarefa, de RTL e de tela de jogo nessa largura e log dos erros; **0 exceções de página não esperadas** nos roteiros. O gate inicial tem pelo menos um percurso importação → card → revisão → recarga e um caso offline (#126), antes de 12/12; gate completo até 19/12. Não confundir simulação com teste do Artifact real.
- [ ] Medir em build atual, na mesma máquina/perfil, HTML em bytes, recursos efetivamente transferidos frio/quente, tempo até primeira tarefa e primeiro quadro do jogo (3 rodadas, informar mediana e pior); registrar D-86. `wc -c dist/index.html dist/artifact.html` e relatório de rede/tempo do navegador reproduzíveis. Nos PRs seguintes, HTML do Artifact ≤16.000.000 bytes e aumento >5% de HTML/bytes iniciais exige justificativa e revisão explícita, não um número de 2026-12-04 tratado como baseline nova.
- [ ] Emitir inventário por workstream e pendência: código/integrado/disponível/uso, link de prova, dono e próxima ação/data. Conferir IDs e specs do `docs/program-state.json` (em particular W19 ausente e dependência W20, W24 da #122, numeração da #168), contar as caixas reais em `docs/specs/` e `docs/INSIGHTS-CHECKLIST.md`, registrar diferença das 39/35 da fotografia inicial. Corrigir os registros ativos comprovadamente defasados sem apagar decisões/checkboxes históricos; itens encerrados só com evidência ou rejeição motivada. Incluir prova de que rota falha quando um dado esperado está ausente (teste do próprio gate).
- [ ] Definir como operador e revisor repetem o roteiro por versão, inclusive teste físico pendente da #126 e #122. Esclarecer D-07/D-70 para tarefas proporcionais: se propuser simplificação, publicar ADR e revisar `src/lib/specs.test.ts` junto; até lá mantê-lo verde sem aumentar a lista LEGACY/forjar ciclos.

**Dependências:** nenhuma para iniciar; reutilizar #126 (harness e laudo) e #122 (roteiro de jogo), sem ocupar sua implementação. Gate inicial destrava M2/M3; medição inicial destrava o ensaio M6; M4 usa matriz/teste.

**Tamanho:** M.

**Riscos:** gate enorme atrasar o aluno; testar só captura/mocks; instabilidade de browser/teste em máquina compartilhada; repetir cobertura já entregue. Mitigar com 12 casos úteis, fixtures pequenas, comando único e verificação independente de falha deliberada.

**Equipe sugerida:** pesquisa paralela curta de cobertura (Codex no código/testes, Gemini na jornada e nas specs), arquitetura para escolher os casos e critérios sob D-07/D-43, implementação no harness pelo dono, revisão por outra IA (executa comando e comprova que o teste falha quando deveria). Não vale torneio de frameworks.

**Arquivos/áreas:** `scripts/pwa/` em conjunto com W22, casos de estudo em módulos do harness, `vitest.config.ts`, `package.json`/CI só se necessário; relatórios de versões e documentos do programa por PR aditivo. Demais códigos somente leitura.

**Fora do escopo:** reescrever o app, resolver todos os achados de sync/UI nesta issue, outro runner de navegador/worker, publicação, trocar FSRS, preencher caixas por quantidade.

---

## M2 — Proteja e recupere o progresso

**Objetivo:** um histórico por idioma que sobreviva a queda de rede, cota cheia, aparelhos diferentes e atualização; cópia integral que se restaura sem transformar cards existentes em novos.

**Por que agora:** `server/syncMerge.mjs:30–64` une eventos mas escolhe o maior contador do dia e um ramo de card; a sonda do diagnóstico dá 4 para 3+4 revisões independentes. `src/lib/store.ts` tem limite/erros de gravação e `src/views/ExportData.tsx` exporta subconjunto, não restaura agenda. A W19 relata backend ligado em 03/12, mas falta convergência real entre portas; #215 já relata Google e #126 flush/atualização, portanto testar em vez de recriar.

**Critérios de aceite:**
- [ ] Ampliar `src/lib/{sync,syncMerge,events}.test.ts` e testes de persistência/restore novos, rodar `npx vitest run src/lib/sync.test.ts src/lib/syncMerge.test.ts src/lib/events.test.ts` mais suites novas e gate M1. Casos: duas abas simultâneas, cota cheia/erro de escrita/recarga imediata, cursor não avança e fila não limpa sem confirmação, reenvio idempotente, página de **>1.000 cards** (usar ao menos 1.001), semeadura de aparelho novo sem sobrepor perfil, troca de de/ja/ar, tombstone preservado. Inventário e diff canônico antes/depois: 100% dos IDs esperados, 0 duplicados e 0 língua indevida.
- [ ] Em dois clientes descartáveis, 3 e 4 revisões independentes do mesmo dia geram 7 eventos distintos e contador 7, nova entrega dos mesmos registros continua 7; casos de histórico antigo sem eventos suficientes mostram limite/estimativa. Duas notas concorrentes no mesmo card mantêm ambos os eventos, convergem para a mesma agenda com conflito informado; decisão auditável, sem recalcular FSRS no servidor. Testar também save global (inventário/ledger, quests e demais namespaces `rpg/*` do inventário vigente), sem duplicar operação de jogo.
- [ ] Backup versionado e restauração em perfil vazio de teste: manifesto de todas as coleções pessoais atuais (inclui eventos, estado FSRS, perfis, dias, lexicon, cena, voz, exp, cefr, saves RPG, exclusões e demais chaves inventariadas no código); comparar documentos/IDs/estado/agenda por coleção antes e depois, **100% preservados**. Falha parcial/cópia truncada deve rejeitar ou informar incompletude, não retornar sucesso. Testar restauração de cópia legada e proteção do perfil existente; importação D-60 continua caminho de cards novos, não mecanismo de restore.
- [ ] #126: no gate de navegador, 3 revisões offline, retorno de rede, duas abas, atualização A→B com resposta pendente e retomada. 3 IDs enviados exatamente uma vez no resultado lógico, sem perda de rascunho/sessão/save. Verificar não haver progresso privado em cache público. Reutilizar casos de `scripts/pwa/revisao-e2e.mjs`; testar Postgres descartável local para ida/volta, não só banco em memória.
- [ ] Até 09/01, operador e Caio com autorização executam o mesmo roteiro na **versão publicada**, duas portas (site/PWA e Artifact) e dois aparelhos, idioma/perfil de teste isolados, com backup validado antes, conector D-37 e acesso já configurado. Laudo com versões, ids anonimizados/contagens e agenda inicial/final: 3 revisões offline chegam, 100% dos IDs esperados, 0 duplicação ou mistura, conflito exibido se injetado, restore recupera o perfil descartável. Se não houver acesso real, registrar exatamente qual prova ficou pendente e janela de retomada; D-73 continua recuperação controlada até essa prova. Nunca testar destrutivamente com o único histórico do Caio.

**Dependências:** primeiro gate M1; #126 dona do SW/cache/atualização, #168/RPG confirma inventário de saves. Até o primeiro marco de 12–19/12, publicar contrato de confirmação de gravação, erro e retorno para M3 com fixtures; M3 ensaia em paralelo, fecha só após prova M2. M5 depende do ambiente e M6 de saves/retorno.

**Tamanho:** G.

**Riscos:** perda silenciosa ou sobrescrita de perfil, recálculo de memória indevido, credencial vazada, dois mecanismos competindo. Mitigar com cópia testada, ambiente isolado e revisão D-43 reforçada; operador é quem configura e usa conector, não entrega segredos aos agentes.

**Equipe sugerida:** pesquisa paralela inventaria namespaces (uma IA lê estado/eventos, outra RPG/PWA e formatos), arquitetura define autoridade, conflito e manifesto; implementação única do W19 em fatias (persistência/restore, fusão e semeadura), revisão independente de integridade antes de integrar e ensaio de falhas. Sem torneio de motores de sync.

**Arquivos/áreas:** `src/lib/{store,sync,events}.ts`, `server/{sync,syncMerge,mcp}.mjs`, `src/views/{ExportData,SyncPanel}.tsx`, testes e migração necessária em `db/migrations/`; `state.tsx`, contratos, `server/static.mjs` só por PR serial conforme tabela de donos. #126 integra mudanças de flush/worker; dono RPG confirma e adapta saves se necessário. M2 não assume código das frentes.

**Fora do escopo:** outro OAuth/backend/cache, FSRS no servidor, mudar nota ou review log, nova voz paga, alterar economia, acesso ao histórico pessoal sem permissão, apagar D-73 antes da convergência comprovada.

---

## M3 — Faça Hoje/Jogar entregar uma sessão

**Objetivo:** abrir o app, encontrar a primeira tarefa e completar uma sessão de cerca de 15 min sem IA obrigatória; continuar no jogo ou no estudo sem perder progresso, inclusive em escrita não latina.

**Por que agora:** `src/lib/director.ts:33`, `src/views/Today.tsx:74–82` e `Read.tsx:49` deixam lacunas no percurso I-107 (3 min na aba não são missão); `src/views/Bridges.tsx:64–65` conta geração como leitura. Na base, `App.tsx:25–26` lista 15 abas; a main já abre Jogar e tem hashchange (#286), HUD W23 e conversa guiada (#288, `src/lib/speech/guided.ts`). Aproveitar, não desmontar o jogo.

**Critérios de aceite:**
- [ ] Torneio curto de 2 protótipos da entrada Hoje/Jogar com **mesmo** roteiro e perfis de/ja/ar; escolher por número de passos até primeira tarefa, sucesso do roteiro e capturas 390×844 e 1280 px. Na implementação vencedora: ≤5 destinos principais visíveis a 390 px, botão da primeira tarefa acima da dobra em 390×844, 0 corte/overflow horizontal de navegação nas duas larguras. Rotas/hashes antigos, entrada direta Jogar e ferramentas dentro do destino continuam alcançáveis; registrar lista de rotas antigas e teste de abrir todas.
- [ ] Gate M1 em perfil limpo de cada de/ja/ar sem sample: texto real com fonte (ou texto pessoal identificado) → selecionar 1–3 cards de frase i+1 com alvo/glosa PT → revisão → escuta com tentativa e feedback → situação curta guiada com objetivo cumprido e retorno. Provar os registros em `l-<lang>/{texts,cards,events,days}/*` e recarga, não só tempo de aba. Roteiro de cerca de 15 min (registrar minutos e passo de saída), repetir offline com material baixado; M4/M5 estendem o mesmo contrato e M7 prova 25/25 até 27/02.
- [ ] Site sem IA/sem voz/sem corpus oferece alternativa possível (conteúdo curado, importação, revisão ou tutoria indicada no Artifact), sem botão essencial que leve a tela morta. Quando modo da situação for escolha guiada, rotular como tal e exigir tentativa e objetivo validado pelo código; não afirmar fala livre. Usar a mesma ação compartilhada ao voltar da estação/NPC de #122/#168, sem motor novo. Artifact real em de/ja/ar: operador/publicador + Caio registram três missões abertas completas com sample e percurso local equivalente, com D-37; mock não dá aceite real.
- [ ] Ampliar `director.test.ts`, `src/lib/cefr/report.test.ts` e suites de eventos/classificação. A sonda sintética de I-107 do diagnóstico (7 turnos digitados, 5 cards Estúdio, 1 card sem lapso, nenhum teste de 7 dias) não pode indicar retenção comprovada. Clique/mera geração de ponte/180 s de aba não contam como conclusão; cenário com objetivo, recuperação sem pista, acerto assistido e tentativa são distinguíveis. Ciclo 4/3/2 ou treino sem ASR/autoavaliação não vira evidência de fala independente; teste de `Train.tsx` pela origem do evento e classificação (não alterar pesos XP). Resultado por idioma com denominador/fonte e estados não medido/declarado/confirmado.
- [ ] Testar três papéis de idioma: 1–3 em foco (aviso/rodízio e blocos separados para duas fracas próximas), manutenção com prazo correto, revisões vencidas e input curto completado (não só cards), "depois" sem cobrança. Perfil de teste com 25 cadernos, duas línguas próximas: contraste distingue par efetivamente treinado de drill genérico; ponte curada funciona sem IA quando disponível e botão de abrir alternativa quando não. Painel por língua distingue meta CEFR, nível escolhido e avaliação observada, dias/reativações e denominador, cobertura, escuta e retenção; 0 soma cruzada de idiomas. Ver `docs/poliglotismo.md`.
- [ ] Até 19/12 publicar esquema mínimo de texto/situação/cena/glosa/IDs e tentativa/conclusão para M4 e interface de busca/escuta para M5; uma fixture executável de cada tipo nos três pilotos, validada por teste. Na segunda fatia, teste e captura comprovam mesmo percurso após a prova M2, com capa/rota do jogo preservadas.

**Dependências:** M1 primeiro gate, M2 contrato e prova para fechar; #126 descarga/cache do material; #122/#168 usam as mesmas ações; esquema libera M4 e atividade libera M5. Pilotos inicialmente com material existente/curado e fixture de áudio autorizada, não esperar 25.

**Tamanho:** G em duas fatias M (entrada/contratos e sessão/evidência/manutenção).

**Riscos:** esconder funções úteis ao enxugar abas; inventar "missão pronta" com presença; refazer design do HUD ou mexer no estado durante M2. Mitigar com teste de rotas, comparação com UI atual e contrato de eventos, mudanças nos próprios consumidores.

**Equipe sugerida:** pesquisa paralela curta de UX e jornada pedagógica; arquitetura fixa rotas, capacidade e estados de conclusão; torneio de protótipo navegável em 390/1280 (duas IAs com perspectivas diferentes, avaliação cega por passos/roteiro/capturas, não por opinião); uma equipe implementa a variante escolhida, revisão independente de UX, RTL, evidência e contratos. Sem cinco implementações concorrentes.

**Arquivos/áreas:** `src/App.tsx`, `src/index.css`, `src/views/{Today,Read,Studio,Missions,Train,Produce,Bridges,Atlas,Progress}.tsx`, `src/lib/{director,polyglot}.ts`, `src/lib/cefr/report.ts`, `src/lib/scenario/` (contrato W06); provas nos testes correspondentes. M2 é dono de estado/eventos e #122/W23 do HUD/motor; M4 escreve conteúdo, M5 escuta/CorpusDictation e funções de voz/corpus. Integração por interfaces e PR serial, não edição cruzada.

**Fora do escopo:** endpoint LLM/BYOK novo, novo motor de cenários, reescrever singleton/App inteiro, apagar telas, novo algoritmo de pronúncia/XP, produzir todas as traduções, outra navegação RPG.

---

## M4 — Dê um piso de estudo aos 25 idiomas

**Objetivo:** nenhum dos 25 cadernos fica de fachada; todo idioma tem conteúdo correto, com fonte e atividade que funciona sem IA, e os pilotos ganham profundidade.

**Por que agora:** na base `716f397`, `src/data/lang/{packs,lex}/` tem 25 pares, mas só 12 idiomas têm ≥300 frases distintas com tradução PT; faltam no mínimo 2.338 nos outros 13, th tem 2, vi 14, sr 10; apenas 7 idiomas com packs de cenas prontos (`src/data/scenes/`). Recontar na main nova, atacar th/sr/vi/cs/ar/ko primeiro. O trabalho anterior dos W10/W18/W20 não deve ser refeito (segmentação ko/th/vi já foi corrigida).

**Critérios de aceite:**
- [ ] Gerar/commitar matriz em `docs/data/` com 25 linhas, comando reproduzível que cruza `src/lib/languages.ts`, packs, lex, `tx/cx`, textos, scenes, situações, fonte/licença/autor e IDs que M5 usará. Validar **25/25** packs e lex (incluindo carregamento pelo app), **≥300** frases distintas com tradução PT por idioma: deduplicar texto normalizado NFC, espaços/case apropriados à língua, não contar a mesma frase em vários lemas; mostrar denominador, distinguir PT de EN, original/derivado/sintético. Rodar `npx vitest run src/data/lang` e testes de consistência novos; regeneração em duas corridas do mesmo input gera mesmos IDs e contagens.
- [ ] **25/25** com ≥1 texto curto de fonte identificada, ≥1 cena com conteúdo no idioma, ≥1 situação curta com começo, tentativa, objetivo e conclusão sem IA. Reusar dados/contratos de W06/W07 e M3; validar em navegador por idioma com matriz passo/evento (não só existência de JSON). Glosas PT até A2. Em de/ja/ar e casos zh/ko/th/vi/he, verificar leitura, segmentação e direção de escrita com testes e capturas; quando houver dado confiável, kana/pinyin/leitura e transliteração corretas, sem inventar pronúncia.
- [ ] Revisar editorialmente pelo menos **20 frases por idioma** (500 no total; amostra registrada por ID antes da revisão, curadores distintos de quem gerou quando possível), idioma, tradução, registro e nível/adequação, licença e autoria; corrigir todos os erros apontados da amostra antes de aprovar o lote. Marcar fontes bloqueadas/motivo/alternativa, excluir itens sem permissão para uso, 0 vazamento de avaliação no treino (D-78). Registro lexical Kaikki/pares de proximidade adicionais não são requisito; distinguir falta de dado de zero erros.
- [ ] Testar pontes curadas de pares prioritários de transferência (por exemplo, es/it e de/nl, com origem e alvo identificados) e ao menos um falso amigo/contraste por par: atividade e feedback em fixture com M3, quiz conta só tentativa real. Não calibrar matriz sem dados. Os primeiros lotes incluem de/ja/ar para ensaio M3/M5 e fr para o circuito se possível.
- [ ] Verificar manifestação/download da #126 nos 25 (packs e lex carregam, conteúdo do piloto acessível offline após baixar; sem regressão do Artifact, preservar arquivos `lang/*`/D-38). Entregar a M5 lista de IDs/fontes com expectativa por idioma de ≥30 frases com áudio distinto e o relatório de lacunas. O aceite de M4 é o piso textual/visual/situacional e qualidade; o áudio **não** se dá por cumprido em M4: G3 exige laudo de M5.

**Dependências:** M1 gate; esquema M3 até 19/12 e contrato de download #126. Preparar contagem/fontes em paralelo desde dezembro; soltar lotes válidos progressivos para M5 até 20/02. Não esperar conclusão de M5 para liberar os lotes, não invadir o pipeline W20.

**Tamanho:** G (lotes pequenos por família/escrita, com priorização pelos piores dados).

**Riscos:** inflar com duplicatas/síntese, erro cultural ou licença, download bloqueado na nuvem/Mac, aumentar bundle/cache, contar "curso" sem sessão. Mitigar com auditoria reprodutível e amostra antes de gerar tudo, alternativa licenciada e teste por caderno.

**Equipe sugerida:** pesquisa paralela de fontes e curadoria por família/escrita (Gemini/Grok/Claude ou modelos disponíveis, revisor de licença separado), arquitetura W10/W18 para IDs e formatos existentes, implementações por **lotes de idiomas com arquivos distintos**, integrador único do gerador/registro, revisão de qualidade linguística independente (não se declarar falante nativo). Torneio só se houver duas abordagens de curadoria/segmentação com amostra idêntica, pontuar erros/tradução/cobertura/custo, escolher por evidência.

**Arquivos/áreas:** `scripts/data/`, `src/data/lang/{packs,lex}/`, `src/data/{missions,scenes}/`, novos manifestos de texto e situações usados pela interface M3, matriz em `docs/data/` (M4 escreve conteúdo, M5 relatório de corpus/áudio separado). `languages.ts` consulta; formato/contrato sob revisão antes do lote. #126 é dona de download/cache, M3 de tela da sessão, M5 de fontes do servidor/áudio.

**Fora do escopo:** 25 certificações B1, todos em foco, dezenas de milhares de frases por língua, cadastro Common Voice como condição, preencher Kaikki à força, copiar dataset não autorizado, 25 cidades 3D próprias, novo motor de tradução.

---

## M5 — Faça o corpus ensinar com voz

**Objetivo:** o aluno ouve uma frase, tenta, recebe feedback e aprende com ela em outra atividade; a voz tem origem conhecida e o diretório de corpus passa de infraestrutura a estudo diário.

**Por que agora:** W20 tem importador, API e painel (`scripts/corpus/`, `server/corpus.mjs`, `src/views/CorpusDictation.tsx`), mas a base auditada responde [] tanto em erro como em ausência (`src/lib/corpus/client.ts:22–38`); a sonda `dictationScore` não penaliza palavra extra e zera japonês por um caractere. Operação no magalu e diretor não comprovados. D-90/D-93 na main (`server/tts.mjs`, `server/convai.mjs`) e PWA já cobrem cache/teto e voz; não contratar fornecedor novo.

**Critérios de aceite:**
- [ ] Primeiro alemão: executar W20/migration 003 e importação licenciada FLEURS train/dev + Lingua Libre em Postgres e pasta de mídia descartáveis, com comando de `docs/specs/W20-corpus-engine.md`; repetir mesma importação (0 duplicatas/alterações de hash indevidas). `node scripts/corpus/report.mjs` com origem/URL de teste conforme o script; registrar contagens por tipo (sentença/gravação/palavra, fonte/licença/idioma) e reproduzir na UI áudio, tentativa, feedback, `dictation` no log e palavra. Operador repete fatia e relatório com `--from` no site real; falta de acesso é pendência da prova operacional, não prova de catálogo zero.
- [ ] Junto de M4, matriz comprova **25/25 com ≥30** frases distintas com áudio distinto reproduzível por língua, mais **≥100** frases com voz humana em **cada** de/ja/ar (fr adicional se houver). Contar frases normalizadas e IDs/hash de gravação sem duplicar, excluir itens de palavra isolada e áudios que falharam do piso de frases, mostrar humanos/sintéticos separados, fonte/licença/autor e UI de crédito, zero avaliação no treino (D-78). Testar reprodução dos itens contados no ambiente de teste e verificar amostra em aparelhos reais; publicar relatório de disponibilidade por versão/porta. Alternativas autorizadas (áudio curado ou voz do sistema identificada, sem compras novas) são explicitadas, déficit humano permanece déficit; não contar existência de link/manifesto como reprodução.
- [ ] Teste de ditado e falha de áudio em de/ja/ar, zh/th/vi: `npx vitest run src/lib/corpus src/lib/speech` mais testes UI. Frase correta = acerto total, inserir palavras indevidas reduz score, 1 caractere trocado numa frase japonesa longa gera erro parcial, não 0 arbitrário, tokenização apropriada por escrita; erro de áudio/503/filtro vazio/sem rede têm estados distintos, não geram escuta comprovada sem som entregue e tentativa. Nota descrita como comparação de texto, não pronúncia. Validar limites, feedback e origem da evidência em fixtures.
- [ ] Busca adaptativa usa domínio/lemas, tamanho e nível/contexto pelo diretor (interface M3; testar em três perfis, seleção observável e fallback se catálogo vazio); evidência do mesmo ID de frase em ditado e **outra habilidade em dia distinto**, sem duplicar XP, e criação de card FSRS com fonte/licença em `ctx`. Teste ponta a ponta: áudio → tentativa → conferência → card → segunda atividade → log do caderno após recarga. M3 encaixa chamada ao diretor, ou M5 recebe esse arquivo após M3; M5 não o edita em paralelo.
- [ ] Voz selecionada da D-79 é usada no caminho já aprovado D-90/D-93 quando habilitado; fallback informado quando não; teste de duas reproduções da mesma chave (mock do serviço pago: segunda não chama geração, teto impede nova), seleção de voz/idioma isolada, modo offline #126 só usa mídia autorizada já baixada. Sem exposição de chaves nem nova despesa. Laudo de de/ja/ar e disponibilidade dos 25 distingue sistema, arquivo humano e TTS.

**Dependências:** ambiente/autoridade M2 (ambiente descartável antes da prova real), IDs/lotes M4, atividade M3, cache #126; entrada antecipada em janeiro com importação de de e testes locais. Aceite G3 até 20/02 após últimos lotes. M6 recebe interface licenciada de áudio/tentativa.

**Tamanho:** G.

**Riscos:** volumes grandes e fontes inacessíveis, custos de TTS, medida incorreta para CJK/RTL, licença incompatível com re-hospedagem, serviço desligado mascarado como catálogo vazio. Mitigar primeiro com corrida pequena, relatório por ID/licença, limite de mídia e caches vigentes e teste de erro.

**Equipe sugerida:** pesquisa paralela de fontes e escuta/segmentação por escrita; arquitetura usa W20 e interface M3, implementação dividida em ingestão (servidor/dados) e atividade de escuta (UI/correção) com integrador; revisão independente confere amostra/licenças, casos de nota e logs; pode haver torneio pequeno de segmentação/alinhamento sobre frases fixas de várias escritas, ganhar por taxa de erro e comportamento explicável, não por número de fontes.

**Arquivos/áreas:** `scripts/corpus/`, `db/migrations/003_corpus.sql` (e alteração aditiva se necessária), `server/corpus.mjs`, `src/lib/corpus/`, `src/views/{Listen,CorpusDictation,HumanVoices,WordSheet}.tsx`, `docs/data/corpus.md` e matriz de áudio. Voz D-90/D-93 sob dono existente (`src/lib/speech/eleven.ts`, `server/{tts,convai}.mjs`); `server/static.mjs`, diretor, estado, geradores de pack e `scripts/data/seg.py` são pedidos de integração a seus donos, não edição paralela.

**Fora do escopo:** importar todo Grupo A de uma vez, gigabytes no Git, redistribuir CoVoST/Common Voice contra D-78, comprar serviço/voz/ASR, nota de pronúncia pela transcrição, novo sync/cache/FSRS.

---

## M6 — Entregue duas regiões e Freiburg em nível de jogo

**Objetivo:** completar o circuito jogável de/fr já iniciado na #122 e uma experiência situada na Freiburg da #168, com arte coerente, pessoas, controles confortáveis e tarefas que ensinam. Não é outra missão de construir mapa-múndi.

**Por que agora:** qualidade visual é pedido central, com evidência do custo do HD antigo (`docs/evidencias/issue-115/README.md`, 6,52 milhões de triângulos). No histórico main, `9b6b6ef:src/views/worldConnected/` e `src/lib/world/regionCatalog.ts` já dão de/fr, W23/HUD já entrega atividades, RPG já tem mecânicas/quests/vozes. Falta unir experiência e aprendizagem com a régua física, não esperar 25 cidades. W21 de/es permanece como opção/fallback.

**Critérios de aceite:**
- [ ] Rodar testes existentes de W21/W24 e RPG na main integrada (`npx vitest run src/lib/world src/views/worldConnected src/lib/rpg`) e roteiro de navegação da #122; confirmar ida de/fr a pé e pelo atlas, chegada navegável, retorno ao próprio caderno, visita sem ler/gravar outro `l-<lang>/` nem pagar XP, mudança de idioma só explícita. Check de 10 travessias alternadas: 0 erro de caderno, 0 cena dupla ativa, ≤1 vizinha em pré-carga, não acumular texturas/geometrias/listeners de modo sustentado (contadores no mesmo ponto depois de cada volta, recursos de região descartada liberados); testar clique/toque, joystick/teclado, retorno de diálogo, reload e save com M2. Destinos planejados não iniciam viagem; es W21 continua acessível.
- [ ] Capturas comparáveis de cenário de/fr (praça, estrada, interação) e rota situada de Freiburg, nas mesmas posições/luz/modo, desktop e 390×844. Aplicar direção pictórica PBR/arte modular da D-94, preservando as escolhas da #168. Revisor verifica em cada captura: 0 botão/canvas cortado, placa/objetivo legíveis, avatar e NPC não atravessam obstáculo no teste de movimento; captura de antes/depois e trecho de navegação mostram coesão, animação/câmera e tarefa executável. Caio escolhe a versão mais coerente em comparação com a anterior e completa **3/3 tarefas** (andar, dialogar, voltar) sem ajuda de navegação; registrar escolhas, dificuldade e aparelho. Não confundir opinião editorial da IA com playtest do Caio.
- [ ] Em cada região própria aprovada (de/fr; percurso Freiburg respeita seu design), **≥3 interações de estudo executáveis** (treino, escuta, situação de comunicação; ao menos uma com tentativa e consequência no próprio jogo). Demonstrar ida → ação/objetivo → evidência → retorno/reabertura preservando posição segura e caderno. Teste de revisão/escuta usa os caminhos comuns `src/views/reviewCore.ts` e `listenCore.ts` da main, que gravam `meta.where = 'mundo'`; outros encontros registram modalidade, assistência e tentativa/objetivo reais, não inventar marca paralela. Conferir log por ID antes/depois e o estado RPG: 0 créditos duplicados; XP/CEFR não nasce de moeda, quest ou visita; uma ação com consequência narrativa usa o ledger D-91. Usar rádio, duelo, conversa guiada, NPC/quest dos donos (p. ex. tarefa da padaria/mercado), sem criar 3 interfaces redundantes.
- [ ] Medição de **Android médio físico** definido no primeiro ensaio (I-171), percurso fixo 60 s modo Leve por região, com aparelho/modelo, SO, versão D-86, resolução/DPR, modo, fps médio, p50/p95; ≥30 fps médios e p95 alvo ≤33,3 ms, 0 travamento; repetir travessias e verificar estabilidade no mesmo aparelho. Registrar também desktop/alto e queda automática de qualidade. Laudo histórico/SwiftShader só serve para comparação/contadores, não aprova desempenho físico. Operador/publicador prepara versão; Caio agenda primeiro ensaio até 23/01, novo teste até 27/02.
- [ ] Medir **todos os passes** (inclusive sombra/pós/UI 3D) segundo a spec da #122: Leve ≤80 draw calls/60.000 triângulos/quadro, Alto ≤140/150.000; ≤3/5 MB (decimal) de ativos por região cache frio incluindo dependências/decoders, bytes frio/quente registrados, Artifact ≤16.000.000 bytes e ≤3 MB referenciados por região, **0 novos binários de região no Artifact nesta fatia**. Registrar máximos do percurso e orçamento, `wc -c dist/artifact.html`; fallback com site sem pacote HD, sem WebGL, modo 2.5D e Artifact leve/beta, sem quebrar atividades essenciais/cache #126 e D-37 (simulação local + verificação na versão real). Não forçar fotogrametria nem downgrade universal para 2D.

**Dependências:** #122 dona do motor/atlas, #168/Freiburg, #141 e frentes NPC/cenário/HUD/RPG donas da arte, rotina, diálogos e quests; M1 medidor, M2 saves, M3 rotas/atividade, M5 voz/licença, #126 fallback/offline. Preparar ensaio desde 05/12; confirmar circuito e reaproveitar todo aceite já demonstrado pela #122. Publicação só coordenada pelos donos/operador.

**Tamanho:** G (capacidade já reservada às frentes; complemento M de integração/aceite, reduzir se os laudos existentes satisfizerem critérios).

**Riscos:** repetir implementação já feita, mistura estética de ativos, FPS enganoso em software, usabilidade de toque, desvio para mais regiões em vez de profundidade. Manter escopo do circuito, orçamento como condição, validação física e responsabilidade atual dos arquivos.

**Equipe sugerida:** pesquisa/avaliação paralela das evidências #122, #141, #168 e W21/W23 (engine/performance e arte/experiência); arquitetura só da integração estudo↔mundo e da régua de testes, implementação pelos donos atuais dos pontos faltantes, revisão independente de isolamento, desempenho e qualidade. Torneio visual pequeno **somente** para acabamento ainda não decidido (duas variantes do mesmo local/percurso, sem reabrir estilo D-94 nem escolher por maior polígono, pontuar orçamento/legibilidade/coerência e playtest); aceitar torneios prévios que já provam a régua.

**Arquivos/áreas:** laudo, roteiro integração de M6; pontos de integração em `src/views/worldConnected/`, `src/views/world3d/{hud,talk}/`, `src/views/{World3D,CampaignRpg,Campaign}.tsx`, `src/lib/world/`, `public/world/`, `scripts/world/`, `src/lib/rpg/` por PR dos donos de #122/W21/W23/RPG, conforme mapa. M6 não cria outra árvore de regiões nem escreve esses arquivos enquanto o dono atua. M2 recebe saves, M3 rotas e M5 função de escuta; testes da ação comum sob esses donos.

**Fora do escopo:** substituir three, mapas/motores/arte de jogos existentes, multiplayer, 25 regiões prontas, kit HD no Artifact fora do limite, reescrever quests/voz/loja/HUD, revogar economia ou congelar RPG-01…31, ampliar profissões/biomas por conta da #137. I-166…171 seguem rastreados; expansão do Grupo A (I-167) após circuito e régua aprovados.

---

## M7 — Comprove uso e memória real

**Objetivo:** provar se o Caio consegue estudar com vontade de voltar, conservar o que aprendeu e decidir com dados o próximo trimestre; não confundir nível do jogo com B1.

**Por que agora:** I-108 ainda espera semana de uso; `src/lib/integration.test.ts` testa módulos, `src/lib/cefr/report.ts:57–74` usa proxy de memória, e `docs/experiments/E01-recuperacao-x-releitura.md` espera primeiro registro. Começar medidas cedo para ter a janela de 30 dias, mesmo enquanto conteúdo e jogo são refinados.

**Critérios de aceite:**
- [ ] Até 24/01 iniciar E01 e coorte independente após gate M1, confiança M2 e piloto M3 (uso consentido; combinar janela já no primeiro ensaio até 23/01). Semana em 1–3 idiomas de foco com **≥5/7 dias** de estudo efetivo; alemão ≥1 texto real com fonte na semana, ≥5 frases i+1 verificadas, ≥5 dias com situação comunicativa tentada e ≥1 concluída; separar fala/escrita/ajuda. Registrar data/idioma/minutos/tentativa/resultado/evento, não tempo de aba. Relatório I-107 de 7/7 à parte, 5/7 não dá seu aceite. Nas últimas 4 semanas ≥80% das reativações de manutenção previstas realizadas no prazo (n/N por idioma, se nenhum "não se aplica").
- [ ] Definir antes da coleta **30 itens novos** de dificuldade comparável, sem rever cards respectivos nem reaprender até o teste independente a 7 dias, alvo **≥24/30 (80%)** sem pista da resposta. Laudo com lista/critério predefinido, datas, n, acerto/erro, atrasos, ajuda, reexposições acidentais e perdas, denominador original; não excluir fracassos para subir a taxa. Se não atingir, publicar o resultado e causa/hipótese de ajuste, manter G5 não atingida, sem alterar a nota ou fabricar eventos. Não usar o teste de 1 dia do E01 como prova desta coorte.
- [ ] Separadamente rodar E01 do Laboratório conforme protocolo (semente, braços de recuperação/releitura, 20 itens, janela 1/7/30 dias, desfecho primário 7 dias fixado; registrar correções manuais/tempo e perdas). Relatório por braço com itens retidos/minuto, proporção, IC/resultado mesmo sem vantagem; iniciar até 24/01 para alcançar 30 dias em fevereiro, repetir conforme o critério pré-registrado antes de mudar o método. Testes `npx vitest run src/lib/experiments.test.ts src/lib/experiments16.test.ts src/lib/cefr` + teste do roteiro de aquisição/relatório, dados sintéticos rotulados. Não contar E01 sem medidas reais nem fazer A/B pós-escolhido.
- [ ] Para alemão e cada idioma de foco, **2 avaliações** comparáveis (início/fim) de compreensão e produção, com critérios constantes, amostra, tempo/ajuda/resultado; painel/relatório por idioma separa nível pretendido, declarado e examinado, competência/minuto, retenção com denominador e falta de medida. Dados privados ficam no aparelho/relato consentido e agregado, não no Git.
- [ ] Até 27/02, repetir a jornada G2 com os **25/25** no site/PWA sem IA, em perfis limpos com conteúdo M4/M5 (roteiro de cerca de 15 min, fonte → 1–3 cards i+1 → escuta tentada → situação cumprida → retorno e persistência); nos 3 pilotos de/ja/ar repetir offline após download e percurso local equivalente no Artifact + missões reais já solicitadas M3, aproveitando provas da mesma versão. Matriz 25 linhas com passos/eventos completos; não contar a simples abertura. Conferir laudos de G1 e G4 (incluindo #122/#126, M6 teste físico) e G3 com relatório das 25 línguas. Publicar documentalmente resultado G1–G5 até 05/03, **sem declarar meta atingida** sem medição real; indicar atritos observados com passo para reproduzir, responsável, prioridade e próxima data.

**Dependências:** M1–M3 para piloto seguro; M4/M5/M6 para a confirmação final, não para começar E01. #126 determina roteiro offline, #122/#168 determinam playtest; disponibilidade consentida do Caio/operador indispensável para uso real. Se indisponível, concluir ensaios locais, protocolo e inventário das medidas faltantes; marcar G5 pendente, não simular aprendizagem.

**Tamanho:** M de trabalho + intervalo de observação (1/7/30 dias e janela de uso).

**Riscos:** amostra pequena, viés de escolha de itens, estudo interrompido, misturar visitas com prática ou progresso declarado/medido, tirar conclusão causal de uma semana. Fixar protocolo/denominador antes, relatar negativamente também, registrar limitações e exposição acidental; separar recuperação independente de E01.

**Equipe sugerida:** pesquisa paralela curta sobre métricas e auditoria de evidência já existente W13, arquitetura de protocolo/relatório (mantém E01, coorte separada), implementação pequena de roteiro/relatório no W13 e coleta pelo Caio, revisão independente (confere seleção, logs e contas, não dados pessoais), sem torneio de algoritmos ou de pontuação.

**Arquivos/áreas:** `docs/experiments/`, `src/views/Lab.tsx`, `src/lib/experiments*.ts` e novos testes/relatório de aprendizagem; `src/lib/cefr/report.ts` é de M3 até a segunda fatia, depois revisão/ajuste serial se necessário. M7 lê logs e matriz, não edita diretor, sync, pack, corpus nem mundo. Correções de atrito voltam em issues aos donos, com reprodução, não sprint paralelo no mesmo arquivo.

**Fora do escopo:** forjar uso, obrigar 25 línguas em foco, prometer certificação B1/C1 no trimestre, calibrar FSRS/pesos/domínio sem histórico (D-14/W09), interpretar XP/job/euro como proficiência, expandir produto ou publicar dados do aluno.
