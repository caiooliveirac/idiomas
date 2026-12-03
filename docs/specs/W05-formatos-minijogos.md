# W05 · Um item, vários formatos e laboratório de minijogos

Estado: **em andamento (fatias 1 e 2 entregues)** · branch `claude/project-thread-yql46p` · dono: thread W05

## Escopo

**Entra**
- Um card (item) treinado em vários formatos. Card engine programável (adendo Meta, D-18): um tipo por pasta em `src/lib/formats/types/<id>/`, com `available`, `prepare(card, ctx, seed)` e `grade`. Tipos: frente e verso, ouvir e escolher, contrastivo (vizinhos confundíveis), lacuna, lacuna de ouvido, digitar, ditado, montar a frase (bricks), frase sua (produção corrigida pelo Claude).
- Minijogos em grupo, na aba **Jogos**: pares, palavras cruzadas, rajada (Leitner em grupos de 7) e blocos em série.
- Rotação de formato guiada por evidência, explicada na tela.
- Correção com respostas alternativas, acentos (quase-acerto), sinais opcionais (árabe, hebraico), escrita sem espaços (ja, zh, th, ko) e RTL.
- Escada de dicas (D-35): dica só depois de 1 tentativa errada; resposta depois de 2 ou se o aluno pedir.
- Cada formato grava evento no log do W01.

**Não entra**
- Agendamento: continua do FSRS (W02). O formato só muda a pergunta; a nota confirmada pelo aluno vai para o mesmo `schedule()`. Minijogos não reagendam.
- Gamificação/moedas (W08), domínio estatístico (W09), pontuação de pronúncia (W11), image occlusion e keyword (W07), card de decisão (W06), qbank (residência).
- Importar `.apkg` dentro do app: avaliado e adiado (D-16).

## Dados e caminhos no db
- `l-<lang>/cards/<id>`: campo opcional novo `fx?: Record<Format, {n, ok, last, streak}>` (evidência por formato). Aditivo; cards antigos funcionam sem ele. Não muda o ReviewLog (D-32).
- Eventos pelo `logEvent()` do W01 (`l-<lang>/events/...`). Revisão nos Cards: `kind:'review'` com `modality` do formato e `meta:{format, verdict, tries}`; `hints` quando houve dica. Minijogos: `kind:'drill'`, `src:'w05'`, `meta:{format, verdict}`; fim de rodada: `result:'done'`.
- `Day.drills` soma rodadas de minijogo.

## Contratos (`src/lib/formats/`)
- `answer.ts`: `judge(typed, expected[], lang) → {verdict:'ok'|'near'|'wrong', expected, why?}`, `normalize`, `charDiff`, `suggestGrade` (nunca sugere Fácil).
- `item.ts`: `clozeParts`, `bricks`, `bricksCorrect`, `choices`, `leaks` (vazamento de pista), `confusables` (vizinhos).
- `engine.ts`: `CardType<V,K>`, `register`, `typeOf`, `allTypes`, `VARIATIONS = 5`. `Graded.verdict` pode ser `retry` (resposta certa na forma errada: não conta tentativa).
- `types/*/index.ts`: os 9 tipos.
- `rotation.ts`: `LADDER`, `pickFormat(card, ctx) → {format, reason}`, `recordFx`, `evidenceLine`, `MODALITY`, `FORMAT_PT`.
- `crossword.ts`: `buildCrossword(words, lang)` por grafemas; `leitner.ts`: rajada; `log.ts`: `logDrill`.
- UI: `src/views/DrillCard.tsx` (um card em qualquer formato, com a escada de dicas), `src/views/Drills.tsx` (aba Jogos). `Cards.tsx` só escolhe o formato e mostra a nota sugerida; `rate()` segue único caminho para agendar.

## Plano de testes (vitest) — feito
- `formats.test.ts` (42): correção em de/es/fr/ja/ar/he/ru/el/th/ko; alternativas, parênteses, artigo faltando/trocado, digitação, terminação (Termin/Termine = erro), hífen; cloze, bricks em de/ja/ar, escolhas, rotação, cruzadas (consistência da grade em de, ja kana e ar), rajada.
- `engine.test.ts` (35): cada tipo × de/ja/ar × 5 sementes: determinístico, resposta certa = ok, errada = wrong, variações distintas onde há embaralhamento; lacuna com `retry` para forma de dicionário; pistas por nível; vazamento; vizinhos; contrastivo na escada; veredito da produção (D-34).
- `log.test.ts` (2): todo formato gera evento válido no schema do W01.

## Critérios de aceitação
- [x] ≥ 6 formatos com testes de correção, inclusive alternativas válidas e acentos (9 tipos + 3 jogos). Evidência: `npx vitest run src/lib/formats` → 79 passed.
- [x] Escrita não latina funciona: ja e ar testados em código e na tela (390 px); zh, ko, ru, he, el, th cobertos em testes de correção.
- [x] Rotação explicada na UI: etiqueta do formato + frase "Já provou reconhecer; falta recuperar escrevendo." e a linha de degraus (✓ reconhece · recupera · …).
- [x] Cada formato grava evento com modalidade (review com meta.format nos Cards; drill nos jogos).
- [x] Laboratório de minijogos jogável no celular (capturas a 390 px em de, ja, ar).
- [x] `npm run check` e `npm run build` passam; PR mergeado (#63); publicação pedida à thread publicadora (ver Handoff).

## Checklist
- [x] Spec criada e program-state.json atualizado
- [x] Bases obrigatórias estudadas no código (LangTrainer, Loopky) ou no site (Klappa, fechado) e registradas em FINDINGS.md, com 6 extras (Anki typeanswer, h5p-crossword, Etude, Nutation, MemoCard, WanaKana, Kang et al. 2007)
- [x] Lógica pura com testes (answer, item, engine, tipos, rotation, crossword, leitner)
- [x] DrillCard nos Cards com rotação, nota sugerida e eventos
- [x] Laboratório: pares, cruzadas, rajada, blocos
- [x] Adendo Meta: card engine por pasta; lacuna de ouvido; contrastivo; 5 variações por semente; escada de dicas; avaliação de `.apkg` (D-16); bases extras
- [x] Ciclo de crítica 1 registrado
- [x] Ciclo de crítica 2 registrado
- [x] Testado em de, ja, ar
- [x] PR mergeado (#63); publicação pedida à thread publicadora (única que publica)

## Ciclos de crítica

**Ciclo 1 (contra Loopky e LangTrainer, depois da primeira tela).**
- A nota sugerida virava "Fácil" quando o acerto era rápido. Loopky deixa a nota com o aluno, e "Fácil" infla o intervalo do FSRS. [MELHORIA] `suggestGrade` nunca sugere Fácil (teste `nunca sugere Fácil`).
- "Ouvir na frase" (escolha) e "Ouvir (dica)" (blocos) apareciam antes da primeira tentativa: entregavam a resposta. Removidos; voltam só depois do erro (D-35).
- A dica "K·········s" estava liberada desde o início. Agora só após 1 tentativa (LangTrainer mostra a dica sob demanda; D-35 exige a tentativa antes).
- O motion.div dos Cards tinha `key={c.id + flip}`: ao corrigir, o componente remontava e perdia o resultado. Chave passou a usar formato e repetições.
- Números da cruzada ficavam à esquerda em árabe; passaram a usar posição lógica (`start-0.5`).

**Ciclo 2 (contra Etude, Nutation e a tela em ja/ar).**
- A lacuna aceitava o lema ("gehen") onde a frase pede "gehe": não provava a flexão. [INSPIRADO EM: Etude "hint instead of grade", AGPL-3.0, só a ideia] Agora é `retry`: mensagem "essa é a forma de dicionário", sem gastar tentativa.
- "Termine" para "Termin" virava "quase · erro de digitação" (1 letra de distância). Terminação a mais ou a menos é flexão: virou erro com "confira a terminação" (teste próprio).
- [INSPIRADO EM: Nutation CardLint] cards cuja resposta aparece de novo na frase não viram lacuna nem contrastivo (`leaks`).
- Pares mostravam "médico" e "médico (kana)" no mesmo tabuleiro: ambíguo. `distinctMeanings` filtra significados repetidos.
- Vizinhos confundíveis: o corte de 1/3 das letras não pegava Haus/Hand. Palavras curtas com mesma inicial e mesmo tamanho aceitam até 2 trocas.

## Marcas de origem (D-31)
- [IDEIA ORIGINAL] Escada de evidência por formato (reconhecer → distinguir → recuperar → compreender → produzir) escolhendo o formato do card na hora. Trade-off: um card pode passar semanas num formato difícil se o aluno erra sempre; mitigado porque em (re)aprendizagem o card não sobe acima de "recuperar" e o aluno pode desligar "formatos variados".
- [IDEIA ORIGINAL] Vizinhos confundíveis vindos dos próprios erros do recast (`core()` do W09) + grafia parecida no baralho. Trade-off: grafia parecida não é confusão real para todo mundo; os pares do recast vêm primeiro.
- [INSPIRADO EM: LangTrainer, https://github.com/raydac/langtrainer, Apache-2.0] blocos, cruzadas, rajada, dica com pontos.
- [INSPIRADO EM: Loopky, https://github.com/jvsena42/loopky] estrito × tolerante, CJK sem espaços, parênteses.
- [INSPIRADO EM: Etude, https://github.com/Zibhelina/etude, AGPL-3.0] tipo = pasta com prepare/grade; retry.
- [INSPIRADO EM: h5p-crossword, https://github.com/otacke/h5p-crossword, MIT] colocação em grupos.
- [MELHORIA] sobre o Cards original: a frente/verso continua igual quando o card é novo, e o aluno pode desligar a rotação.

## Handoff (D-31)

**Arquivos.** Novos: `src/lib/formats/{answer,item,engine,rotation,crossword,leitner,log,index}.ts`, `src/lib/formats/types/{flip,choose,contrast,cloze,audio-cloze,type,dictation,bricks,produce}/index.ts`, testes `src/lib/formats/{formats,engine,log}.test.ts`, `src/views/DrillCard.tsx`, `src/views/Drills.tsx`. Aditivos: `src/views/Cards.tsx` (render por formato, nota sugerida, fx), `src/lib/fsrs.ts` (campo `fx?`), `src/lib/prompts.ts` (`producePrompt`), `src/App.tsx` (aba Jogos), FINDINGS, DECISIONS (D-18, antes D-15b; D-16), program-state.

**Testes rodados.** `npm run check` → tsc sem erros, vitest 610 passed (79 do W05), depois do rebase sobre W02/W07/W08. `npm run build` → `dist/artifact.html` 1039 KB. PR #63 (squash em main). Publicação pedida à thread publicadora "Trazer textos reais da web" (regra do coordenador: só ela publica). Telas verificadas com Playwright (mock de `sample`/`tts`, dados em localStorage): lacuna em de (certo, quase, erro duas vezes com dica), frase sua com Claude simulado e Enter aceitando a nota, ditado em ar, frente e verso em ja, cruzadas em de/ar, blocos em ar, pares em ja, a 390 px e 900 px.

**O que não foi feito.** Formato contrastivo ainda não usa a lista de misconceptions do W09 diretamente (usa `gapEx` passado por `core()`); importar `.apkg` (D-16); experimento que compare formatos na retenção (fica para o W13 com os eventos `meta.format`).

**Cinco formas de falhar.**
1. Voz indisponível no aparelho: ouvir-e-escolher, lacuna de ouvido e ditado somem da rotação; o card fica mais tempo em formatos escritos. (O `available` depende de `canSpeak()`.)
2. Cards antigos sem `**marca**` e com o lema flexionado na frase: `clozeParts` não acha a lacuna e o card pula lacuna/contrastivo.
3. Japonês: o card guarda o lema em kanji; quem digita só a leitura em kana erra (não há leitura por palavra no card).
4. Segmentador do navegador diferente (Safari × Chrome) pode gerar blocos diferentes em ja/zh/th; a correção usa a mesma segmentação na sessão, então só muda a variação.
5. Claude fora do ar ou sem `sample`: "frase sua" some da escada; o degrau "produz" fica sem prova e a rotação volta para manutenção.

**Três pontos fracos e mitigação.**
1. A evidência por formato é uma sequência simples (`streak ≥ 1`), não um modelo. Mitigação: os eventos com `meta.format` permitem ao W09/W13 trocar por um modelo depois sem mudar a UI.
2. Quase-acerto por acento depende de regras por idioma (ä→ae, alef/hamza). Idiomas sem regra caem no tolerante genérico (tirar marcas). Mitigação: tabela fácil de estender em `answer.ts` com teste por idioma.
3. Cruzadas com palavras de lema composto ("der Arzt") usam a forma da frase; em idiomas sem espaço longos (ja) podem sair poucas palavras. Mitigação: mensagem "não couberam desta vez" e outra rodada sorteia de novo.

**Próxima ação exata.** Quando o W09 expuser os pares ativos de misconceptions por idioma, passá-los em `ctxFor()` (DrillCard.tsx) no lugar do `gapEx` bruto. Depois, com 2–3 semanas de eventos, pedir ao W13 a comparação de retenção por `meta.format`.

**Pendências.** Nenhuma do escopo do ROADMAP W05; ideias acima são melhorias.
