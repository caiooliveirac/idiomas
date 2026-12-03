# W02 · FSRS-6, agenda inteligente e otimizador pessoal

Spec viva do workstream W02 (ROADMAP.md). Retome sempre pelo primeiro item `- [ ]` do checklist.
Branch: `claude/project-thread-1e1p5p`. Dono: `src/lib/fsrs.ts`, `src/lib/schedule/*`, `src/views/Cards.tsx`, `src/views/Agenda.tsx` (novo, embutido no Progresso com uma linha).

## Objetivo

Trocar o FSRS-5 com pesos fixos por FSRS-6 sem perder o estado dos cards, fazer a agenda respeitar a vida real do Caio (prova, plantões, dias leves, teto diário) e personalizar os pesos com o histórico de revisões do W01, mostrando se o modelo está calibrado.

## Escopo

**Entra**
1. Motor FSRS-6 (21 pesos, curva com decaimento treinável `w20`, fórmula de revisão no mesmo dia com `w19`), com pesos por idioma e fallback global. Paridade numérica com `ts-fsrs` (modelo FSRS-6) em sequências fixas.
2. Migração FSRS-5 → FSRS-6 sem perda: S, D, due, reps e lapses preservados; card ganha `v: 6` na primeira revisão depois da migração.
3. Retenção desejada por idioma com mais opções (0,80 a 0,95).
4. Agenda (`src/lib/schedule/`): intervalo máximo, prova-prazo (`examDate`), balanceamento de carga (fórmula do Anki), easy days por dia da semana, teto diário, dias de plantão (bloqueado ou leve) com antecipação das revisões para dias livres, replanejamento dos cards já agendados quando a agenda muda.
5. Fila do dia ordenada por retrievabilidade relativa (mais esquecidos primeiro) e cards novos freados quando a previsão de carga passa do teto.
6. Otimizador pessoal em TypeScript dentro do app (porte do método do `fsrs-rs`): pré-treino de S0, Adam com regularização L2 para os pesos padrão, limites dos parâmetros, peso de recência, aceitar só se a perda melhorar. Mínimo de dados com aviso na UI.
7. Métricas de calibração: log loss, RMSE(bins) com bins por intervalo/reps/lapses (método novo do srs-benchmark) e AUC, por idioma, em Progresso.
8. Decisão registrada em DECISIONS.md: otimizador no app vs fora (fsrs-browser/WASM, py-fsrs).

**Não entra**
- Gamificação (W08) e formatos de card (W05; ver contrato abaixo).
- FSRS-7: exige histórico completo desde a criação de cada card (guia de migração do ts-fsrs). Cards antigos não têm. Reavaliar quando houver meses de log completo (D-13).
- Cálculo de retenção ótima por simulação (CMRR): fica como pendência registrada; o Anki inclusive trocou o CMRR por um gráfico de carga × retenção.

## Dados e caminhos no `db` (sempre por idioma, exceto o que é da pessoa)

| Caminho | Conteúdo | Dono |
|---|---|---|
| `l-<lang>/cards/<id>` | Card: campos antigos + `v?: 5\|6`, `sched?: number` (dias agendados) | W02 |
| `l-<lang>` (perfil) | `retention` (já existe), `examDate` (já existe), `fsrs?: FsrsProfile` | W02 aditivo |
| `global` | `agenda?: AgendaCfg` (plantões, easy days, teto, máximo): é da pessoa, vale para todos os idiomas | W02 aditivo |
| `l-<lang>/events/...` | Revisões gravadas pelo W01 (somente leitura aqui) | W01 |

```ts
interface FsrsProfile { w: number[]; v: 6; n: number; at: string; before: Metrics; after: Metrics; scope: 'lang' | 'global' }
interface AgendaCfg {
  maxIvl: number                        // dias, padrão 36500
  cap: number                           // teto diário somando idiomas (0 = sem teto)
  easy: number[]                        // 7 valores, domingo=0: 1 normal, 0.5 leve, 0 folga
  blocked: { from: string; to: string; mode: 'off' | 'light'; note?: string }[]   // plantões, viagens
}
interface Metrics { n: number; logLoss: number; rmseBins: number; auc: number | null }
```

Pesos efetivos de um idioma: `prof.fsrs.w` se existir; senão `global.fsrsW` (otimizado com todos os idiomas); senão `FSRS6_DEFAULT`. O srs-benchmark mostra que pesos por deck pequeno pioram (FSRS-7 deck 0,3489 vs 0,3401 por usuário), então por idioma só com dados suficientes.

## Contratos

```ts
// src/lib/fsrs.ts (assinatura antiga continua válida: schedule(card, grade, now, ret))
schedule(c: Card, g: Grade, now: number, opts?: number | SchedOpts): Card
interface SchedOpts { ret?: number; w?: number[]; plan?: (c: Card, ivlDays: number, now: number) => number }
retrievability(c: Card, now: number, w?): number      // R atual
dueQueue(cards, newLeft, now)                          // ordem: vencidos por R relativa, depois novos
// src/lib/schedule/agenda.ts
planDay(input: { ivl: number; now: number; last: number; cardId: string; reps: number; load: (day: number) => number; cfg: AgendaCfg; exam?: number }): number  // devolve o dia escolhido
reconcile(cards, cfg, exams, now): { id: string; due: number; from: number }[]   // move cards já agendados para fora de plantões e para antes da prova
// src/lib/schedule/optimize.ts
optimize(histories: Review[][], init?: number[], opts?): { w: number[]; before: Metrics; after: Metrics; mode: 'default' | 's0' | 'full' }
evaluate(histories, w): Metrics
```

Contrato com W05 (formatos): Cards.tsx mantém um único ponto onde a frente é renderizada e `rate(g)` como único caminho para agendar; o campo opcional `fx` no Card é do W05. Contrato com W01: assinatura `schedule(card, grade, now, ret)` intacta; eventos `review` com `rv.{state,last,elapsed,scheduled,ret,before,after}`; `readEvents(lang, 'review')`.

## Regras de agenda (ordem de aplicação)

1. Modelo dá o intervalo ideal em dias (`ivl`) para a retenção do idioma. Sub-dia (passos de aprendizagem) não passa pela agenda.
2. Intervalo máximo (`cfg.maxIvl`).
3. Faixa de fuzz do Anki em volta de `ivl` (2,5–7 d ±15 %, 7–20 d ±10 %, >20 d ±5 %, +1 d), nunca antes de amanhã.
4. Prova: se o dia escolhido cai depois de `examDate − 1`, a faixa vira a semana final `[max(amanhã, prova−7), prova−1]`. Depois da prova a regra some.
5. Dias bloqueados (`off`) saem da faixa; dias `light` contam como easy day 0,5. Se a faixa inteira estiver bloqueada, antecipa para o último dia livre antes do bloqueio (nunca antes de amanhã); se não houver, adia para o primeiro dia livre depois.
6. Balanceamento: peso do dia = `1` se vazio, senão `(1/carga)^2.15 · (1/ivl)^3` (Anki `select_weighted_interval`), vezes modificador de easy day (lógica `calculate_easy_days_modifiers`), vezes 0,0001 se o dia já passou do teto. Sorteio determinístico com semente `cardId + reps`. Acima de 90 dias, sem balanceamento (Anki).
7. Carga = cards com due naquele dia somando todos os idiomas carregados.

## Plano de testes (vitest do W01; até lá `npx vitest run` local)

- `fsrs.test.ts`: paridade com fixture gerada pelo `ts-fsrs` FSRS-6 (S, D, R, intervalo) em 8+ sequências fixas, incluindo revisões no mesmo dia e falhas; retenções 0,85/0,9/0,95; pesos personalizados com `w20` diferente.
- Migração: cards FSRS-5 reais (formato atual do db) continuam com S/D/due iguais ao carregar e produzem estado finito e coerente na revisão seguinte; intervalo a R=0,9 igual a S nos dois modelos.
- `agenda.test.ts`: prova (nada depois de prova−1; semana final; prova no passado não afeta; prova amanhã), plantão (dia único, bloco de 5 dias, faixa toda bloqueada, bloqueio começando amanhã), easy days, teto, determinismo da semente, reconcile.
- `optimize.test.ts`: dados sintéticos gerados com pesos "verdadeiros" diferentes do padrão; o otimizador reduz a log loss frente ao padrão e se aproxima da dos pesos verdadeiros; poucos dados → modo `default`/`s0` com aviso; pesos sempre dentro dos limites; não aceita pesos piores.
- Métricas: log loss e AUC conferidos à mão em casos pequenos; RMSE(bins) com bins do srs-benchmark.
- Idiomas: a lógica não depende de escrita, mas os testes de integração do Cards rodam com cards de, ja e ar (fixtures com lemas reais) para garantir que nada usa o texto.

## Critérios de aceitação (ROADMAP)

- [x] Testes reproduzem intervalos de referência do `ts-fsrs` para sequências fixas (16 sequências, 3 retenções, pesos padrão e personalizados).
- [x] Migração testada com cards no formato real do db (`fsrs.test.ts`, bloco "migração").
- [x] Prova-prazo e plantão com testes de borda (`agenda.test.ts`).
- [ ] Otimizador produz pesos a partir do log do W01, com N mínimo e aviso na UI.
- [x] Decisão do otimizador registrada em DECISIONS.md (D-14).
- [ ] Métricas de calibração (log loss, RMSE bins) em Progresso.

## Checklist

- [x] Ler CLAUDE.md, ROADMAP, DECISIONS, FINDINGS e o código (`fsrs.ts`, `Cards.tsx`, `state.tsx`, `Progress.tsx`).
- [x] Estudar no código: ts-fsrs (modelo FSRS-6/7, middlewares, learning steps, migração de parâmetros), fsrs-rs (treino FSRS-6, pré-treino S0, L2, recência, mínimos), py-fsrs (optimizer), fsrs-browser (WASM + threads), srs-benchmark (métricas e resultados), wiki do awesome-fsrs (algoritmo e métricas), fsrs4anki-helper (load balance, easy days, schedule break, advance/postpone).
- [x] Extras: Anki `load_balancer.rs` e `fuzz.rs`, Etude (prazo de prova com ts-fsrs), Pomki (prova + binding), discussão do CMRR no fórum do Anki.
- [x] Registrar bases em FINDINGS.md com a coluna Uso.
- [x] Decisões D-13 (modelo e migração) e D-14 (otimizador) em DECISIONS.md.
- [x] Fatia 1: FSRS-6 em `fsrs.ts` + fixture do ts-fsrs + testes de paridade e migração.
- [x] Fatia 2: agenda (`schedule/agenda.ts`): prova, plantão, easy days, teto, balanceamento, reconcile + testes.
- [x] Fatia 3: integração em Cards.tsx/state (planejar ao avaliar, prévia dos botões, fila por R) + UI de agenda (`Agenda.tsx` no Progresso).
- [ ] Fatia 4: otimizador (`schedule/optimize.ts`) + métricas + testes sintéticos (não depende do W01).
- [ ] Fatia 5 (depois do W01): ler o log, otimizar por idioma/global, salvar no perfil, painel de calibração.
- [x] Ciclo de crítica 1 registrado (diário, sessão 1).
- [ ] Ciclo de crítica 2 registrado.
- [ ] Adendo Meta (PR #23): separar tipos `CardContent`/`CardState` e scheduler puro `nextState(state, rating, now, params)` que ignora o conteúdo.
- [x] Adendo Meta: `maxIntervalDays` (é `AgendaCfg.maxIvl`, configurável no painel).
- [ ] Adendo Meta: otimizador com relatório de hold-out (treino/validação por tempo) e snapshot dos pesos anteriores (desfazer).
- [ ] Adendo Meta: simulador de carga 7/30 dias comparando retenção 0,85 × 0,90 (D-33).
- [ ] Adendo Meta: curva de esquecimento por card (na ficha do card).
- [ ] Adendo Meta: leech: suspender após 3 erros seguidos, com motivo e sugestão de dividir.
- [ ] Adendo Meta: uso experimental do EncounterLog (encontros fora dos cards) na retrievability, atrás de chave.
- [ ] Adendo Meta: bases extras FSRS-Optimizer, SSP-MMC-FSRS, simulador FSRS, Exam Turtle no FINDINGS.
- [ ] Teste em de, ja e ar.
- [ ] Build, PR mergeado e Artifact publicado a cada fatia.
- [ ] program-state.json atualizado.

## Diário

### 2026-12-03 · sessão 1
- Pesquisa feita (ver FINDINGS, seção W02). Achados que mudam o plano:
  - **ts-fsrs v6 já traz FSRS-7 como padrão**, mas o guia de migração diz: cards sem histórico completo devem ficar no FSRS-6. Os cards do app não têm histórico (o log nasce no W01). Logo: FSRS-6 agora, FSRS-7 depois.
  - **Migração sem perda é quase exata**: em FSRS-5 e FSRS-6, S é por definição o intervalo em que R = 90 %. Com retenção 0,9 o intervalo do card antigo não muda; muda só a forma da curva (decay 0,5 → 0,1542), que afeta 0,85/0,95 e o R previsto no meio do intervalo.
  - **fsrs-browser não roda no Artifact**: o WASM é compilado com memória compartilhada (`WebAssembly.Memory({shared:true})` + wasm-bindgen-rayon), que exige `crossOriginIsolated` (COOP/COEP), algo que a página do Artifact não controla; além disso são ~340 KB de WASM e um worker em arquivo separado. Por isso o otimizador vira um porte em TS.
  - **Pesos por deck pequeno pioram** (srs-benchmark): por idioma só com dados suficientes; antes disso, pesos globais.
  - O app hoje usa t fracionário em dias para R; FSRS-6 foi desenhado para dias inteiros (t = 0 aciona a fórmula de mesmo dia). Passo a usar dias de calendário locais com virada às 4 h (como o Anki).

### 2026-12-03 · fatias 1–3
- Feito: `fsrs.ts` FSRS-6 (porte do ts-fsrs, passos 1/10 min e relearning 10 min, intervalos monotônicos, dias de calendário com virada às 4 h, `preview` usado pelos botões), `schedule/agenda.ts` (prova, plantão, easy days, teto, balanceamento Anki, reconcile, cota de novos), `schedule/live.ts` (cola com o estado), `views/Agenda.tsx` no Progresso (previsão de 28 dias, plantões, semana, teto, intervalo máximo), Cards com prévia exata dos botões e "lembrança %".
- Evidência: `npm run check` (fsrs.test.ts 28 testes, agenda.test.ts 24); navegador headless com cards de, ja e ar no localStorage: botões "1 · 10 min / 2 · 10 d / 3 · 13 d / 4 · 16 d", card salvo com `sched: 13`, `v: 6`, due às 04:00 do dia 13; sem erros no console.
- **Crítica 1 (contra Anki, ts-fsrs, helper):**
  1. Botão e resultado podiam divergir com balanceamento aleatório. Corrigido antes de codar: semente `id:reps:nota` determinística (como o fuzz do ts-fsrs 6), então a prévia é o que acontece.
  2. Antecipar por plantão podia puxar um card de 60 dias para 50 dias antes (só porque o dia estava vazio). Corrigido: antecipa até o dia livre mais próximo com folga de ~15 % do intervalo (o helper do Anki usa custo `|dia − due|/intervalo` pelo mesmo motivo).
  3. Easy day "folga" ainda liberava metade dos novos; no Anki easy days não mexem em novos, mas aqui um card novo gera passos no mesmo dia. Corrigido: folga = 0 novos, leve = metade.
  4. A carga do card sendo agendado entrava na própria conta. Corrigido: `loadAll(except)`.
  5. Aceito como limite: mudar o intervalo máximo não encurta cards já agendados; vale para as próximas revisões.

## Handoff (D-31)
- **Arquivos:** `src/lib/fsrs.ts`, `src/lib/schedule/{agenda,live}.ts`, `src/lib/schedule/{fsrs,agenda}.test.ts`, `src/lib/schedule/fsrs6.fixture.json`, `scripts/fsrs/fixture.mjs`, `src/views/{Cards,Agenda}.tsx`, aditivo em `src/state.tsx` (tipos `fsrs`, `agenda`; `queueFor` com cota e pesos) e `src/views/Progress.tsx` (painel, retenções 0,80–0,95, replanejar ao mudar a prova).
- **Testes:** `npm run check` → 192 passed (W02: 52). Fixture: `cd /tmp/fx && npm i ts-fsrs@5.4.2 && node scripts/fsrs/fixture.mjs`.
- **Não feito:** otimizador, métricas, leitura do log do W01, itens do adendo Meta acima.
- **5 formas de falhar:** (1) fuso/horário de verão desloca `dayNo` e um card vence um dia antes ou depois; (2) carga contada só com idiomas carregados (os `later` ficam fora); (3) plantão muito longo (> 60 dias) deixa cards sem dia livre e eles ficam no primeiro dia depois, em pilha; (4) `effectiveW` aceitando pesos ruins de um agente (só há clip, não validação de perda); (5) mudança de agenda em dois aparelhos ao mesmo tempo (última gravação vence).
- **3 pontos fracos e mitigação:** pilha depois de bloqueio longo → reconcile espalha no máximo por carga, falta um "spread" pós-bloqueio como o `schedule_break` (próximo ciclo); pesos de agente sem validação → otimizador vai avaliar pesos da inbox antes de usar; S de cards antigos herdado do FSRS-5 → o otimizador com histórico refaz S/D dos cards com log completo.
- **Marcas:** [INSPIRADO EM: Anki load_balancer.rs, https://github.com/ankitects/anki, AGPL-3.0, porte da fórmula] [INSPIRADO EM: ts-fsrs, https://github.com/open-spaced-repetition/ts-fsrs, MIT] [INSPIRADO EM: Etude capToDeadline, https://github.com/Zibhelina/etude, MIT] [IDEIA ORIGINAL: plantão antecipa em vez de adiar; trade-off: revisão antecipada rende menos estabilidade, mas não arrisca esquecer] [MELHORIA: prévia dos botões igual ao resultado (semente determinística); evidência: teste e navegador].

## Próxima ação
Fatia 4: `schedule/optimize.ts` (pré-treino S0, Adam com gradiente numérico, L2, recência, aceite só se melhora) e `evaluate` (log loss, RMSE bins, AUC), testados com dados sintéticos.

## Pendências
- Combinar com W01 o nome final de `readEvents` e do bloco `rv` (já alinhado por mensagem: `rv.{state,last,elapsed,scheduled,ret,before,after}`).
- CMRR / gráfico carga × retenção (depois do log).
