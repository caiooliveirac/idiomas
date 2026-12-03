# W06 · Motor de cenários, missões e personagens persistentes

Dono: thread W06 · Branch: `claude/project-thread-13cyzf` · Estado: entregue (fatias 1 e 2); pendências abaixo · PRs: #17, #47, #52, #55 (correções da revisão do Codex) · Artifact v32–33 (2026-12-03)
Fontes: ROADMAP.md §W06, FINDINGS I-34, I-40 a I-45, D-01, D-02, D-03, D-07.

## Escopo

**Entra**
- Motor próprio em TS (`src/lib/scenario/*`), puro e testável: definição de missão em dados, runtime com o fluxo GP §10 (carregar estado → ação aberta → interpretação pelo Claude → validação em código → transição → resposta → evidência → debriefing).
- Objetivos comunicativos verificáveis: o Claude só *propõe* que um objetivo foi cumprido e precisa citar o trecho exato da fala do aluno; o código aceita ou recusa (D-02).
- Informações ocultas (slots) que o personagem só revela quando a condição em código é satisfeita (anamnese, detetive, aluguel).
- Personagens persistentes por idioma com memória narrativa (o que aconteceu, o que o personagem sabe do aluno como pessoa), separada da memória pedagógica (erros, alvos). Reaparecem em outras missões e dias depois.
- Diretor pedagógico determinístico: escolhe 2 construções-alvo por sessão a partir das lacunas do aluno e do histórico de uso, e pede ao Claude oportunidades naturais de uso, sem forçar.
- Avaliador pós-sessão: erros gramaticais e pragmáticos, resumo dos objetivos (calculado em código), botão "transformar em cards".
- Biblioteca inicial de 6 missões: consulta médica, aluguel/burocracia, aeroporto, congresso, pitch de startup, detetive/interrogatório.
- Aba Missões; a "conversa com papel" do Falar e escrever migra para o motor.
- Retomada depois de fechar o app.

**Não entra**
- Arte elaborada e cenas visuais (W07), 3D, Phaser/RPG-JS (D-10).
- Conversa por voz contínua (W11). Aqui só a fala do personagem em voz (tts) e o ditado já existente (`Mic`).
- Gamificação/moedas (W08). As missões só geram evidência.
- Log central de eventos (W01). O motor produz eventos no formato `LearningEvent` dentro da sessão; ligar ao log quando W01 mergear.

## Dados e caminhos no db (sempre `l-<lang>/…`)

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/scn/runs/<runId>` | `MissionRun`: estado da sessão (fase, objetivos, slots revelados, variáveis, transcrição, alvos, eventos, debriefing) |
| `l-<lang>/scn/active` | `{ runId }` da sessão em andamento (retomada) |
| `l-<lang>/scn/chars/<charId>` | `CharacterState`: nome e traços gerados para a cultura do idioma, relação (−3..3), memória narrativa (até 40 entradas), encontros |

Definições de missão ficam no código (`src/data/missions/*`), sem texto no idioma-alvo: o conteúdo é gerado no idioma da sessão, então a mesma missão roda nos 25 idiomas sem mudar código.

## Contratos

```ts
MissionDef { id, v, title, pt, genre, minLevel, learnerRole, setting, cast: CastRef[], slots: SlotDef[], vars: VarDef[],
             objectives: ObjectiveDef[], phases: PhaseDef[], endings: EndingDef[], targets: TargetDef[], maxTurns }
ObjectiveDef { id, pt, en, kind: 'elicit'|'convey'|'request'|'decide'|'social', requires?: string[], slot?: string, optional?: boolean }
PhaseDef { id, pt, objectives: string[], exit: { all?: string[]; any?: string[] }, next?: string }
EndingDef { id, pt, when: Cond, outcome: 'success'|'partial'|'fail' }
Proposal (JSON do Claude) { reply, reply_pt?, recast, note, claims: [{ objective, quote }], reveal: string[], vars: Record<string, number>,
                            rapport: -1|0|1, memory: [{ text, importance }], targets_used: [{ target, quote }], hint, end?: boolean }
step(def, run, learnerText, proposal, now) => { run, accepted, rejected: { what, why }[], events }
```

Regras de validação (puro, em `engine.ts`):
1. Objetivo reivindicado precisa existir, pertencer à fase atual ou anterior, ter pré-requisitos cumpridos e citar um trecho que esteja de fato na fala do aluno deste turno (comparação normalizada: NFKC, minúsculas, sem pontuação de qualquer escrita, sem harakat árabes, espaços colapsados; ja/zh/th sem espaços).
2. Slot só é revelado se pertencer à missão e seu `revealAfter` estiver cumprido (ou não houver).
3. Variável só muda se declarada; delta limitado por `maxStep` e faixa `[min,max]`.
4. Relação muda no máximo ±1 por turno, faixa −3..3.
5. Fase avança quando `exit` é satisfeito; final é decidido por `endings` (primeira condição verdadeira) ou por `maxTurns` (final de tempo).
6. Memória narrativa: no máximo 2 entradas por turno, 160 caracteres, importância 1–5; nunca guarda correções.
7. Recusa não quebra a sessão: fica registrada em `run.log` para auditoria e para o debriefing.

## Plano de testes (vitest, `npm run check`)
- `validate.test.ts`: as 6 missões passam no validador; validador pega id duplicado, referência quebrada, ciclo de pré-requisitos, fase inalcançável, fase sem saída para um final (enumeração de caminhos no estilo H5P).
- `engine.test.ts`: estado não muda sem transição válida (claim sem citação, citação inventada, objetivo de fase futura, pré-requisito faltando, slot sem condição, variável não declarada, delta fora da faixa); fase avança; final por condição e por tempo; idempotência (repetir o mesmo turno não duplica evidência); serialização e retomada (JSON ida e volta).
- Normalização e citações em de, ja e ar (com e sem harakat, pontuação 。、؟،).
- `director.test.ts`: escolha determinística de alvos pelas lacunas e pelo uso anterior.
- `memory.test.ts`: recuperação por recência × importância × relevância, limite e despejo.
- Caminho completo simulado de cada missão com propostas sintéticas.

## Adendo do Meta (PR #23, D-34/D-35) incorporado
- **Nota por dimensão em código (D-34):** `grade()` em `engine.ts` devolve tarefa, interação, precisão e construções (0–100) só a partir de evidências aceitas. Testado.
- **Nó com escolhas, feedback imediato e caminho de volta:** o Claude devolve `options` (2–3 falas possíveis, uma melhor); a UI só mostra depois de 2 falas sem avanço (`stalled()`), e a dica só depois da 1ª fala (D-35). "Voltar uma fala" desfaz o último turno (estado imutável) e `retry()` reabre um final ruim na mesma fase com o clima no início e mais 4 falas.
- **Missão de 8 turnos com correção sem resposta pronta e 2 cards de frase:** formato "Curta" no briefing (`maxTurns: 8`, `feedback: 'prompt'`): erro ganha só uma pista (prompt de Lyster e Ranta, 1997), o recast fica escondido até o fim, e o debriefing pede exatamente 2 cards de frase. Padrão para A0–A2.
- **Formato JSON + player no espírito Twine/SugarCube:** missão é dado puro (`src/data/missions/*.ts`), o player é `Missions.tsx`.
- **Prospecção LingoQuest, LingoLooper, Langtopia, AI LingoPlay:** em FINDINGS (LingoQuest e Langtopia sem página com mecânica).

## Critérios de aceitação
- [x] Testes de caminhos: estado nunca muda sem transição válida. Evidência: `src/lib/scenario/scenario.test.ts`, bloco "motor: estado só muda por transição válida" (citação inventada, curta, fase futura, pré-requisito, slot sem condição, variável não declarada, passo e relação limitados, falante ausente, turno repetido, sessão encerrada).
- [x] Retomada: teste "serializa e retoma" + Playwright com Claude simulado: recarregar a página volta à mesma sessão e transcrição em de, ja e ar.
- [x] Uma missão completa em alemão (Protótipo A: consulta) e a mesma em ja e ar sem mudar código: teste "consulta completa em de, ja e ar" chega ao final `excelente` nas três; UI percorrida nas três com capturas.
- [x] Personagem reaparece: `l-<lang>/scn/chars/*` com memória e relação; a abertura e cada turno recebem as 5 lembranças mais relevantes; painel "Quem você já conhece" e aviso no briefing. Testado em UI (o paciente aparece na lista depois da sessão). Não testado com o Claude real dias depois (precisa uso real).
- [x] Debriefing com objetivos (código), nota por dimensão (código), erros gramaticais e pragmáticos (Claude) e "transformar em cards".
- [x] "Conversa com papel" do Falar e escrever usa o motor (Produce embute `Missions` com a missão do tipo: consulta, aeroporto, pitch, congresso), com o modo voz do W11.

## Checklist
- [x] Ler CLAUDE.md, ROADMAP, DECISIONS, FINDINGS e o código (Produce, prompts, state, store, claude, Recast)
- [x] Spec criada e program-state atualizado
- [x] Bases obrigatórias estudadas no código: COSYworld, inkjs, XState, H5P Branching Scenario, Twine (twinejs)
- [x] Referências pedagógicas registradas: Noun Town, Influent; tutores: FreeLingo (código), Tlum, OpenMAIC (código)
- [x] Referências extras: Generative Agents (código), SillyTavern World Info, TBLT (Ellis, Long), LingoLooper, AI LingoPlay
- [x] FINDINGS.md e DECISIONS.md (D-11) atualizados
- [x] Fatia 1: tipos, normalização, validador, engine, memória, diretor + testes (PR #17)
- [x] Fatia 1: 6 missões em dados, validadas
- [x] Fatia 2: prompts (abertura, turno, debriefing), view Missões, retomada, personagens
- [x] Fatia 2: migrar conversa com papel; aba no App
- [x] Adendo do Meta (acima)
- [x] Ciclo de crítica 1 registrado
- [x] Ciclo de crítica 2 registrado
- [x] Teste em de, ja, ar (unitário + UI com Claude simulado)
- [x] Build, PR mergeado, Artifact publicado (fatia 2): PR #47, Artifact v32 com as capacidades da D-37
- [x] Eventos ligados ao log do W01: `scenario/evidence.ts` converte cada evidência em `LearningEvent` `roleplay_turn` (src `missoes`, id estável, `meta.w06`, `meta.promptV`); teste valida com `validateEvent` do W01
- [x] Rascunhos de missão de agentes (W12, `scenario.draft` em `l-<lang>/scn/drafts/*`): revalidados ao carregar, listados em Missões para aprovar ou apagar; aprovados entram na biblioteca do idioma
- [ ] Verificar com o Claude real (sample) uma sessão completa em de, ja e ar e ajustar os prompts (só possível dentro do claude.ai)

## Ciclos de crítica e refino
**Ciclo 1 (crítica contra COSYworld, H5P e o próprio uso da UI em Playwright).**
- Bug: personagem novo não era salvo se a página fechasse menos de 400 ms depois do turno (gravação com atraso reiniciada a cada fala). Achado no teste de UI: o paciente sumia. Correção: `saveChar` grava na hora. [MELHORIA, evidência: teste de UI passou a mostrar o paciente]
- COSYworld premia clique; nosso risco era o oposto: o Claude "dar" objetivo com citação mínima ("ich"). Correção: `longEnough` exige 6 caracteres (3 em escrita densa) ou a fala inteira. [MELHORIA, teste "citação curta demais"]
- H5P valida caminhos de autoria, mas não abuso do jogador: acusar os três suspeitos numa frase passava em `mustMention`. Correção: `exclusiveFrom` (no máximo um candidato citado). [IDEIA ORIGINAL; trade-off: depende de a lista de suspeitos vir separada por vírgula, o prompt pede isso]
- D-34 pede registrar quem interpretou: `promptV` (MISSION_PROMPT_V) gravado em cada sessão.
- UI: "há 20790 dias" para personagem nunca encontrado; plural de "cards"; citações árabes sem `dir="auto"`. Corrigidos.

**Ciclo 2 (crítica contra FreeLingo, Generative Agents, LingoLooper e D-35).**
- FreeLingo deixa a memória sob controle do usuário; a nossa era invisível. Agora o painel mostra o que cada personagem lembra, com "esquecer". [INSPIRADO EM: FreeLingo, https://github.com/ArtCC/freelingo, AGPL-3.0 (só a ideia, nenhum código copiado)]
- Generative Agents faz reflexão periódica (resumos de lembranças). Não fizemos: com teto de 40 lembranças curtas por personagem e 5 no prompt, a reflexão não compensa o custo de uma chamada extra. Rever se as memórias ficarem repetitivas.
- LingoLooper mostra sugestões do que dizer sempre na tela; D-35 proíbe mostrar a resposta antes de tentar. Ficou: dica só após a 1ª fala, frases possíveis só após 2 falas sem avanço.
- Teste de UI da missão curta: formato padrão para A0–A2, pista no lugar do recast durante a sessão, recast completo no debriefing.

## Handoff (D-31)
**Arquivos.** `src/lib/scenario/{types,engine,validate,normalize,director,memory,store,evidence}.ts`, `src/lib/scenario/scenario.test.ts`, `src/data/missions/*`, `src/views/Missions.tsx`; aditivo em `src/lib/prompts.ts` (seção Missões; `rolePrompt` removido), `src/views/Produce.tsx` (conversa → missão), `src/App.tsx` (aba Missões); FINDINGS, DECISIONS (D-11), program-state.
**Testes.** `npm run check` → typecheck ok, 327 testes passando no repo (45 do W06). UI: script Playwright com `window.claude` simulado percorre consulta em de, ja e ar: 3 objetivos aceitos, 2 fatos revelados, retomada após recarregar, debriefing, cards, personagem listado.
**Não feito.** Sessão real com o Claude (só dentro do claude.ai); arte das cenas (W07); conversa por voz contínua além do botão do W11.
**O que a próxima sessão precisa saber.** O Claude só propõe; tudo que muda estado passa por `step()`. Para criar missão nova: copiar um arquivo de `src/data/missions/`, rodar os testes (o validador pega referência quebrada, ciclo, fase inalcançável e falta de final de sucesso). Recusas do motor aparecem no console como `[missão] recusado pelo motor` e ficam em `run.log`.
**5 formas de falhar.**
1. O Claude cita a fala do aluno mas para o objetivo errado (citação real, intenção não cumprida). O código não entende semântica.
2. O Claude revela um fato secreto no texto da resposta sem marcar `reveal`: o mundo vaza, o objetivo de eliciação perde sentido.
3. Ditado com erro de transcrição faz a citação não bater e o objetivo legítimo é recusado.
4. Memória de personagem acumula frases genéricas ("foi gentil") que não acrescentam nada nos reencontros.
5. Dados de missão mudam de versão (`missionV`) e uma sessão antiga retomada aponta para objetivo que não existe mais.
**3 pontos fracos e mitigação.**
1. Semântica dos objetivos depende do Claude → citação obrigatória, recusas registradas, `promptV`; próximo passo: amostrar `run.log` e ajustar o prompt.
2. Vazamento de segredo na fala → o prompt manda desviar; mitigação futura: o código checa se `reply` contém valor de slot não revelado e pede nova fala.
3. Rascunhos de agentes podem ser pedagogicamente fracos mesmo passando no validador → nascem `needsReview` e só entram depois da aprovação do Caio (D-35).
**Próximo passo exato.** Jogar uma missão real no claude.ai em de, ja e ar, ler `run.log` (recusas) e ajustar `missionTurnPrompt` subindo `MISSION_PROMPT_V`. Depois, implementar a checagem de vazamento de slot em `step()` (ponto fraco 2) com teste.

## Estudo das bases (resumo; detalhes em FINDINGS.md)
| Base | O que o código mostra | O que adotamos |
|---|---|---|
| COSYworld (`js/quests/quest_engine.js`, `data/dialogues/*.json`, `js/dialogue/dialogue.js`) | Diálogos são grafos de nós com opções fechadas (`nextNodeId`, `rewardXP`, `friendshipGain`); quests têm `objectives`, `steps`, `unlockConditions` (`prerequisiteQuest`, `discoveredObjects`); amizade por NPC em `npcRelationships` | Objetivos + pré-requisitos + relação por personagem. Rejeitamos opções fechadas e XP por clique (D-03): a fala é aberta |
| inkjs (`Story.ts`, `StoryState.ts`) | Estado inteiro serializável (`state.ToJson/LoadJson`), variáveis observáveis, `BindExternalFunction` para o jogo hospedeiro decidir | Estado da sessão como JSON versionado; o "hospedeiro" (nosso código) é quem decide. Não usamos ink: o texto é gerado, não autorado, e ~150 KB de runtime não pagam |
| XState v6 (`transition.ts`, `fsm.ts`) | `transition(logic, snapshot, event)` puro devolve `[next, effects]`; `isUnhandled` quando nada trata o evento; guardas | Nosso `step` é puro e devolve `{run, accepted, rejected, events}`; recusas explícitas no lugar de `isUnhandled` |
| H5P Branching Scenario (`semantics.json`, `scoring.js`) | Conteúdo com `nextContentId`, telas finais com pontuação, enumeração de todos os caminhos até finais com detecção de laço | Validador enumera caminhos de fase até final e pega fase sem saída; finais com resultado |
| Twine (`src/util/parse-links.ts`) | Links entre passagens extraídos do texto; links quebrados destacados no editor | Validador de referências quebradas antes de rodar |
