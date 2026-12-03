# W15 · Costura do que foi feito em paralelo

Spec do prompt P2 da auditoria de 2026-12-03 (relatório: https://claude.ai/artifact/UegX3zis6NwafPFpyZvgYJ; prompts em `/mnt/project-files/auditoria/prompts-correcao.md`). Liga peças dos W02, W05, W06, W08, W09, W12 e W13 que estavam prontas mas soltas. Decisões que governam: D-02, D-03, D-07, D-32, D-35, D-42 (nova).

**Estado:** os seis itens feitos, com testes. Branch `claude/project-thread-wvi01t`.

## Checklist

- [x] **1. `buildSession` na fila de cards (I-99).** `src/lib/mastery/queue.ts` (`sessionQueue`): a agenda do W02 (`newAllowance`) dá o teto de novos do dia; o construtor do W09 aplica a cota de ~20 % (sobre as revisões do dia, contando as já feitas, porque a tela recalcula a fila a cada nota), trava novos cuja construção tem pré-requisito frágil, espalha os novos e intercala por tópico (com os tópicos já mostrados). `queueFor` em `src/state.tsx` usa isso. Cards do recast ganham `cat` (construção); cards antigos do recast usam o `pt`, que guardava a categoria. Evidência: `queue.test.ts` (6 testes: cota, teto da agenda em plantão, cota do dia ao recalcular, trava só com evidência, cat legado, intercalação).
  - [IDEIA ORIGINAL] pré-requisito só trava com evidência de fragilidade (n > 0 e maestria < 0,8). Trade-off: quem nunca produziu a base passa direto; o diretor do Hoje continua sugerindo a base primeiro (`byPrereq`).
- [x] **2. Contrastivo com misconceptions e vizinhos do W09 (I-89).** `src/lib/formats/confusers.ts` (`confusersFor`): misconceptions ativas (confusão repetida, vizinhos em que os dois falharam) primeiro, depois vizinhos confundíveis do baralho (`neighborPairs`), depois pares soltos do recast. `ctxFor` (DrillCard) recebe `interf` e o snapshot de domínio (`getSnap`). Evidência: `confusers.test.ts` (5 testes).
- [x] **3. Grafo no resumo do agente (I-105).** `agent/summary` ganha `graph` (`graphView` em `src/lib/agentInbox.ts`): nós com camada, pré-requisitos, rótulo e p do nível "produz", `secured`, `unlocked`, `missing`; arestas. `docs/agent-api.md` atualizado (`getGraph` deixou de ser "não existe"). Evidência: teste "grafo no resumo" em `agentInbox.test.ts`.
- [x] **4. Conversa diária pelos eventos (I-107).** `success7` em `src/lib/cefr/report.ts` conta dias com evento `roleplay_turn` de turno do aluno (`talkDays`); o Lab lê `readEvents(code, 'roleplay_turn')`. Enquanto o log não foi lido, cai no proxy antigo e diz que é proxy. Evidência: 3 testes novos em `report.test.ts`.
- [x] **5. Missões na trilha Falar (D-42).** `missionSpeak` em `src/lib/game/tracks.ts`: objetivo aceito por voz, com citação literal, conta como fala reconhecida. Evidência: teste em `tracks.test.ts` que passa pelo caminho real (`toEventInput` → `makeEvent` → `tracks`).
- [x] **6. Revisão dentro do texto à la Orbit (I-88/W03).** Implementado. `src/lib/schedule/intext.ts` (`inTextPrompts`): cards em revisão já vencidos cujas palavras aparecem no parágrafo ganham uma pergunta no fim dele (um por parágrafo, até 4 por texto; em ja/zh/th procura dentro do texto cru). `src/views/InTextReview.tsx`: "Mostrar" e as quatro notas; a nota segue o caminho da aba Cards (`schedule` + `schedOpts`, evento `review` com `meta.via = 'texto'`, modalidade `read`, contadores do dia). Evidência: `intext.test.ts` (6 testes).
  - [INSPIRADO EM: Orbit, https://github.com/andymatuschak/orbit, Apache-2.0]. [IDEIA ORIGINAL] só cards vencidos (não antecipa revisão).
- [x] `npm run check` (tsc + vitest: 45 arquivos, 644 testes) e `npm run build` (dist/artifact.html 1046 KB).

## Handoff

**Arquivos alterados.** Novos: `src/lib/mastery/queue.ts`, `src/lib/mastery/live.ts`, `src/lib/formats/confusers.ts`, `src/lib/schedule/intext.ts`, `src/views/InTextReview.tsx` e os testes `queue.test.ts`, `confusers.test.ts`, `intext.test.ts`. Mudados: `src/state.tsx` (`queueFor`, resumo do agente, `cat` no `addCards`), `src/lib/fsrs.ts` (`CardContent.cat`, opcional), `src/lib/mastery/session.ts` (`maxNew`, `doneReviews`, `doneNew`, `recent`), `src/views/Mastery.tsx` (registra o snapshot; `legacyEvidence` e `constructionState` foram para `live.ts`), `src/views/DrillCard.tsx`, `src/views/Cards.tsx`, `src/views/Recast.tsx`, `src/views/Read.tsx`, `src/views/Lab.tsx`, `src/lib/agentInbox.ts`, `src/lib/cefr/report.ts`, `src/lib/game/tracks.ts`, `docs/agent-api.md`, `DECISIONS.md` (D-42), `docs/INSIGHTS-CHECKLIST.md`.

**Testes rodados.** `npm run check`: 45 arquivos, 644 testes passando. `npm run build`: ok.

**O que não foi feito.** Nada foi testado ao vivo no app publicado (isso é o P1). A parte "1 simulação curta ou leitura por sessão" do I-99 continua com o diretor do Hoje, não na fila de cards.

**O que a próxima sessão precisa saber.** O snapshot de domínio só existe depois que alguma tela com `useMastery` (Hoje, Progresso) leu o log; antes disso a fila e o resumo usam só os erros do recast (`snapFor`). A cota de 20 % muda o comportamento: quem tinha 20 novos por dia e poucas revisões passa a ver no mínimo 5 e no máximo 25 % das revisões do dia (mais o teto da agenda).

**5 formas de falhar.**
1. Caio com poucas revisões sente que "sumiram" os novos (cota de 20 % com piso 5). Mitigação: o piso; se incomodar, subir `minNew` em `DEFAULT_SESSION`.
2. Pré-requisito trava cards de uma construção por evidência antiga (gapEx de meses). Mitigação: o BKT esquece com o tempo; a trava some quando a base chega a 0,8.
3. A revisão no texto pega a palavra errada (homógrafo, ou lema curto que aparece dentro de outra palavra em ja/zh). Mitigação: chave mínima de 2 caracteres; a nota é do aluno, que pode marcar "Fácil".
4. Objetivos de missão muito curtos inflam a trilha Falar. Mitigação: o motor já recusa citação curta (`longEnough`); gatilho em D-42.
5. `success7` mostra "proxy" se a leitura do log falhar. Mitigação: o texto da fonte diz qual medida foi usada.

**3 pontos fracos.**
1. O snapshot vive em memória do módulo (`live.ts`), não no `db`; outra aba não vê. Mitigar lendo `l-<lang>/meta/mastery` ao abrir (o W09 já grava).
2. A revisão no texto não registra o encontro (`encounter`) separado da revisão; conta como revisão normal, com modalidade `read`.
3. `cardCat` por `pt` em cards antigos é heurística.

**Próximo passo exato.** Rodar o roteiro do P1 incluindo: abrir um texto com palavras vencidas e ver a pergunta no fim do parágrafo; conferir no log um `review` com `meta.via = 'texto'`; cumprir um objetivo de missão por voz e ver a trilha Falar subir.
