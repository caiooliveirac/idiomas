# W16 · Completar o que ficou parcial nas pesquisas

Spec do prompt P5 da auditoria de 2026-12-03 (relatório: https://claude.ai/artifact/UegX3zis6NwafPFpyZvgYJ; prompts em `/mnt/project-files/auditoria/prompts-correcao.md`), com a lista de trabalho de `docs/INSIGHTS-CHECKLIST.md` e os repositórios novos do Amazon Ergo (I-109 a I-116). Decisões que governam: D-01, D-02, D-05, D-15, D-34, D-35, D-36; novas: D-50 a D-53.

**Estado:** os quatro itens do P5 feitos com testes; os quatro repositórios do Ergo estudados no código; LanguageTool ligado por fora do app (caminho B do D-01). Branch `claude/project-thread-ai3pds`.

## Checklist

- [x] **1. I-45: famílias de jogo que faltavam.** `src/data/missions/{escape,mercado,negociacao,entrevista}.ts`, no mesmo formato das 6 do W06 e sem texto no idioma-alvo. Cada família tem uma regra decidida em código (D-02): escape room abre só com o código certo (`mustMention`, como a acusação do detetive) e falha quando a luz acaba (variável); mercado com orçamento é a variável `gasto` (passo máximo 3 por turno, final "estourou" em 10); negociação só aceita a troca de concessões depois de descobrir a prioridade oculta da outra parte e cai em impasse quando a distância chega a 5; entrevista revela o caso difícil só depois da trajetória e contrata só com impressão ≥ 4. Evidência: `src/lib/scenario/families.test.ts` (caminho completo até o final de sucesso e retomada pelo JSON no meio, em de, ja e ar, sem mudar código: 24 testes; mais 7 de regras por família).
  - Achado no caminho: o validador supunha que toda variável boa é "alta" e recusava final de sucesso com variável "ruim" baixa (`gasto <= 8`). Corrigido em `validate.ts`: no melhor caso, variável `bad` fica no mínimo.
- [x] **2. I-31: "Voo" e diálogo tolerante a erro na aba Jogos.** Estudados no código do LangTrainer (`FlyGameModule`, `DialogModule`, `DialogPhraseInputSupport`, `InputEquivalenceSupport`). `src/lib/formats/fly.ts`: a palavra voa 20 s (+1 s por letra acima de 10, teto 30 s, ×1,5 até o A2); tiro errado conta falha mas a palavra continua voando; tempo esgotado mostra a resposta 5 s e relança a mesma palavra; ordem pela caixa de Leitner da Rajada. `src/lib/formats/dialogue.ts`: o aluno faz o lado "b" de um diálogo curto que o Claude escreve com as palavras dele (`dialoguePrompt`), digitando a partir do sentido em português; aceita até 0/1/…/4 erros de digitação como o LangTrainer (0 até 4 letras, 1 a cada 10, teto 4), ignora caixa, acento, pontuação e hífen; a dica é a próxima letra a partir do que já está certo, só depois da 1ª tentativa; a resposta só na 2ª errada ou a pedido (D-35); falas aceitam versões alternativas (ideia do LibreLingo). Sem o Claude, frases mineradas com tradução viram as falas. Os dois só gravam eventos `drill` (`meta.format` = `voo` / `dialogo`); o Voo soma evidência por formato no card (degrau "recuperar"), o diálogo não toca card nenhum. Evidência: `src/lib/formats/games16.test.ts` (14 testes) e Playwright no build (Voo roda, tiro errado mostra a dica, Diálogo sem Claude cai no plano B).
- [x] **3. I-23: imagem do momento na frase minerada.** `src/lib/mining/frame.ts`: com vídeo local no Estúdio, um `<video>` escondido vai ao meio da fala, o quadro é desenhado num `<canvas>` de até 480 px e salvo em WebP (JPEG se o navegador não fizer WebP), no máximo 70 KB, em `l-<lang>/frames/<id>` com id SHA-256 do conteúdo (D-36). Entra na mesma fila dos clipes de áudio; o card ganha `ctx.img`; o verso do card minerado mostra a imagem; apagar o card apaga o quadro se nenhum outro usa. Evidência: `src/lib/mining/frame.test.ts` (instante, tamanho, id igual ao do clipe para os mesmos bytes, caminho por idioma, mesmo quadro = um documento, recusa de quadro grande).
- [x] **4. I-16/W13: o E01 começa sozinho.** `labInvite` em `src/lib/experiments.ts` decide o que o Hoje mostra, em ordem: teste vencido → estudo do dia 0 pendente → convite (só com ≥ 20 cards, Claude disponível e sem adiamento; "Daqui a 7 dias" adia) → próximo teste com data. "Começar" cria o experimento com itens sorteados pelo Claude e abre o estudo direto. Lembretes de 1/7/30 dias: `remindersIcs` gera um `.ics` (RFC 5545: eventos de dia inteiro no 1º dia de cada janela, alarme às 9h, UID estável, linhas dobradas em 75 octetos, CRLF) salvo pela capacidade `downloads`; o calendário do aparelho lembra, porque o Artifact não tem notificação nem rede (D-01, D-52). Evidência: `src/lib/experiments16.test.ts` (8 testes).
- [x] **5. Repositórios do Ergo estudados no código** (detalhes em FINDINGS, seção W16): LibreLingo (I-109), VocabSieve (I-115), Moodle Level Up XP (I-114), LanguageTool (I-116).
- [x] **6. I-116: LanguageTool por fora do app.** `src/lib/agents/languagetool.ts` converte a resposta do `/v2/check` em erros no formato do recast (mesmas 14 categorias; grafia manda mais que o nome da regra, porque `DE_CASE` é maiúscula/minúscula) e num pedido `cards.add` válido para a caixa de entrada do W12 (nasce `needsReview`). `scripts/lt/check.ts` roda no Node 22 contra um servidor LanguageTool (`docker run -p 8010:8010 erikvl87/languagetool` ou `LT_URL`). Evidência: `src/lib/agents/languagetool.test.ts` (6 testes, inclusive passando pelo `validate` da caixa de entrada) e o script rodado contra um servidor falso local. **Não rodado contra o LanguageTool de verdade:** `api.languagetool.org` é bloqueado pelo proxy da nuvem (403); fica com a thread do MacBook (P3).
- [x] `npm run check` e `npm run build`.

## Ciclos de crítica

**Ciclo 1 (missões, contra o detetive e o H5P Branching Scenario).** A primeira versão do mercado deixava o Claude declarar "estourou o orçamento". Virou variável com passo limitado e final por condição. A negociação permitia trocar concessões antes de ouvir a outra parte; agora `troca` exige `q_prioridade`.

**Ciclo 2 (jogos, contra o LangTrainer).** O Voo reiniciava o relógio a cada tiro errado (no LangTrainer o helicóptero continua). Corrigido e testado. A pausa congela o voo sem punir. No diálogo, a dica do LangTrainer aparece sempre; aqui só depois da 1ª tentativa (D-35).

**Ciclo 3 (E01, contra o protocolo).** O convite aparecia mesmo sem o Claude, e o "Começar" falharia ao sortear itens. Agora o convite exige `caps.ai`. O lembrete virou arquivo de calendário porque o app não consegue notificar fora da página.

## Marcas

- [INSPIRADO EM: LangTrainer, https://github.com/raydac/langtrainer, Apache-2.0] Voo e diálogo (tempo de voo, tiro errado, resposta por 5 s, tolerância de digitação, dica pela próxima letra).
- [INSPIRADO EM: LibreLingo, https://github.com/LibreLingo/LibreLingo, AGPL-3.0, só ideia] versões alternativas de uma fala.
- [INSPIRADO EM: asbplayer, https://github.com/killergerbah/asbplayer, MIT] quadro do vídeo no card minerado.
- [INSPIRADO EM: LanguageTool, https://github.com/languagetool-org/languagetool, LGPL-2.1] categorias e ids de regra; o servidor roda fora do app.
- [IDEIA ORIGINAL] lembretes do N-of-1 como `.ics` com UID estável (reimportar atualiza em vez de duplicar). Trade-off: depende de o Caio abrir o arquivo uma vez.

## Handoff

**Arquivos.** Novos: `src/data/missions/{escape,mercado,negociacao,entrevista}.ts`, `src/lib/scenario/families.test.ts`, `src/lib/formats/{fly,dialogue}.ts`, `src/lib/formats/games16.test.ts`, `src/lib/mining/{frame,frame.test}.ts`, `src/lib/experiments16.test.ts`, `src/lib/agents/{languagetool,languagetool.test}.ts`, `scripts/lt/check.ts`, esta spec. Mudados: `src/data/missions/index.ts`, `src/lib/scenario/validate.ts` (variável ruim no melhor caso), `src/lib/scenario/scenario.test.ts` (as 6 do W06 continuam na frente), `src/lib/formats/{engine,rotation}.ts` (formatos `voo` e `dialogo`), `src/lib/prompts.ts` (`dialoguePrompt`), `src/lib/experiments.ts` (`labInvite`, `remindersIcs`), `src/lib/mining/types.ts` (`ctx.img`), `src/state.tsx` (`labSnooze`, apagar quadro), `src/views/{Drills,Lab,Studio,MinedCtx}.tsx`, FINDINGS, DECISIONS (D-50 a D-53), INSIGHTS-CHECKLIST.

**Testes.** `npm run check`: tsc + vitest, todos passando (ver PR). `npm run build`: ok. Playwright no build local (sem o Claude): aba Jogos com Voo e Diálogo, sem erro de console.

**Não feito.** Nada testado no app publicado com o Claude real (P1). O LanguageTool real não foi chamado (rede). O quadro do vídeo só roda em navegador (o teste cobre a parte pura). O convite do E01 depende de o Caio ter ≥ 20 cards no idioma.

**5 formas de falhar.**
1. O Claude escreve diálogos acima do nível ou com falas longas demais para digitar. Mitigação: o prompt limita a 14 palavras e i+1; `parseDialogue` corta em 200 caracteres.
2. O mercado depende de o Claude propor o gasto proporcional ao preço; se ele esquecer, o orçamento nunca estoura. Mitigação: o final de sucesso exige `gasto <= 8` e o de "justo" cobre o resto; o debriefing mostra o gasto.
3. Vídeo de outra origem (sem CORS) "suja" o canvas e o `toBlob` falha. Mitigação: só vídeo local (blob:), e falha vira card sem imagem.
4. O `.ics` cai num calendário que ignora `VALARM`. Mitigação: o evento de dia inteiro aparece mesmo sem alarme, e o Hoje continua avisando.
5. O LanguageTool sugere correções de estilo que viram cards inúteis. Mitigação: estilo, tipografia e pontuação são ignorados; os cards nascem para revisão.

**3 pontos fracos.**
1. O Voo usa o mesmo item de card da Rajada: as duas somam evidência no degrau "recuperar", então jogar muito Voo pode empurrar o formato nos Cards sem prova nova. Mitigação possível: pesar menos jogos com tempo.
2. O diálogo não alimenta o domínio por construção (W09). Ligar às categorias do recast fica para depois.
3. Missões novas não têm cena visual própria (W07) nem papel no "Falar e escrever"; aparecem só na aba Missões.
