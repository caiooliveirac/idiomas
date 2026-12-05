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
| W19 | Um progresso e uma voz (Artifact + site) | [W19](docs/specs/W19-sync-voz.md) | sync no código (D-75); falta ligar no magalu e o conector |
| W20 | Corpus Engine multifonte (FLEURS, Lingua Libre, Tatoeba…) | [W20](docs/specs/W20-corpus-engine.md) | fatia FLEURS + Lingua Libre no código (D-78); falta a corrida no magalu |
| W21 | Mundo 3D por idioma (Campanha) | [W21](docs/specs/W21-mundo-3d.md) | fatia do alemão no código (D-85); falta publicar o kit no Artifact e o uso real |
| W22 | PWA do site: offline, atualização segura, iPhone, lembrete | [W22](docs/specs/W22-pwa.md) | feito no código (D-88, #127/#132/#136/#151; laudo em `docs/reviews/2026-12-04-W22-pwa.md`); faltam as conferências num iPhone/Android real e no Cloudflare Access |
| W23 | Interface de jogo sobre o mundo 3D | [W23](docs/specs/W23-hud-jogo.md) | modo Jogar com HUD, mapa, balão e interiores no código (D-89); falta o uso real no celular |
| W24 | Mundo conectado por regiões | [W22](docs/specs/W22-mundo-conectado.md) | Alemanha e França ligadas a pé e pelo atlas no beta (D-94); Freiburg/Münsterplatz (#328); lugares, portas e local persistente (#327/D-95); atos alemães do relógio no mesmo save do Diário (#359). trem, ato francês e retorno (#381/D-96); #317 r2t6/7: direção e [revisão jogada #419](docs/evidencias/issue-419/); falta teste físico/voz |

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
