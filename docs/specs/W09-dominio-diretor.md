# W09 · Domínio, misconceptions e diretor do dia

Spec viva do workstream W09 (ROADMAP.md). Ideias cobertas: I-07, I-08, I-11, I-12, I-13, I-14 (e a parte W09 de I-43 e I-51). Decisões que governam: D-01 (sem rede, HTML único), D-02 (software dono do estado), D-03 (competência > volume), D-04 (eventos primeiro), D-07 (pronto), D-08 (propriedade de arquivos).

**Estado:** spec (PR #15) e fatias 1, 2 e 3a (PR #20) mergeadas e publicadas (Artifact v12). Falta o que depende dos eventos do W01: adaptador, snapshot no `db`, `used` no recast, painel de domínio, sondagem real.
**Branch:** `claude/project-thread-dbfcwd`.

## 1. Escopo

### Entra
1. **Modelo de domínio por item e por construção** (`src/lib/mastery/`), com seis níveis de evidência e incerteza explícita:
   | Nível | Código | O que conta como evidência | Chute (guess) | Deslize (slip) |
   |---|---|---|---|---|
   | Reconhece | `rec` | escolher entre opções, ouvir-e-escolher, tocar a palavra certa, marcar como conhecida no Ler | 0,25 | 0,10 |
   | Recupera sem pista | `rcl` | card de frente para verso sem dica, digitar, ditado da palavra | 0,05 | 0,10 |
   | Compreende em contexto | `cmp` | palavra não marcada num texto lido/ouvido com pergunta de compreensão certa; frase do Estúdio entendida sem Raio-X | 0,15 | 0,10 |
   | Produz | `prd` | usada certa num recast, numa fala de conversa/missão, num cloze de produção | 0,02 | 0,15 |
   | Transfere | `trf` | produzida certa num contexto/modalidade diferente de onde foi aprendida (ex.: aprendida lendo, usada falando numa missão) | 0,01 | 0,15 |
   | Retém | `ret` | recuperação certa depois de ≥ 21 dias sem exposição ao item | 0,05 | 0,10 |
   Os parâmetros por nível seguem a variante *multigs* do pyBKT (chute e deslize por "classe" de exercício) e os limites que o pyBKT usa para inicializar (`guess ≤ 0,4`, `slip ≤ 0,3`, `learn ≤ 0,4`).
2. **Estimador**: BKT com esquecimento por nível (forward do HMM de dois estados, igual ao `predict_onestep` do pyBKT) + contagem efetiva de evidência com decaimento (LKT `logitdec`) para a incerteza. Tudo em TS puro, sem dependências.
3. **"Sem evidência" ≠ "não sabe"** (I-08). Cada estimativa sai com um rótulo:
   - `sem evidência`: nenhum evento neste nível;
   - `incerto`: evidência efetiva < 2 ou intervalo largo;
   - `não sabe`: p < 0,35 com evidência ≥ 2;
   - `aprendendo`: 0,35 ≤ p < 0,8;
   - `domina`: p ≥ 0,8 com evidência ≥ 2.
   A UI nunca pinta `sem evidência` de vermelho.
4. **Motor de misconceptions** (I-12) que junta o que hoje está espalhado:
   - `gaps` e `gapEx` do perfil (categorias de erro do recast),
   - `interf` (erros por idioma de origem, `polyglot.ts`),
   - eventos `output_recast` com `errors[]` (orig → fix, cat, src),
   - lapsos de cards e respostas trocadas (quando o W05 registrar a resposta dada).
   Tipos: `confusao` (par A↔B que se trocam: *seit/sein*, は/が, ذ/ز), `interferencia` (forma de outra língua: *pero* no italiano), `supergeneralizacao` (mesma categoria errada em ≥ 3 itens distintos), `dependencia_de_pista` (acerta `rec`/com dica, erra `rcl`/sem dica). Cada uma com contagem, última ocorrência, exemplos, estado (ativa / resolvendo / resolvida) e remédio sugerido.
5. **Grafo leve de pré-requisitos** (I-14) em JSON: construção → construções que dependem dela (ex.: `Caso/Declinação` antes de `Preposição/Partícula` em de/ru/pl/cs; `Conjugação` antes de `Tempo/Aspecto`). Só para ordenar o que o diretor ataca primeiro; sem banco de grafos.
6. **Diretor do dia determinístico** (`src/lib/director.ts`, I-13): recebe tempo disponível, revisões vencidas, domínio, incerteza, minutos por modalidade nos últimos 7 dias, sinais de fadiga, objetivo e nível, e devolve a lista do Hoje em ordem, com minutos e **um porquê legível por atividade**. Substitui as porcentagens fixas de `Today.tsx` (20/30/17/8/25) mantendo os mesmos destinos (cards, ler, ouvir, treinar, produzir) e acrescentando: `sondagem` (itens incertos), `contraste` (misconception ativa → Pontes ou drill de pares) e `reativar` (manutenção).
7. **Ganchos aditivos**: prompt do recast pede também `used` (construções usadas certas) para haver evidência positiva de construção; `Today.tsx` passa a pedir o plano ao diretor; `polyglot.ts` expõe as interferências para o motor de misconceptions.
8. **Painel de domínio** pequeno em Progresso (ou no próprio Hoje): por nível de evidência, quantos itens `domina / aprendendo / não sabe / incerto / sem evidência`, e as 3 misconceptions ativas.

### Não entra
- Deep knowledge tracing (DKT, AKT, SAINT, etc. do pyKT): um aluno só, poucos milhares de eventos; registrado como pesquisa.
- Ajuste de parâmetros por EM no app: os parâmetros ficam fixos por nível; um script offline (`docs/specs/W09/eval-kt.py`) mede e, se valer a pena, recomenda novos valores (mesmo padrão do otimizador do W02: roda fora, grava no perfil).
- Agendamento de cards (W02 continua dono do FSRS; o diretor só lê quantos estão vencidos).
- Economia/moedas/chefes (W08 consome `mastery` mas não é implementado aqui).

## 2. Dados e caminhos no `db`

Tudo por idioma, nunca misturado (CLAUDE.md):

| Caminho | Conteúdo | Origem |
|---|---|---|
| `l-<lang>/events/…` | log de eventos (dono: W01) | W01 |
| `l-<lang>/meta/mastery` | snapshot derivado `{v, upTo, items: {[itemId]: ItemMastery}, cons: {[cat]: ItemMastery}}` | W09, reconstruível do log |
| `l-<lang>/meta/misconceptions` | `{v, upTo, list: Misconception[]}` | W09, reconstruível do log + `gapEx` legado |
| `l-<lang>` (perfil) | `gaps`, `gapEx`, `interf` continuam (leitura); nada novo obrigatório | legado |

O snapshot é cache: se `v` mudar ou estiver corrompido, recalcula do log (D-04). `upTo` = id/tempo do último evento aplicado, para atualização incremental.

Itens: `w:<lema normalizado>` para palavras (mesmo `norm` de `text.ts`, que funciona com ja e ar), `c:<categoria>` para construções (as `ERROR_CATS`), `card:<id>` resolvido para o lema do card.

## 3. Contratos

```ts
// src/lib/mastery/types.ts
export type Level = 'rec' | 'rcl' | 'cmp' | 'prd' | 'trf' | 'ret'
export interface Evidence { t: number; item: string; level: Level; ok: boolean; hints?: number; modality: string; src?: string }
export interface LevelState { p: number; n: number; nEff: number; last: number; okLast?: boolean }
export interface ItemMastery { item: string; lv: Partial<Record<Level, LevelState>>; ctx: string[] /* modalidades onde já acertou */ }
export type Label = 'sem_evidencia' | 'incerto' | 'nao_sabe' | 'aprendendo' | 'domina'

// src/lib/mastery/bkt.ts
export function step(s: LevelState | undefined, ev: Evidence, now: number): LevelState   // pura
export function label(s: LevelState | undefined): Label                                   // pura
// src/lib/mastery/evidence.ts
export function fromEvent(e: LearningEvent): Evidence[]   // adaptador do schema do W01 (tabela de mapeamento abaixo)
// src/lib/mastery/index.ts
export function build(events: LearningEvent[], prev?: Snapshot): Snapshot                 // pura, idempotente
export function summary(s: Snapshot): Record<Level, Record<Label, number>>
// src/lib/mastery/misconceptions.ts
export function detect(events: LearningEvent[], legacy: { gapEx; interf }, snap: Snapshot): Misconception[]
// src/lib/director.ts
export interface DirectorInput { now: Date; minutes: number; level: CEFR; due: number; newLeft: number; secPerCard: number;
  modal7d: Record<Modality, number>; today: { min: number; again: number; reviews: number; done: Record<string, boolean> };
  snap: SnapshotSummary; misconceptions: Misconception[]; goal: 'escuta' | 'leitura' | 'fala' | 'prova'; examDate?: string; maintain?: boolean }
export interface PlanItem { v: string; min: number; t: string; why: string; done: boolean; tag?: 'prioridade' | 'reforço' | 'sondagem' }
export function plan(i: DirectorInput): PlanItem[]                                          // pura, determinística
```

### Mapeamento evento → evidência (a confirmar contra o schema final do W01)
| `kind` W01 | Evidência |
|---|---|
| `review` (grade 1–4, sem dica) | `rcl` ok = grade ≥ 2; se intervalo desde a última exposição ≥ 21 d, também `ret` |
| `review` com `hints > 0` ou formato de escolha (W05) | `rec` |
| `mark_word` (marcada como desconhecida) | `cmp` falha para o lema; palavras **não** marcadas num `read_done` com cobertura alta: `cmp` acerto fraco (peso 0,3) só para lemas com card ou já vistos |
| `read_done` / `listen` com perguntas | `cmp` para a construção-alvo do texto (se houver) |
| `output_recast` | para cada `errors[]`: `prd` falha em `c:<cat>` e (se `orig`→`fix` for lexical) em `w:<fix>`; para `used[]`: `prd` acerto; acerto em modalidade nova → `trf` |
| `roleplay_turn` | como `output_recast`, modalidade `fala` |
| `dictation`, `shadowing` | `rcl` (ditado) por palavra perdida/acertada quando o W11 registrar o diff |
| `mine` | nenhuma evidência de domínio (só exposição) |

## 4. Diretor: regras (determinísticas, cada uma gera o "porquê")

Ordem de decisão, com orçamento de minutos `M = prof.minutes` (menos o que já foi feito hoje):
1. **Revisões vencidas primeiro**, estimadas em `due × secPerCard` (do log; padrão 8 s). Teto: 40 % de M. Se não couber, avisa e reduz cards novos a zero ("atraso de N cards: hoje sem cards novos para não aumentar a dívida").
2. **Objetivo e modalidade pouco treinada**: alvo de participação por objetivo (escuta: ouvir 35 %, ler 25 %, produzir 20 %, treinar 10 %, cards resto). Modalidade com déficit > 50 % do alvo nos últimos 7 dias ganha bônus e o porquê diz isso ("só 12 min de escuta nesta semana; alvo 70").
3. **Misconception ativa** com ≥ 3 ocorrências em 14 dias → bloco `contraste` de 5 min (Pontes se for interferência; drill de pares/cloze se for confusão; recast focado na categoria se for supergeneralização). Respeita o grafo: pré-requisito antes.
4. **Incerteza**: se ≥ 15 itens `incerto` em `rcl`/`prd`, bloco `sondagem` de 3 min (os mais incertos e de maior valor).
5. **Fadiga** (sinais simples e honestos): taxa de `again` de hoje > 35 % em ≥ 20 revisões, ou > 90 min já estudados, ou sessão iniciada depois das 23 h → encurta tudo para o mínimo, troca produção por escuta leve, e diz por quê.
6. **Prova** (`examDate` < 60 dias): peso maior a `treinar` e `produzir` escritos.
7. **Manutenção**: idiomas em manutenção recebem só cards + `reativar` quando `reactivationDue` (já existe).
8. **Arredondamento** a minutos inteiros ≥ 3, soma = M, ordem estável (mesma entrada → mesma saída).

## 5. Plano de testes (vitest, depois do W01)
- `bkt.test.ts`: (a) paridade com o forward do pyBKT para um modelo dado à mão (fixture JSON gerada uma vez com pyBKT e versionada); (b) monotonicidade (acerto nunca baixa p; erro nunca sobe); (c) esquecimento: p cai com o tempo sem evidência; (d) rótulos: 0 eventos → `sem_evidencia`, 1 acerto → `incerto`, 5 erros → `nao_sabe`.
- `synthetic.test.ts`: gera 200 itens por processo BKT conhecido (como `pyBKT/generate/synthetic_data`) e exige recuperação: AUC ≥ 0,75 e calibração (erro médio por decil) ≤ 0,08.
- `evidence.test.ts`: mapeamento de cada `kind`; idempotência (`build(evs)` = `build(evs, build(evs[:k]))` incremental).
- `misconceptions.test.ts`: par confuso detectado a partir de recasts sintéticos em de (*seit/sein*), ja (は/が) e ar (ذ/ز); supergeneralização exige ≥ 3 itens distintos; dependência de pista; resolução depois de N acertos.
- `director.test.ts`: determinismo; soma de minutos; atraso grande zera novos; fadiga encurta; modalidade em déficit aparece com porquê; idioma em manutenção; cada item tem `why` não vazio e em português.
- **Avaliação offline** (`docs/specs/W09/eval-kt.py`, roda fora do app): ASSISTments 2009 skill-builder (`pyBKT-examples/data/as.csv`), previsão um passo à frente, split por aluno. Resultados na seção 8.

## 6. Critérios de aceitação
- [x] O Hoje é montado pelo diretor e cada atividade mostra o porquê. *Evidência (P4):* `src/views/Today.tsx:89` monta `plan(...)` e a linha 121 mostra `it.why` em cada item; `director.test.ts` exige `why` não vazio em português.
- [x] "Sem evidência" aparece diferente de "não sabe" na UI (cor neutra, texto diferente). *Evidência (P4):* `src/views/Mastery.tsx:48` (tom transparente e tracejado só para `sem_evidencia`), texto explicativo na linha 103; `bkt.test.ts` "Rótulos: sem evidência ≠ não sabe".
- [x] Domínio por nível de evidência visível para pelo menos palavras com card e construções do recast. *Evidência (P4):* `Mastery.tsx` mostra o grafo de construções (recast) e as barras por nível (`LEVELS`) das palavras com histórico; painel ligado em `Progress.tsx:138`.
- [x] Misconceptions ativas aparecem com exemplo e remédio, e o diretor agenda o remédio. *Evidência (P4):* `Mastery.tsx:131–136` (título, exemplo orig → fix, `advice`); `director.ts:97–102` cria o bloco `contraste` com a view do remédio; testes em `director.test.ts`.
- [x] Todos os testes da seção 5 passam em `npm run check`; `npm run build` passa. *Evidência (P4):* `bkt`, `synthetic`, `evidence`, `misconceptions` e `director` existem em `src/lib/mastery/` e `src/lib/`; `npm run check` (com lint) no branch da revisão P4: 43 arquivos, 632 testes passando; `npm run build` passa (1.042 KB).
- [x] Funciona em de, ja e ar (testes com lemas das três escritas; UI conferida em ja e ar). *Evidência (P4):* `misconceptions.test.ts` cobre *seit/sein*, は/が e ذ/ز; capturas de UI registradas nos ciclos 1 e 2 (seção 9).
- [x] Snapshot reconstruível do log; apagar `meta/mastery` não perde nada. *Evidência (P4):* `useMastery` (`Mastery.tsx:16–40`) sempre reconstrói com `build(fromEvents(readEvents(...)))` e só **grava** `l-<lang>/meta/mastery` como cache; nenhum código lê esse documento (grep), então apagá-lo não muda nada.
- [x] PRs mergeados e Artifact publicado com db, user, sample, tts e dictation. *Evidência (P4):* #15, #20, #21, #36, #45 e #53 mergeados; publicação v12 registrada no checklist; a lista completa de capacidades passou a valer em toda publicação pela D-37 (#38).

## 7. Checklist

- [x] Ler CLAUDE.md, ROADMAP (W09, regras, propriedade), DECISIONS (D-01..D-10), FINDINGS (linhas W09 e catálogo).
- [x] Ler o código que será tocado: `Today.tsx`, `state.tsx`, `polyglot.ts`, `Recast.tsx`, `fsrs.ts`, `store.ts`, `prompts.ts` (recast), `Progress.tsx` (lacunas).
- [x] Estudar pyBKT no código (`fit/predict_onestep.py`, `models/Model.py`, `generate/random_model_uni.py`).
- [x] Estudar pyKT no código (lista de modelos e pré-processamento de ASSISTments/EdNet/slepemapy).
- [x] Estudar PFA/LKT no código (`LKT/R/lkt-feature-computation.R`: `propdec`, `logitdec`, recência).
- [x] Estudar Elo com incerteza (Pelánek 2016) e HLR do Duolingo (`halflife-regression/experiment.py`).
- [x] Avaliação offline em ASSISTments 2009 (seção 8).
- [x] Registrar bases e extras em FINDINGS.md com "Uso".
- [x] Escrever esta spec e atualizar `docs/program-state.json`.
- [x] W01 mergeado; schema real de `LearningEvent` conferido (mapa final no cabeçalho de `src/lib/mastery/evidence.ts`).
- [x] Fatia 1: `src/lib/mastery/{types,bkt}.ts` + testes de paridade com pyBKT (fixture `fixtures/bkt-pybkt.json`, gerada por `gen-pybkt.py` com pyBKT 1.4), monotonicidade, esquecimento e rótulos.
- [x] Fatia 1: `index.ts` (build incremental e idempotente, implicação entre níveis, resumo, incertos) + testes.
- [x] Fatia 1b: `evidence.ts` (adaptador do W01, 8 testes) + `useMastery` reconstrói do log e grava cache em `l-<lang>/meta/mastery`; gapEx anterior ao primeiro recast com categorias entra como legado.
- [x] Fatia 1: teste sintético (`synthetic.test.ts`: AUC ≥ 0,75, calibração por decil ≤ 0,08, estado final AUC ≥ 0,9).
- [x] Fatia 2: `director.ts` + 15 testes; `Today.tsx` usa o plano, mostra o porquê, etiqueta (prioridade/reforço/sondagem/leve) e seletor de objetivo (`prof.goal`).
- [x] Fatia 3a: `misconceptions.ts` sobre `gapEx` e `interf` (confusão, supergeneralização, interferência, dependência de pista via snapshot) + 13 testes em de, ja e ar; remédio no diretor.
- [x] Fatia 3b: prompt do recast devolve `used`; o evento `output_recast` grava `meta.cats` e `meta.used` (aditivo, sem mudar o schema, D-32).
- [x] Fatia 4: painel de domínio em Progresso (`src/views/Mastery.tsx`): grafo de construções com rótulo por nó, tracejado neutro para sem evidência, misconceptions com exemplo e remédio.
- [x] Grafo de pré-requisitos (`src/lib/mastery/prereq.ts`) em DAG com validação de ciclo que lista o caminho, desbloqueio por maestria ≥ 0,8 ou estabilidade ≥ 7 d, grafo de construções por idioma (acíclico nos 25, testado) e ordem das misconceptions pela base (`byPrereq`), usada pelo diretor.
- [x] Ciclo de crítica 1 (contra pyBKT/LKT/Pelánek) registrado na seção 9.
- [x] Ciclo de crítica 2 registrado na seção 9.
- [x] Teste em de, ja e ar (lógica: testes com lemas e frases das três escritas; UI: capturas do Hoje e do painel em de e ja no desktop e ar no celular).
- [x] Publicação do Artifact v12 com o diretor no Hoje.
- [x] Sondagem ligada: o diretor recebe o número de itens incertos em recuperar/produzir do snapshot.
- [x] Painel mostra palavras por nível de evidência e acerto na 1ª tentativa por origem do card.
- [x] Atualizar program-state, spec (feito, evidência, pendências, próxima ação) e memória do projeto. *Evidência (P4):* program-state reconstruído na revisão P4; critérios da seção 6 marcados com evidência.

## 8. Pesquisa: o que foi lido e o que se concluiu

**pyBKT** (CAHLR). Forward do HMM de 2 estados em `predict_onestep_states`: matriz de transição `[[1-learn, forget],[learn, 1-forget]]`, emissão `P(certo) = guess·(1-p) + (1-slip)·p`. Variantes úteis para nós: `multigs` (chute/deslize por classe de exercício → nossos níveis de evidência), `forgets` (esquecimento), `multilearn` (aprendizagem por recurso → por modalidade). Inicialização: `learn ≤ 0,4`, `guess ≤ 0,4`, `slip ≤ 0,3`, priors Dirichlet. O EM não serve para um aluno só com poucos dados; fica offline.

**pyKT** (pykt-team). ~60 modelos profundos (DKT, AKT, SAKT, SAINT, simpleKT, dkt_forget…) e pré-processadores de ASSISTments 2009–2017, EdNet, Junyi, slepemapy (prática adaptativa de geografia do grupo do Pelánek). Conclusão: todos precisam de milhares de alunos; para um aluno, pesquisa apenas. O `dkt_forget` confirma que modelar esquecimento é o ganho principal.

**LKT / PFA** (Pavlik). PFA: `logit P = β_skill + γ·sucessos + ρ·falhas`. O LKT generaliza com recursos decaídos: `logitdec(v, d) = log((1 + Σ acertos·d^idade) / (1 + Σ erros·d^idade))`, janela de 60. Simples, interpretável e incremental (duas somas por item).

**Elo com incerteza** (Pelánek 2016, *Computers & Education*): `θ += K·(certo − P)`, com `K = α / (1 + β·n)` para que as primeiras respostas mexam mais. Duolingo Birdbrain usa a mesma ideia (habilidade do aluno × dificuldade do exercício). **HLR** (Settles e Meeder 2016, Duolingo): meia-vida `h = 2^(θ·x)` com `x = (√(1+acertos), √(1+erros), …)`; inspira o decaimento, mas o FSRS já cobre retenção de cards.

**Avaliação offline em ASSISTments 2009** (421.318 respostas originais, 39.308 sequências aluno×habilidade, 20 % dos alunos no teste, grade de parâmetros em 1/3 do treino):

| Modelo | Log loss | RMSE | AUC |
|---|---|---|---|
| BKT padrão (prior .3, learn .15, guess .2, slip .1) | 0,510 | 0,407 | 0,794 |
| BKT ajustado (.6, .05, .3, .1) | 0,495 | 0,401 | 0,799 |
| **BKT + esquecimento** (.6, .15, .2, .1, forget .02) | 0,474 | 0,391 | **0,831** |
| Elo com incerteza (α 1,2, β .05, θ₀ 1) | 0,488 | 0,404 | 0,783 |
| PFA só com contagens (sem intercepto por habilidade) | 0,671 | 0,432 | 0,732 |
| **logitdec (LKT)** (β₀ .5, γ .6, d .8) | **0,430** | **0,379** | 0,831 |

Conclusões: (1) esquecimento/recência é o maior ganho, como no `dkt_forget`; (2) BKT+esquecimento e logitdec empatam em AUC; logitdec calibra melhor; (3) PFA sem intercepto por item é fraco. **Escolha:** BKT com esquecimento por nível de evidência para o rótulo (interpretável: "probabilidade de saber") e `logitdec` como estimador de apoio para a incerteza e para o diretor ordenar itens; os dois são O(1) por evento. Os números são de matemática escolar, não de idiomas: servem para escolher a família de modelo, não os parâmetros finais.

**Avaliação offline em EdNet KT1** (2026-12-03, rodada no Mac; `docs/specs/W09/ednet-prep.py` + o mesmo `eval-kt.py`). Um shard do espelho `mgor/EDNet` no Hugging Face (o link oficial do Google Drive estourou a cota), amostra de 2.988 alunos, 450.614 respostas, 142 habilidades (1ª tag da questão), 66% de acerto, 70.424 sequências aluno×habilidade, mesmo split e grade:

| Modelo | Log loss | RMSE | AUC |
|---|---|---|---|
| constante (média do teste) | 0,653 | | 0,5 |
| BKT padrão | 0,728 | 0,502 | 0,596 |
| BKT ajustado (.6, .05, .3, .2) | 0,653 | 0,479 | 0,597 |
| BKT + esquecimento ajustado (.6, .3, .3, .2, forget .05) | 0,645 | 0,476 | 0,600 |
| Elo (α .4, β .05, θ₀ .5) | 0,639 | 0,473 | 0,599 |
| PFA só contagens | 0,735 | 0,489 | 0,593 |
| **logitdec ajustado** (β₀ .5, γ .3, d .9) | **0,639** | **0,473** | **0,609** |
| parâmetros do app (ASSISTments): BKT+esquecimento | 0,686 | 0,490 | 0,597 |
| parâmetros do app (ASSISTments): logitdec | 0,649 | 0,476 | 0,605 |

Conclusões: (1) no EdNet (TOEIC, muitas questões por tag e dificuldade por item forte) nenhum modelo só por habilidade passa muito da constante: AUC ~0,60, contra 0,83 no ASSISTments; quem manda é a dificuldade do item, que estes modelos não têm. (2) Os parâmetros de BKT do app, tirados do ASSISTments, **descalibram** fora dele (pior que a constante); os do logitdec transferem quase sem perda. (3) Para o app, isso reforça o logitdec como estimador de apoio robusto e pede, quando houver revisões reais suficientes, reajustar os parâmetros do BKT nos dados do próprio Caio em vez de confiar nos do ASSISTments. Nada muda no código agora.

## 9. Ciclos de crítica
### Ciclo 1 (2026-12-03, fatias 1, 2 e 3a)
**Contra o pyBKT.** Forward idêntico ao `predict_onestep` (9 sequências, 5 casas decimais). Chute/deslize por nível = `multigs`. Diferença assumida: esquecimento por **dia** (não por passo), porque um aluno real fica dias sem ver o item; o pyBKT conta passos. Parâmetros fixos, não ajustados por EM (um aluno só); o script offline fica para recalibrar com o log.
**Contra LKT/Pelánek.** O logitdec entra só como segunda opinião: quando discorda do BKT em mais de 0,45, o rótulo vira "incerto" em vez de afirmar domínio. A evidência efetiva com decaimento faz o papel da função de incerteza do Elo (`K = α/(1+βn)`): pouca evidência recente = incerto.
**Problemas achados e corrigidos.**
1. `build` incremental começava em `upTo = 0` e descartava evidências com t = 0 (teste pegou). Agora `upTo = -1`.
2. O bloco de contraste de uma confusão levava à aba Cards, onde nada de contraste existe: clique inútil. Agora confusão leva a Falar e escrever com a instrução concreta ("4 frases com seit e sein, peça recast"); interferência leva às Pontes.
3. Na captura em de/ja/ar, o porquê aparecia genérico para todas as linhas. Agora cada linha diz o motivo específico (atraso, modalidade para trás com minutos, prova, cansaço) e só cai no texto padrão quando não há motivo especial.
**Evidência.** `npm run check`: 53 testes passando; captura do Hoje com de (B2.1), ja (A1) e ar (A0) em foco, sem erros no console.

### Ciclo 2 (2026-12-03, adendo do Meta e painel)
**Contra o Armin.** O Armin trava o dependente até todo pré-requisito estar em revisão com estabilidade ≥ piso. Adotado, mais a alternativa de maestria ≥ 0,8. A recusa de ciclo do Armin não diz onde está o ciclo; a nossa devolve o caminho (teste `a → b → c → a`).
**Contra Math Academy / *Make It Stick*.** Intercalação ajuda discriminação, mas não pode bagunçar a prioridade da agenda: a reordenação é estável e só mexe quando há mais de 5 seguidos.
**Problemas achados nas capturas e corrigidos.**
1. Viés de seleção: o recast só registra erros, então duas falhas marcavam "não sabe ainda" sem nenhuma chance de acerto aparecer. Agora a evidência legada pesa 0,5 (duas falhas = incerto) até o `used` do recast trazer acertos.
2. "Concordância" aparecia no grafo do japonês; idiomas sem concordância (ja, ko, zh, vi, th, id) não recebem mais esse nó por conjugação.
3. Vizinhos Haus/Maus apareciam como "errado → certo"; agora aparecem lado a lado, sem tachado.
4. Interferência sem exemplo datado mostrava "0 em 14 dias"; agora mostra o total, e o idioma aparece pelo nome.
5. Ordem do contraste: confusão lexical não tem pré-requisito e não pode ser empurrada para o fim; `byPrereq` dá profundidade 0 a ela.
**Evidência.** `npm run check`: 164 testes no main com os outros workstreams; capturas do painel em de e ja (desktop) e ar (celular, RTL), sem erros de página.

### Adendo do Meta (PR #23, D-30 a D-36), aplicado em 2026-12-03
- [x] Grafo de pré-requisitos em DAG com validação de ciclo (lista o caminho), desbloqueio por estabilidade ≥ limiar ou maestria ≥ 0,8, visual em grafo. [INSPIRADO EM: Armin, https://github.com/ansanabria/armin, MIT] [MELHORIA] caminho do ciclo e maestria como critério alternativo.
- [x] Construtor de sessão (`src/lib/mastery/session.ts`): intercalação com no máx. 5 seguidos do mesmo tópico (ligada na fila de cards via `queueFor`, só ordem, sem mudar quantos), ~20 % de novos só com pré-requisito liberado (`buildSession`, com piso para quem começa). [INSPIRADO EM: Math Academy, https://mathacademy.com/how-our-ai-works, produto fechado] e *Make It Stick* (livro).
- [x] 1 leitura graduada (ou missão) por sessão: o diretor sempre inclui Ler, mesmo com cansaço ou atraso (teste).
- [x] Métrica de acerto na 1ª tentativa por tópico (`firstTry`), pura e testada. Exibição espera o log do W01.
- [x] Vizinhos confundíveis no motor de misconceptions (`neighbors.ts`): forma parecida (edição ≤ 1–2 sem diacríticos; han/kana um caractere) e só vira misconception quando os dois itens já tiveram lapso. [IDEIA ORIGINAL] trade-off: semelhança formal sem lapso fica fora para não gerar alarme falso.
- [x] Bases extras Armin, Math Academy e *Make It Stick* em FINDINGS.
- [x] Usar `buildSession` (cota de 20 % de novos) na fila: depende do W02 (dono da agenda) aceitar a política; hoje só a ordem intercalada está ligada. Combinar com W02. **Atualização #371:** ligado no W15 ([#70 / 58ec3ba](https://github.com/caiooliveirac/idiomas/commit/58ec3ba), `queueFor` → `sessionQueue`, [teste](../../src/lib/mastery/queue.test.ts)); falta prova da sessão publicada (M3).
- [x] Proibidos (D-35): nada aqui dá pontos por volume, mostra resposta antes da tentativa ou pune; ReviewLog não foi tocado (D-32).

## 10. Sessão de 2026-12-03
- **Feito:** leitura completa, estudo das bases no código, avaliação offline, spec, FINDINGS, program-state.
- **Evidência:** tabela da seção 8 (script em `docs/specs/W09/eval-kt.py`).
- **Pendências:** tudo de código depende do W01.
- **Próxima ação exata:** quando o W01 mergear, `git pull origin main`, ler `src/lib/events.ts` e `vitest.config.ts`, ajustar a tabela da seção 3 e começar a Fatia 1 por `src/lib/mastery/bkt.ts` + `bkt.test.ts`.

## 11. Sessão de 2026-12-03 (tarde)
- **Feito:** fatias 1, 2 e 3a (PR #20), Artifact v12 publicado. 76 testes no momento do merge (113 no main depois dos outros workstreams).
- **Arquivos:** `src/lib/mastery/{types,bkt,index,misconceptions}.ts` + testes, `src/lib/director.ts` + testes, `src/views/Today.tsx`, `src/state.tsx` (`prof.goal`).
- **Pendências:** fatias 1b, 3b e 4, grafo de pré-requisitos, ciclo 2, ligar sondagem (`uncertain`) quando houver snapshot.
- **Próxima ação exata:** quando `src/lib/events.ts` existir no main, escrever `src/lib/mastery/evidence.ts` (mapa da §3) e gravar `l-<lang>/meta/mastery` a partir do log.

### Revisão automática (Codex) dos PRs #20, #36 e #45, tratada em 2026-12-03
- **Contraste nunca ficava feito** (real): agora o bloco fica feito quando a atividade-remédio foi feita hoje. Teste novo.
- **Intercalação se perdia entre notas** (real): a tela de cards recalcula a fila a cada nota e mostra só a primeira; `queueFor` agora lembra os últimos 5 tópicos mostrados e `interleave` recebe esse histórico. Teste novo.
- **Vizinhos ativados por acerto** (real): a recência vinha da última revisão; agora vem da última falha no log (`lastFailures`), e sem data conhecida o par fica "resolvendo". Teste novo.
- **"logitdec perde a suavização"** (não é bug): o LKT original (`LKT/R/lkt-feature-computation.R`, `logitdec`) também decai o pseudocontador inicial (`c(1, v) * d^(w:0)`). Mantido igual à referência, que foi a que avaliamos em ASSISTments.

## Handoff (D-31)
**Arquivos do W09:** `src/lib/mastery/{types,bkt,index,misconceptions,neighbors,prereq,session}.ts` e testes, `src/lib/mastery/fixtures/*`, `src/lib/director.ts` e teste, `src/views/Mastery.tsx`; aditivos em `src/views/Today.tsx` (diretor), `src/views/Progress.tsx` (painel), `src/state.tsx` (`prof.goal`, fila intercalada).
**Testes:** `npm run check` → 164 passando (W09: bkt 20, synthetic 1, director 17, misconceptions 18, prereq 9, session 7, evidence 8); total no main 315. `npm run build` → `dist/artifact.html` 648 KB.
**Não feito:** cota de 20 % de novos na fila (decisão do W02, dono da agenda); recalibrar parâmetros do BKT com dados reais (precisa de ~2.000 eventos); bloco de sondagem abre a aba Cards inteira, não uma fila só dos incertos.
**A próxima sessão precisa saber:** sem o log, o domínio de construções vem só de erros (peso 0,5). Os parâmetros do BKT são fixos por nível; recalibrar com `docs/specs/W09/eval-kt.py` adaptado ao CSV do W01 quando houver ~2.000 eventos.
**5 formas de falhar:** (1) evidência só negativa faz tudo parecer frágil; (2) o LLM classifica errado a categoria do erro e o grafo acusa a construção errada; (3) vizinhos formais em idiomas aglutinantes (fi, hu, tr) geram pares demais; (4) o diretor depende de `sec` por aba, e tempo com a aba aberta sem estudar infla a modalidade; (5) parâmetros de ASSISTments (matemática) não valem para idiomas.
**3 pontos fracos e mitigação:** (a) sem acertos de construção → pedir `used` no recast (fatia 3b) e dar peso igual; (b) cansaço medido por sinais grosseiros → acrescentar tempo de resposta quando o W01 gravar `ms`; (c) grafo de construções é genérico por traços → deixar o Claude propor arestas por idioma via caixa de entrada do W12, validadas por `addEdge` (recusa ciclo).
**Próximo passo exato:** depois de ~4 semanas de uso, exportar os eventos (W01/W12), rodar `docs/specs/W09/eval-kt.py` adaptado sobre as revisões reais e ajustar `PARAMS` em `bkt.ts`; propor ao W02 usar `buildSession` (cota de novos com pré-requisito).
