# W08 · Gamificação por competência

Estado: **pesquisa e spec prontas; código espera o W01** (log de eventos + vitest). Branch: `claude/project-thread-v08deq`.

Regra-mãe (D-03): moedas, sequência e mapa motivam; **domínio e desbloqueio de competência só com evidência**. O software é dono do estado; o Claude só narra e gera itens (D-02). Tudo é derivado do log de eventos por idioma (D-04): a campanha pode ser reconstruída do zero e não se perde.

## Escopo

**Entra**
1. Motor puro `src/lib/game/*` que lê `LearningEvent[]` (W01) + cards e devolve `CampaignState` por idioma. Sem React, sem `db`, testável.
2. Economia de moedas no espírito do Retention Royale, corrigida para não ser farmável (ver "Economia").
3. Campanha por idioma com cinco trilhas de habilidade (ouvir, ler, falar, escrever, vocabulário), cada uma com territórios que só se conquistam por evidência.
4. Chefe semanal por idioma: libera ao zerar o atraso de cards; cai só com itens inéditos, sem pista e com reavaliação ≥ 48 h depois.
5. Escudo de plantão: dias marcados antes (plantão) preservam a sequência e trocam a meta por um mínimo. Integra o congelamento que já existe em `state.tsx`.
6. Marcos de horas de input (`input.ts`) viram os territórios da trilha "ouvir".
7. Aba Campanha (`src/views/Campaign.tsx`) e um selo pequeno em Hoje.

**Não entra**
- Rankings sociais, multiplayer, comparação com outras pessoas (Hanus & Fox 2015: placar e medalhas baixaram motivação intrínseca e nota).
- XP ou moeda por volume (minutos, cards vistos, cards novos).
- Punição (perder moedas, chefe que "bate" por dia perdido como no Habitica). Ausência não tira nada; só deixa de render.
- Loja com itens que compram domínio. Moedas compram só escudo extra e enfeites do mapa.
- Cálculo de domínio por item (W09) e agenda (W02). Leio o que eles expuserem.

## Bases estudadas (código lido) e o que tirei de cada uma

| Base | O que o código faz | Uso aqui |
|---|---|---|
| Retention Royale (Whitford et al., Med Sci Educ 2026;36:1509, DOI 10.1007/s40670-026-02721-8) | `Coins = Cards Reviewed × Retention Rate × 10`; moedas compram tropas para conquistar territórios. Paper de 3 páginas, **sem avaliação** (N=0). | Ideia de território conquistado e moeda ligada a retenção. **Falha:** retenção média é farmável com cards fáceis ou revisando antes da hora. Corrigido com surpresa por card (abaixo). |
| askesis-project (`packages/core/src/gamification.ts`) | XP: 4 por Again, 8 por acerto, Hard=Good=Easy ("honest grading"); multiplicador de sequência até ×1,5; 36 troféus recalculados do histórico ("não dá para perder"); missões diárias com semente determinística pela data e meta limitada pela capacidade do dia. | Reuso de ideias: nota honesta (botão não muda moeda), conquistas **derivadas do log**, missões determinísticas por data e limitadas pelo que é possível hoje. Rejeito: XP por volume e multiplicador de sequência. |
| Carden (`chrome-extension/js/overlay.js:391`) | `points += quality*15 + 50`: a nota que o próprio aluno dá multiplica os pontos. | **Anti-padrão** registrado: premiar a autoavaliação incentiva inflar a nota e estraga o FSRS. Teste explícito contra isso. |
| Habitica (`website/server/libs/cron.js:278`) | Chefe causa dano por tarefa diária não feita (`progress.down`); dano no chefe vem de tarefas marcadas. | Ideia de chefe de campanha. Rejeito o dano por ausência (punitivo, risco de burnout) e o dano por autodeclaração. |
| gami.fied | Só achei uma página de produto (peerlist), sem código público. | Não estudável; registrado como sem código. |
| topic:gamified-productivity | Prospecção: quase todos XP por tarefa concluída (volume). | Confirma D-10 (rejeitar volume). |
| Autodeterminação (Ryan & Deci 2000; Deci, Koestner & Ryan 1999, meta-análise de 128 estudos) | Recompensa tangível esperada e contingente à tarefa reduz motivação intrínseca; feedback informativo de competência não. | Moeda é **feedback de competência** (quanto você lembrou do que estava difícil), não pagamento por fazer. Autonomia: o aluno escolhe a trilha; nada é obrigatório para o chefe. |
| Sailer & Homner 2020 (Educ Psychol Rev, meta-análise) | Gamificação tem efeito pequeno a médio em resultado cognitivo (g≈0,49), motivacional (g≈0,36) e comportamental (g≈0,25); efeito mais estável quando há ficção/narrativa e competição-com-colaboração. | Narrativa (mapa e chefe) vale; competição social fica fora (só 1 pessoa). |

## Economia (fatia 1)

Para cada evento `review` com nota, o motor reconstrói o estado FSRS do card até aquele momento e calcula a retrievabilidade prevista `R` no instante da revisão.

- Acerto (nota ≥ 2) num card em revisão: `moedas = round(100 × (1 − R)) × f`, onde `f` é o fator de modalidade (reconhecimento 1, escuta 1,25, produção escrita/oral 1,5) e vale 0,5 se houve pista (`hints > 0`).
- Hard, Good e Easy pagam igual (nota honesta).
- Erro (nota 1): 0. Nunca negativo.
- Card novo ou em aprendizagem (passos de minutos): 0. Aprender não é ainda evidência de retenção.
- Revisão adiantada (`R > retenção-alvo + 0,03`): 0.
- Teto `R` mínimo 0,5 no cálculo (atraso não rende mais do que isso por revisão).

Por que não dá para farmar: o valor esperado por revisão no prazo (R=0,9) é 0,9 × 10 = 9; um card fácil revisado cedo (R=0,98) rende 0; atrasar para R=0,7 dá 0,7 × 30 = 21 por revisão, mas o intervalo fica ~4,4× maior, então rende menos moeda por dia de calendário e ainda perde memória. Os testes verificam essas três contas.

Outras fontes de moeda (fatia 2, só com evidência medida): pergunta de compreensão certa em leitura/escuta (`read_done`/`listen` com `result` ≥ 0,8), ditado com acerto ≥ 90 %, recast sem erro numa produção nova. Volume (minutos, palavras lidas) não paga moeda; minutos continuam alimentando só os marcos de input, que medem exposição e assim são apresentados.

## Campanha

Cinco trilhas por idioma. Cada território tem um critério de evidência; conquistado uma vez, fica no histórico (derivado do log), mas pode ficar **"precisa de patrulha"** se a evidência envelheceu (ex.: vocabulário maduro caiu abaixo do limiar).

| Trilha | Evidência que conquista território |
|---|---|
| Vocabulário | cards maduros (S ≥ 21 d) com última revisão certa: 50, 150, 300, 600, 1000, 2000, 4000 |
| Ouvir | marcos de horas de `input.ts` (exposição, rotulado como tal) **e** compreensão: média ≥ 0,8 em 5 escutas avaliadas no nível |
| Ler | textos com cobertura ≥ 95 % e perguntas certas ≥ 0,8; degraus por nível CEFR |
| Falar | turnos de fala/ditado com acerto ≥ 0,85, e queda da taxa de erro no recast em 4 semanas |
| Escrever | produções com taxa de erro por 100 palavras abaixo do limiar do nível, em textos inéditos |

Limiares exatos ficam em `src/lib/game/tracks.ts` com teste por trilha. Quando o W09 expuser domínio por habilidade, a trilha troca o critério local pelo dele.

## Chefe semanal (fatia 2)

Máquina de estados por idioma e semana ISO (`l-<lang>/game/boss/<yyyy-Www>`):

```
locked ─(atraso de cards = 0)→ ready ─(fase 1 feita)→ wounded ─(≥48 h, fase 2)→ defeated
   ready/wounded ─(fim da semana)→ escaped   (sem penalidade; só não rende o troféu)
```

- Itens: lemas aprendidos ou revistos na semana, em **frases inéditas** geradas pelo `sample` (nunca a frase do card). O código sorteia os lemas e valida o JSON; o Claude só escreve as frases.
- Fase 1: 12 itens, sem pista, produção ou compreensão; passa com ≥ 80 %.
- Fase 2 (reavaliação ≥ 48 h depois): 8 itens **diferentes**, mesmos lemas; passa com ≥ 70 %.
- Item com pista conta como erro para o chefe. O chefe não altera cards nem domínio; grava eventos `boss_item` (pede ao W01 o kind, ou usa `review` com `src: 'boss'`).

## Escudo de plantão (fatia 3)

- `app.global.freeze.shield: string[]` (dias `yyyy-mm-dd` marcados com antecedência). Dia de escudo conta para a sequência como o congelamento e baixa a meta do dia para "mínimo de plantão" (cards vencidos ou 5 min de escuta).
- Escudo não custa congelamento; limite de 12 dias por mês para não virar férias disfarçadas. Comprar escudo extra com moedas é permitido (é motivação, não domínio).
- Combinar com o W02 (I-05): o W02 usa os mesmos dias para reduzir a carga da agenda.

## Dados e caminhos

- Lê: `l-<lang>/events/...` (W01), `l-<lang>/cards/*`, `l-<lang>/days/*`, `global.freeze`.
- Escreve só: `l-<lang>/game/boss/<semana>` (itens gerados e respostas), `l-<lang>/game/wallet` (gastos: escudos/enfeites comprados; o saldo é derivado = ganho do log − gastos), `global.freeze.shield`.
- Nada de estado de campanha gravado: é derivado (D-04).

## Contratos

```ts
// src/lib/game/economy.ts
coinsFor(ev: LearningEvent, before: CardSnapshot | null, target: number): number
replayCoins(events: LearningEvent[], target: number): { total: number; byDay: Record<string, number> }
// src/lib/game/tracks.ts
tracks(ctx: GameCtx): Track[]        // Track {id, label, nodes: {id, label, need, have, state: 'locked'|'won'|'patrol'}[]}
// src/lib/game/boss.ts
bossState(week: string, ctx: GameCtx, rec?: BossRec): BossView
bossNext(rec: BossRec, action: BossAction, now: number): BossRec   // transição validada, lança se inválida
// src/lib/game/shield.ts
isShield(day: string, g: Global): boolean; shieldsLeft(month: string, g: Global): number
// src/lib/game/index.ts
campaign(lang: string, ctx: GameCtx): CampaignState
```

## Plano de testes (vitest)

- Economia: card fácil revisado cedo rende 0; Hard/Good/Easy rendem igual; erro rende 0 e nunca negativo; card novo rende 0; pista corta pela metade; esperado por dia com retenção 0,9 > com 0,7 (atrasar não compensa); 200 revisões de cards fáceis rendem menos que 20 revisões no prazo de cards difíceis.
- Carden anti-padrão: trocar todas as notas 3 por 4 não muda o total.
- Chefe: não sai de `locked` com atraso > 0; fase 2 antes de 48 h é rejeitada; itens da fase 2 ≠ fase 1; item com pista conta como erro; `escaped` no fim da semana sem penalidade; transição inválida lança.
- Trilhas: conquista com o limiar exato; "patrulha" quando maduros caem; nenhum território da trilha muda só com minutos.
- Escudo: dia de escudo mantém a sequência; teto mensal.
- Idiomas: rodar a campanha com eventos de `de`, `ja`, `ar` (lemas em latim, kana/kanji, árabe) sem misturar caminhos.

## Critérios de aceitação

1. Nenhuma moeda vem de volume puro (teste).
2. Nenhum território, chefe ou rótulo de nível declara domínio só por esforço (teste + revisão da UI).
3. Chefe exige itens inéditos, sem pista e reavaliação posterior (teste).
4. Campanha reconstruída do log dá o mesmo resultado em duas execuções (teste de determinismo).
5. Escudo de plantão funciona com o congelamento atual (teste + manual).
6. UI em português; itens do chefe no idioma-alvo com glosa PT até A2; verificado em de, ja, ar.
7. `npm run check` e `npm run build` passam; PR mergeado; Artifact publicado.

## Checklist

- [x] Ler CLAUDE.md, ROADMAP, DECISIONS, FINDINGS e código (`input.ts`, `state.tsx`, `fsrs.ts`, Hoje, Progresso)
- [x] Estudar bases obrigatórias no código: Retention Royale (paper; código do add-on não acessível), askesis, Carden, gami.fied (sem código), topic gamified-productivity, autodeterminação
- [x] 3–5 extras: Habitica (cron.js), Sailer & Homner 2020, Deci/Koestner/Ryan 1999, Hanus & Fox 2015
- [x] Registrar em FINDINGS.md
- [x] Spec e program-state.json
- [ ] Esperar W01 mergear (eventos + vitest)
- [ ] Fatia 1: `economy.ts` + testes + saldo de moedas no selo de Hoje
- [ ] Fatia 2: `tracks.ts` + `boss.ts` + testes + aba Campanha
- [ ] Fatia 3: `shield.ts` + integração com congelamento + marcos de input na trilha ouvir
- [ ] Ciclo de crítica 1 (contra Retention Royale, askesis, Carden, SDT) registrado abaixo
- [ ] Ciclo de crítica 2 registrado abaixo
- [ ] Teste em de, ja, ar
- [ ] Publicar Artifact e fechar

## Ciclos de crítica

_(preencher)_

## Pendências e próxima ação

- Pendência: o W01 ainda não mergeou. O motor depende do tipo `LearningEvent` e do vitest.
- Pendência: pedir ao W01 que o evento `review` leve `card_id`, `grade`, `hints` e o estado FSRS anterior (ou que o replay seja possível), e um `src` livre para `boss`.
- **Próxima ação:** quando `src/lib/events.ts` estiver em `main`, criar `src/lib/game/economy.ts` com `coinsFor` e os testes da seção Economia.
