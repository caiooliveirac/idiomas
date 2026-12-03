# W06 · Motor de cenários, missões e personagens persistentes

Dono: thread W06 · Branch: `claude/project-thread-13cyzf` · Estado: em andamento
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

## Critérios de aceitação
- [ ] Testes de caminhos: estado nunca muda sem transição válida.
- [ ] Retomada: fechar e reabrir o app continua a sessão na mesma fase, com a mesma transcrição.
- [ ] Uma missão completa em alemão (Protótipo A do GP: consulta médica) e a mesma missão rodando em ja e ar sem mudar código.
- [ ] Personagem reaparece em outra missão/dia lembrando o encontro anterior.
- [ ] Debriefing com objetivos, erros gramaticais e pragmáticos e "transformar em cards".
- [ ] "Conversa com papel" do Falar e escrever usa o motor.

## Checklist
- [x] Ler CLAUDE.md, ROADMAP, DECISIONS, FINDINGS e o código (Produce, prompts, state, store, claude, Recast)
- [x] Spec criada e program-state atualizado
- [x] Bases obrigatórias estudadas no código: COSYworld, inkjs, XState, H5P Branching Scenario, Twine (twinejs)
- [ ] Referências pedagógicas registradas: Noun Town, Influent; tutores: FreeLingo, Tlum, OpenMAIC
- [x] 3–5 referências extras: Generative Agents (memória), FreeLingo memory_service, OpenMAIC DirectorState, SillyTavern World Info
- [ ] FINDINGS.md e DECISIONS.md (D-11 motor próprio vs inkjs/XState) atualizados
- [ ] Fatia 1: tipos, normalização, validador, engine, memória, diretor + testes
- [ ] Fatia 1: 6 missões em dados, validadas
- [ ] Fatia 2: prompts (turno, abertura, debriefing) e view Missões, retomada, personagens
- [ ] Fatia 2: migrar conversa com papel; aba no App
- [ ] Ciclo de crítica 1 registrado
- [ ] Ciclo de crítica 2 registrado
- [ ] Teste em de, ja, ar (unitário + verificação na UI)
- [ ] Build, PR mergeado, Artifact publicado
- [ ] Ligar eventos ao log do W01 (se já mergeado) ou registrar pendência

## Estudo das bases (resumo; detalhes em FINDINGS.md)
| Base | O que o código mostra | O que adotamos |
|---|---|---|
| COSYworld (`js/quests/quest_engine.js`, `data/dialogues/*.json`, `js/dialogue/dialogue.js`) | Diálogos são grafos de nós com opções fechadas (`nextNodeId`, `rewardXP`, `friendshipGain`); quests têm `objectives`, `steps`, `unlockConditions` (`prerequisiteQuest`, `discoveredObjects`); amizade por NPC em `npcRelationships` | Objetivos + pré-requisitos + relação por personagem. Rejeitamos opções fechadas e XP por clique (D-03): a fala é aberta |
| inkjs (`Story.ts`, `StoryState.ts`) | Estado inteiro serializável (`state.ToJson/LoadJson`), variáveis observáveis, `BindExternalFunction` para o jogo hospedeiro decidir | Estado da sessão como JSON versionado; o "hospedeiro" (nosso código) é quem decide. Não usamos ink: o texto é gerado, não autorado, e ~150 KB de runtime não pagam |
| XState v6 (`transition.ts`, `fsm.ts`) | `transition(logic, snapshot, event)` puro devolve `[next, effects]`; `isUnhandled` quando nada trata o evento; guardas | Nosso `step` é puro e devolve `{run, accepted, rejected, events}`; recusas explícitas no lugar de `isUnhandled` |
| H5P Branching Scenario (`semantics.json`, `scoring.js`) | Conteúdo com `nextContentId`, telas finais com pontuação, enumeração de todos os caminhos até finais com detecção de laço | Validador enumera caminhos de fase até final e pega fase sem saída; finais com resultado |
| Twine (`src/util/parse-links.ts`) | Links entre passagens extraídos do texto; links quebrados destacados no editor | Validador de referências quebradas antes de rodar |
