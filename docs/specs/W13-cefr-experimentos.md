# W13 · Avaliação CEFR e experimentos N-of-1 — spec

Branch: `claude/project-thread-67v7gv`. Dono dos arquivos: `src/lib/cefr/*`, `src/lib/experiments.ts`, `src/views/Lab.tsx` (novo, só do W13), `docs/experiments/*`, `scripts/cefr/*`. Toques aditivos: `App.tsx` (aba Laboratório), `Progress.tsx` (painel Competência por minuto), `Today.tsx` (aviso de teste do experimento), `prompts.ts` (4 prompts no fim).

## Escopo
**Entra**
- Estimador de nível de texto que roda no aparelho (D-01), calibrado e validado em textos rotulados, mostrando três sinais separados: forma do texto, cobertura pelo mapa de palavras do aluno e opinião do Claude.
- Avaliações periódicas por habilidade (leitura, escuta, escrita, fala, vocabulário) e autoavaliação por descritores do CEFR; lembrete a cada 28 dias.
- Experimentos N-of-1 com sorteio, braços, testes a 1/7/30 dias, estatística honesta e relatório; protocolo em `docs/experiments/`.
- Painel "Competência por minuto" no Progresso (D-03).
- Adendo do Meta: relatório semanal (I-103), critério de sucesso dos 7 dias (I-107), testar se o EncounterLog melhora a previsão (I-88).

**Não entra**: afirmações de eficácia geral; certificação de nível; modelo de linguagem no navegador; download de datasets em runtime.

## Dados no `db` (sempre `l-<lang>/…`)
| Caminho | Conteúdo |
|---|---|
| `l-<lang>/cefr/assess/<id>` | `Assessment {id, date, t, skill, method, x (1–6 contínuo), studyMin, detail}`; `detail.gen` guarda nível pedido × medido dos textos gerados nas sondas |
| `l-<lang>/exp/<id>` | `Experiment {id, lang, title, arms, delays, seed, v:1, created, studiedAt, items[{id,w,pt,ex,exPt,arm,studyMs,done,tests[{delay,at,ok,ans,late,ms}],out}]}` |

Nenhum contrato compartilhado foi alterado (D-32): não toca ReviewLog, LearningEvent nem Card.

## Contratos (código)
- `estimateText(text, lang, {script, rank?}) → TextLevel {x, cefr, band, kind: proprio|emprestado|nenhum, mae, reasons, f}`; `blend(t, llm)`; `fitFor(level, learnerLevel, coverage, mapSize)`.
- `createExperiment`, `assign`, `dueTests`, `nextTestAt`, `finished`, `recordTest`, `checkAnswer`, `results`, `wilson`, `fisher`, `reportMd`.
- `probeLevel`, `probeLevels`, `vocabToLevel` (Milton 2010), `dueSkills`, `gains`, `studyMinutes`.
- `weekly`, `weeklyMd`, `success7` (`src/lib/cefr/report.ts`).
- `rank?` em `textFeatures` é o encaixe da lista de frequência do W10 (traço `rare`).

## Plano de testes
`npm run check` (tsc + vitest). Testes em `src/lib/cefr/*.test.ts` e `src/lib/experiments.test.ts`: traços em de/ja/ar, monotonicidade do estimador, calibração emprestada/nenhuma, motivos sem contradição, adequação i+1, sorteio balanceado e reprodutível, janelas de teste, correção de resposta em de/ja/ar com acento/harakat/artigo/typo, Wilson e Fisher com valores de referência, sonda, Milton, ganho por 10 h, relatório semanal e critério dos 7 dias. Validação offline: `scripts/cefr/validate.test.ts` (o TS reproduz o Python). E2E com Playwright (fora do repo): estudo de experimento em ja, aviso no Hoje e teste de 1 dia em ar, largura 390 px sem rolagem horizontal.

## Critérios de aceitação e checklist
- [x] Spec criada e `docs/program-state.json` atualizado.
- [x] Bases obrigatórias estudadas no código e registradas em FINDINGS: UniversalCEFR (diretório + schema), CEFR-J (`olp-en-cefrj`, perfis de vocabulário e gramática), literatura de retrieval/spacing/interleaving/output com nível de evidência (`docs/experiments/E01-…`).
- [x] 3–5 extras: ReadMe++, DEplain, OpenJLPT, jReadability, cefrpy (+ cefr-readability-classifier como contraexemplo).
- [x] Estimador de nível de texto **validado contra textos rotulados** (de, ja, ar, en, fr, ru): `docs/experiments/cefr-validacao.md`. Evidência: tabela de teste e `validate.test.ts` passando.
- [x] Calibração de textos gerados: as sondas gravam nível pedido × medido; o Laboratório mostra o desvio médio do gerador (`GenCheck`).
- [x] Calibração de textos reais: medidor aceita texto colado, o texto do Ler, a sessão do Estúdio e o episódio do Ouvir.
- [x] Avaliações periódicas por habilidade com método declarado e lembrete de 28 dias.
- [x] Experimento N-of-1 com protocolo escrito (`docs/experiments/E01-recuperacao-x-releitura.md`) e rodando no app (E2E: estudo, aviso, teste, resultado).
- [x] Painel competência por minuto no Progresso.
- [x] Relatório semanal em Markdown (I-103) e critério dos 7 dias (I-107) no Laboratório → Semana.
- [x] Funciona em de, ja e ar (testes unitários + E2E ja/ar; RTL com `dir="auto"`).
- [x] UI em português; conteúdo no idioma-alvo; perguntas da sonda em PT até A2.
- [x] Dois ciclos de crítica e refino (abaixo).
- [x] PR #46 mergeado (squash c3e3fa7) e Artifact publicado como versão 31 (1796303454-8db4) com a lista completa da D-37.
- [x] **I-88: testar se o EncounterLog melhora a previsão.** `src/lib/cefr/encounter.ts` lê o log do W01 (eventos `review` com `rv` e `encounter`), trata o encontro como revisão parcial de peso w ∈ {0…1}, escolhe w nas primeiras 75% e mede log loss nas últimas 25% com teste pareado (ganho só com z > 2). Testes sintéticos: acha o efeito quando ele existe (z > 2) e não inventa ganho quando não existe. Rodando no Laboratório → Semana. **O veredito real depende de dados**: mínimo 200 revisões e 30 com encontro antes (o painel diz quanto falta).
- [ ] Primeiro registro real do E01 (depende do Caio rodar o experimento; o protocolo diz onde colar). Desde o W16 o Hoje convida, cria os itens e oferece lembretes `.ics` de 1/7/30 dias (D-52), para não depender de memória.

## Ciclos de crítica e refino
**Ciclo 1 (contra UniversalCEFR/ReadMe++ e DEplain).** Implementado: ridge por idioma sobre 5 traços. Crítica: (a) alemão ruim (±1 nível só em 47%); olhando traço a traço, comprimento de palavra não separa Leichte Sprache de original (AUC 0,57), frase e subordinação sim. CEFR-J e cefrpy mostram que o sinal que falta é o perfil lexical por frequência, que o app ainda não tem. (b) a UI mostrava "palavras longas ↑" e "poucas palavras longas ↓" juntos (colinearidade no ridge). Refino: mistura com o Claude ponderada pela qualidade medida (70% Claude quando MAE ≥ 0,8); motivos agrupados por família de traços (teste "motivos não se contradizem"); encaixe `rank` para a lista do W10. [MELHORIA: evidência na tabela de validação e no teste de motivos]

**Ciclo 2 (contra a ideia de "25 idiomas" e a literatura de N-of-1).** Crítica: (a) só 6 idiomas têm rótulo; aplicar um modelo de idioma a outro seria inventar precisão. Medi a transferência deixando um idioma de fora: a ordem transfere (Spearman 0,48–0,81), o nível absoluto não (±1 entre 62% e 96%). Refino: categoria `emprestado` com faixa mínima de ±1,2 nível e aviso, `nenhum` para escritas sem segmentação comparável (th, zh, ko). (b) no protocolo, o teste de 1 dia é ele próprio prática de recuperação e contamina 7 e 30 dias; com 10 itens por braço só efeitos grandes aparecem. Refino: desfecho principal pré-registrado a 7 dias, Fisher exato em vez de qui-quadrado, IC de Wilson, regra de replicação antes de decidir, e itens fora dos Cards até o fim. (c) aba de 4 seções estourava 390 px (scrollWidth 399): seg com quebra de linha, verificado 390.

**Ciclo 3 (lista de frequência do W10).** O W10 publicou pacotes de frequência dos 25 idiomas. Medi o traço `rare` contra os mesmos rótulos: AUC 0,48–0,70, ganho de ±1 nível de no máximo 1,1 ponto e piora no árabe (tabela em `docs/experiments/cefr-validacao.md`). Refino: o modelo fica sem frequência; a frequência vira informação separada em "Medidas" quando o pacote carrega. [MELHORIA: decisão tomada com medida, não por suposição]

## Marcação de origem (D-31)
- [INSPIRADO EM: ReadMe++ (github.com/tareknaous/readme, CC BY-SA-NC 4.0)] e [INSPIRADO EM: UniversalCEFR (github.com/UniversalCEFR/universalcefr-data-directory, diretório; dados com licenças por base)]: rótulos A1–C2 multilíngues usados para ajustar e validar.
- [INSPIRADO EM: jReadability (github.com/joshdavham/jreadability, MIT)]: comprimento de frase + composição do vocabulário no japonês; trocamos kango/wago (precisa de MeCab) pelo nível JLPT dos kanji, que roda sem dicionário.
- [INSPIRADO EM: OpenJLPT (github.com/evanclan/OpenJLPT, dados CC BY-SA 4.0; níveis de Waller, CC BY)]: lista de kanji por nível embutida (7 KB) e exemplos rotulados.
- [INSPIRADO EM: DEplain (github.com/rstodden/DEPlain, licenças abertas por documento)]: pares simples × originais para o alemão.
- [INSPIRADO EM: CEFR-J / Open Language Profiles (github.com/openlanguageprofiles/olp-en-cefrj, CC BY-SA)]: perfil de vocabulário e gramática por nível; aqui só como modelo do encaixe `rank`/perfil lexical (dados só para inglês).
- [IDEIA ORIGINAL] Três sinais separados na UI (forma × cobertura pessoal × Claude) com o erro medido exposto. Trade-off: mais texto na tela, em troca de não prometer precisão inexistente.
- [IDEIA ORIGINAL] Sondas geradas pelo Claude conferidas pelo próprio estimador, o que mede o viés do gerador ao longo do tempo. Trade-off: o estimador é fraco no alemão; o desvio lá é indicativo.
- [IDEIA ORIGINAL] Competência por minuto como ganho de nível por 10 h entre avaliações objetivas. Trade-off: precisa de 2 avaliações e horas entre elas; até lá mostra "–".

## Handoff

**Atualização P3 (2026-12-03, rodado no Mac do Caio):** alemão reajustado com MERLIN e ELG do UniversalCEFR (Hugging Face abre no Mac) e com o traço `rare` do pacote W10 só para `de`. Teste: ±1 nível 46,9% → 80,2%, MAE 1,51 → 0,78 (detalhe e quebra por fonte em `docs/experiments/cefr-validacao.md`, ciclo 4). Textos da web (DEplain) seguem fracos (38%), então o Claude continua pesando 0,7 no alemão (`CLAUDE_HEAVY`). O Laboratório passa o rank do pacote ao estimador; sem pacote o traço fica neutro. O ponto fraco (a) abaixo está resolvido para leitura graduada e aberto para textos da web.

**Arquivos:** `src/lib/cefr/{features,estimate,calib,kanji,assess,report,encounter}.ts` + testes; `src/lib/experiments.ts` + teste; `src/views/Lab.tsx`; aditivos em `src/App.tsx`, `src/views/Progress.tsx`, `src/views/Today.tsx`, `src/lib/prompts.ts`; `scripts/cefr/{prepare.py,fit.py,dump.test.ts,validate.test.ts,vitest.config.ts}`; `docs/experiments/{cefr-validacao.md,E01-recuperacao-x-releitura.md}`.

**Testes rodados:** `npm run check` → tsc limpo, 267 testes passando no main rebaseado (inclui W01, W04, W06, W09, W11, W12). `CEFR_DATA=… npx vitest run --config scripts/cefr/vitest.config.ts validate` → passou, MAE do TS = Python ±0,005. E2E Playwright 390 px: estudo ja 12 passos e 4 itens concluídos; aviso no Hoje; teste ar 4 itens gravados [certo, errado, certo, errado]; sem erros de página; scrollWidth 390.

**Não feito:** veredito real do EncounterLog (o teste está pronto, faltam dados); primeiro registro real do E01; frequência no modelo (medida e rejeitada no ciclo 3: ganho pequeno); validação em parágrafos reais longos.

**A próxima sessão precisa saber:** os dados rotulados não ficam no repo; o Hugging Face está bloqueado no proxy desta sessão, então as outras bases do UniversalCEFR (elg-cefr-de, merlin, kwiziq-es/fr, hablacultura) não foram usadas; num ambiente com HF, rode `prepare.py` estendido e `fit.py` de novo para ganhar es/it/nl/cs/pt.

**5 formas de falhar:** (1) o Caio vê "C1" num texto alemão e confia, mas no alemão o local é fraco — mitigado pela faixa e pelo peso do Claude, ainda assim é risco; (2) testes do experimento perdidos fora da janela deixam braços com n desigual; (3) o Claude gera itens com cognatos ou fáceis demais, e o experimento mede teto; (4) `studyMinutes` conta tempo de aba, que superestima estudo com a aba aberta e mão parada por até 2 min; (5) itens do experimento reaparecem em textos gerados e contaminam os braços igualmente, mas aumentam a retenção absoluta.

**3 pontos fracos e mitigação:** (a) alemão fraco mesmo com a lista do W10 (ciclo 3) → obter textos alemães rotulados de B1 (elg-cefr-de/merlin-de via Hugging Face) e reajustar; (b) sondas dependem do Claude e não têm banco fixo de itens → guardar sondas aprovadas como banco (IRT simples) quando houver 3+ aplicações; (c) critério dos 7 dias usa proxies → trocar pela leitura do log de eventos do W01 quando existir.

**Próximo passo exato:** quando o painel "Ler a palavra conta como revisão?" sair de "faltam dados" (≥ 200 revisões, ≥ 30 com encontro), registrar o veredito em `docs/experiments/E02-encounterlog.md` e, se z > 2, abrir proposta para o W02 usar o peso no agendamento (decisão nova, D-32). Em paralelo, num ambiente com acesso ao Hugging Face: acrescentar elg-cefr-de e merlin-de ao `prepare.py` e reajustar (`fit.py`).
