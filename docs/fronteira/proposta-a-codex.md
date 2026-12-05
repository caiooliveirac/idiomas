# Proposta A — da engenharia pronta ao estudo que funciona

**Issue #139, t1 da missão #137 · Codex · 05/12/2026.** Base auditada: `716f397004d2f58a5ce8c118813f5327be202a08` (branch `agente/139-escrever-a-proposta-a-diagnostico-pelo-c`). Horizonte proposto: dezembro/2026 a março/2027.

## Conclusão primeiro

**Não estamos diante de um protótipo vazio. Estamos diante de um produto com um núcleo forte, duas portas de entrada desiguais e uma enorme dívida de entrega.** O aluno já pode colar um texto, marcar uma palavra, criar e revisar um card segundo FSRS-6 e retomar o estudo; fiz essa jornada no build local, com persistência e eventos. O motor de missões, o domínio e o RPG também têm regras e testes de verdade. Mas abrir uma aba não equivale a conseguir estudar nela: no site, as missões dependem de um Claude que não está lá; o ditado de corpus desaparece sem banco; as vozes de catálogo não são as vozes usadas no estudo. No Artifact, a IA existe por capacidade do hospedeiro, mas o HD e serviços externos não estão garantidos.

Os 25 idiomas existem como dados (329.210 lemas somados, 46.268 associações lema↔frase traduzida), não como 25 cursos B1 completos. Há **7 idiomas com cenas prontas, 2 com cidade própria e apenas 1 com mp3 locais**. Os outros 23 mundos são genéricos. A tradução portuguesa é especialmente escassa em alguns pacotes. O mapa-múndi e o offline já têm missões próprias (#122 e #126); a proposta é fazê-las convergir com a aprendizagem e não abrir duas novas implementações concorrentes.

**Minha aposta para os próximos três meses:** (1) um progresso que não se perde, (2) uma sessão curta de estudo que realmente fecha o ciclo nas duas portas, (3) piso de conteúdo e áudio para os 25, (4) duas cidades com experiência de jogo comprovada em celular, não 25 vitrines pesadas, (5) mensuração de retenção real. Trabalhar em 1–3 idiomas em foco, com manutenção dos demais, como em [poliglotismo](../poliglotismo.md). A meta B1 × 25 e C1 de alemão é de competência acumulada, não uma promessa de fluência em 90 dias.

A conclusão não é “reescrever tudo”: preservar o agendador, o contrato de eventos e o motor de cenários. O salto exige menos iniciativas simultâneas e critérios de pronto que o Caio consiga experimentar, inclusive a indicação honesta de indisponibilidade. As recomendações abaixo são **candidatas**, não decisões já tomadas em #137.

### Escopo e validade das evidências

- Li [CLAUDE](../../CLAUDE.md), [README](../../README.md), [ROADMAP](../../ROADMAP.md), [DECISIONS](../../DECISIONS.md) até D-87 (incluindo adendos D-85), [FINDINGS](../../FINDINGS.md) até I-174, as [specs](../specs/), [program-state](../program-state.json), [INSIGHTS-CHECKLIST](../INSIGHTS-CHECKLIST.md), [poliglotismo](../poliglotismo.md) e a [revisão P4](../reviews/2026-12-03-P4-W01-W02.md). As specs são hipóteses do que deveria estar entregue; não contam como prova de execução nesta rodada.
- `gh` não está instalado, e não há acesso ao GitHub/produção, banco magalu, ArtifactData ou às capacidades do Artifact. Usei `git log -25 --oneline` e os arquivos no checkout. #122 e #126 estão em andamento conforme o dossiê; não afirmo status de PR remoto. O log local inclui `f59a2b6` (#116, Plaza Mayor), `4f49a29` (#119, pessoas HD), `d09f1ca` (#95, novos pacotes ko/th/vi) e `716f397` (#125, manifest/ícones). Não assumi as alterações de outras partes da missão como já entregues.
- **T** = teste automatizado executado pelo check (ambiente Node, inclusive testes com doubles de serviços); **L** = leitura/contagem e encadeamento de imports, sem afirmar execução; **N** = navegação/exercício no Chromium e/ou HTTP local. Só N de um fluxo concluído comprova sua ponta a ponta nesta rodada nesse ambiente. A matriz separa isso de teste do motor. Evidência histórica da spec ou de outro PR é rotulada como tal. Não fiz deploy, chamadas a provedores pagos ou acesso a dados pessoais.
- Esta é a peça de pesquisa t1 inteira (conclusão, evidências, opções descartadas, riscos e prioridades), concentrada no único arquivo pedido pelos critérios específicos de #139.

## 1. Saúde medida

### Execução, não promessa

Node v24.23.0, npm 11.21.3, dependências já instaladas (`node_modules` presente, `npm ci` dispensado). Na auditoria inicial, `npm run check` passou em 45,547 s (Vitest 41,96 s) e `npm run build` em 4,002 s (Vite 3,18 s). A primeira tentativa de cronometrar usou `/usr/bin/time`, inexistente (`/bin/bash: line 1: /usr/bin/time: No such file or directory`); não chegou a rodar npm nessa tentativa. Todos os tempos de parede válidos foram medidos pelo `time` do Bash.

**Rodada de correção (#139):** depois da auditoria verde, o check do orquestrador falhou por `TestTimeoutError: Test timed out in 5000ms.` em `src/data/lang/lex.test.ts:36` (947 passaram, 3 pulados, 1 falhou; Vitest 69,26 s, conforme log da issue). Na repetição local desta rodada o mesmo teste dos 25 pares de JSON levou 5,203 s, com a mesma falha de timeout; os outros 947 passaram e 3 foram pulados (check exit 1, 57,394 s; Vitest 49,42 s). O build não foi executado nessa tentativa, pois o check falhou. Conforme autorização específica do dono, aumentei **apenas** o timeout desse `it` para 30 s em `src/data/lang/lex.test.ts:53`, com comentário sobre a concorrência no servidor compartilhado. Nenhuma asserção, dado, timeout global ou código de produto mudou. A suíte isolada (`npx --no-install vitest run src/data/lang/lex.test.ts`) passou: 3/3 testes, 9,81 s de duração do Vitest. Em seguida, a verificação completa ficou verde:

| Comando | Resultado observado na verificação final |
|---|---|
| `npm run check` (`package.json`: tsc → oxlint --deny-warnings → vitest run) | exit 0; 58,483 s (Vitest 53,06 s); **75/75 arquivos passaram, 948 testes passaram, 3 pulados, 951 total**, zero falhas. Sem erros do compilador/lint. |
| `npm run build` (Vite + `scripts/artifact.mjs`) | exit 0; 7,007 s; Vite 8.4.1 compilou 625 módulos em 5,36 s; inlining de JS e CSS; sem avisos ou erros nesta execução. |
| `du -sh dist; du -sb dist` | 15 MiB arredondados no disco; 14.647.929 bytes de tamanho aparente da árvore. |
| `dist/index.html` | 2.133.144 bytes (Vite: 2.133,14 kB; gzip 649,87 kB). |
| `dist/artifact.html` | 7.705.656 bytes (script: 7.525 KiB); ~48% de um teto de 16 MB decimais (D-01/D-85). |

Saída-chave do Vitest final:
```text
 Test Files  75 passed (75)
      Tests  948 passed | 3 skipped (951)
   Duration  53.06s (tests 77%, import 14%, transform 7%, worker 2%)
```

Os 3 skips são as duas variantes não alemãs do teste que exige gênero/plural/IPA alemães em `src/data/lang/pack.test.ts:133` (ja/ar) e o teste condicionado à presença do banner real de Blender 4.2.9 em `scripts/world/hd_people.test.mjs:79`. Não são falhas. O runner final indicou 75 workers isolados (~249 ms de startup cada; estimativa do próprio runner de ~18,41 s poupáveis sem isolamento — não medir como ganho nem desligar isolamento às cegas). Na auditoria inicial o build mostrou aviso informativo `[PLUGIN_TIMINGS]`: callbacks JS consumiram 2,3 s (72%), dos quais 2,1 s do Tailwind; não reapareceu na correção. Os tamanhos iniciais eram 2.133.143 bytes no site, 7.705.655 no Artifact e 14.647.927 na árvore dist; os dois HTML cresceram 1 byte cada, coerente com o `+` de árvore suja que `vite.config.ts` acrescenta à versão na hora do build. O conteúdo funcional é o mesmo da base auditada. O teste de léxico importa/globa todos os 50 JSON e parseia todos os pacotes; medir a estabilidade sob concorrência e investigar o custo no futuro, sem retirar cobertura nem afrouxar o restante do check. O limite localizado de 30 s reduz a fragilidade observada, não prova que a duração nunca voltará a excedê-lo.

### Distribuição dos testes

Contagem por arquivos que correspondem ao `include` de [vitest.config.ts](../../vitest.config.ts), não por casos. Todos os itens abaixo são da execução acima.

| Área (diretório) | Arquivos |
|---|---:|
| `src/lib/` diretamente: eventos, FSRS, diretor, sync/merge/MCP, integração, analytics, benchmark, export/import, inbox, bridge, experiments (2), versions/voices, specs | 18 |
| `src/lib/schedule/` | 6 |
| `src/lib/mastery/` | 7 |
| `src/lib/game/` | 7 |
| `src/lib/formats/` | 5 |
| `src/lib/visual/` | 6 |
| `src/lib/cefr/` | 4 |
| `src/lib/mining/` | 4 |
| `src/lib/lexicon/` | 3 |
| `src/lib/speech/` | 3 |
| `src/lib/scenario/` | 2 |
| `src/lib/world/` | 1 |
| `src/lib/corpus/` | 1 |
| `src/lib/agents/` | 1 |
| `src/data/lang/` | 3 |
| `server/` | 3 |
| `scripts/world/hd_people.test.mjs` | 1 |
| **Total** | **75** |

Lacunas: **0 testes dentro de `src/views/` (38 componentes TSX; 15 abas) e 0 em `src/views/world3d/`**; `src/state.tsx`, `src/lib/store.ts`, `src/lib/claude.ts` não têm teste próprio de ciclo de vida/capacidade real. Não há suíte Playwright/e2e no check. `src/lib/integration.test.ts` testa a sequência inteira dos *módulos*, mas o próprio cabeçalho exclui tela, db e sample. `server/static.test.ts` testa o resolvedor de áudio, não a aplicação HTTP inteira; `src/lib/sync.test.ts` usa memStore. Os `scripts/data/test_*.py`, `scripts/corpus/test_corpus.py` e o vitest separado em `scripts/cefr/` não entram no check. Não desprezar os testes existentes: são uma excelente rede para mudanças de lógica pura; falta uma rede para os encaixes.

### Sonda de uso real local (N)

Subi apenas `PORT=23139 node server/static.mjs` com token, banco, world/media externos e Forvo vazios; Chromium headless por Playwright (1280×800, ANGLE/SwiftShader **sem GPU**, contexto limpo, requisições externas do navegador bloqueadas). Usei o HTML do build, não um mock React. Resultados:

- HTTP `/health` → 200 `ok`; os **25/25** `/lang/<c>.json` e **25/25** `/lang/<c>.lex.json` → 200, JSON com `lang` esperado. `/api/corpus/stats` → **503** `{"error":"corpus desligado no servidor"}`; `/world/hd/manifest.json` → **404** `sem modelo`. São resultados deste servidor sem configuração, não diagnóstico do servidor de produção.
- Cliquei nas 14 abas fora da Campanha pelo nav e todas renderizaram conteúdo; Cards/Jogos vazios por falta de baralho; Hoje/Idiomas mostraram perfil inicial. “2 de 25 no B1 ou acima” num perfil novo é valor de `defaultGlobal` de/en, **não teste de proficiência** (`src/state.tsx`, `src/views/Atlas.tsx`).
- Ler → selecionar “Colar um texto meu” → `Der Hund läuft durch den Garten. Die Katze schläft auf dem Sofa.` → tocar Hund → fechar ficha → Concluir leitura: **91,7% de cobertura, 1 card novo, 12 palavras**. Cards → Virar: `der Hund · Pl. die Hunde · /hʊnt/` (dados reais do pacote); “Bom” → próximo em 10 min. Após 5,5 s e reload, **hoje 1 revisão**, 0 cards devidos, histórico preservado no localStorage. O lote de eventos gravado em `l-de/events/` continha `mark_word`, `card_add`, `read_done`, `encounter` (14 formas/lemas), `review` grade 3, estado 0→1, modelo 6. Caminho: `src/views/Read.tsx:119–160`, `src/views/Cards.tsx:71–75`, `src/lib/events.ts:342–369`, `src/lib/store.ts`.
- Duas observações de método: a primeira automação tentou concluir com a ficha aberta e o Playwright retornou `Locator.click: Timeout 30000ms exceeded` (painel fixo interceptou clique); refiz clicando “Fechar”, sem forçar eventos. Na segunda, recarreguei após 1,2 s: card e texto persistiram, contador “hoje” voltou a 0; na terceira, com 5,5 s, persistiu e os cinco eventos ficaram gravados. `saveDay` atrasa 1,5 s e o flush do log aguarda 4 s; há risco de perda/divergência de contadores se fechar cedo (não confundir com perda comprovada de card ou do log). Incluir reload abrupto nos testes de #126/sync.
- Campanha abriu “Altstadt am Markt” com canvas e opções 3D/2.5D, terminou “Montando a cidade…” sem mensagem de boneco indisponível. Sem erro JS na jornada corrigida. Não medi FPS nem completei uma missão: WebGL por software, sem `sample`, e o DOM pronto não comprova fidelidade gráfica.
- Reprodução: build → servidor local acima → Playwright Chromium (`uv run --no-project --with playwright`, `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`), steps pelos textos/botões e inspecionar somente localStorage da sessão de teste. Registrei os números e resultados aqui, sem adicionar scripts/capturas ao repo. Não é a semana I-108 nem teste do Artifact verdadeiro.

## 2. Matriz doc × realidade (W01–W21)

Régua: **funciona de ponta a ponta** = ao menos o núcleo citado demonstrado da entrada até dados/saída (indico o alcance); **pela metade** = implementação útil e ligada, mas há etapa importante por ligar, validar em UI, dados, ou serviço real; **existe mas não está ligado à UI ou ao servidor** = módulo sem ligação de produção para aquela função; **só no documento** = sem implementação correspondente. “Pela metade” não significa exatamente 50%; onde não houve exercício ponta a ponta, prefiro não dar certificação total. W14 não é uma spec deste programa: indicada para explicitar a lacuna de numeração.

| WS / promessa da spec/ROADMAP | O que o código tem, verificação e limite | Veredito |
|---|---|---|
| [W01](../specs/W01-eventos.md) · eventos/log imutável, CSV, testes | **T+N+L**: `src/lib/events.ts` (fila, merge por ID, flush), `src/views/Cards.tsx:75` e `src/views/Read.tsx:158–159` gravam; `events.test.ts`, `EventLog.tsx` e `ExportData.tsx`. N: lote real local pós leitura/revisão/reload, cinco eventos; exportação testada como função, não no Artifact. Risco de flush/debounce, revisão P4 não elimina todos os casos de persistência. | **funciona de ponta a ponta** (registro local exercitado; não autoriza afirmar paridade de dois aparelhos) |
| [W02](../specs/W02-fsrs-agenda.md) · FSRS-6, agenda, otimizador | **T+N+L**: `src/lib/fsrs.ts`, `src/lib/schedule/{agenda,fit,optimize,simulate,history}.ts`, `src/state.tsx:182–200` → fila; `Cards.tsx:72` agenda nota, `Agenda.tsx` → `Calibration.tsx`. Paridade/migração/fit/sim nos testes de schedule. N: nota Bom e vencimento após reload. Ajuste pessoal ainda requer histórico; não trocaria de algoritmo. | **funciona de ponta a ponta** (review/agenda básica local; benefícios da calibração pessoal não medidos) |
| [W03](../specs/W03-lexico.md) · estados, cobertura, explosão de frase | **T+N+L**: `src/lib/lexicon/{index,explode,cache}.ts`, `Read.tsx`, `WordSheet.tsx`, `XRay.tsx`, `lexicon.test.ts`, `explode.test.ts`; N marcou palavra e viu metadados no card. Explicação/análise nova precisa de IA, cache ajuda somente se preenchido; não rodei explosão com sample real. | **pela metade** (mapa e marcação reais; geração não confirmada) |
| [W04](../specs/W04-mineracao.md) · Estúdio de mídia real e i+1 | **T+L+N (aba)**: `src/views/Studio.tsx` importa mídia/legenda/EPUB/PDF de texto, usa `src/lib/subs.ts`, `src/lib/mining/{select,clip,frame,epub,pdf}.ts`; `select.test.ts`, `frame.test.ts`, `epub.test.ts`, `pdf.test.ts` e `integration.test.ts` validam parsers e seleção. `MinedCtx.tsx` mostra contexto. Arquivo local/legenda não é streaming de qualquer vídeo da web. Não executei o caminho de mídia na UI. | **pela metade** (núcleo testado, entrega multimídia real a confirmar) |
| [W05](../specs/W05-formatos-minijogos.md) · formatos rotativos e jogos | **T+N+L**: `src/lib/formats/{engine,rotation,crossword,fly,dialogue}.ts`, `types/*`, `DrillCard.tsx`, `Cards.tsx`, `Drills.tsx`; cinco suites de lógica; N revisão do formato frente/verso e aba Jogos exige ≥4 cards. Outros formatos/jogos não exercitados no navegador. | **pela metade** (engine ligado, não certificada toda a variedade) |
| [W06](../specs/W06-cenarios.md) · missões/estado/NPC persistente | **T+L+N**: 10 definições em `src/data/missions/index.ts`, `src/lib/scenario/{engine,evidence,store,memory}.ts`; `scenario.test.ts`, `families.test.ts` percorrem estados em de/ja/ar. `Missions.tsx:101,135–136,168–171`: abre e interpreta via sample, grava eventos; sem IA botão inicial desabilitado, página explica abrir claude.ai. UI alcançável por Produce e 3D. | **pela metade** (motor real, conversação completa indisponível no site puro; pendência real de/ja/ar) |
| [W07](../specs/W07-cenas-visuais.md) · cenas, oclusão e mnemônicos multilíngues | **T+L+N (aba)**: `src/data/scenes/{index,packs,packs-latin}.ts` 8 cenas e 56 pares cena/idioma prontos; `src/lib/visual/{store,scene,occlusion,palace}.ts`, `Scenes.tsx`, `OcclEditor.tsx`, `DrillCard.tsx`. Testes de geometria, atividade e cards. `Scenes.tsx:119–144` solicita IA se pacote inexistente (18 idiomas); olhar geração e oclusão ao vivo continua necessário. | **pela metade** |
| [W08](../specs/W08-gamificacao.md) · campanha por competência/RPG | **T+L+N (abertura)**: `src/lib/game/{economy,tracks,rpg,levels,city}.ts`, `Campaign.tsx` → `CampaignRpg.tsx` → `World3D.tsx`/fallback `CityMap.tsx`; sete suites de regras (XP por evidência, fera, patamares). Não simulei semanas de uso na UI. NPC é ponte ao estudo, não campanha narrativa completa. | **pela metade** (RPG funcional em lógica; ciclo longo não provado) |
| [W09](../specs/W09-dominio-diretor.md) · domínio, erros, diretor | **T+L+N (Hoje/Progresso)**: `src/lib/mastery/{bkt,evidence,misconceptions,prereq,live,queue,session}.ts`, `director.ts`, `Today.tsx`, `Mastery.tsx`; fila chama `sessionQueue`→`buildSession` (já ligado, pendência da spec antiga superada). Testes sintéticos e diretor; BKT precisa de eventos reais, o diretor ainda não chama corpus. | **pela metade** (regras reais, calibração/resultado pedagógico não) |
| [W10](../specs/W10-dados-linguisticos.md) · 25 pacotes, frequência, áudio e dados ricos | **T+N+L**: `src/data/lang/{packs,lex}/<c>.json`, `pack.ts`→`WordSheet.tsx`/Cards/Train; `server/static.mjs:153–157` serve JSON; 50/50 HTTP, pack/lex/human tests e palavra alemã no card. Os dados de ko/th/vi já têm tx (#95), apesar de checklist antigo W20; áudio e PT muito desiguais (tabela abaixo). | **pela metade** (entrega de arquivos no site comprovada; cobertura/Artifact não) |
| [W11](../specs/W11-fala.md) · ditado, shadowing, ciclo e gravação | **T+L+N (aba)**: `src/views/Train.tsx`, `src/lib/speech/{compare,cycle,recorder,useListen}.ts`, `VoiceTurn.tsx`, `src/lib/claude.ts`; testes de transcrição e eventos. `tts`/ditado dependem de capacidades/voz/reconhecedor do navegador e permissões; gravador local opcional. Não avaliei áudio real nesta rodada; a medida do reconhecedor é transcrição, não pronúncia. | **pela metade** (não testado com microfone/voz real) |
| [W12](../specs/W12-api-agentes.md) · inbox, resumos, tarefas, export | **T+L+N (Progresso)**: `src/lib/agentInbox.ts`, `src/state.tsx:248–284` valida e aplica, escreve resumo, `AgentReview.tsx`, `Sources.tsx`, `ExportData.tsx`; `agentInbox.test.ts`, `importCards.test.ts`, `exportData.test.ts`. Tarefa externa/ArtifactData não disponível; docs relatam ponta a ponta anterior em de, não revalidei. | **pela metade** (caixa e import/export existem; agente externo real não verificado) |
| [W13](../specs/W13-cefr-experimentos.md) · nível por habilidade, E01/7 dias | **T+L+N (Lab)**: `src/lib/cefr/{estimate,assess,encounter,report}.ts`, `experiments.ts`, `Lab.tsx`, `Today.tsx`; testes de relatório, estimador e experimentos; validação de corpus rotulado em harness separado `scripts/cefr/`. Nenhum registro do experimento longitudinal aferido aqui. Estimativa de texto e autodeclaração não são certificado B1/C1. | **pela metade** |
| W14 · não listado | **L**: não há linha no `ROADMAP.md`, entrada em `docs/program-state.json` nem arquivo `docs/specs/W14-*.md` neste commit. Nenhum módulo prometido associado; não invento um escopo. | **não aplicável** (nem “só no documento”: numeração não atribuída) |
| [W15](../specs/W15-costura.md) · conectar seis peças | **T+L+N (fila)**: `src/lib/mastery/queue.ts`→`buildSession`; `formats/confusers.ts`→`DrillCard.tsx`; `agentInbox.ts` grafo; `cefr/report.ts` conversa do log; `game/tracks.ts` conta evidência de missão; `schedule/intext.ts`→`Read.tsx`→`InTextReview.tsx`. Testes de cada costura (`queue.test.ts`, `report.test.ts`, `intext.test.ts`, etc.) e N segue fila de cards; não revalidei todos os fluxos UI. | **pela metade** (as seis conexões existem; faltam provas do uso real conjunto) |
| [W16](../specs/W16-parciais.md) · famílias/jogos/frame/E01/LanguageTool | **T+L**: `src/data/missions/{escape,mercado,negociacao,entrevista}.ts`, `formats/{fly,dialogue}.ts`→Drills, `mining/frame.ts`→Studio, `experiments.ts`→Today/Lab, `families.test.ts`, `games16.test.ts`, `frame.test.ts`, `experiments16.test.ts`. `src/lib/agents/languagetool.ts` tem importador CLI `scripts/lt/check.ts`, não ligação na UI/servidor; correção real depende de serviço externo. | **pela metade**; LanguageTool **existe mas não está ligado à UI ou ao servidor** (intencionalmente externo) |
| [W17](../specs/W17-pendencias.md) · âncora diária, comparação, import, I-108 | **T+L+N parcial**: `director.ts`, `analytics.ts`, `benchmark.ts`, `importCards.ts`→ExportData; `integration.test.ts` passa cadeia sem UI. N agora confirma leitura/card/evento local, não a semana real do Caio nem veredito do benchmark pessoal. | **pela metade** |
| [W18](../specs/W18-postergados.md) · PDF, regra de crítica, sentidos/registro | **T+L+N**: `mining/pdf.ts`→Studio; `specs.test.ts` exige ciclos e referências; `src/data/lang/lex.ts`→`WordSheet.tsx`, 25/25 HTTP e `lex.test.ts`. Nenhum lema com registro rg nos JSON; pipeline `scripts/data/build_lex.py` prevê campo, depende de regeneração. PDF escaneado não suportado. | **pela metade** |
| [W19](../specs/W19-sync-voz.md) · mesmo progresso e voz no site/Artifact | **T+L**: `src/lib/sync.ts` iniciado em `state.tsx:133`, `SyncPanel.tsx`; `server/{sync,syncMerge,mcp,static}.mjs`, `db/migrations/002_sync.sql`; testes `sync.test.ts`, `syncMerge.test.ts`, `mcpServer.test.ts` com memStore. `scripts/bridge/apply.ts` é ponte anterior; token/db/conector obrigatórios à sync real. `VoicePicker.tsx` e catálogo, não ligados ao `speak()` nem ao gerador por escolha remota. | **pela metade** (sync programada e conectada, não configurada aqui; falta evidência de convergência no serviço real) |
| [W20](../specs/W20-corpus-engine.md) · corpus multifonte/adaptativo | **T+L+N**: `db/migrations/003_corpus.sql`, `server/corpus.mjs`, `src/lib/corpus/{client,sources}.ts`, `scripts/corpus/`, `CorpusDictation.tsx` no Listen, WordSheet. `server/corpus.test.ts` valida SQL/loader com substitutos; corpus local → 503; tela fica vazia. `searchCorpus` só chamado em CorpusDictation, filtros fixos; integração com diretor I-143 e várias habilidades I-144 **só no documento**. Importadores Tatoeba/Thorsten existem, não são dados servidos automaticamente. | **pela metade** |
| [W21](../specs/W21-mundo-3d.md) · mundo por idioma, qualidade de jogo | **T+L+N**: `src/lib/world/worlds.ts:367` escolhe de/es ou genérico; `worlds.test.ts` verifica planta, colisores, licença/sha do kit; `src/views/world3d/{engine,build,textures}.ts`, `World3D.tsx` abre no Chromium. 3D local simples/kit real; HD 404 no checkout; não há prova I-171. #122 tratará mapa-múndi. | **pela metade** (duas cidades próprias, não MMORPG nem mapa de 25 cidades prontas) |

### O que realmente está ligado (e o que parece estar)

Tracei estaticamente imports relativos de produção (incluindo reexports e `import()`, resolvendo extensão TS/TSX e `index`) a partir de `src/App.tsx`; conferi casos suspeitos via `git grep`. **Não encontrei view órfã entre os 38 TSX**. Quinze tabs em App.tsx:25–26; as demais são filhas/componentes, não novas rotas. Exemplos: Progresso → SyncPanel/Agenda/Calibration/VoicePicker/Mastery/EventLog/ExportData; Ouvir → HumanVoices/CorpusDictation; Campanha → CampaignRpg → World3D → CityMap/Missions; SheetHost → WordSheet → XRay; Cards → AgentReview/DrillCard/MinedCtx. Isso é alcançabilidade por import, não prova de que uma condição específica seja satisfeita. N abriu as 15 abas; não abriu todo modal/subfluxo.

Três módulos não alcançados pelo grafo de UI em `src/lib/`, sem importador de produção em `src/`:

| Módulo | Importador encontrado fora da UI | Interpretação |
|---|---|---|
| `src/lib/agents/languagetool.ts` | `scripts/lt/check.ts:8`, teste do próprio módulo | Ferramenta externa, não feedback instantâneo integrado. |
| `src/lib/bridge.ts` | `scripts/bridge/apply.ts:12`, teste | Ponte manual D-73, não confundir com sync automática D-75. |
| `src/lib/schedule/sim.testutil.ts` | `optimize.test.ts:4` | Auxiliar de teste, não dívida de UI. |

Por função: `rebuildCard` em `src/lib/events.ts:165` só tem chamadas nos testes (P4 já apontava problema potencial de pesos históricos); **não** afirmar que app reconstrói automaticamente o card a partir do log. Ao contrário, `buildSession`, que já esteve solto, está ligado (`queue.ts:42`, `state.tsx:192`); não duplicar W15. `searchCorpus` está ligado ao ditado, **não** ao diretor. `HumanVoices.tsx` toca/revela áudio mas não chama `logEvent`; ouvir essas gravações prontas não gera, por si só, evidência como o ditado `CorpusDictation.tsx:46`.

### A diferença das duas portas

- **Site:** `src/lib/store.ts` cai em localStorage; `src/lib/claude.ts:9–29` exige `globalThis.claude.use('sample')` para IA, sem implementação HTTP equivalente. Ler aceita texto próprio; estudos de dados/FSRS/3D funcionam sem IA. Gerar texto, episódio, ponte, recast e missão dependem dela (`Read.tsx`, `Listen.tsx`, `Bridges.tsx`, `Recast.tsx`, `Missions.tsx`).
- **Artifact:** capacidade privada db/user, sample, tts, dictation, downloads e MCP declaradas em D-37; `src/lib/sync.ts:209–232` usa `callTool('idiomas','idiomas_sync',…)` quando db está presente, e token HTTP no site. Sem essas capacidades a experiência muda. `src/lib/corpus/client.ts:22–39` usa fetch relativo e devolve vazio em falha; não há ponte MCP de corpus. Voz ao vivo limitada a site/localhost por `speakHere()`; `src/views/VoicePicker.tsx` prévias externas, mas `src/lib/claude.ts:92–120` fala por Claude/sistema, não pela escolha de D-79.
- **D-73/D-75:** não tomar o espelho anterior como a autoridade atual. `server/static.mjs:44–61,76–88,133–145` exige token e banco configurado; `/mcp` sem token só ping, sync usa conector autorizado; `server/sync.mjs` tem memStore e pgStore. Sem token local o cliente informa que precisa conectá-lo, sem tentar sincronizar. `docs/specs/W19-sync-voz.md` tem marca de migration/deploy já rodados no magalu, ao passo que ROADMAP ainda diz “falta ligar”; sem consultar produção, não arbitro esse fato operacional. O que falta de qualquer modo é **semeadura e teste de ida e volta Artifact↔site reais**, com os dados do aluno protegidos. Não pedir credenciais a agentes.
- **W20:** api com SQL e migração manual mais mídia em `IDIOMAS_MEDIA_DIR`. A UI esconde ausência de serviço, não avisa quanto falta. Aqui 503 comprovado, nenhuma linha real do corpus medida. `src/lib/corpus/client.ts:97–111` corrige por palavras separadas por espaço; atenção a ja/zh/th antes de escalar o ditado (não confundir com segmentação de importação em `scripts/data/seg.py`).

## 3. Os 25 idiomas de verdade

**Método:** leitura direta com Python de todos os JSON versionados (não a tabela antiga da W10). Os códigos, nomes e ordem são de `src/lib/languages.ts:20–46`. Para cada `c`, tamanho em KiB (= bytes/1024 arredondados), `len(lemmas)`, `len(ex)`, `len(tx)`, `len(cx)`, `tx` de tradução PT e IDs Tatoeba distintos. **Uma linha de tx é uma associação com um lema, não necessariamente uma frase única**; PT é contagem de linhas, não avaliação de tradução. No léxico, `sn/co/rg/lv` contam chaves com sentidos/colocações/registro/nível CEFR-J. Caminhos por linha: `src/data/lang/packs/<c>.json`, `src/data/lang/lex/<c>.json`, `audio/<c>/**/*.mp3`. Não contei áudio remoto, voz sintética on-demand, nem dados da máquina do Caio.

Legenda:
- **M10** = mesmas 10 definições neutras de idioma em `src/data/missions/index.ts` e `targets.ts`. Precisam de sample para abertura/turnos, não 10 missões escritas/gravadas especificamente para cada língua (W06).
- **C8** = 8 pacotes linguísticos embutidos para as cenas de `src/data/scenes/{packs,packs-latin,index}.ts`; **C0** = 8 geometrias neutras, zero pacotes do idioma, geração pelo Claude ou pacote já salvo pelo aluno (`src/lib/visual/store.ts:33–43`).
- **DE/ES** = `DE_WORLD`/ `ES_WORLD` próprios em `src/lib/world/worlds.ts:158,276`; **G** = `genericWorld` (planta reaproveitada, pictogramas, cumprimento, parte do desafio em PT); todos podem usar o mesmo kit de 32 assets, `src/lib/world/kit.json`. Isso não é uma cidade cultural para cada idioma.
- **V** = códigos em `server/speakLang.mjs` (LANGS/PREFIX/ISO3), rotas de Forvo/Wikimedia/Tatoeba em `server/speak.mjs:427–438`; Forvo exige chave e cada consulta depende de disponibilidade/licença. **V+EN** (dictionaryapi.dev UK/US) e **V+RU** (Shtooka por OpenRussian) têm fonte exclusiva. São **candidaturas de busca**, não garantia de áudio. `src/data/voices.json`: todas as línguas têm 3 candidatas de prévia, de tem 4 e escolha padrão; nenhuma outra escolhida no JSON. Voz de navegador/Claude é outro caminho.
- Áudio local: contagem de arquivos; 50 humanos + 9 ElevenLabs no alemão; estes nove são lote servido em `audio/de/`, não todos ligados ao botão falar do app. `HumanVoices.tsx` cruza manifesto humano com frases do pacote; `server/static.mjs` serve arquivos. Zero significa **ausente no git**, não ausência universal de locutor.

| Idioma (tier) | Pack KiB | Lemas | ex / tx / cx | tx PT / IDs únicos | Lex KiB; sn/co/rg/lv | MP3 locais | Missões | Cenas | 3D | Voz ao vivo |
|---|---:|---:|---:|---:|---|---:|---|---|---|---|
| de — Alemão (1) | 888 | 13825 | 990/2000/0 | 1210/1980 | 252; 3840/784/0/0 | 59 | M10 | C8 | DE | V |
| en — Inglês (1) | 735 | 14746 | 1500/2000/0 | 2000/1999 | 387; 4106/1220/0/5058 | 0 | M10 | C8 | G | V+EN |
| es — Espanhol (1) | 850 | 11252 | 1127/2000/0 | 1713/1991 | 389; 3818/1601/0/0 | 0 | M10 | C8 | ES | V |
| fr — Francês (1) | 882 | 13151 | 1500/2000/0 | 1244/1968 | 387; 3690/1619/0/0 | 0 | M10 | C8 | G | V |
| it — Italiano (1) | 932 | 13499 | 1500/2000/0 | 1020/1961 | 379; 3724/1653/0/0 | 0 | M10 | C8 | G | V |
| zh — Mandarim (1) | 710 | 19945 | 138/2000/0 | 253/1864 | 262; 4247/385/0/0 | 0 | M10 | C0 | G | V |
| ja — Japonês (1) | 775 | 18351 | 953/2000/0 | 625/1893 | 384; 5069/527/0/0 | 0 | M10 | C8 | G | V |
| ko — Coreano (1) | 738 | 19258 | 168/2000/0 | 103/1640 | 92; 1878/160/0/0 | 0 | M10 | C0 | G | V |
| ar — Árabe (1) | 796 | 10173 | 376/2000/0 | 61/1847 | 307; 2630/1599/0/0 | 0 | M10 | C8 | G | V |
| ru — Russo (1) | 969 | 10450 | 208/859/0 | 588/852 | 305; 3773/651/0/0 | 0 | M10 | C0 | G | V+RU |
| nl — Holandês (2) | 889 | 15783 | 1285/2000/0 | 1308/1981 | 344; 4562/743/0/0 | 0 | M10 | C0 | G | V |
| sv — Sueco (2) | 793 | 13122 | 690/2000/0 | 384/1936 | 228; 3763/532/0/0 | 0 | M10 | C0 | G | V |
| no — Norueguês (2) | 740 | 12726 | 1500/2000/0 | 296/1870 | 228; 3183/1348/0/0 | 0 | M10 | C0 | G | V |
| da — Dinamarquês (2) | 815 | 15467 | 739/2000/0 | 425/1922 | 170; 2930/413/0/0 | 0 | M10 | C0 | G | V |
| fi — Finlandês (2) | 714 | 8416 | 1383/2000/0 | 150/1946 | 358; 4197/808/0/0 | 0 | M10 | C0 | G | V |
| sr — Sérvio-croata-bósnio (3) | 580 | 10068 | 269/1362/0 | 15/1239 | 135; 2088/723/0/0 | 0 | M10 | C0 | G | V |
| hu — Húngaro (3) | 671 | 12063 | 152/2000/0 | 622/1939 | 125; 2419/151/0/0 | 0 | M10 | C0 | G | V |
| cs — Tcheco (3) | 735 | 10728 | 1500/2000/0 | 54/1950 | 310; 3122/2357/0/0 | 0 | M10 | C0 | G | V |
| pl — Polonês (3) | 850 | 8980 | 1500/2000/0 | 279/1949 | 296; 3626/1591/0/0 | 0 | M10 | C0 | G | V |
| tr — Turco (3) | 732 | 11492 | 1434/2000/0 | 363/1952 | 115; 2048/436/0/0 | 0 | M10 | C0 | G | V |
| el — Grego (4) | 925 | 16912 | 172/1106/0 | 318/1036 | 173; 2394/71/0/0 | 0 | M10 | C0 | G | V |
| he — Hebraico (4) | 719 | 8867 | 269/2000/0 | 262/1958 | 137; 1745/905/0/0 | 0 | M10 | C0 | G | V |
| id — Indonésio (4) | 671 | 14495 | 468/1842/0 | 148/1744 | 257; 3480/401/0/0 | 0 | M10 | C0 | G | V |
| vi — Vietnamita (4) | 433 | 10441 | 67/1837/0 | 39/1740 | 36; 736/135/0/0 | 0 | M10 | C0 | G | V |
| th — Tailandês (4) | 824 | 15000 | 0/1262/0 | 5/1080 | 332; 4234/689/0/0 | 0 | M10 | C0 | G | V |

### Diagnóstico da cobertura (e não só da presença)

- **Nenhum dos 25 é apenas rótulo vazio.** São 19.831.199 bytes de packs e 6.542.753 de lex, os 50 servidos no HTTP local. Mas **18 idiomas têm cenas “de fachada” até que o sample gere conteúdo** (C0); **23 têm 3D genérico**, e **24 dependem de rede/voz sintética para áudio**, sem mp3 local. Genérico não é zero: a mesma cidade ainda oferece estações. O `genericWorld` herda campos de DE_WORLD via spread, inclusive possíveis decorações/HD; `say` concatena cumprimento e parte de `city.ts` em português. Portanto há trabalho de localização mesmo para não colocar letreiro alemão. Não rotular a língua inteira como falsa.
- Dos 46.268 tx, 13.485 (~29,1%) têm PT; **th 5/1262**, **sr 15/1362**, **vi 39/1837**, **cs 54/2000**, **ar 61/2000**, **ko 103/2000** (cada uma < 6% PT). Inglês tem 2.000/2.000 PT. `realCardFront` registra crédito e marca tradução EN; isso é um fallback útil para quem sabe inglês, mas não cumpre sozinho a regra de glosa PT A0–A2. Prioridade: th, sr, vi, cs, ar, ko, sem deixar de corrigir dados importantes de outros idiomas. `vi` tem apenas 736 lemas com sentidos; `th` não tem exemplos ex, mas já tem tx; **não** repetir a antiga conclusão de ausência de frases em th/ko/vi: o commit #95 as trouxe. Russo, grego e sérvio têm menos exemplos traduzidos que os principais idiomas; não igualar contagem à qualidade.
- `cx=0` em todos: o schema aceita outras fontes, mas não há linha desse tipo nos packs. `rg=0` em todos: registro lexical de D-72 não veio. IPA em 9 idiomas (de/es/fr/it/nl/sv/da/pl/ru), KELLY `lv` em 6 (en/it/zh/ar/ru/sv); CEFR-J em inglês (5.058 chaves no lex). `src/data/lang/pack.ts` e `lex.ts` definem dados opcionais; `src/views/WordSheet.tsx` lê o que houver. Não prometer classificação de dificuldade C1 ou qualidade pedagógica por mera classificação de frequência.
- A manutenção/ponte real não é só nomenclatura: `src/lib/polyglot.ts` calcula proximidade ordinal, riscos e ponte; `src/views/Today.tsx:170–171` tem revisão e reativação; `src/views/Bridges.tsx` gera lição via sample. São heurísticas, não calibração de aquisição L3 nem currículo. `src/views/Atlas.tsx` usa nível escolhido pelo usuário, não o Lab. Medir a capacidade em quatro habilidades e a carga de todos os idiomas, preservando foco de 1–3 por vez. Evitar confundir adicionar mais cadernos ativos com avançar na meta.

## 4. Dívidas que de fato travam a evolução

### Arquivos e interfaces compartilhadas

`wc -l src/App.tsx src/state.tsx src/lib/prompts.ts src/views/*.tsx src/views/world3d/*`:

| Arquivo | Linhas | Problema de manutenção |
|---|---:|---|
| `src/App.tsx` | 124 | Não é gigante; é ponto único de registro de todas as abas e troca de idioma. |
| `src/state.tsx` | 284 | Singleton, tipos, boot, estado, filas, saves, inbox, sync; alteração curta pode afetar todas as telas. |
| `src/lib/prompts.ts` | 403 | Todos os contratos da IA no mesmo módulo. |
| `src/views/Studio.tsx` | 595 | Importar, selecionar, tocar, minerar, pré-ensinar no mesmo arquivo. |
| `src/views/Scenes.tsx` | 502 | Biblioteca, gerar, atividades, palácio, oclusão. |
| `src/views/Lab.tsx` | 494 | Avaliação, relatórios e experimentos. |
| `src/views/Drills.tsx` | 405 | Vários jogos num arquivo. |
| `src/views/Train.tsx` | 339 | Fluxos de escuta/fala e vocabulário. |
| `src/views/Missions.tsx` | 312 | Partida, conversa e debriefing. |
| `src/views/WordSheet.tsx` | 310 | Hub de léxico, corpus, áudio, ficha e análise. |
| `src/views/CityMap.tsx` | 305 | Motor canvas e UI. |
| `src/views/world3d/build.ts` | 552 | Assets, materiais, construção, pessoas/fallback e cache HD no mesmo arquivo. |
| `src/views/world3d/engine.ts` | 512 | Carregamento, render, câmera, entrada, física aproximada, NPCs, descarte. |
| `src/lib/world/worlds.ts` | 478 | Plantas de de/es, genérico, colisões/posicionamento, falas; será foco de conflitos caso 23 cidades entrem aqui. |
| `src/views/World3D.tsx` | 202 | Ponte React↔motor, estado de conversa, joystick e missão. |

O maior risco é o **acoplamento**, não a contagem de linhas. Agentes podem editar cara de app, conteúdo e regras com contratos diferentes e sincronizar pelo mesmo singleton. Preferir fatiar por superfície com testes (dados de mundos por idioma, adaptadores de áudio/IA/storage, primitivas de importação), extrair somente o que a missão seguinte precisa. `src/contracts/` e D-32 devem permanecer estáveis; revisão de D-43 e a prevenção de perda de progresso não são burocracia dispensável. Risco técnico observado em `store.ts`: `LS.set` de put comum engole falha de storage, enquanto `setNow` propaga; coleção do Artifact usa limite 1.000 por consulta. Medir restauração, quota, paginação, e leitura/escrita cancelada antes de afirmar persistência robusta em 25 idiomas.

### Peso e duas máquinas de execução

O código do 3D tem `import('./world3d/engine')` em `World3D.tsx:75`, mas `vite.config.ts` usa singlefile e inline de assets; o build de hoje **não gera chunk separado** de three. Inicialização tardia não equivale a transferência tardia. `scripts/artifact.mjs` embute **4.179.098 bytes de kit bruto (32 entradas, conferi soma de bytes do catálogo e arquivos), ~3,99 MiB** em base64, acrescentando ~5,57 MB ao HTML (diferença index/artifact medida: 5.572.512 bytes). Site não traz kit no HTML, mas usa a mesma grande base de JS. `dist/` inclui também os próprios arquivos em `dist/world/`; não é o total do conteúdo servido (packs/lex/audio são lidos fora de dist pelo static). O benchmark histórico de P4 de ~1.042 KB de Artifact não é comparação de commit controlada, mas a ordem de crescimento mostra a necessidade de um orçamento.

Proposta: manter um build de Artifact autocontido com kit estilizado e um build site modular que carregue three e GLB só ao entrar/explorar. Mesmos tipos/eventos, uma tabela explícita de capacidades e testes em ambas as portas. Orçamento separado para transferência inicial, memória e cache offline. Nunca retirar um caminho de estudo só porque está sem WebGL ou sem rede: #126 deve coordenar shell/packs selecionados e fallback; #122 coordenar carregamento espacial. Hoje `index.html` e `public/manifest.webmanifest` têm manifest/ícones, não encontrei registro de service worker em `src/`, `public/`, `scripts/` ou `server/` — #125 torna a experiência instalável, não prova funcionamento offline. Fontes Google também dependem da rede (`index.html`). A diferença de capacidade tem de virar UX clara, não duas implementações do método.

### 3D: régua de jogo, não de maquete

O desejo de Caio é legítimo: um mundo gostoso de andar, bonito e rápido com tarefas que tenham consequência no aprendizado. O código de hoje tem um bom vertical slice:

| Dimensão | Estado observado no código | O que falta para “nível de jogo” |
|---|---|---|
| Arte e luz | `engine.ts:52–113,319–337`: WebGLRenderer, ACES, HDRI/PMREM, sombra, PBR, GTAO/bloom/MSAA só em desktop alto; `build.ts`: casas/placas e glTF com Meshopt. Kit e créditos reais (Quaternius/Kenney/Poly Haven, Stadtarchiv original); `hd-buildings.json`, `scripts/world/hd_{buildings,people}.mjs` e MakeHuman são catálogo/pipeline HD fora do checkout. | Coerência de estilo, silhueta, animação e materiais revisados em captura comparável por cidade. HD externo não é qualidade garantida; não contar catálogo como asset entregue. |
| Animação e controles | `engine.ts:200–267,358–412`: teclas, toque, pinça, corrida/rolagem, câmera orbital, suavização, NPC vira/acena; `World3D.tsx`: joystick e seletor Ele/Ela/Viajante/Capuz. | Resposta de toque, acessibilidade, câmera e caminhada comprovadas em aparelho real; rotinas/estado de NPC e cenário interno (I-166/169). |
| Colisão e navegação | `worlds.ts:390–435`: caixas/círculos e limites 2D, `resolve` afasta o jogador; `engine.ts:383–385,425–438`: vai em linha reta, abandona alvo se preso; câmera encurta braço por caixas. | Sem navmesh/pathfinding, rampas/altura ou física de corpos geral; não é necessário motor físico completo: caminho navegável e colisão consistente bastam para estudo. Sem área percorrível além da planta carregada. |
| Culling/LOD | Culling do frustum padrão de three; `engine.ts:440–451` esconde árvores/poste obstruindo câmera; névoa e pausa quando fora de vista/aba. `applyHd` pula árvores pesadas em pointer coarse. | Não achei `THREE.LOD`, níveis geométricos por distância, instancing de repetidos ou culling espacial/oclusão escalável em `src/views/world3d/`. NPC mixers atualizam todos por frame. Medir antes de multiplicar áreas. Não confundir GTAO (sombra de contato) com descarte de invisíveis. |
| Streaming/cache | `build.ts:15–49,66–84,503–552` cacheia promessas de modelos/manifest e carrega texturas; `engine.ts:114–194,269–315,478` monta toda cidade e chama HD depois do primeiro frame, em Promise.all. | Não há streaming por célula/raio, fila de prioridade de assets, poda de cache, regra de descarte por distância; pré-carregar tudo × retomar só perto de onde anda. Cache e descarte de geometrias compartilhadas merecem prova de alternar de/es/de várias vezes (`dispose`, `setNpcs`). |
| Desempenho | `engine.ts:47–76,350–355` limita DPR, derruba pós/sombras, dispositivo coarse sem pós, alvo de 30 fps aproximado; engine tem gancho `canvas.__w3d` só em dev com renderer.info. | Degradação mede amostras, não orçamento real por cena, não LOD. I-171 Android médio segue aberto; faltam distribuição do tempo de quadro, pico de heap, bytes, draw calls e escala de 5–10 zonas, e teste de voltar de aba/fundo. Nenhum FPS novo alegado aqui. |
| Aprendizagem dentro do jogo | `CampaignRpg.tsx` passa estações/desafios; `World3D.tsx:108–126,185–197` abre a aba ou componente Missions, fala por `speak` (I-168 mp3 fixo aberto), nenhum XP por andar. | No site sem sample o NPC de missão pode conduzir a botão desabilitado; placas i+1 I-170, interações realmente no espaço, ida→tarefa→retorno com evidência; mapa-múndi #122 tem de respeitar o mesmo progresso por idioma. |

Já há evidência de iteração gráfica, que não devo jogar fora: [relatório da #105](../evidencias/issue-105/README.md) e [benchmark.json](../evidencias/issue-105/benchmark.json) do Stadtarchiv, **medição anterior**, não executada por mim. No modo leve, SwiftShader: desktop 1,59→1,16 fps, chamadas de desenho 77→68, triângulos 32.023→37.667; móvel emulado 3,40→1,96 fps. O GLB de 71.476 bytes tem uma primitiva/5.682 triângulos; o trade-off baixou chamadas e elevou geometria. É prova reproduzível de custo, **não** do FPS em hardware. Minha verificação de abertura no Chromium não fecha I-171. Espanha já tem `ES_WORLD` (#116), sem HD de fachadas; as specs “outros 24 genéricos” envelheceram. Para o #122, exigir envio de células com orçamento e cidades próprias de/es antes de expor 25 entradas como concluídas.

**Pesquisa técnica externa, feita nesta rodada (05/12):** [LOD na documentação do three.js](https://threejs.org/docs/pages/LOD.html) permite níveis por distância; [InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) agrupa repetidos com material/geometria iguais; [WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) expõe métricas (e exige WebGL2). Essas são ferramentas disponíveis na família da tecnologia que já usamos, não justificativa para trocar motor. Validar com `renderer.info` e um percurso idêntico antes/depois. [Asserções aguardáveis do Playwright](https://playwright.dev/docs/test-assertions) são adequadas para estados assíncronos da UI, sem sleeps arbitrários como critério de pronto. [Especificação de Service Workers (W3C)](https://www.w3.org/TR/service-workers/) fundamenta cache/controle de fetch para #126; manifest sozinho não resolve retomada offline. Fontes primárias técnicas, não pesquisa de concorrentes nem promessa de ganho de FPS. Nenhuma biblioteca nova precisa entrar no runtime para começar.

### Processo que custa mais do que entrega

- Contagem literal `[ ]` nos 20 arquivos `docs/specs/W*.md`: **41** (não 41 bugs): W02 1, W06 1, W09 1, W10 2, W13 1, W18 1, W19 9, W20 14, W21 11; demais 0. Parte são menções/rejeições ou desatualização, p.ex. W09 já liga buildSession e W20 já tem dados regenerados de ko/th/vi. No [INSIGHTS-CHECKLIST](../INSIGHTS-CHECKLIST.md), 31 linhas de ID I-xxx com caixa aberta; [FINDINGS](../../FINDINGS.md) tem 620 linhas e IDs até I-174. W14 não existe, e program-state não lista todos os W do roadmap (W19). São sinais de reconciliação, não de que toda feature falhou.
- [D-07/D-31/D-70](../../DECISIONS.md) pedem dois ciclos, referências extras, handoff longo e publicação; `src/lib/specs.test.ts` mede marcas por regex e dispensa sete specs legadas em um ou outro requisito. Serve de memória de pesquisa, não garante benefício pedagógico nem UI. “Feito” porque o código entrou, o build passou e houve pesquisa não substitui “pronto no aparelho”.
- Dependências de pessoa: W06 sample real em de/ja/ar, W07 geração de cena, W13 E01 e I-88, W17 I-108, W18 Kaikki `scripts/data/build_lex.py`, W19 conector/semeadura/OAuth/escolha de voz, W20 migration/corpus, W21 pacote HD/publicação/Android físico. Algumas são inevitáveis; agrupar em **uma janela de validação assistida de 30–45 min** com Caio (sem passar tokens ao agente), relatório da versão D-86 e lista de passos. Dados e releases precisam de execução reproduzível/configuração segura por operador, não de “esperar o Mac” repetido a cada feature.
- Substituir o marcador “feito” por quatro colunas na síntese da missão: **código / teste de integração / disponível / uso comprovado**, com link por versão e dono da ação faltante. Manter história das specs/ADRs, arquivar ou rejeitar hipóteses sem ação. Não criar uma nova fila com os mesmos 174 insights. Propor ao decisor de #137 rever formalmente D-07/D-70 para exigir até dois ciclos de teste/refino quando necessários, documentação proporcional ao risco e critérios executáveis; não contornar os testes existentes nem descartar D-32/D-43.

## 5. Proposta de roadmap — dezembro a março (~12 semanas)

### Cinco metas mensuráveis

Os alvos são proposta de aceite, não métricas já atingidas. Medir por commit e ambiente, separar IA simulada de IA verdadeira, equipamento físico de emulação. Se uma meta não atingir o mínimo, reduzir **escopo**, não baixar silenciosamente a régua.

| Meta | Hoje (medição/limite) | Ao fim do trimestre |
|---|---|---|
| **G1. O progresso é seu, não do aparelho.** | Núcleo local comprovado, sync testada principalmente com memStore e conector/primeira semeadura não confirmados. | 12 trilhas e2e verdes (de/ja/ar, site e mock das capacidades), mais ida e volta real entre Artifact e site em dois aparelhos: 100% dos IDs de eventos/revisões de uma sessão de prova preservados, zero mistura de idiomas, edição/apagamento e reload/queda de rede sem perda; backup/restore verificado. Aproveitar #126. |
| **G2. Fazer a sessão de hoje nas duas portas, mesmo com IA indisponível.** | 15 abas abrem; missões exigem sample, 18 idiomas sem pacote das cenas; I-108 não aferida. | Jornada de 15 min (Hoje → texto → 1–3 cards → escuta com tentativa → situação curta → Progresso, com retorno ao jogo), e2e com dados fixos nos 25 idiomas, sem tela morta; alternativa explicada para recursos sem rede/IA. Três sessões completas com sample real em de/ja/ar. 5/7 dias de estudo numa semana piloto, sem exigir 25 idiomas simultâneos. |
| **G3. Os 25 são estudáveis com conteúdo verificável.** | 25/25 packs/lex, 13.485/46.268 tx em PT, 7/25 cenas prontas, áudio versionado 1/25. | Matriz gerada em CI: 25/25 com ≥300 frases distintas com PT (ou glosa PT revisada com proveniência), ≥30 áudios reproduzíveis por idioma em conteúdo do estudo, ≥1 cena pronta e uma situação curta completa; priorizar voz humana e declarar fallback sintético; de/es/ja/ar inicialmente com ≥100 ditados/frases com fala licenciada. Nenhum ID de avaliação no treino. 25/25 passam a jornada G2. |
| **G4. Um jogo que cabe no bolso.** | de/es próprios, 23 genéricos; kit 4,18 MB bruto; site HTML 2,13 MB, Artifact 7,71 MB; sem FPS Android físico. | Dois mundos completos (de/es como base, expansão só após medir) com ≥3 interações/estações de estudo cada, saída e retorno ao mundo, NPC/fala no idioma, mapa #122 e fallback 2.5D coerentes. Em Android médio físico definido no começo da missão: p95 do frame ≤33,3 ms num percurso de 60 s após aquecer (modo Leve), inicial explorável ≤5 s em rede de teste 10 Mbps/100 ms, nenhum crash, voltar/entrar 5 vezes sem crescimento monotônico de geometrias/texturas. Site HTML + JS/CSS inicial ≤1,4 MB bruto e ≤500 KiB gzip sem three no estudo normal; Artifact ≤9 MB e sempre abaixo do limite do hospedeiro. |
| **G5. A evolução aparece em aprendizagem.** | I-107/I-108, E01, EncounterLog e calibração em código; nível no Atlas autodeclarado. | ≥1 coorte pessoal de 30 itens novos em foco, teste de recuperação em 7 dias sem rever os mesmos cards na janela (alvo inicial ≥70% de recuperação sem dica, registrar baseline e falhas, não maquiar); completar E01 com resultado 1/7/30 dias e relatório de competência por minuto/idioma. Amostra de compreensão e produção em de e nos outros idiomas em foco; não tratar nível estimado como certificação. |

O piso G3 não configura um curso B1 inteiro; é o que torna verificável que, ao trocar de idioma, o aluno tem como estudar sem começar de uma tela vazia. Meta longa é ampliar tarefas B1 reais por habilidade, aproveitando dados e uso observado. Não estipular 25 B1 no trimestre. Os orçamentos G4 são iniciais para discutir com #122; se o Android de referência não estiver disponível, marcar G4 como **pendente de evidência**, não substituir por emulação.

### Missões já disparadas, que entram no plano

| Issue | Contrato com as novas missões |
|---|---|
| **#122 — mundo 3D/mapa-múndi MMORPG** | Dona da arquitetura do mapa, navegação/zonas, persistência do mundo e cidades; não criar um segundo mapa, engine ou PR de 25 cidades em paralelo. Incorporar G4 como critérios de integração e usar NPCs de W06/W08, não outro sistema de XP. A6 abaixo é uma etapa **posterior** de estabilização/qualidade sobre o resultado de #122, ou absorvida em #122 se este já fizer esse trabalho. |
| **#126 — PWA offline** | Dona de service worker, cache/download de cadernos, atualização de versão e retomada offline. A1/A2 dão fixtures de teste e contrato de persistência; A3/A4/A5 entregam conteúdo dentro desse contrato, não outro cache nem segundo storage offline. Não prometer operação offline de sample ou API de áudio remoto. |

### Ordem recomendada e critérios de aceite das missões candidatas

**Notas de 1–5:** impacto = benefício no estudo/confiabilidade; esforço = custo/tempo; risco = chance de falhar ou causar regressão. Maior esforço/risco é pior. Usei I/(E × R) como índice transparente de facilidade de retorno (quanto maior, melhor) para ordenar candidatos independentes; dependências e evitar perda de progresso vencem o índice. P = até 2–3 dias úteis de um agente, M = 1–2 semanas com revisão, G = 2–4 semanas em fatias; estimativa, não duração contratual. Equipes abaixo são sugestões para execução futura, respeitando D-08.

| Ordem/fase | Candidata | Metas | Tamanho | Impacto / esforço / risco | Índice | Depende de |
|---|---|---|---|---|---:|---|
| 1 (sem. 1–2) | A1 · Portão real de qualidade | G1, G2 | M | 5 / 2 / 2 | 1,25 | nenhuma |
| 2 (sem. 2–4) | A2 · Progresso único auditável | G1 | G | 5 / 4 / 4 | 0,31 | A1, contrato #126, operador |
| 3 (sem. 2–5) | A3 · Uma sessão que funciona sem promessas | G2 | M | 5 / 3 / 3 | 0,56 | A1; A2/#126 nos encaixes |
| 4 (sem. 2–8) | A4 · Piso de conteúdo 25/25 | G2, G3 | G | 5 / 4 / 3 | 0,42 | A1, contrato A3/#126 |
| 5 (sem. 4–9) | A5 · Ouvido humano e corpus em funcionamento | G3 | G | 5 / 4 / 4 | 0,31 | A2 ambiente, A4 IDs/licenças, #126 |
| 6 (sem. 7–11) | A6 · Polimento de jogo com orçamento comprovado | G4 | G | 5 / 4 / 4 | 0,31 | resultado #122, A1, A3, A5 voz |
| 7 (sem. 4–12) | A7 · Semana real e calibração sem autoengano | G5 | M | 5 / 2 / 3 | 0,83 | A1, A2, A3; começar coleta cedo |

Em paralelo desde a primeira semana: #122 e #126. A4 começa análise de conteúdo enquanto A2 resolve sync, não competem por state.tsx. A7 começa coleta assim que a primeira sessão está estável; o teste de 30 dias não pode esperar março. A6 tem maior custo e incerteza, mas é pedido central do Caio: garantir a fatia de qualidade sobre o que #122 entregar, não deixá-la para “depois de todo o estudo”. Não disparar sete G/M simultâneas; limitar a 2–3 frentes de edição e uma fila de revisão. Se #122 ou #126 atrasar, entregar as partes independentes de A1–A5 sem refazer seus motores e declarar os G afetados como pendentes.

#### A1 — Portão real de qualidade (M, 5/2/2)

- **Objetivo:** CI pega tela alcançável mas inutilizável, perda de gravação e regressão de bundle antes de chegar ao Caio. **Por que agora:** vitest.config.ts e integration.test.ts não exercitam UI, e a sonda N achou divergência de contador.
- **Aceite:** suíte Playwright reproduzível com perfil limpo, servidor local sem segredos e capacidades simuladas determinísticas, CI registra hash (D-86) e logs. ≥12 cenários (de/ja/ar, desktop/390 px, site sem IA/capacidades mockadas): leitura, card/nota, log, reload abrupto, início/retomada de missão, cenas, troca de idioma, fallback 2.5D, import/export e ausência de corpus com aviso. Asserções dos dados, não só screenshot; sem sleeps arbitrários. Incluir rede simulada e fixture de banco; fornecer ponto de integração #126. Check/build verdes; medir check três vezes sob limite de recursos acordado, investigar lex caro sem retirar cobertura. Tabela CI de HTML, Artifact, kit e latência; limite inicial de regressão de tamanho +5% até G4.
- **Riscos:** flakes e mock divergente do Claude. Explicitar contrato D-37, isolar perfil, esperar estados, manter etapa separada de integração. Não usar credencial do aluno.
- **Dependências/equipe:** nenhuma externa para começar; um agente infraestrutura de teste + revisão independente de integração. Não transformar harness num refactor de todas as views.

#### A2 — Progresso único auditável (G, 5/4/4)

- **Objetivo:** fechar W19/D-75, sem outro sistema de sync; evitar perder estudo entre site, Artifact e offline. **Por que agora:** sem progresso confiável os dados de G5 são inúteis; cliente e servidor reais existem, falta operação/convergência.
- **Aceite:** Postgres descartável aplicando 002_sync.sql, dois clientes e MCP simulado; revisar merge de l-<lang>, conflito de card por histórico, eventos por ID, apagamento, interrupção→retomada/reenvio idempotente; teste de zero mistura de de/ja/ar com 100% IDs, storage cheio, reload em <1,5 s, paginação >1.000 docs, backup→restauração. Depois prova real assistida: operador configura conector/magalu, revisão numa sessão de teste isolada num lado aparece no outro e volta sem duplicar; painel mostra rodada, pendências e erro compreensível, backup anterior e rollback. Não tocar progresso do Caio sem backup. Token nunca sai em evidência/log.
- **Riscos:** perda/desvio dos dados, fontes consideradas autoridade simultaneamente, quota. Preservar append-only e semântica D-32, revisão D-43; dados descartáveis antes de conta real. Não usar ponte D-73 e sync D-75 como escritores concorrentes.
- **Dependências/equipe:** A1, #126 define retomada offline, operador configura ambiente/conector quando autorizado; arquitetura de persistência + cliente/servidor com contrato antes + revisão de alto risco. Sem produção, aceite não fecha.

#### A3 — Uma sessão curta que funciona sem promessas (M, 5/3/3)

- **Objetivo:** Hoje recomenda só atividade executável naquele contexto; 15 min em qualquer idioma de foco. **Por que agora:** Missions.tsx:135 bloqueia sample fora do Artifact; Today/Campanha podem mandar para aba que não funciona.
- **Aceite:** catálogo/adaptador de capacidades compartilhado por Hoje, Missões, Pontes e Campanha (reutilizar claude.ts/store.ts/sync.ts). Em de/ja/ar sem IA, completar uma situação curta autorada/estruturada (ex. viagem/mercado, não simular conversa aberta com nota falsa) com passo validado pelo motor W06, leitura, card e escuta com conteúdo A4/A5 e evento real; com mock de sample completar fluxo aberto e retomada; com sample real completar três idiomas e registrar resultado. Progresso mostra evidência; acessibilidade RTL e toque 390 px (captura), D-35 respeitada. Mesmo percurso iniciado por NPC com retorno ao jogo. Quando áudio/IA indisponíveis oferecer alternativa identificada sem fingir habilidade medida.
- **Riscos:** fallback virar novo curso/engine, avaliação fictícia; usar transição W06 e mesmo log, fixtures autoradas e revisadas. Não adicionar API paga de LLM agora.
- **Dependências/equipe:** A1, contrato A2/#126; 3 idiomas no piloto, ampliação A4/A5. UX + implementação de views + revisão dos eventos; #122 consome a mesma jornada.

#### A4 — Piso de conteúdo 25/25 e geração reproduzível (G, 5/4/3)

- **Objetivo:** derrubar desigualdade de PT, cenas e léxico por idioma, sem refazer engine. **Por que agora:** os pacotes existem; th tem 5 frases PT e vi só 736 lemas com sentido, gargalos concretos.
- **Aceite:** script gera matriz G3 de lemas, frases únicas e vinculadas, traduções PT/EN, sentidos, registro quando disponível, cenas, missões e áudio servível. Valida referência ao idioma, tamanho, fonte/licença D-38/D-72/D-78; CI executa testes relevantes do pipeline Python (scripts/data/test_*.py). ≥300 frases distintas PT em cada língua; uma cena com pacote e situação curta no formato atual; priorizar th/sr/vi/cs/ar/ko e idiomas em foco. Separar original/derivado/sintético; amostra ≥20 por língua revisada (registrar rejeições, não fabricar atribuição humana). Teste de abertura/troca/RTL e zero vazamento. Manifest de publicação para operador, sem publicação automática sem autorização.
- **Riscos:** glosa/segmentação, fontes insuficientes/licenças, inflar com duplicatas. Se faltar fonte, texto próprio/sintético marcado e revisado ou declarar piso não atingido, sem contornar termos. Não adicionar 1 GB de mídia ao git nem vender volume como B1.
- **Dependências/equipe:** A1 gate, A3 formato da tarefa, #126 download; agentes de dados em lotes isolados por código, revisão linguística/dados e responsável por manifest. Tornar regeneração repetível fora do Mac.

#### A5 — Ouvido humano e corpus em funcionamento (G, 5/4/4)

- **Objetivo:** W20 fecha fatia real e vai além dos 59 MP3 de alemão; W19 voz escolhida tem uso honesto. **Por que agora:** escuta é objetivo explícito; arquivo sem tentativa/evidência não basta.
- **Aceite:** Postgres descartável e mídia local licenciada, migration 003_corpus.sql e loaders idempotentes; ditado toca, confere, grava evento, ficha mostra fonte/licença. Report de cobertura por fonte/língua; operador repete no servidor com FLEURS/Lingua Libre/Tatoeba permitidos. G3: ≥30 áudios reproduzíveis por idioma e ≥100 frases faladas licenciadas em cada um dos quatro pilotos (contar original/síntese separadamente). Busca por domínio/rank via diretor e CorpusDictation (I-143), reutilizar uma frase em outra habilidade (I-144), validar segmentação ja/zh/th, nenhuma avaliação no estudo. Quando corpus/voz falharem, aviso e alternativa local autorizada; usar voz fixa nos áudios pré-gerados do lote ou indicar que não está disponível, sem custo oculto. Painel Vozes humanas conta estudo só se houver atividade com evento adequado, sem XP por clique.
- **Riscos:** mídia grande, fornecedor instável, ASR, licença/custo. Respeitar registro sources.json/hashes, sem cache offline de voz remota por padrão; Common Voice/CoVoST fora enquanto termos impedirem redistribuição (D-78). Não contratar ElevenLabs para bater métrica. Se rede/licença impedir piso, relatar déficit.
- **Dependências/equipe:** A2 operador/infra (local em paralelo), A4 IDs/glosas, #126 contrato de cache. Agente dados/servidor + UI após contrato + revisão de licença/evidência. #122 consome as mesmas vozes de NPC.

#### A6 — Polimento de jogo com orçamento comprovado (G, 5/4/4)

- **Objetivo:** em cima da entrega de #122 (não em paralelo no mesmo motor) fechar I-171, dar acabamento e validar jogo→aprendizado→jogo. **Por que agora:** 3D é prioridade; replicar assets antes de medir multiplica dívida.
- **Aceite:** G4 em percurso fixo de 60 s de/es, capturas comparáveis na mesma câmera, mobile e desktop; medir primeiro quadro útil, p50/p95, chamadas, triângulos, geometrias/texturas, bytes e heap; 5 alternâncias de mundo/aba sem vazamento. ≥30 fps conforme G4 em Android físico alvo, sem reduzir a qualidade até ilegível; movimento, colisão, NPC no idioma, entrada→tarefa→evento W01→volta. Uma interação dentro de espaço/praça autorada, com missão existente. Kit/2.5D e licenças conservados; site modular/Artifact dentro de orçamento G4. Refatorar plantas por idioma, LOD, instancing, descarte/streaming **só o que #122 ainda não entregar**. Se #122 já cumprir, absorver este aceite nele, não abrir outra missão.
- **Riscos:** HD/hardware indisponíveis, conflito no motor e estética subjetiva. Vertical slice de/es e critério visual aprovado por captura com Caio, não por polígonos; manter modo leve. Não prometer MMORPG online multiplayer: não precisa servidor de jogo para estudar sozinho.
- **Dependências/equipe:** #122 dona da base; A1 harness, A3 fluxo, A5 voz; artista técnico + engenharia de performance em fatias + revisão no Android real. Sem aparelho, aceite não fecha.

#### A7 — Semana real e calibração sem autoengano (M, 5/2/3)

- **Objetivo:** medir benefício/custo real antes de investir em algoritmo/gamificação. **Por que agora:** W13/W17 já têm painéis/protocolo, faltam observações.
- **Aceite:** I-108 dia 1 (texto real, mineração, sessão, situação, export), ≥5 dias de 7; recuperação I-107 de ≥30 itens em 7 dias sem revisão dos mesmos na janela; E01 1/7/30 dias no Lab (experiments.ts, Lab.tsx, protocolo existente), registrar resultado mesmo sem ganho. Relatório por idioma/tempo, erros, recuperação e evidência de compreensão/produção conforme G5. Sem 400 revisões de histórico completo por idioma para pesos pessoais ou sem limiar de EncounterLog, declarar inconclusivo, manter algoritmo. Bug real de uso vira replay em A1.
- **Riscos:** atrito, N=1, efeito do próprio teste, contadores misturados, extrapolação de nível. Registrar condições/idioma/ausência de dados, não confundir níveis declarados com examinados. Não automatizar atividade do Caio ou fabricar eventos.
- **Dependências/equipe:** A1–A3 piloto; Caio executa, agente pesquisa analisa eventos exportados de forma consensual, revisão de interpretação. Começar primeiro teste nas primeiras semanas e reservar janela de 30 dias.

### O que eu cortaria ou congelaria (e alternativas descartadas)

| Congelar neste trimestre | Por que / condição de retorno |
|---|---|
| Mais minijogos, stats, árvores de skills, cosméticos, ranking/competição, loja ou punição por erro | game/ e formats/ já têm profundidade; novo contador não ensina melhor por si. Primeiro prova G5; D-35 continua valendo. |
| FSRS-7, modelos de domínio mais complexos (DKT etc.) e ajuste sem histórico | N atual não justifica troca; preservar FSRS-6 e D-13/D-14, exigir melhoria em dados retidos. |
| Importar todas as fontes W20, classificação IA de milhões de frases, corpus inteiro no git, áudio remoto sem licença/cache permitido | Primeiro 25 pisos e quatro pilotos com atividade real. Adiar OPUS, MLS, VoxPopuli, FLORES+ por prioridade/acesso/licença e novos provedores pagos até mensurar cobertura e uso. |
| 25 cidades “completas” em paralelo, fotogrametria de 300k triângulos para todo objeto, interiores/rotinas NPC antes de G4, multiplayer real | #122 segue com mapa; validar duas cidades e pipeline modular, genéricas explicitamente provisórias. I-166/169/170 só uma fatia pedagógica coerente, não 25 ambientes vazios. |
| Reescrever em outro motor/framework, eliminar Artifact agora ou criar segundo app incompatível | three e UI já existem, regras puras testadas. Custo alto, aumenta duplicações; separar build e adaptar capacidades com contratos compartilhados. |
| Novo “programa de evolução” com dezenas de specs e obrigação ritual de comparar 3 repositórios para correção trivial | Trabalho por missão/gate, registrar decisão quando mudar; preservar D-32/D-43 e história, reduzir handoff repetido. |
| Nova IA paga no site, ASR “nota de pronúncia” e novos provedores ao vivo | Primeiro conteúdo offline/autorável A3 e corpus A5; medir frequência das tarefas bloqueadas, custo explícito e consentimento antes de avaliar nova camada. |

Não congelo correção de regressão, segurança/privacidade, acessibilidade, perda de eventos, publicação coordenada ou #122/#126. Preservo arquitetura útil W01–W13. A alternativa “declarar 25 disponíveis porque cada arquivo existe” foi descartada pelo inventário e pelo bloqueio de sample. A alternativa “jogo antes de dados” foi descartada pela porta que leva a atividade desabilitada; “só estudo 2D até acabar B1” também não atende ao pedido. A6 deve acontecer enquanto medimos aprendizagem, condicionada a qualidade técnica.

## 6. Em que espero discordar da Proposta B (ângulo produto/aprendizagem)

1. **O que contar como pronto.** Produto pode valorizar currículo e motivação antes de sync/UI e2e. Eu exijo A1 e proteção de progresso antes de escalar: a sonda achou contador que não sobrevive ao reload rápido. Convergência: critério de tarefa bem sucedida no mesmo fluxo de UI, sem pedir validação experimental prévia de todo conceito pedagógico.
2. **25 idiomas simultâneos vs. profundidade.** Talvez B priorize novos cursos já no tier 1 ou lições prontas de todas as línguas. Eu priorizo piso comum de 25 + 1–3 em foco, quatro exemplos de escrita/áudio e dívidas de PT. Os dois lados precisam aceitar que cobertura de arquivo não é aprendizagem, nem que os demais sejam excluídos.
3. **O 3D deve atrair, já.** É razoável B querer mapa, viagem, imersão, todas as culturas cedo; eu proponho #122 ativo, duas cidades com régua artística e aparelho de referência, expansão condicionada. Estética estilizada coerente pode custar menos e jogar melhor que fotoescaneamento sem orçamento. Preferência do Caio decide com captura e desempenho, não benchmark de software.
4. **Artifact é vantagem, não paridade.** B pode tratar Claude como tutor central e querer geração ao vivo até B1; no Artifact faz sentido. Minha proposta mantém tutor disponível e torna jornada do site útil sem fingir capacidade. O decisor pode preferir priorizar Artifact para conversa livre até provar custo-benefício da IA no site; os cards e eventos devem ser os mesmos.
5. **Métrica de resultado em vez de checklist.** Metas de aprendizagem não caem deterministicamente no CI; medir E01/recuperação pelo aluno e permitir inconclusão. Engenharia pode fechar defeitos e pisos, não declarar salto B1/C1. Se B propuser instrumentos melhores para retenção/transferência L3, usar nos mesmos eventos de G5, sem outro painel substituindo a medida.

**Resposta à queixa do Caio:** daqui para frente, cada missão precisa entregar algo que você consiga abrir e usar, dizer em que aparelho/versão foi testado e mostrar que uma ação de estudo gerou evidência e sobreviveu ao retorno. A verdadeira fronteira é fazer as peças excelentes que já existem virarem esse produto, sem perder o rumo de um mundo bonito e dos 25 idiomas.

---

### Riscos residuais e handoff à t3

- Não vimos execução real de sample/db/tts/dictation/MCP, magalu/Postgres ou HD em produção; não inferir falha/êxito dos serviços reais a partir de servidor local sem configuração. P4/specs dão evidências **históricas** a conferir na operação. Não testei microfone, física completa, GPU/Android físico, nem qualidade das traduções de todos os pacotes.
- Grafo de imports estático não demonstra renderização de todos os ramos. A sonda N foi de um único idioma/perfil, texto curto, sem fontes externas. Checar de/ja/ar em A1 e ampliar G2 com fixtures. Nem FPS real nem aprendizagem do Caio foram medidos.
- Risco de escopo G3/G4 por licenças/aparelho/rede e operador. Reduzir expansão de material e cidades se necessário, manter pisos/limitações explícitos e aceite bloqueado quando não verificável; não reduzir proteção de dados.
- Para reproduzir inventário: contar arquivos via Path.rglob com include do Vitest, wc -l, git grep searchCorpus, contar chamadas P em src/data/scenes/packs*.ts; Python Path.stat().st_size e campos listados na seção 3; comparar kit com soma de public/<file>. Usar base 716f397 para reproduzir números e reconciliar commits da integração #137.
- t3 deve confrontar A e B, decidir o que absorver em #122/#126 e o que vira missão nova, registrar desacordos/custos. t4 altera ROADMAP/DECISIONS e fila de missões; esta peça não altera a história.
