# W01 · Eventos de aprendizagem, log de revisões e harness de testes

Estado: **em andamento** · branch `claude/project-thread-vjz48x` · PRs: #12 (harness, mergeado), fatia 2 (log + instrumentação)

## Por quê
O app não guardava histórico de revisões (FINDINGS, lacuna 1). Sem ele não há otimizador FSRS (W02), knowledge tracing (W09), gamificação por retenção (W08), experimentos (W13) nem leitura por agentes (W12). Também não havia testes, que o D-07 exige.

## Escopo
**Entra**
- Vitest + `npm run check` (tsc + testes).
- `src/lib/events.ts`: tipo `LearningEvent`, criação, validação, fila idempotente, gravação em lote no `db`, leitura, export do revlog no formato do fsrs-optimizer, reconstrução do card a partir do log.
- Instrumentação de Cards, Ler, Ouvir, Estúdio, Falar (conversa e fluência), Recast, Pontes, Treino, criação e remoção de cards, e revisões conversadas vindas da caixa de entrada do W12.
- Contador em Progresso ("Registro de aprendizagem") com botão de export CSV.

**Não entra**: otimizador (W02), cálculo de domínio (W09), outra UI.

## Dados e caminhos no db
```
data/users/<uid>/l-<lang>/events/<yyyy-mm>~<disp>~<parte>
  { v: 1, lang, dev, month, part, events: LearningEvent[] }
```
- `yyyy-mm` em UTC; `disp` = 6 caracteres aleatórios guardados no localStorage do aparelho (`id:evdev`); `parte` começa em 0 e sobe quando o documento passa de 180 KB (`CHUNK_MAX_BYTES`).
- **Por que lotes por mês e aparelho.** O `db` do Artifact aceita no máximo 25.000 documentos e 256 KiB por documento, e é last-writer-wins. Um documento por evento estoura em meses; um por dia × 25 idiomas também cresce demais. O aparelho no nome impede que celular e computador sobrescrevam o mesmo documento. Estimativa: ~250 bytes por revisão → ~700 eventos por documento → um mês intenso de alemão (200 revisões/dia + outros eventos) gera ~10 documentos; um ano com 5 idiomas ativos fica na casa das centenas, longe de 25.000.
- Fila local: `localStorage['id:evq:<uid>']`. Parte atual por idioma e mês: `id:evpart:<lang>:<yyyy-mm>`.
- Idiomas nunca se misturam: o documento fica em `l-<lang>/` e `validateEvent(e, lang)` rejeita `e.lang` diferente; `readEvents` ignora documento com `lang` trocado.

## Contrato: `LearningEvent` (v1)
| Campo | Tipo | Notas |
|---|---|---|
| `id` | string | único; reenviar com o mesmo id não duplica |
| `t` | number | epoch ms UTC |
| `lang` | string | código do idioma |
| `kind` | `review` `mark_word` `read_done` `listen` `output_recast` `dictation` `shadowing` `mine` `roleplay_turn` `drill` `card_add` `card_delete` `encounter` | |
| `item?` | string | card id, lema normalizado, id do texto/episódio/sessão, ou a frase (≤120) |
| `modality` | `read` `listen` `speak` `write` `recall` | |
| `result` | `ok` `fail` `partial` `done` | `pctResult(p)`: ≥0,9 ok, ≥0,5 partial, senão fail |
| `grade?` | 1–4 | nota do aluno |
| `ms?` | number | duração da tentativa (revisão: do card aparecer até a nota, teto 20 min) |
| `hints?` | number | pistas usadas |
| `n?` | number | quantidade: segundos ouvidos, palavras lidas, palavras faladas… |
| `cefr?` | string | nível declarado no momento (preenchido sozinho) |
| `src` | string | `cards` `ler` `ouvir` `estudio` `falar` `recast` `pontes` `treino` `agente` ou o nome do workstream |
| `v` | number | versão do schema (1) |
| `rv?` | ReviewInfo | só em `review` |
| `items?` | string[] | só em `encounter`: formas vistas no contexto, sem repetição, ≤2.000 |
| `meta?` | objeto plano | valores string/number/boolean (ex.: `score`, `coverage`, `format`) |

`ReviewInfo` (o que o W02 pediu): `state` 0–3 **antes** da revisão (New, Learning, Review, Relearning), `last` (ms da revisão anterior ou null), `elapsed` (dias fracionários, −1 na primeira), `scheduled` (dias agendados), `ret` (retenção desejada usada), `before` e `after` com `{S, D, due, state}`.

### API (`src/lib/events.ts`)
- `logEvent(input, lang?)`: grava (nunca lança; evento inválido vai para o console e é descartado). `lang` e `cefr` saem do estado atual.
- `reviewEvent(before, after, grade, now, ret, extra?)`: monta o evento de revisão.
- `readEvents(lang, kind?)`: tudo do idioma (db + fila ainda não gravada), em ordem de tempo.
- `flushEvents()`: força a gravação da fila.
- `revlogRows(events, {complete})` e `revlogCsv(rows)`: export no schema do fsrs-optimizer. Por padrão só cards cujo primeiro evento é New.
- `rebuildCard(card, events)`: reaplica `schedule()` e devolve o estado derivado (D-04).
- `validateEvent(e, lang?)`: lista de problemas; o W12 pode usar para validar eventos de agentes.
- `summarize(events)`: contadores para a UI.
- `encounterEvent(formas, ctx)` e `encounterCounts(events)`: EncounterLog (I-88). Um evento por contexto (texto, sessão do Estúdio, missão), não por palavra. Ler e Estúdio já emitem ao concluir; W03 (toque/lemas) e W06 (missões) emitem os seus.
- `src/contracts/index.ts` reexporta os tipos e constantes (D-32), mais `InboxDoc`/`FsrsParams` do W12.

### Append-only (D-32)
Nenhum código edita ou apaga evento gravado. O flush só acrescenta (união por id; se o mesmo id chegar com outro conteúdo, a versão já gravada vence), e `readEvents` lê as partes na ordem de gravação (mês, parte numérica) para que, num id repetido, vença a primeira. Campos novos só entram opcionais; mudar o schema pede decisão BLOQUEADO POR DECISÃO.

### Revlog para o otimizador
CSV `card_id,review_time,review_rating,review_state,review_duration` (README "Review Logs Schema" do fsrs-optimizer). Fuso: o do navegador (aparece no painel). Cards criados antes do log não têm passado e ficam fora por padrão, porque o otimizador trata a primeira linha de cada card como primeira revisão (`delta_t = -1`) e o fluxo do Anki descarta históricos que não começam em New.

## Plano de testes (`src/lib/events.test.ts`, 25 testes)
- Serialização: ida e volta em JSON preserva e continua válido; nada de `undefined`.
- Validação: idioma trocado, kind desconhecido, revisão sem `rv`, `meta` aninhado.
- `reviewEvent`: primeira revisão (state 0, elapsed −1) e revisão seguinte (elapsed/scheduled fracionários, S/D antes e depois).
- Reconstrução: 8 revisões com lapso e passos no mesmo dia, eventos embaralhados → `rebuildCard` = card salvo; ignora outros cards.
- Idempotência: `mergeEvents` união por id; flush repetido; flush interrompido depois de gravar (fila não limpa) não duplica; flushes simultâneos.
- Offline: falha do db mantém a fila; o próximo flush grava.
- Lotes: 1.200 eventos grandes rolam para várias partes, nenhuma passa de 180 KB, e um lote seguinte continua na última parte; meses diferentes em documentos diferentes; dois aparelhos não se sobrescrevem.
- Escritas: de (Haus), ja (家) e ar (بيت) em documentos separados, cada um só com o próprio idioma.
- Export: só cards completos, estados 0→1→2, CSV com cabeçalho, escape de vírgula e aspas.
- Encounter: de/ja/ar, sem repetição, limite, validação, contagem.
- Append-only: 330 eventos em várias partes; um id antigo regravado com outro conteúdo não altera o gravado.

## Critérios de aceitação
- [x] `npm run check` existe e passa (PR #12).
- [x] Toda revisão no Cards gera evento `review` com `rv` completo.
- [x] Revisões conversadas do W12 (inbox) geram eventos com id derivado do `rid`.
- [x] Ler, Ouvir, Estúdio, Falar, Recast, Pontes e Treino gravam eventos.
- [x] Export CSV abre no otimizador de referência: CSV gerado por este código, de um aluno simulado (400 cards, 330 dias, 3.207 revisões), passou por `fsrs_optimizer.Optimizer` (create_time_series → pretrain → train) e produziu 21 pesos; log loss 0,261 → 0,241.
- [x] Schema documentado aqui.
- [x] Adendo do Meta: `encounter`, append-only testado, contratos em `src/contracts/`.
- [x] PR da fatia 2 mergeado (#24) e Artifact publicado (versão 14).
- [x] Verificação no Artifact publicado (2026-12-03, 14:15 UTC): `data/users/me/l-de/events/2026-12~e7492o~0` lido com ArtifactData, 19 eventos do Caio (11 `review` com `rv` completo e `ms`, 5 `mark_word`, 2 `card_add`, 1 `encounter`), todos `lang: de`, `cefr: B2.1`. 5 cards com histórico completo desde New (entram no export do otimizador); 6 eram de antes do log (estado 1) e ficam fora por padrão, como previsto.

## Checklist
- [x] Spec
- [x] Bases obrigatórias estudadas no código (ver FINDINGS, seção W01)
- [x] 3–5 referências extras (xAPI, IMS Caliper, padrão outbox, srs-benchmark/anki-revlogs-10k, limites do db do Artifact)
- [x] Fatia 1: harness (PR #12)
- [x] Fatia 2: events.ts + testes + instrumentação + painel
- [x] Ciclo 1 de crítica e refino
- [x] Ciclo 2 de crítica e refino
- [x] Merge + publicação
- [x] Verificação no db real (ver critério acima)
- [x] program-state.json atualizado como "concluída"
- [x] Depois do merge do W02 (#27): `rebuildCard(card, eventos, { w })` reaplica o FSRS-6 com os pesos e toma `due`/`sched` do log (a agenda decide o dia com a carga do momento). `rv.after.sched` acrescentado como campo opcional (D-32). Teste com planner que empurra 3 dias e pesos pessoais

**Ciclo 3 (revisão independente do Codex no PR #24).** Três achados reais, corrigidos no PR seguinte: (a) o tamanho do lote era medido em caracteres UTF-16, e japonês/árabe passavam de 256 KiB em bytes; agora `jsonBytes` mede UTF-8 e um evento sozinho tem teto de 32 KB (teste com 600 ditados em japonês); (b) no modo localStorage, `setNow` engolia falha de cota e a fila era limpa; agora lança e os eventos ficam na fila; (c) o id do evento de revisão do inbox truncava o `rid` e podia colidir; agora é `ea:` + `rid` inteiro.

## Marcas (D-31)
- [INSPIRADO EM: fsrs-optimizer, https://github.com/open-spaced-repetition/fsrs-optimizer, BSD-3-Clause] schema do CSV de revisões.
- [INSPIRADO EM: ts-fsrs, https://github.com/open-spaced-repetition/ts-fsrs, MIT] campos do `rv` (estado, S/D, scheduled).
- [INSPIRADO EM: xAPI, https://github.com/adlnet/xAPI-Spec, Apache-2.0] id gerado no cliente para idempotência; verbo/objeto/resultado.
- [IDEIA ORIGINAL] lotes por mês + aparelho + parte, para caber em 25.000 documentos e 256 KiB sem conflito entre aparelhos. Trade-off: ler o log inteiro exige listar todos os lotes do idioma (centenas por ano), aceitável; consulta por intervalo de datas é por mês.
- [IDEIA ORIGINAL] encontro como um evento por contexto com `items[]`. Trade-off: perde a posição de cada palavra no texto, ganha 100× menos bytes.
- [MELHORIA] revisões conversadas do W12 entram no log com id derivado do `rid` (evidência: teste do inbox + reconstrução).

## Ciclos de crítica e refino
**Ciclo 1 (contra fsrs-optimizer, Anki revlog e limites do db).**
- Primeiro desenho: um documento por dia e idioma. Crítica: com 25 idiomas e 25.000 documentos no total, e dois aparelhos escrevendo o mesmo documento (last-writer-wins), perde dados. Refino: documento por mês + aparelho + parte, união por id antes de gravar.
- O otimizador descarta (fluxo Anki) ou interpreta mal (fluxo CSV, `delta_t = -1`) cards cujo histórico não começa em New. Refino: `revlogRows` filtra cards incompletos por padrão, e o painel explica quantos cards têm histórico completo.
- O `ReviewLog` atual do `ts-fsrs` (rating, state, due, stability, difficulty, scheduled_days, learning_steps, review) não guarda mais `elapsed_days`: ele sai de `card.last_review`. O W02 pediu `last` exato para revisões no mesmo dia, e o otimizador tem modo `float_delta_t`. Refino: `rv.last` em ms e `elapsed` fracionário, além de S/D antes e depois (como o `ReviewLog`).
- O laço de flush original podia gravar um documento acima de 256 KiB se a fila acumulasse offline. Refino: cabe quanto couber e o resto vai para a parte seguinte (teste de 1.200 eventos).

**Ciclo 2 (contra xAPI/Caliper, padrão outbox e o código do W12).**
- xAPI usa id UUID gerado pelo cliente para idempotência; aqui `e<tempo base36><6 aleatórios>`, que ordena por tempo e basta para um aluno. Mantido.
- Outbox: o evento só sai da fila depois de gravado; um crash entre gravar e limpar a fila gera reenvio, que a união por id absorve (teste "flush interrompido").
- O W12 aplica revisões conversadas sem passar pelo Cards. Refino: `saveReviewed` reaplica `schedule()` por revisão e grava `review` com id derivado do `rid`, então o log não tem buraco.
- O painel relia o db a cada `bump()` (toda interação). Refino: lê só ao abrir e ao trocar de idioma.

## Limites conhecidos
- Duas abas no mesmo aparelho podem fazer flush do mesmo documento ao mesmo tempo; a janela é pequena e a fila só é limpa depois da gravação, mas um evento pode se perder se as duas gravarem versões diferentes no mesmo instante. Aceito para uso pessoal.
- Eventos anteriores a este PR não existem; cards antigos entram no otimizador quando forem reaprendidos (não há reset de card no app hoje).
- `ms` mede do card aparecer até a nota, incluindo o tempo de virar; o Anki mede o mesmo.
- Export copia para a área de transferência e mostra o texto. O viewer do Artifact não deixa a página baixar arquivo sem a capacidade `downloads` (aviso na publicação v14); não a declaramos para não mudar a lista de capacidades que todas as threads publicam. Agentes leem o log direto pelo ArtifactData (W12).

## Handoff (D-31)
- **Arquivos**: `src/lib/events.ts`, `src/lib/events.test.ts`, `src/contracts/index.ts`, `src/views/EventLog.tsx`, `vitest.config.ts`; aditivo em `package.json`, `src/lib/store.ts` (`setNow`), `src/state.tsx`, `Cards.tsx`, `Read.tsx`, `Listen.tsx`, `Studio.tsx`, `Produce.tsx`, `Recast.tsx`, `Bridges.tsx`, `Train.tsx`, `Progress.tsx`.
- **Testes**: `npm run check` → 166 passam (25 do W01). Otimizador: `fsrs_optimizer.Optimizer().create_time_series('America/Sao_Paulo','2006-10-05',4)` → `pretrain` → `train` sobre o CSV exportado → 21 pesos, log loss 0,261 → 0,241.
- **Não feito**: verificação no db real (depende da publicação); reset de card (o app não tem).
- **5 formas de falhar**: (1) localStorage bloqueado: a fila vive só na memória e eventos de uma aba fechada antes do flush (4 s) se perdem; (2) duas abas gravando o mesmo lote no mesmo instante: last-writer-wins pode derrubar eventos da outra aba; (3) `quota_exceeded` no db: o flush falha e a fila cresce no localStorage até o limite dele; (4) uma view nova esquece de chamar `logEvent` e o log fica com buraco silencioso; (5) o W02 muda `schedule()` e `rebuildCard` deixa de reproduzir cards antigos (eventos gravados com o agendador anterior).
- **3 pontos fracos e mitigação**: (a) sem confirmação de leitura depois de gravar → mitigado por união por id e fila só limpa após `set`; (b) cobertura da instrumentação depende de disciplina → `src/contracts` e este doc dizem quem emite o quê, e o painel mostra contagem por tipo para notar buracos; (c) `readEvents` lê o idioma inteiro → bom por anos; se crescer, ler por mês (o id do lote começa pelo mês).
- **Próximo passo exato**: mergear o PR #24, publicar, revisar um card no app e ler `l-de/events` com ArtifactData.

## Próxima ação
Mergear a fatia 2, publicar o Artifact, fazer uma revisão real e ler `l-de/events` com ArtifactData. Avisar W02, W05, W08, W09, W12 que `events.ts` está em main.

## Pendências
Nenhuma do escopo além da verificação no db real.

### Revisão independente pós-merge (P4, 2026-12-03)
Ver `docs/reviews/2026-12-03-P4-W01-W02.md`. Contratos e append-only (D-32) conferidos sem problema. Corrigido: flush agora roda sob Web Locks (`webLock()`), porque duas abas do mesmo aparelho podiam apagar eventos uma da outra no mesmo lote. Observações para o dono: `rebuildCard` usa um só conjunto de pesos; `validateEvent` não confere a forma de `rv.before/after`.
