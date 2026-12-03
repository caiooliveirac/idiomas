# W08 · Gamificação por competência

Estado: **concluído** (fatias 1–4; a fatia 4 aprofunda a campanha, ver abaixo). Todos os itens do ROADMAP W08 e do adendo Meta feitos; nada rejeitado além do registrado em "Não entra". Branch: `claude/project-thread-v08deq`.

Regra-mãe (D-03): XP, constância semanal e mapa motivam; **domínio e desbloqueio de competência só com evidência**. O software é dono do estado; o Claude só narra e gera itens (D-02). Tudo é derivado do log de eventos por idioma (D-04): a campanha pode ser reconstruída do zero e não se perde.

## Escopo

**Entra**
1. Motor puro `src/lib/game/*` que lê `LearningEvent[]` (W01) + cards e devolve `CampaignState` por idioma. Sem React, sem `db`, testável.
2. Economia de XP de maestria (uma moeda só) no espírito do Retention Royale, corrigida para não ser farmável (ver "Economia").
3. Campanha por idioma com cinco trilhas de habilidade (ouvir, ler, falar, escrever, vocabulário), cada uma com territórios que só se conquistam por evidência.
4. Chefe semanal por idioma: libera ao zerar o atraso de cards; cai só com itens inéditos, sem pista e com reavaliação ≥ 48 h depois.
5. Escudo de plantão: dias marcados antes (plantão) preservam a sequência e trocam a meta por um mínimo. Integra o congelamento que já existe em `state.tsx`.
6. Marcos de horas de input (`input.ts`) viram os territórios da trilha "ouvir".
7. Aba Campanha (`src/views/Campaign.tsx`) e um selo pequeno em Hoje.
8. Constância semanal no lugar da sequência diária (adendo Meta): "sessões na semana" 0–7, com 1 congelamento semanal automático. Quebrar a semana não apaga nada e não mostra mensagem punitiva (D-35).
9. Galáxia de tópicos dominados: grafo SVG por idioma em que cada estrela é um tópico (domínio dos cards, tema do texto, lema-família) e só acende com evidência (cards maduros / domínio do W09).

**Não entra**
- Rankings sociais, multiplayer, comparação com outras pessoas (Hanus & Fox 2015: placar e medalhas baixaram motivação intrínseca e nota).
- XP ou moeda por volume (minutos, cards vistos, cards novos).
- Punição (perder moedas, chefe que "bate" por dia perdido como no Habitica). Ausência não tira nada; só deixa de render.
- Loja, baús aleatórios e qualquer coisa que se compre com XP (D-35; Boot.dev e Duolingo como contraexemplo).
- Cálculo de domínio por item (W09) e agenda (W02). Leio o que eles expuserem.

## Bases estudadas (código lido) e o que tirei de cada uma

| Base | O que o código faz | Uso aqui |
|---|---|---|
| Retention Royale (Whitford et al., Med Sci Educ 2026;36:1509, DOI 10.1007/s40670-026-02721-8) | `Coins = Cards Reviewed × Retention Rate × 10`; moedas compram tropas para conquistar territórios. Paper de 3 páginas, **sem avaliação** (N=0). | Ideia de território conquistado e moeda ligada a retenção. **Falha:** retenção média é farmável com cards fáceis ou revisando antes da hora. Corrigido com peso por incerteza do card (abaixo). |
| askesis-project (`packages/core/src/gamification.ts`) | XP: 4 por Again, 8 por acerto, Hard=Good=Easy ("honest grading"); multiplicador de sequência até ×1,5; 36 troféus recalculados do histórico ("não dá para perder"); missões diárias com semente determinística pela data e meta limitada pela capacidade do dia. | Reuso de ideias: nota honesta (botão não muda moeda), conquistas **derivadas do log**, missões determinísticas por data e limitadas pelo que é possível hoje. Rejeito: XP por volume e multiplicador de sequência. |
| Carden (`chrome-extension/js/overlay.js:391`) | `points += quality*15 + 50`: a nota que o próprio aluno dá multiplica os pontos. | **Anti-padrão** registrado: premiar a autoavaliação incentiva inflar a nota e estraga o FSRS. Teste explícito contra isso. |
| Habitica (`website/server/libs/cron.js:278`) | Chefe causa dano por tarefa diária não feita (`progress.down`); dano no chefe vem de tarefas marcadas. | Ideia de chefe de campanha. Rejeito o dano por ausência (punitivo, risco de burnout) e o dano por autodeclaração. |
| gami.fied | Só achei uma página de produto (peerlist), sem código público. | Não estudável; registrado como sem código. |
| topic:gamified-productivity | Prospecção: quase todos XP por tarefa concluída (volume). | Confirma D-10 (rejeitar volume). |
| Autodeterminação (Ryan & Deci 2000; Deci, Koestner & Ryan 1999, meta-análise de 128 estudos) | Recompensa tangível esperada e contingente à tarefa reduz motivação intrínseca; feedback informativo de competência não. | Moeda é **feedback de competência** (quanto você lembrou do que estava difícil), não pagamento por fazer. Autonomia: o aluno escolhe a trilha; nada é obrigatório para o chefe. |
| Boot.dev "The Game" (extra Meta) | Lição perde 50 % do XP se pedir ajuda ao tutor e 100 % se ver a solução; sequência de 7 dias com Frozen Flames; conquistas ficam mesmo se a sequência cai. Tem leaderboard de XP diário. | Regra 10/3/0 e sequência semanal. Rejeito leaderboard e baús aleatórios (loot box). |
| Word Atlas (extra Meta) | Mapa WebGL2 de vocabulário por tópico + FSRS (ts-fsrs). | Galáxia em SVG por evidência. |
| Duolingo como contraexemplo (Mogavi et al., L@S 2022, 357 posts + 30.618 comentários + 15 entrevistas) | Farm de XP repetindo lições fáceis, trapaça em ligas, sequência mantida com lição mínima, "binge" sem retenção; abandono após perder sequência de 110 dias. | Cada mau uso vira teste: lição fácil repetida rende 0; nada de ligas; perder a semana não apaga nada. |
| Sailer & Homner 2020 (Educ Psychol Rev, meta-análise) | Gamificação tem efeito pequeno a médio em resultado cognitivo (g≈0,49), motivacional (g≈0,36) e comportamental (g≈0,25); efeito mais estável quando há ficção/narrativa e competição-com-colaboração. | Narrativa (mapa e chefe) vale; competição social fica fora (só 1 pessoa). |

## Economia (fatia 1)

Uma moeda só: **XP de maestria**. Junta a regra do Meta (XP só pela 1ª tentativa: 10 / 3 após dica / 0 no erro) com a correção do Retention Royale (pagar pela dificuldade real, não pela média). [MELHORIA sobre Retention Royale; INSPIRADO EM: adendo Meta, Boot.dev]

`xp = base × peso`

- `base` vem **só da 1ª tentativa** do item naquela sessão: 10 se acertou sem pista, 3 se acertou depois de dica, 0 se errou. Tentativas seguintes do mesmo item na sessão: 0. Hard, Good e Easy têm a mesma base (nota honesta, como no askesis); a nota do aluno nunca multiplica XP (anti-padrão do Carden).
- `peso` mede o quanto o acerto era incerto:
  - card em revisão: `peso = clamp((1 − R) / (1 − alvo), 0, 3)`, com `R` = retrievabilidade prevista pelo FSRS no instante (replay do log) e `alvo` = retenção desejada (0,90, D-33). No prazo, peso ≈ 1 → 10 XP. Card fácil adiantado (R=0,98) → 2 XP. Revisão com `R > alvo + 0,03` → 0.
  - card novo ou em passos de minutos: peso 0. Aprender ainda não é evidência de retenção.
  - item inédito (pergunta de compreensão, frase nova do chefe, produção avaliada, ditado): peso 1, multiplicado pelo fator de modalidade (reconhecimento 1, escuta 1,25, produção 1,5).
- Nunca negativo. Minutos, cards vistos, abrir o app: 0 (D-35).

Por que não dá para farmar: no prazo (R=0,9) o valor esperado é 0,9 × 10 = 9 por revisão; card fácil revisado cedo rende 0–2; atrasar para R=0,7 dá peso 3 → 0,7 × 30 = 21 por revisão, mas o intervalo fica ~4,4× maior (FSRS: t ∝ R⁻² − 1), então rende menos XP por dia de calendário e ainda perde memória. Os testes verificam essas contas.

Outras fontes de XP (fatia 2, só com evidência medida, 1ª tentativa): pergunta de compreensão certa em leitura/escuta (`read_done`/`listen` com `result` ≥ 0,8), ditado com acerto ≥ 90 %, recast sem erro numa produção nova. Volume (minutos, palavras lidas) não paga XP; minutos continuam alimentando só os marcos de input, que medem exposição e assim são apresentados.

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

## Constância semanal (fatia 3) [INSPIRADO EM: Boot.dev "The Game", streak de 7 dias e Frozen Flames, https://blog.boot.dev/wiki/the-game, proprietário (só ideia)]

Avaliação pedida pelo Meta. Decisão do W08: **adotar** "sessões na semana" como métrica principal de constância e manter a sequência diária só como número secundário em Progresso.

- Semana ISO, 0–7 dias com estudo real (o mesmo critério de `activeDay` de `state.tsx`).
- Meta semanal adaptativa (padrão 5), no mesmo espírito do `goalCheck` de `input.ts`: sobe se cumprida 4 semanas seguidas, desce se falhar 3.
- 1 congelamento semanal automático (cobre um dia; não acumula). Os congelamentos atuais (`global.freeze.have`) continuam valendo.
- Dia de escudo de plantão conta como dia ativo.
- Trade-off: para um médico com plantões, a semana absorve a irregularidade sem ansiedade de perder a sequência (Mogavi et al. 2022: usuários largam a conta ao perder a sequência; trapaça para mantê-la). Perde-se o empurrão diário; mitigação: o lembrete do dia continua em Hoje, sem número de sequência em destaque.

## Galáxia de tópicos [INSPIRADO EM: Word Atlas, https://github.com/designfuchen/word-atlas, MIT código / CC BY 4.0 conteúdo (confirmar no repo)] [IDEIA ORIGINAL: estrela só acende com evidência]

Word Atlas mostra um mapa de vocabulário por tópico (WebGL2). Aqui: SVG simples (sem dependência, D-01), estrelas agrupadas em constelações por domínio. Estrela = tópico; brilho = fração de itens maduros; apagada se a evidência envelheceu ("precisa de patrulha"). Nenhuma estrela acende por minutos ou cards vistos. Trade-off: menos bonito que WebGL, mas pesa ~0 no HTML único.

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

## Escudo de plantão (fatia 3) [MELHORIA: integrado à agenda do W02 em vez de lista própria]

Implementado: o escudo é um bloqueio `light` de um dia em `global.agenda.blocked` (nota "plantão"), gravado por `setAgenda` do W02, que replaneja as revisões. `shieldDays()` = dias desses bloqueios (+ a lista antiga `freeze.shield`, só leitura). No dia de escudo o Hoje passa ao diretor `minutes = min(minutos, 10)`. Texto original abaixo, mantido como histórico.


- `app.global.freeze.shield: string[]` (dias `yyyy-mm-dd` marcados com antecedência). Dia de escudo conta para a sequência como o congelamento e baixa a meta do dia para "mínimo de plantão" (cards vencidos ou 5 min de escuta).
- Escudo não custa congelamento; limite de 12 dias por mês para não virar férias disfarçadas. XP não compra nada: não há loja (evita recompensa tangível contingente, Deci et al. 1999).
- Combinar com o W02 (I-05): o W02 usa os mesmos dias para reduzir a carga da agenda.

## Dados e caminhos

- Lê: `l-<lang>/events/...` (W01), `l-<lang>/cards/*`, `l-<lang>/days/*`, `global.freeze`.
- Escreve só: `l-<lang>/game/boss-<segunda-feira>` (itens gerados e respostas), `l-<lang>/game/best` (melhor marca de maduros, para "patrulha"), `global.freeze.shield`. O caminho do chefe usa hífen porque o db exige número par de segmentos.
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
- XP 1ª tentativa: 10 / 3 com dica / 0 no erro; 2ª tentativa do mesmo item na sessão = 0; repetir 50 vezes uma revisão fácil = 0.
- Semana: 0–7, congelamento semanal cobre 1 dia e não acumula; semana falhada não altera XP, territórios nem galáxia.
- Galáxia: estrela não acende só com minutos; apaga quando os maduros caem.
- Idiomas: rodar a campanha com eventos de `de`, `ja`, `ar` (lemas em latim, kana/kanji, árabe) sem misturar caminhos.

## Critérios de aceitação

1. Nenhum XP vem de volume puro (teste).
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
- [x] Adendo Meta lido (D-30..D-36) e incorporado: XP 10/3/0, semana 0–7, galáxia, Handoff, marcações
- [x] Bases extras do Meta: Boot.dev, Word Atlas, Duolingo (Mogavi et al. 2022)
- [x] Esperar W01 mergear (#24) (eventos + vitest)
- [x] Fatia 1: `economy.ts` + `week.ts` + 27 testes + aba Campanha + selo semanal em Hoje
- [x] Fatia 2: `tracks.ts` + `boss.ts` + galáxia + 19 testes + chefe/territórios/galáxia na aba Campanha
- [x] Fatia 3: escudo = bloqueio leve da agenda do W02 (uma lista só; a agenda alivia os cards), plano do diretor cai para 10 min no dia de plantão, escudo conta na semana e na sequência; marcos de input viraram os territórios de Ouvir (fatia 2)
- [x] Ciclo de crítica 1 (contra Retention Royale, askesis, Carden, SDT) registrado abaixo
- [x] Ciclo de crítica 2 registrado abaixo
- [x] Teste em de, ja, ar (testes de economia, chefe e trilhas rodam com lemas/itens nos três; IME do japonês tratado no chefe)
- [x] Publicar Artifact e fechar (v25 pela própria thread; v38 e seguintes pela thread publicadora, regra do coordenador)

## Fatia 4 · Aprofundamento (2026-12-03, branch `claude/project-thread-tuqixq`, D-62)

Pedido do Caio: tocar o que ficou adiado ou raso na gamificação (RPG, quests, território, bosses, conquistas), sem ferir D-03/D-35.

- [x] **Conquistas por maestria** (`game/trophies.ts`, 18): lembrar de primeira após 30/90/180 dias, palavra resgatada, sanguessuga domada, retenção real ≥ alvo em 30 dias com 100 revisões vencidas, constelação acesa (tópico com ≥ 10 cards todos firmes), ouvido medido, todas as perguntas, texto real ≥ 97 %, missão pela voz, pronúncia ≥ 95 % por reconhecimento, ditado limpo, texto de ≥ 50 palavras sem correção, 1 e 4 chefes, chefe sem erro, bandeira em todas as trilhas. [INSPIRADO EM: askesis, troféus derivados do histórico] Data da 1ª vez gravada em `l-<lang>/game/trophies`; não se perde quando a evidência envelhece. Teste: 900 eventos de volume não dão nenhuma conquista.
- [x] **Missões do dia** (`game/quests.ts`): candidatas saem do estado (patrulha, atraso com chefe trancado, chefe jogável, palavras que caíram na semana, escuta que falta para Ouvir, fronteira mais próxima de Ler/Falar/Escrever); prioridades 0–1 entram primeiro, o resto por sorteio com semente (idioma, dia); teto 3, ou 1 em plantão. Seleção gravada em `l-<lang>/game/quests-<dia>` para não mudar ao longo do dia. Só se cumprem com evidência do próprio dia; **não pagam XP** (D-35). Selo "missões do dia" no Hoje.
- [x] **Ficha de personagem** (`game/hero.ts`): cinco atributos (Memória, Ouvido, Leitura, Voz, Pena) = fração de territórios conquistados por trilha; posto (Recruta → Lenda) pelo total de territórios; classe pelo atributo mais forte; patrulha não conta. [MELHORIA sobre Moodle Level Up XP: nível por evidência, não por pontos]
- [x] **Mapa de territórios** em colmeia SVG (`hexMap`), uma linha por trilha, fronteira marcada ⚔, patrulha ↺; toque mostra o que falta. Substitui as fileiras de chips. [INSPIRADO EM: Retention Royale, territórios num mapa; nada se compra]
- [x] **Chefe das sanguessugas** (`game/leech.ts`): permanente, lista as palavras que viraram sanguessuga; cada uma cai com acerto de 1ª tentativa ≥ 7 dias depois do último erro; suspensa fica aberta até ser reativada em Cards. Sem prazo e sem dano.
- [x] Testes: `game/depth.test.ts` (24), inclusive de/ja/ar no chefe das sanguessugas e determinismo das missões.
- [x] Ciclo de crítica 3 (abaixo).

**Ciclo de crítica 3.** (1) Missão que paga bônus seria "pontos por completar tarefa" (D-35): tirei qualquer recompensa; a missão só aponta para onde a evidência vale mais hoje. (2) A missão "zere o atraso" sumia ao ser cumprida, porque a lista era recalculada do estado: agora a seleção do dia é gravada. (3) "Palavra resgatada" contava erro durante a aprendizagem (card novo): agora só erro em Review. (4) O sorteio favorecia as menos urgentes (peso invertido): corrigido e testado pelo determinismo. (5) Nível por XP foi considerado e rejeitado de novo (I-114): o posto usa territórios.

**Handoff da fatia 4.** Arquivos: `src/lib/game/{trophies,quests,hero,leech}.ts`, `depth.test.ts`, `src/views/CampaignDepth.tsx`; aditivos em `Campaign.tsx` (seções novas) e `Today.tsx` (selo). Formas de falhar: (a) `db.list('l-<lang>/game')` sem permissão de listar → conquistas de chefe ficam em 0 (mitigação: só afeta 3 conquistas); (b) muitas conquistas na tela viram ruído → agrupadas por trilha, apagadas até conquistar; (c) missão de fala aponta para Missões, mas o shadowing do Treinar sem `asr` não cumpre (pendência W11 já registrada); (d) limiares (30/90/180 d, 100 revisões) são chute inicial → recalibrar com o W13; (e) o mapa fica pequeno em 390 px → rola na horizontal. Não testado ao vivo com dados reais.

## Fatia 5 · RPG do mentor-residencia (2026-12-03, branch `claude/project-thread-dd4djl`, D-81)

Pedido do Caio: trazer os elementos do RPG clínico do repo `mentor-residencia` dele. [INSPIRADO EM: mentor-residencia, `src/lib/rpg.ts` e `src/app/missoes/page.tsx`, código do próprio Caio] Mapeamento do que ele tem e o idiomas não tinha: build, equipamento por slot com tiers, skills passivas, MVP semanal com HP e log de dano, cartas colecionáveis com raridade, combos de sinergia semanais com XP, gear visível no avatar com customização, liga simulada, Base/Job Lv.

- [x] **Fera da semana** (`beast`): HP = média de XP das 4 semanas fechadas (piso 60), −12 % por dia de plantão (até −45 %); dano por trilha = XP de maestria da semana × (1 + fraqueza 0,5 + foco 0,35 + equipamento 0,1/0,2); combo fechado tira 10 % do HP. Linha "à frente/atrás do seu ritmo" pelo dia da semana.
- [x] **Fraqueza rotativa**: 5 feras, uma por trilha; a da semana sai de (nº da semana + semente do idioma) mod 5.
- [x] **Foco da semana** (`pickFocus`): uma trilha, travada até domingo; sugestão = ponto fraco da ficha ou fraqueza da fera.
- [x] **Combos** (`combos`): tríade de trilhas, ciclo do erro (`recoveredIn`: mesmo item errado antes e acertado de primeira sem pista em outro dia), ouvido→boca, memória longa (5 revisões vencidas com ≥ 21 dias), chefe semanal. Sem XP.
- [x] **Equipamento** (`gearOf`): um item por trilha, grau 2 com 1/3 dos territórios e 3 com 2/3; patrulha enferruja (sem bônus).
- [x] **Bestiário** (`recordKill`): a fera derrubada é gravada uma vez com a data e nunca apaga.
- [x] Rejeitados com motivo: Base Lv por XP e Job Lv (I-114), liga com rivais fictícios (D-35), skills passivas (absorvidas pelo equipamento). Postergados: avatar (I-154) e calibração por confiança (I-155).
- [x] Testes: `game/rpg.test.ts` (13), inclusive "500 eventos de volume não tiram HP nem fecham combo".

**Ciclo de crítica 4.** (1) No mentor, combo fechado soma XP; aqui isso seria pagar por completar tarefa (D-35, D-62): combo só tira HP. (2) A liga do mentor compara com médicos inventados cujo XP é o seu ritmo disfarçado; trocar por "você nas últimas 4 semanas" mantém o efeito de alvo calibrado sem enganar. (3) HP fixo (como os 260 do mentor) ou cai sempre ou nunca: HP pelo próprio ritmo resolve, e o piso evita fera de 0 HP para quem começa. (4) Escolher o foco no domingo, depois de ver onde já houve XP, viraria otimização do número: o foco trava ao ser escolhido, e a sugestão é o ponto fraco. (5) O ciclo do erro contaria o passo de reaprendizagem da mesma sessão: exige outro dia.

## Fatia 6 · Cidade 2.5D, NPCs e níveis (2026-12-03, branch `claude/project-thread-dd4djl`, D-84)

Pedido do Caio: trazer a jogabilidade da versão nova do mentor-residencia (mapa 3D, bonecos NPC 2D com desafios) e repensar stats, skills, Base Lv e Skill/Job Lv. [INSPIRADO EM: mentor-residencia, `HospitalHub.tsx` e `SkillTree.tsx` em fb5c43e]

- [x] **Cidade do idioma** (`views/CityMap.tsx`): canvas isométrico 12×8 com zoom pela largura, rotação Q/E, clique para andar (tocar num prédio leva à porta), setas/WASD e controle na tela, colisão com prédios, ordenação por profundidade, cores do caderno do idioma, balão de fala, Enter entra. Lista acessível de prédios e desafios logo abaixo. O laço para quando o mapa sai da tela.
- [x] **Prédios** (`game/city.ts` `stations`): Arquivo (cards vencidos), Biblioteca, Rádio, Praça, Ginásio, Arena (HP da fera).
- [x] **NPCs com desafio** (`npcs`): um por missão do dia, o mestre de combos, a domadora de sanguessugas e o guarda da arena; cumprimento em cada um dos 25 idiomas; desafio cumprido mostra ✓. Nenhum paga nada.
- [x] **Stats 1–99** (`levels.ts` `stats`): 1 + (XP da trilha / passo)^0,8; Retenção por erros recuperados (3) e lembranças ≥ 21 d (1). Cumulativos.
- [x] **Base Lv**: XP de maestria total, `50·(L−1)^1,6` até o 99.
- [x] **Skills e Job Lv**: 15 skills com pré-requisito (stat, territórios, contagem de acertos do tipo); nível pela mesma evidência; Job Lv = 1 + soma. Bônus na fera só para a classe em foco.
- [x] **Boneco**: fone/livro/pena/microfone no grau 2 da trilha, aura por Base Lv 10/30/60.
- [x] Testes: `game/levels.test.ts` (11), inclusive "800 leituras sem nota e 50 falas autoavaliadas deixam tudo no nível 1" e "revisão adiantada não sobe Memória".

**Ciclo de crítica 5.** (1) Base Lv era a peça mais perigosa (I-114). Ficou só sobre o XP de maestria, que já zera adiantada, repetição e autoavaliação; o teste de volume prova. (2) No mentor os NPCs eram rivais com XP inventado; aqui viraram moradores que apontam para o que vale mais hoje, sem tabela de classificação. (3) Stats lineares subiriam rápido demais na Memória (cards pagam muito): curva 0,8 e passo 100 na Memória, 40 nas outras. (4) Skill que começa grátis (no mentor a skill da build vinha no nível 5) virou "nenhuma grátis": todas pedem evidência. (5) O canvas roda a 60 fps: pausa fora da tela, e as teclas só valem com o mapa visível, para não roubar as setas do resto da página.

## Ciclos de crítica

**Ciclo 1 (fatia 1, 2026-12-03).** Critiquei o código contra as bases:
- Retention Royale: o farm por cards fáceis existia na fórmula original; aqui o teste "200 revisões fáceis < 20 no prazo" passa com 0 XP para as fáceis. Atrasar de propósito também não compensa (teste de XP por dia de calendário).
- Carden: trocar todas as notas 3 por 4 não muda o total (teste).
- askesis: XP é derivado do log, então não se perde; mas o askesis paga erro (4 XP) para premiar presença. Mantive 0 no erro (D-35, Meta) e deixei a presença na constância semanal, que é separada do XP.
- SDT/Deci 1999: tirei a loja que a spec original previa (moedas comprando escudo). Escudo é de graça e limitado por mês; XP não compra nada.
- Mogavi 2022 (Duolingo): a sequência diária saiu do destaque em Hoje; no lugar, "dias na semana" com congelamento semanal automático.
- **Refinos feitos neste ciclo:** (1) o congelamento semanal não vale para a semana corrente, senão ela aparecia "cumprida" antes de acabar; (2) "entendi" do ciclo do Treinar (`listen` com `cycle`) e fala autoavaliada (`self` sem `asr`) pagam 0; (3) produção parcial só paga com ≥ 20 palavras e ≤ 2 erros por 100, para não premiar frase curta e segura; (4) a UI dizia que o escudo reduzia a meta do dia, o que ainda não é verdade; o texto foi corrigido e a redução virou item da fatia 3.
- Limite encontrado: o shadowing do ciclo do Treinar não grava `asr` no evento (só `score`), então fala honesta comparada por voz no ciclo paga 0. É arquivo do W11; registrado em Pendências.

**Ciclo 2 (fatia 2, 2026-12-03).**
- Habitica: o chefe de lá bate por ausência. Aqui a semana que acaba vira "fugiu" sem tirar nada (teste `semana encerrada vira fuga sem punição`).
- GP/I-51 (chefe só cai com evidência): checados em código os três critérios. Frase de card é recusada (comparação normalizada), fase 2 com frase da fase 1 é recusada, reavaliação antes de 48 h lança, pista conta como erro (testes).
- D-34 (LLM não dá nota): o Claude só escreve frases; `checkItems` filtra lema fora da semana, frase sem lacuna e frase repetida; `isRight` corrige. Se o Claude manda lixo, o app pede de novo uma vez e desiste com aviso, sem mudar estado.
- Word Atlas: a galáxia ficou em SVG sem dependência; estrela por domínio com brilho = fração madura (teste "nada acende sem maduros").
- Mogavi 2022: "Ler" usa cobertura ≥ 97 % em texto real, que depende de o aluno marcar as palavras que não sabe; é a fraqueza mais óbvia (ver pontos fracos). Não vira XP, só território.
- **Refinos feitos neste ciclo:** (1) Enter durante composição do IME (japonês) disparava a correção antes de escolher o kanji; agora ignora `isComposing`; (2) a gravação da melhor marca saiu do render para um efeito; (3) nova tentativa da fase 1 exige frases diferentes das anteriores, não só da fase 2; (4) fase 2 reprovada volta a "ferido" sem perder a fase 1.

**Revisão independente (Codex nos PRs #42 e #61, 2026-12-03), corrigida no PR seguinte:** evento de tocar o episódio (`done`) ocupava a 1ª tentativa e anulava o questionário; recast sem `item` podia ser reenviado para farmar (agora no máximo 5 por dia); dia só de Treinar não contava na semana (`drills`); a Agenda apaga plantões passados, então o escudo também fica em `freeze.shield` como histórico; fase do chefe interrompida ficava presa (agora retoma); frase repetida no mesmo lote e frases de fase 2 reprovada voltavam (agora recusadas, histórico em `rec.old`); Ler contava texto gerado como real (agora exige `meta.real`).

## Pendências e próxima ação

- Pendência (W11): `Train.tsx` ciclo grava shadowing sem `meta.asr`; pedir campo opcional `asr: true` quando houve reconhecimento de voz.
- Pendência (W02/W09): dia de escudo deveria reduzir a meta do diretor e a carga da agenda (I-05).
- O evento `review` do W01 já traz `rv.before.S` e `rv.elapsed`, então o peso usa a R prevista direto, sem replay.
- **Próxima ação:** nenhuma; workstream fechado. Reabrir só pelos gatilhos do Handoff.

## Handoff (D-31)

- **Arquivos alterados até agora:** `src/lib/game/{economy,week,boss,tracks}.ts` com testes ao lado, `src/views/Campaign.tsx`, `src/views/Boss.tsx`, `bossPrompt` em `prompts.ts` (aditivo); aditivos em `state.tsx` (`freeze.shield`, `studiedDays`, `shieldDays`, escudo conta na sequência), `App.tsx` (aba), `Today.tsx` (selo semanal no lugar de "dias seguidos").
- **Testes rodados:** `npm run check` → tsc ok, 386 testes passando (47 do W08). `npm run build` ok. Captura da aba em 1100 px e 390 px sem erro de console. Fatia 1 publicada no Artifact v25 (lista completa D-37); a partir de agora a publicação é feita só pela thread publicadora.
- **Não feito:** chefe não testado com o `sample` real neste ambiente (sem capacidade fora do Artifact): na primeira vez que o Caio abrir, conferir se as frases passam em `checkItems`. Pendência W11 (`asr` no ciclo do Treinar) continua.
- **A próxima sessão precisa saber:** o motor lê eventos do W01 e **não muda o schema do ReviewLog** (D-32). Se faltar `hints` ou a ordem de tentativa no evento, peça ao W01 um campo opcional novo, nunca mude um existente. Retenção-alvo 0,90 (D-33).
- **5 formas de falhar:** (1) replay do FSRS diverge do agendador real (W02 troca para FSRS-6) e o peso sai errado → usar a função do W02, não uma cópia; (2) evento de revisão sem marca de 1ª tentativa → XP conta repetições; (3) chefe com frases do próprio card → mede memória da frase, não transferência; (4) muitos números na tela viram pressão (Mogavi) → Hoje mostra só um selo; (5) log grande deixa a campanha lenta → memoizar por dia e só reprocessar o dia atual.
- **Pontos fracos novos da fatia 2:** a correção do chefe exige a forma exata (sinônimo válido conta como erro; mitigação: mostra a resposta e permite nova tentativa sem penalidade); "Ler" depende de o aluno marcar as palavras desconhecidas (mitigação: território, não XP; quando o W09 expuser domínio de leitura, trocar o critério).
- **3 pontos fracos e mitigação:** (a) peso depende da calibração do FSRS; com poucos dados os R previstos são genéricos → teto de peso 3 e revisão do teto quando o W02 tiver otimizador; (b) itens inéditos do chefe dependem do `sample` → validação de JSON e fallback para cloze das frases minadas; (c) limiares das trilhas são chute inicial → registrar como parâmetros e recalibrar com o W13 (N-of-1).
- **Próximo passo exato:** nenhum obrigatório. Se reabrir: (1) quando o W09 expuser domínio por habilidade, trocar os critérios locais de `tracks.ts` pelos dele; (2) quando o W11 gravar `asr` no ciclo, a fala do Treinar passa a render XP sem mudar nada aqui.
