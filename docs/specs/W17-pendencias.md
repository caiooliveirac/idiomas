# W17 · Pendências do checklist de insights (fora gamificação, visual e rede)

Pedido do Caio em 2026-12-03: tocar o que ficou parcial, ausente ou adiado em `docs/INSIGHTS-CHECKLIST.md`. Ficam fora: gamificação e recursos visuais (outras duas threads), e o que depende da rede bloqueada na nuvem (Tatoeba, Kaikki, OPUS, Hugging Face, LanguageTool real: thread do MacBook, P3). Decisões novas: D-60 e D-61 (faixa D-60+ para não colidir com as threads paralelas). Branch `claude/project-thread-w61xpv`, PR #76.

## Checklist

- [x] **1. I-99: uma leitura graduada ou uma simulação curta por sessão.** `src/lib/director.ts` (`anchor`): em dia de simulação (rotação "falar" ou objetivo fala/prova, vindo do `Today.tsx`) o bloco de produção vira **Missão curta (simulação)**, que abre a aba Missões; fala em missão conta como produção (D-42). Nos outros dias a leitura do plano é marcada como a leitura graduada; se o orçamento não deixou leitura, entram 5 min tirados do maior bloco. O total do dia não muda. Cansado, a âncora é a leitura. "Feito" da missão = 3 min na aba Missões hoje. Evidência: `director.test.ts` (4 testes novos, inclusive a varredura objetivo × minutos × simulação × atraso, 96 planos).
- [x] **2. I-103: custo da retenção em uma frase.** `src/lib/analytics.ts` (`loadSentences`) lê o simulador do W02 e escreve "Se quiser 90 % em vez de 85 %: +X % de revisões em 30 dias (+Y por dia)" e a lembrança prevista na meta atual; aparece em Progresso → Calibração → Simular carga. A curva de esquecimento por card (Cards) e o relatório semanal (Laboratório) já existiam. Evidência: `analytics.test.ts`.
- [x] **3. I-91: importar sem lock-in.** `src/lib/importCards.ts` lê CSV/TSV (o do próprio app, planilha de 2 colunas, com ou sem cabeçalho), o "Notas em texto puro" do Anki (cabeçalho `#separator`, `#columns`, `#guid column`; limpa HTML, `[sound:]` e cloze), o note type do Lector e JSON (backup do app ou lista de objetos). Gera pedidos `cards.add` na caixa de entrada do idioma atual, em lotes de 50; a caixa valida escrita, glosa até o A2 e duplicatas, e os cards nascem para revisão (D-60). Botão em Progresso → Exportar e importar. `.apkg` continua fora (D-16). Evidência: `importCards.test.ts` (9 testes, inclusive ida e volta pelo CSV e JSON do próprio app e passagem pelo `validate` da caixa).
- [x] **4. I-09: benchmark de algoritmos nas revisões do Caio.** `src/lib/benchmark.ts`: FSRS-6 padrão, os pesos em uso, FSRS-5, SM-2 e a média de acertos, nas mesmas revisões, com as métricas do srs-benchmark (log loss, RMSE por bins, AUC). Só lê (D-61). Botão "Comparar algoritmos" na Calibração. Evidência: `benchmark.test.ts` (SM-2 de referência; ordem por log loss; FSRS separa melhor que a média em dados sintéticos de memória exponencial). O veredito com dados reais depende de uso (≥ 400 revisões).
- [x] **5. I-108: integração de ponta a ponta com os módulos reais.** `src/lib/integration.test.ts`: texto colado → frases i+1 → cards → fila do dia → notas → missão (`roleplay_turn`) → relatório semanal e critério de 7 dias → diretor manda para a missão → exportar (JSON e CSV) → reimportar, com a caixa recusando as duplicatas. Todo evento passa no `validateEvent`. **Falta** a semana de uso real que o ROADMAP pede (P1): o item continua aberto no checklist.
- [x] **6. Pesquisa pendente.** Psittacus, Lector, Xenolexia, Lingotown estudados (FINDINGS, seção W17); Nihongo Quest, Phrasing, Murmur Falls e MiningCat sem repositório identificável. Mnemosyne e h5p-standalone fechados como baixa aplicabilidade (I-113 e I-111 já resolvidos sem eles).
- [x] **7. Processo.** Checklist atualizado (I-70 e I-74 já feitos por #71/#73; I-78 pela D-43); `docs/program-state.json` ganhou W16 e W17 (I-77).
- [x] `npm run check` e `npm run build`.

## Fora deste workstream, com motivo

- **I-88 (EncounterLog no agendamento):** continua só na lembrança exibida. Mudar o agendamento por encontro sem o veredito do teste do W13 (mínimo 200 revisões, 30 com encontro antes) seria chutar; o gatilho é o Laboratório → Semana dar z > 2.
- **I-28 (PDF):** D-17 vale; o gatilho é uso frequente de PDF.
- **I-63, I-61, I-62, I-117, I-118, I-116:** rede bloqueada; thread do MacBook.
- **EdNet:** o W09 já foi avaliado no ASSISTments; EdNet é TOEIC (inglês), fica na fila sem dono.
- **OMW, CEFR-J, KELLY:** listas de vocabulário por nível para en/sv/outros; entram quando o estimador CEFR (W13) for recalibrado com dados (thread de dados).

## Ciclos de crítica

**Ciclo 1 (importador, contra o Anki, o Lector e a caixa).** Ao reler a tela: o `db.put` do app é adiado e não devolve promessa, então a caixa podia ser lida antes de os pedidos chegarem; virou `setNow` em sequência. A caixa só roda 1×/min por idioma; `checkInbox(code, true)` força a leitura logo depois da importação. Depois de ler o note type do Lector (`anki-addon/lector/notetypes.py`), `Meaning` e `Text` (cloze) entraram no mapa de colunas. Gravar direto nos cards foi descartado: passaria por cima da validação de escrita e da regra D-35.

**Ciclo 2 (diretor, contra o I-99).** Um bloco extra de missão somado ao plano estouraria o orçamento do dia; por isso a âncora troca o bloco de produção (mesmo tempo) ou tira a leitura do maior bloco, e um teste varre 96 combinações para garantir âncora e total. Cansado, a missão não entra (pede mais esforço que ler).

## Marcas

- [INSPIRADO EM: srs-benchmark, https://github.com/open-spaced-repetition/srs-benchmark] métricas e a comparação no mesmo conjunto.
- [INSPIRADO EM: Lector, https://github.com/heuwels/lector, AGPL-3.0, só ideia] campos do note type para importar.
