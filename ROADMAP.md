# ROADMAP — programa de evolução do app de idiomas

O acompanhamento mora em [docs/program-state.json](docs/program-state.json). O escopo, o checklist e a próxima ação de cada workstream moram na spec (`docs/specs/Wnn-*.md`). Este arquivo é o mapa: objetivo, quem mexe em quê, e o que ainda não é código. Ideias ficam em [FINDINGS.md](FINDINGS.md); regras, em [DECISIONS.md](DECISIONS.md). Medicina: [docs/residencia-ideias.md](docs/residencia-ideias.md).

**Critério de sucesso (I-107):** ler um texto real, gerar frases i+1, jogar 1 cenário por dia e lembrar as palavras 7 dias depois sem reencontrá-las nos cards.

**Objetivo:** entender vídeos sem legenda e podcasts de tecnologia e medicina, e chegar ao B1 (alemão rumo ao C1). O método fica: i+1 com ~98 % de cobertura, narrow input, FSRS, recast e escuta diária.

## Como uma thread trabalha

Resumo de D-07 e D-08. O detalhe está nas decisões.

1. Antes de codar: este arquivo, DECISIONS, FINDINGS, CLAUDE.md, o `program-state` e a spec do workstream. Trabalho novo ganha `docs/specs/Wnn-<nome>.md` com checklist. Não copie o checklist para cá.
2. A spec só fecha com os itens em `[x]` ou rejeitados com motivo. Ao fim da sessão, a spec guarda a próxima ação exata.
3. Cada thread edita os arquivos da tabela abaixo. Arquivo compartilhado (`App.tsx`, `state.tsx`, `prompts.ts`, `package.json`, FINDINGS, `program-state.json`): mudança pequena e aditiva.
4. Ao mudar o estado do programa, atualize o `next` e o `state` no `program-state.json`.

As ondas 0, 1 e 2 já rodaram. W01–W13, W15–W17 e as ondas 1–2 do W18 estão no código. O texto longo de "entra / não entra / bases / pronto quando" e os adendos do Meta saíram daqui: estão na spec de cada W, em FINDINGS e em D-30 a D-36.

## Workstreams

| WS | O quê | Spec | Situação |
|---|---|---|---|
| W01 | Eventos e testes | [W01](docs/specs/W01-eventos.md) | feito |
| W02 | FSRS-6, agenda, otimizador | [W02](docs/specs/W02-fsrs-agenda.md) | feito; pesos por idioma esperam ~400 revisões |
| W03 | Léxico e explosão de frase | [W03](docs/specs/W03-lexico.md) | feito |
| W04 | Mineração | [W04](docs/specs/W04-mineracao.md) | feito |
| W05 | Formatos e minijogos | [W05](docs/specs/W05-formatos-minijogos.md) | feito |
| W06 | Missões | [W06](docs/specs/W06-cenarios.md) | feito; falta uma sessão real em de, ja e ar |
| W07 | Cenas e oclusão | [W07](docs/specs/W07-cenas-visuais.md) | feito; falta olhar ao vivo |
| W08 | Campanha por evidência | [W08](docs/specs/W08-gamificacao.md) | feito |
| W09 | Domínio e diretor do dia | [W09](docs/specs/W09-dominio-diretor.md) | feito; BKT recalibra com ~2.000 eventos |
| W10 | Pacotes linguísticos | [W10](docs/specs/W10-dados-linguisticos.md) | pacotes dos 25 no app; áudio e algumas bases ainda fora |
| W11 | Fala e shadowing | [W11](docs/specs/W11-fala.md) | feito |
| W12 | Caixa de entrada dos agentes | [W12](docs/specs/W12-api-agentes.md) | feito |
| W13 | CEFR e experimentos | [W13](docs/specs/W13-cefr-experimentos.md) | feito; o E01 espera o Caio rodar |
| W15 | Costura do que saiu em paralelo | [W15](docs/specs/W15-costura.md) | feito |
| W16 | Parciais das pesquisas | [W16](docs/specs/W16-parciais.md) | feito |
| W17 | Pendências do checklist | [W17](docs/specs/W17-pendencias.md) | feito no código; a semana de uso (I-108) não |
| W18 | Itens que tinham ficado para depois | [W18](docs/specs/W18-postergados.md) | ondas 1 e 2 feitas (#80, #81); registro do Kaikki espera o Mac |
| W19 | Um progresso e uma voz (Artifact + site) | [W19](docs/specs/W19-sync-voz.md) | sync no código (D-75); falta ligar no magalu e o conector **(registro anterior)**. Atualização #137: [W19](docs/specs/W19-sync-voz.md) relata backend ligado em 03/12; na main, #215 relata login Google. Falta provar semeadura, conector, ida/volta e recuperação entre portas (M2); não refazer login/deploy já feito. |
| W20 | Corpus Engine multifonte (FLEURS, Lingua Libre, Tatoeba…) | [W20](docs/specs/W20-corpus-engine.md) | fatia FLEURS + Lingua Libre no código (D-78); falta a corrida no magalu |
| W21 | Mundo 3D por idioma (Campanha) | [W21](docs/specs/W21-mundo-3d.md) | fatia do alemão no código (D-85); falta publicar o kit no Artifact e o uso real **(registro anterior)**. Atualização #137: alemão **e espanhol** têm planta própria (`src/lib/world/worlds.ts`, #116); na main, #122/D-94 acrescentou beta de/fr ligado por estrada e atlas. Publicação, isolamento, Android físico e uso ainda precisam de prova por versão (M6). |
| W22 | PWA do site: offline, atualização segura, iPhone, lembrete | [W22](docs/specs/W22-pwa.md) | feito no código (D-88, #127/#132/#136/#151; laudo em `docs/reviews/2026-12-04-W22-pwa.md`); faltam as conferências num iPhone/Android real e no Cloudflare Access |
| W23 | Interface de jogo sobre o mundo 3D | [W23](docs/specs/W23-hud-jogo.md) | modo Jogar com HUD, mapa, balão e interiores no código (D-89); falta o uso real no celular |
| W24 | Mundo conectado por regiões | [W22](docs/specs/W22-mundo-conectado.md) | Alemanha e França ligadas a pé e pelo atlas no beta (D-94); Freiburg/Münsterplatz (#328); lugares, portas e local persistente (#327/D-106); atos alemães do relógio no mesmo save do Diário (#359). trem, ato francês e retorno (#381/D-107); #317 r2t6/7: direção e [revisão jogada #419](docs/evidencias/issue-419/); falta teste físico/voz |
| W25 | Roadmap de fronteira (#137) | [W25](docs/specs/W25-roadmap-fronteira.md) | diagnóstico, visão, debate, metas, sete missões e [revisão t5](docs/reviews/2026-12-04-roadmap-fronteira.md) entregues; próximo passo: integração final e disparo de M1; metas de produto ainda não aferidas |

## Propriedade de arquivos

| WS | Possui | Toca com cuidado |
|---|---|---|
| W01 | `src/lib/events.ts`, `vitest.config.ts`, testes do próprio WS, script `check` | `package.json`, `state.tsx`, `Cards.tsx` |
| W02 | `src/lib/fsrs.ts`, `src/lib/schedule/*`, `src/views/Cards.tsx` | Progresso |
| W03 | `src/lib/words.ts`, `src/lib/lexicon/*`, `WordSheet.tsx`, `XRay.tsx` | `Read.tsx`, `prompts.ts` |
| W04 | `Studio.tsx`, `src/lib/subs.ts`, `src/lib/mining/*` | campo `ctx` do card, com o W02 |
| W05 | `src/lib/formats/*`, `Drill*.tsx` | `Cards.tsx`, com o W02 |
| W06 | `src/lib/scenario/*`, `Missions.tsx`, `src/data/missions/*` | `Produce.tsx`, `prompts.ts` |
| W07 | `src/lib/visual/*`, `Scenes.tsx`, `src/data/scenes/*` | `Cards.tsx`, com o W05 |
| W08 | `src/lib/game/*`, `Campaign.tsx`, `src/lib/input.ts` | `Today.tsx`, `Progress.tsx` |
| W09 | `src/lib/mastery/*`, `src/lib/director.ts` | `Today.tsx`, `polyglot.ts` |
| W10 | `scripts/data/*`, `docs/data/*`, `src/data/lang/*` | `languages.ts` |
| W11 | `Train.tsx`, `src/lib/speech/*` | `claude.ts` |
| W12 | `docs/agent-api.md`, `src/lib/agentInbox.ts` | `state.tsx` |
| W13 | `docs/experiments/*`, `src/lib/experiments.ts`, `src/lib/cefr/*` | `Progress.tsx` |
| W21 | `src/lib/world/*`, `src/views/world3d/*`, `World3D.tsx`, `public/world/*` | `CampaignRpg.tsx`, `CityMap.tsx`, `city.ts`, `static.mjs` |
| W22 | `src/sw/*`, `src/lib/pwa.ts`, `src/lib/sessionGuard.ts`, `src/lib/updateFlow.ts`, `src/lib/lembrete.ts`, `src/lib/lembreteRun.ts`, `src/lib/rascunho.ts`, `src/lib/atalho.ts`, `src/views/UpdateBanner.tsx`, `src/views/ReminderPanel.tsx`, `scripts/sw.mjs`, `scripts/pwa/*`, `public/splash/*`, `public/atalhos/*`, `public/manifest.webmanifest` | `static.mjs`, `sync.ts`, `artifact.mjs`, `index.html`, `main.tsx`, `App.tsx` |
| W23 | `src/views/world3d/hud/*` | `World3D.tsx` e `engine.ts` (com o W21), `CampaignRpg.tsx`, `Campaign.tsx`, `index.css` |
| W20 | `scripts/corpus/*`, `src/lib/corpus/*`, `server/corpus.mjs`, `CorpusDictation.tsx`, `db/migrations/003_corpus.sql`, `scripts/data/seg.py` | `pack.ts`, `WordSheet.tsx`, `Listen.tsx`, `static.mjs` |
| W22 | `src/lib/world/{region,regionLegacy,navigation,regionCatalog,atlas}.ts`, `src/lib/world/regions/*`, `src/views/worldConnected/*`, `scripts/world/build_region.mjs` | `CampaignRpg.tsx`, `World3D.tsx`, `server/static.mjs`, `public/world/CREDITS.md` |
| W25 | `docs/fronteira/*`, `docs/missoes-propostas.md`, spec W25 | ROADMAP, DECISIONS, program-state (só adições/anotações); execução nas frentes de M1–M7 |

W15–W18 não abriram pasta nova: editaram o dono da tabela e a própria spec.

Arquivos de todos: `App.tsx`, `state.tsx`, `prompts.ts`, `package.json`, FINDINGS.md, `docs/program-state.json`.

## O que ainda não é código

- **Uso no app.** Uma semana real (I-108). O E01 no Laboratório. Com histórico bastante, o otimizador por idioma (D-14) e o veredito do EncounterLog (I-88).
- **Dado, no Mac.** `python3 scripts/data/build_lex.py all` para o registro do Kaikki (W18). Conta do Common Voice, se o Caio criar. O branch local `audio-tatoeba` não entra: o áudio humano publicado é o D-77.
- **Olhar no claude.ai.** Uma missão inteira em de, ja e ar (W06). Uma cena nova (W07).
- **Ponte (D-73).** O mensageiro funde o backup do Artifact com o Postgres `idiomas` no magalu. A página em idiomas.mnrs.com.br (D-74) não grava nesse banco. Não há corrida sozinha: um timer no magalu não alcança o claude.ai.
- **Ouvido (D-76).** Nove frases geradas em alemão em https://idiomas.mnrs.com.br/audio/de/ . Gerar sem repetir: `docs/audio-elevenlabs.md`. Não fecha a W19.
- **Voz humana (D-77).** Gravação do Tatoeba, com licença, nas frases do pacote de alemão. Prática: `docs/audio-humano.md`. No site, caderno alemão → Ouvir. Common Voice continua dependendo da conta do Caio.

## Frente RPG — Freiburg viva (#168)

A visão de produto e o backlog obrigatório RPG-01 a RPG-20 estão em [docs/rpg-visao-backlog.md](docs/rpg-visao-backlog.md). A missão #168 deve converter os requisitos em spec W24, issues, dependências, responsáveis, checkpoints e testes; a #137 deve preservar esta frente no roadmap de fronteira. Prioridade não elimina pendências. A expansão para os 25 idiomas depende de validar a cidade-piloto e o motor de replicação. Pesquisa e protótipos isolados podem rodar em paralelo; implementação/publicação depende da revisão do design e integração coordenada com #122 e #141.

## Roadmap de fronteira — 2026-12-04

Pedido de 04/12, decisão consolidada em 05/12 (#137). **Para o Caio:** o Site/app instalado será a casa principal de estudo e jogo; o Artifact continua para tutoria Claude e estudo leve, com um progresso só.
As 25 línguas têm de ter material e sessão que funcionem, 1–3 em foco e as outras em manutenção ou esperando a vez; não 25 cursos simultâneos nem promessa de B1 em três meses.
O mundo 3D precisa dar vontade de andar, conversar e resolver tarefas na língua, com arte coerente, controle agradável e desempenho no aparelho real.
Primeiro memória segura e sessão que termina, em paralelo ao jogo das frentes atuais; depois ampliar conteúdo, regiões e métodos com prova de que o Caio aprende.

**Régua de pronto (D-100):** não confundir **implementado**, **testado no fluxo**, **disponível** (versão D-86, fonte/configuração) e **uso comprovado**. As situações históricas “feito” acima não são novos laudos de uso. M1 fará o inventário desses quatro estados, com dono, evidência e data da próxima ação; D-07/D-43/D-70 continuam valendo. A linha antiga da Ponte em “O que ainda não é código” descreve D-73/D-74; D-75 e D-97 regem a convergência atual. Ponte só para recuperação controlada até a prova M2. A conta Common Voice, por si, não autoriza re-hospedar o áudio (D-78); Kaikki não é portão para estudar.

### Metas até 05/03/2027

As datas são metas de aceite, não afirmações de que já foram atingidas. Método e provas detalhados em [visão e metas](docs/fronteira/visao-metas.md).

| Meta | Data | Alvo verificável |
|---|---|---|
| G1 · Memória segura | 09/01 | ≥12 roteiros de navegador aprovados, de/ja/ar e celular/desktop; duas portas e dois aparelhos na versão publicada, 3 revisões offline que retornam, 100% dos IDs e documentos de cópia de segurança restaurados (incluindo dados salvos do RPG), 0 duplicação/mistura de idioma, agenda convergente com conflito explícito, caso >1.000 cards, armazenamento cheio, duas abas e atualização. |
| G2 · Estudo que termina | 27/02 | 25/25 cadernos completam percurso de ~15 min sem IA (texto real com fonte, 1–3 cards i+1, escuta com tentativa, situação concluída, retorno/registro); de/ja/ar também offline após baixar material e no Artifact com percurso local + 3 missões reais com Claude. ≤5 destinos principais em 390 px, primeira tarefa sem rolar, 0 corte lateral na navegação a 390/1280 px, saídas claras para limites. |
| G3 · Material nos 25 | 20/02 | 25/25 com pacote e léxico válidos, ≥300 frases PT distintas, ≥30 frases com áudio distinto reproduzível e crédito/licença, ≥1 texto de fonte, cena e situação executável por idioma; de/ja/ar ≥100 frases humanas cada (fr adicional se possível), ≥20 frases revisadas/idioma, 0 vazamento de avaliação no treino. Separar humanos e síntese. |
| G4 · Jogo que ensina | 27/02 | 2 regiões conectadas de/fr (a pé e atlas) + circuito Freiburg da #168, ≥3 interações de estudo/região aprovada, ≥1 tentativa com consequência; 10 travessias sem acúmulo/erro de caderno, Android médio físico 60 s no Leve ≥30 quadros/s médios, p95 alvo ≤33,3 ms, 0 travamento. Leve ≤80 chamadas de desenho / 60 mil triângulos por quadro e ≤24 MB de texturas, Alto ≤140 / 150 mil e ≤48 MB, ≤3/5 MB por região na primeira carga sem cache; Artifact ≤16.000.000 bytes, sem novos binários de região. Caio completa 3/3 tarefas sem ajuda de navegação. |
| G5 · Memória comprovada | 05/03 | ≥5/7 dias de estudo real (1–3 em foco), alemão ≥1 texto real e ≥5 frases i+1 na semana, ≥5 dias com situação tentada e ≥1 concluída; ≥80% das reativações de manutenção no prazo em 4 semanas (se houver). Coorte independente de 30 itens sem rever até 7 dias, alvo ≥24/30 lembrados; E01 separado 1/7/30 dias e 2 avaliações comparáveis das habilidades em alemão/idiomas em foco. Reportar denominadores e resultados baixos, sem maquiar. |

I-107 (cenário todo dia e lembrança em sete dias) continua direção: a semana piloto de 5/7 não o encerra. B1/C1 é meta de aprendizado, não nível selecionado ou XP de jogo. O portão de qualidade mede bytes/tempos na versão atual; aumento >5% de HTML/transferência inicial pede revisão explícita. Nenhum FPS de renderização em software (SwiftShader) prova I-171.

### Ordem priorizada (I × E × R)

Notas 1–5 (maior = mais impacto, esforço ou risco); razão I/(E×R) orienta, dependências e perda de progresso decidem. Tamanho e janelas seguem a decisão da t3.

| Ordem | Entrega | I | E | R | Razão | Tamanho | Depende de / prazo |
|---|---|---:|---:|---:|---:|---|---|
| M1 | Portão de qualidade e estado honesto | 5 | 2 | 2 | 1,25 | M | reaproveitar #126/#122; 19/12 |
| M2 | Progresso recuperável (W19) | 5 | 4 | 5 | 0,25 | G | gate M1, #126 e saves RPG; 09/01 |
| M3 | Hoje/Jogar: sessão que termina | 5 | 3 | 3 | 0,56 | G (2 M) | gate M1, contrato e prova M2, caminhos #122/#126/#168; 23/01 |
| M4 | Piso de conteúdo nos 25 | 5 | 4 | 3 | 0,42 | G | M1, esquema M3, download #126; 20/02 |
| M5 | Corpus e escuta que ensinam | 5 | 4 | 4 | 0,31 | G | ambiente M2, atividade M3, lotes M4, cache #126; 20/02 |
| M6 | Duas regiões e Freiburg em nível de jogo | 5 | 4 | 4 | 0,31 | G (frentes existentes; integração M) | #122/#168/#141/RPG, M1/M2/M3/M5/#126; ensaio desde já, 27/02 |
| M7 | Semana de uso e retenção real | 5 | 2 | 3 | 0,83 | M + observação | M1–M3 piloto, depois M4–M6; começar E01/coorte até 24/01, fechar 05/03 |

Após arranque: ~50% estudo/dados/piloto, 30% jogo nas frentes atuais, 20% confiabilidade/entrega. M6 não espera M5 para começar; M3 entrega contrato para M4 antes de fechar; M7 coleta desde a primeira sessão útil. Janelas de operador até 09/01, Caio/aparelhos até 23/01 e teste final até 27/02. Se faltar acesso, laudo local + pendência com dono e data, não “feito”.

**Encaixe com a main, sem trocar de base:** em 05/12, a conferência em `origin/main` (até `4c08f5e` na revisão t5) mostra a PWA #126/W22 (D-88, PR #164, laudo `origin/main:docs/reviews/2026-12-04-W22-pwa.md`), o mundo conectado #122/W24 (D-94, PR #237, spec com nome histórico `origin/main:docs/specs/W22-mundo-conectado.md`), interface Jogar W23, voz D-90/D-93, conversa guiada #288 e as entregas recentes de profissões, vínculos, casa, festivais e coleções do RPG. Ler pela ref se ausente na integração #137. Isso não comprova publicação. Não recriar cache, login, pipeline de regiões, motor, voz ou RPG. Preservar o backlog RPG-01…31 e a frente Freiburg #168 e #141 (`origin/main:docs/rpg-visao-backlog.md` / `origin/main:docs/rpg-mapa-execucao.md`). W24 também aparece na frente documental #168, cuja numeração ela reconciliará; W25 e D-95…D-102 estão livres até `4c08f5e`.

**Congelamentos (D-102):** FSRS-7/calibração prematura, IA/voz/ASR pagos novos, importação de todas as bases, cidades/minijogos/loja/multiplayer novos fora das frentes já aprovadas, outro motor e grandes reescritas; fora medicina. Não congelar bug, segurança, acessibilidade ou RPG em andamento. Retomar expansão quando a fatia tiver prova real e os gatilhos forem satisfeitos.

**Próxima ação exata:** disparar a [missão nº 1 de docs/missoes-propostas.md](docs/missoes-propostas.md#m1--instale-o-portão-de-qualidade). A própria [lista de missões](docs/missoes-propostas.md) traz os aceites, donos de arquivos e grafo de marcos para disparar sem duplicidade.

Dossiê preservado: [proposta A (Codex)](docs/fronteira/proposta-a-codex.md), [proposta B (Gemini)](docs/fronteira/proposta-b-gemini.md), [debate e decisão](docs/fronteira/debate.md), [diagnóstico pelo código](docs/fronteira/diagnostico.md), [visão e metas](docs/fronteira/visao-metas.md), [revisão factual t5](docs/reviews/2026-12-04-roadmap-fronteira.md). Decisões D-95…D-102 ao final de [DECISIONS](DECISIONS.md).
