# W24 · Pesquisa: mundo vivo, agência de NPC e avisos sem pressão (RPG-26, RPG-27, RPG-28)

> **Status:** pesquisa e design, só documento (missão #168, parte `r6r6t3`, issue #182). Para na revisão do dono; nada aqui é contrato nem implementação.
> **Fonte de requisitos:** `docs/rpg-visao-backlog.md`, seção "Mundo vivo, acontecimentos históricos e agência social (04/12/2026)", lida na íntegra em `origin/main` (`0c99ba1`), porque o arquivo ainda não está na `mission/168`.
> **Em curadoria do dono:** nomes de NPC, épocas finais, frequência de eventos e todos os números deste documento. Os números aparecem como ponto de partida para o playtest e levam a marca *(em curadoria)*. Nenhuma ideia do backlog foi descartada; o que ficou para depois tem motivo e gatilho na [seção 10](#10-o-que-fica-para-depois-com-gatilho).
> **Encaixe:** alimenta `r6r6t4` (contratos de evento, episódio, agência e avisos), `r6r6t5` e `r6r6t6` (conteúdo), `r6r6t7` (simulação) e `r6r6t8` (revisão). Quando a spec `docs/specs/W24-*.md` entrar na branch, ela deve apontar para este arquivo.

## 1. Conclusão

1. **Evento de mundo cabe em um storylet com estados.** Pré-condições, conteúdo, efeitos, mais um ciclo de vida curto (anunciado, ativo, encerrado, arquivado) e modificadores de lugar e rotina. A escolha do próximo evento é um filtro seguido de ordenação por saliência com desempate por semente. Gerente de drama com busca ou planejamento é excesso para uma praça com 6 a 10 moradores.
2. **O mundo anda quando o jogador está presente.** O relógio é de jogo, os efeitos são idempotentes e o tempo fora do app não conta. Ao voltar, cada morador avança no máximo um passo dos seus objetivos e o jogador recebe um resumo curto. É o desenho que cumpre "nenhuma perda por ausência" sem deixar a cidade parada.
3. **Agência de NPC sai de quatro tabelas pequenas:** objetivos com passos, laços NPC–NPC tipados, memória com teto e uma máquina de estados de compromisso. A iniciativa tem orçamento por sessão. Tudo é dado declarativo e roda sem LLM. O LLM, quando houver, escreve a fala de um estado que o motor já decidiu (D-02).
4. **Convite, recusa, atraso e desculpa são atos de fala, e é aí que está o valor para o aprendiz.** A pragmática de pedidos e desculpas dá o roteiro da reparação. Nenhum deles mexe em um número de afeto.
5. **Aviso é novidade, nunca cobrança.** Opt-in pedido dentro das configurações, digest, horário silencioso, teto de frequência e recuo automático quando o jogador não abre. O texto nunca fala em perda e nunca usa a voz de um personagem para pedir a volta.
6. **Em crise, o socorro é garantido pela ficção.** O jogo está em ajudar e repassar informação depois. Em episódio histórico, a moldura é explícita, a ficção vem marcada e o debrief fecha com as fontes.

As 15 regras numeradas estão na [seção 8](#8-regras-de-design) e os antipadrões proibidos na [seção 9](#9-antipadrões-proibidos).

## 2. O que já estava pesquisado e foi reaproveitado

Esta parte estende as entregas abaixo e não as repete. Onde uma fonte já foi lida por outra parte, ela aparece aqui só com o ângulo novo.

| Entrega anterior | O que veio de lá | O que esta parte acrescenta |
| --- | --- | --- |
| [t3 · #171, design de RPG social](../../research/freiburg-viva/03-design-rpg-social.md) | Agenda por faixa e semente consultada sob demanda, máquina de estados plana, relógio de jogo em 4 faixas, retomada por `max(último instante, agora)`, teto de memória por flags, comparação de Yuka, Mistreevous, inkjs e Yarn | Camada de eventos sobre essa agenda, laços NPC–NPC, objetivos próprios, iniciativa com orçamento e compromisso negociável |
| [r3r3t2 · #175, anti-softlock](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md) | Invariantes de alcançabilidade, efeitos idempotentes, falhas a simular, ajuda registrada por tentativa | Os mesmos invariantes aplicados a evento (reentrada, encerramento) e a compromisso (toda recusa tem saída) |
| [r5r5t1 · #178, vínculos e multirrota](pesquisa-vinculos-multirrota.md) | SDT e FoMO, Zagal e DarkPattern.games, Stardew, Palia, Animal Crossing, Hades, CiF e Versu no ângulo de recusa, as quatro regras de recusa, storylets em dois eixos com cooldown, lista de 11 antipadrões | Storylets como motor de eventos (não só de variedade de arcos), CiF e Versu no ângulo de custo de autoria, Talk of the Town, IA por utilidade, pragmática da desculpa, literatura de notificações, crise e episódio histórico |
| [r6r6t1 · #180, 1120 e 1845](pesquisa-episodios-historicos.md) | Fatos, anacronismos, materiais lidos em cena, recomendação por 1845, sensibilidade das demais épocas | Só o método: moldura, marcação de ficção, debrief, opção de pular. Nenhum fato histórico novo |
| [r7r7t1 · #184, calendário e profissões](pesquisa-calendario-profissoes.md) | Datas e horários do Münstermarkt, Fasnet, Weihnachtsmarkt, eventos tranquilos, recomendação de reprise sem FOMO | Como o calendário entra no motor (tempo de jogo, anúncio, reabertura) e como avisar sem alerta de perda |
| [t2 · #170, voz](../../research/freiburg-viva/02-voz-elevenlabs.md) | Árvore de intenções com falas em cache e fallback por texto | A iniciativa do NPC usa falas curtas e previsíveis, que cabem no cache |

Do código, só o que sustenta o modelo: `src/lib/scenario/memory.ts` já tem memória narrativa separada da pedagógica, com teto `MEM_CAP = 40`, pontuação por recência, importância e relevância e `forget()` sob controle do aluno. O inventário do que o motor de eventos e os avisos podem reaproveitar é da parte `r6r6t2` (#181) e não foi refeito aqui. O núcleo `src/lib/rpg/` (PR #201) está na `main`, fora desta branch; os nomes de campo abaixo são ilustrativos e a `r6r6t4` decide os definitivos sobre esse núcleo.

## 3. Eventos de mundo

### 3.1 O que as fontes dizem

- **Storylet tem três partes:** conteúdo, pré-requisitos que decidem quando ele pode tocar e efeitos no estado do mundo. Emily Short aponta as vantagens que interessam aqui: dá para acrescentar conteúdo depois sem reescrever o que existe, e histórias diferentes se cruzam pelo estado. O custo aparece quando se tenta fazer ramificação pura com storylets, porque cada caminho exige uma flag própria. [Short 2019](https://emshort.blog/2019/11/29/storylets-you-want-them/)
- **O espaço de projeto tem quatro eixos:** tipo de pré-condição (teste de qualidade, lugar, consulta dinâmica com parâmetros), repetição (nunca, sempre, ou decidida pelo autor por storylet), estrutura interna (texto fixo, modelo com variáveis, ramificação) e arquitetura de seleção (lista para o jogador escolher, sorteio ponderado, saliência, gerente de drama, busca). Fallen London amarra quase todo storylet a um lugar. [Kreminski e Wardrip-Fruin 2018](https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf), [DOI](https://doi.org/10.1007/978-3-030-04028-4_14)
- **Nem toda qualidade é igual.** Alexis Kennedy, que cunhou "narrativa baseada em qualidades", passou a criticar o termo porque trata traço de personagem, moeda e marcador de história como a mesma coisa. Ele propõe pensar em recursos escassos cujas relações acompanham a história. [Kennedy, Weather Factory](https://weatherfactory.biz/qbn-to-resource-narratives/). Para o slice, isso reforça a separação que o backlog já pede: carteira, fatos de história e evidência de aprendizagem ficam em gavetas distintas.
- **Saliência:** entre as regras que casam com o estado, vence a mais específica. É o que faz um personagem comentar a chuva de hoje em vez de repetir a saudação. [Short 2016](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/), [Ruskin, GDC 2012](https://www.gdcvault.com/play/1015528/AI-driven-Dynamic-Dialog-through). A r5r5t1 já citou o mesmo princípio em Hades.
- **Gerente de drama:** agente que observa o estado e intervém para conduzir a experiência, em geral com planejamento ou busca. [Riedl e Bulitko 2013](https://doi.org/10.1609/aimag.v34i1.2449). O diretor de Left 4 Dead é a versão mais simples e mais útil: mede a intensidade recente e alterna subida, pico e respiro. [Booth 2009](https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf)
- **Calendário de sim de vida:** em Stardew Valley o jogador recebe uma carta antes de cada festival dizendo quando e onde, e o tempo não passa durante a maioria deles. Os festivais têm data fixa no calendário do jogo e voltam a cada ano de jogo. [Stardew Valley Wiki, Festivals](https://stardewvalleywiki.com/Festivals), [Calendar](https://stardewvalleywiki.com/Calendar). Animal Crossing amarra eventos ao relógio civil. [Nookipedia, Event](https://nookipedia.com/wiki/Event). O primeiro modelo respeita quem joga em horários irregulares; o segundo cria janela real perdida.

### 3.2 O que serve para um motor pequeno

Um evento é um registro de dados. Campos propostos, todos no vocabulário do backlog (RPG-26):

```jsonc
{
  "id": "feira-chuva", "v": 1,
  "kind": "interrupcao",            // tranquilo | interrupcao | vinculo | historico
  "region": "de-freiburg", "era": "hoje",
  "trigger": { "calendar": { "slot": "manha", "weekday": ["sa"] }, "after": ["feira-apresentada"] },
  "requires": [{ "fact": "marta-conhecida" }],
  "salience": 3, "cooldownDays": 6, "repeat": "rearmavel",   // unica | rearmavel | anual
  "intensity": 1,                    // 0 tranquilo, 1 contratempo, 2 crise (opt-in)
  "states": ["anunciado", "ativo", "resolvendo", "encerrado", "arquivado"],
  "modifiers": [
    { "place": "banca-norte", "set": { "open": false } },
    { "npc": "marta", "routine": { "slot": "manha", "place": "arcadas", "activity": "abrigar-caixas" } }
  ],
  "routes": ["ajudar-carregar", "avisar-fregueses", "seguir-a-vida"],
  "effects": [{ "key": "feira-chuva#d12:marta-ajudada", "fact": "ajudou-na-chuva", "npc": "marta" }],
  "reentry": "retoma-no-estado",    // recarregar ou voltar outro dia cai no mesmo estado
  "close": { "afterSlotsPlayed": 2, "then": "arquivado", "reopen": true },
  "sources": [], "fallbackText": "feira-chuva.aviso"
}
```

Decisões que as fontes sustentam:

| Decisão | Motivo |
| --- | --- |
| Pré-condição é teste de fato, lugar e faixa do calendário | Cobre os dois tipos mais comuns do levantamento de Kreminski e Wardrip-Fruin e bate com a agenda por faixa da t3 |
| Repetição decidida por evento: `unica`, `rearmavel` ou `anual` | É o eixo "o autor escolhe por storylet"; `anual` atende a reprise do RPG-31 |
| Seleção: filtrar, ordenar por saliência, desempatar por semente (mundo, dia, id) | Saliência dá reação específica; a semente dá reprodutibilidade para o teste de save/load |
| Estados curtos e iguais para todo evento | Reentrada e encerramento viram teste genérico, sem código por conteúdo (critério do RPG-26) |
| Duração contada em faixas jogadas | Evento não vence com o app fechado |
| No máximo uma interrupção ativa, e respiro depois | Ritmo do diretor de Left 4 Dead, sem a parte de busca |
| Sempre existe ao menos um evento tranquilo elegível | O backlog pede variedade sem depender de sustos |

### 3.3 O que é excesso agora

- **Gerente de drama com planejamento ou busca** (Façade, StoryAssembler). Exige modelo de autor e muito conteúdo anotado. Para 6 a 10 moradores, saliência com cooldown já evita repetição.
- **Consulta dinâmica com parâmetros livres** (estilo Starfreighter). Vale uma versão mínima: um papel por evento, resolvido por tipo de laço ("um fornecedor da Marta"). Mais que isso fica para quando houver residentes procedurais (RPG-29).
- **Gramática de substituição para variar texto.** O texto do slice é curado no nível CEFR; variação automática pede revisão linguística a cada variante.
- **Calendário preso ao relógio civil.** Fica só como opção de enfeite (decoração de Natal em dezembro), nunca como condição de acesso.

## 4. Simulação social

### 4.1 O que as fontes dizem

- **Comme il Faut e Prom Week:** o estado social é um conjunto de redes (amizade, romance, respeito), traços, status e uma memória de trocas passadas. Milhares de regras de influência calculam o quanto cada personagem quer cada jogada social com cada outro. O resultado é rico, e o custo de autoria é o ponto fraco declarado. [McCoy et al. 2014](https://doi.org/10.1109/TCIAIG.2014.2304692), [Prom Week](https://promweek.soe.ucsc.edu/). O sucessor de código aberto é o Ensemble, em JavaScript. [Repositório](https://github.com/ensemble-engine/ensemble)
- **Versu:** cada personagem é um agente com desejos próprios que escolhe ações dentro de práticas sociais. A r5r5t1 já usou o Versu para falar de iniciativa e recusa; o ponto novo é que a prática social é uma boa unidade de autoria ("convidar para um café" como prática com papéis e passos), mesmo sem o motor lógico deles. [Versu](https://versu.com/)
- **Talk of the Town:** personagens observam, formam crenças, repassam o que sabem, lembram errado e esquecem. Cada crença tem evidências e uma força; o conhecimento se deteriora por mutação e termina por esquecimento com o tempo, e crença sobre paradeiro muda mais fácil que nome. [Ryan et al. 2015](https://doi.org/10.1609/aiide.v11i3.12825), [PDF](https://cdn.aaai.org/ojs/12825/12825-52-16341-1-2-20201228.pdf), [código](https://github.com/james-owen-ryan/talktown)
- **IA por utilidade e necessidades:** cada ação recebe uma nota a partir de algumas considerações e a maior vence. [Graham, Game AI Pro](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf), [Mark e Dill, GDC 2010](https://www.gdcvault.com/play/1012410/Improving-AI-Decision-Modeling-Through). Em The Sims, os objetos anunciam o quanto satisfazem cada necessidade e as necessidades caem com o tempo. [Forbus e Wright](https://www.qrg.northwestern.edu/papers/Files/Programming_Objects_in_The_Sims.pdf), [Evans, GDC 2010](https://www.gdcvault.com/play/1012450/Modeling-Individual-Personalities-in-The)
- **Agentes generativos:** memória em texto livre recuperada por recência, importância e relevância, com reflexão e planejamento por LLM para cada agente. [Park et al. 2023](https://arxiv.org/abs/2304.03442). O repositório já usa a fórmula de recuperação em `memory.ts`. O resto contraria o backlog (sem LLM por NPC em segundo plano) e a D-02.

### 4.2 O que fica e o que sai

| Ideia | Fica | Sai, e por quê |
| --- | --- | --- |
| CiF | Laço tipado entre dois personagens, memória de trocas, regra que explica a recusa | Milhares de regras e cálculo de vontade para todos os pares. Com 8 moradores e conteúdo curado, 10 a 20 regras escritas à mão dão conta *(em curadoria)* |
| Versu | Prática social como unidade de autoria; NPC com desejo próprio | Motor lógico e agentes autônomos em toda cena |
| Talk of the Town | Fato com força, esquecimento, repasse de fato entre NPCs com laço | Mentira e mutação de lembrança. Para aprendiz, informação errada de propósito confunde o que é erro de compreensão e o que é ficção |
| Utilidade | Nota simples para escolher qual iniciativa o NPC toma | Necessidades que caem com o tempo. Medidor que decai é a porta de entrada da punição por ausência |
| Agentes generativos | Fórmula de recuperação já usada no W06 | LLM por NPC, memória em texto livre como estado |

### 4.3 Modelo mínimo para 6 a 10 NPCs

Dois arquivos de dados e uma função pura. O catálogo é estático, versionado e por região. O estado é por jogador e por idioma (`l-<lang>/…`), como pede o repositório.

**Catálogo (autoral):**

```jsonc
{
  "v": 1, "region": "de-freiburg",
  "npcs": [{
    "id": "marta", "job": "feirante", "home": "banca-norte",
    "routine": [{ "slot": "manha", "place": "banca-norte", "activity": "vender" },
                { "slot": "tarde", "place": "cafe", "activity": "pausa" }],
    "likes": ["pontualidade", "mel-da-regiao"], "dislikes": ["regatear-alto"],
    "limits": [{ "about": "emprestar-carrinho", "answer": "nunca", "say": "marta.limite.carrinho" }],
    "goals": [{ "id": "achar-fornecedor-mel", "priority": 2,
                "steps": [{ "needs": [{ "fact": "jonas-indicou-apicultor" }], "gives": [{ "fact": "marta-tem-mel" }] }] }],
    "initiatives": [{ "id": "convidar-cafe", "when": [{ "tie": "player", "min": 1 }], "kind": "convite", "score": 2 }]
  }],
  "ties": [{ "a": "marta", "b": "jonas", "kind": "fornecedor", "trust": 1, "tension": 0 }],
  "rules": [{ "id": "atraso-na-chuva", "if": [{ "event": "feira-chuva" }, { "fact": "pao-atrasou" }],
              "then": [{ "tie": ["marta", "jonas"], "tension": 1 }] }]
}
```

**Estado (por jogador e idioma):**

```jsonc
{
  "v": 1, "contentV": 1, "seed": 4711, "dayPlayed": 12, "slot": "manha",
  "facts": { "marta": [{ "id": "ajudou-na-chuva", "day": 12, "weight": 3, "pinned": false }] },
  "ties": { "marta|jonas": { "trust": 1, "tension": 1 }, "marta|player": { "trust": 1 } },
  "goals": { "marta": { "achar-fornecedor-mel": 0 } },
  "commitments": [{ "id": "c-031", "npc": "marta", "what": "cafe", "state": "marcado", "slot": "tarde", "dayPlayed": 13 }],
  "session": { "initiativesUsed": 1, "byNpc": { "marta": 1 } },
  "applied": ["feira-chuva#d12:marta-ajudada"]
}
```

**Função:** `passo(catalogo, estado, comando) → estado, mudanças`. Roda ao abrir a sessão, ao mudar de faixa, ao fechar um diálogo e ao aplicar um efeito de evento. Fora disso não roda nada, como a t3 já propôs.

As quatro peças:

1. **Laços NPC–NPC.** Aresta com tipo (`fornecedor`, `vizinho`, `parente`, `colega`, `rival`), confiança de −2 a 2 e tensão de 0 a 2 *(em curadoria)*. Só mudam por regra declarada no catálogo ou por efeito de evento. O jogador vê o laço pelo que os moradores dizem um do outro, e uma tensão é sempre uma oportunidade de mediação, nunca uma perda de acesso.
2. **Memória curta com esquecimento.** Fatos são identificadores, não texto livre. Teto por morador de 12 fatos sobre o jogador e 6 sobre cada outro morador *(em curadoria)*. Quando passa do teto, sai o de menor peso e mais antigo. Fato de peso 1 some depois de N dias **jogados**. Limites, consentimentos, promessas em aberto e reparações pendentes são fixos e nunca saem. Antes de sumir, o fato passa um tempo como "vago": o morador pergunta em vez de afirmar ("War das am Dienstag?"), e o jogador reconta. Esquecimento vira prática de fala em vez de inconsistência.
3. **Objetivos próprios.** Cada morador tem um ou dois objetivos com passos e pré-condições. Com o jogador ausente, o morador avança no máximo um passo por sessão aberta, não por dia civil. O avanço aparece no resumo de retorno e muda falas e rotinas. Um objetivo pode depender do jogador (pedido) ou de outro morador (laço), e sempre tem um caminho que não depende do jogador para o mundo não ficar refém de quem sumiu.
4. **Iniciativa com orçamento.** Cada morador pode propor uma coisa por sessão e a praça inteira propõe no máximo duas *(em curadoria)*. Candidatas são as iniciativas cujas condições casam; vence a de maior nota (prioridade do objetivo, fato recente, laço), com desempate por semente. Iniciativa recusada entra em cooldown e não volta na mesma sessão. O orçamento zera ao abrir a sessão e não acumula.

**Custo:** com 8 moradores, 2 objetivos e 3 iniciativas cada, uma avaliação completa compara algumas dezenas de condições. Cabe com folga no orçamento de 2 ms que a t3 propôs, ainda sem medição em aparelho.

**Reuso de código e licença** (nada foi copiado; a recomendação é escrever o modelo em TypeScript próprio):

| Projeto | Licença conferida em 04/12/2026 | Leitura |
| --- | --- | --- |
| [Ensemble](https://github.com/ensemble-engine/ensemble) | [BSD-4-Clause, variante da Universidade da Califórnia](https://github.com/ensemble-engine/ensemble/blob/master/LICENSE.md). Tem cláusula de publicidade: material de divulgação que cite o software precisa do crédito à UC Santa Cruz. Último push em 11/2022 | Não adotar como dependência. Serve de referência para o formato de regra e de esquema social |
| [talktown](https://github.com/james-owen-ryan/talktown) | [MIT](https://github.com/james-owen-ryan/talktown/blob/master/LICENSE), Python | Referência de modelo de conhecimento e rotina. Linguagem e escala não servem ao app |
| [neighborly](https://github.com/ShiJbey/neighborly) | MIT, Python, repositório arquivado | Só leitura. Mostra o mesmo desenho como dados |
| Yuka, Mistreevous, inkjs, Yarn | Ver t3 | Continuam adiados pelos motivos da t3 |

## 5. Compromissos e reparação

### 5.1 O que jogos e a linguística mostram

- **Pedido e desculpa têm estrutura conhecida.** O projeto CCSARP descreve a desculpa como combinação de cinco estratégias: a fórmula explícita ("Entschuldigung", "Es tut mir leid"), assumir a responsabilidade, explicar, oferecer reparação e prometer cuidado. Pedidos variam em grau de diretividade e em atenuadores. [Blum-Kulka e Olshtain 1984](https://doi.org/10.1093/applin/5.3.196). Para o jogo, isso é um roteiro pronto de reparação que também é conteúdo de língua graduável por CEFR.
- **Contato físico e afeto com consentimento.** Em Spiritfarer o abraço é mecânica central de cuidado, segundo o diretor criativo. [Game Developer](https://www.gamedeveloper.com/design/inside-the-thoughtful-design-of-thunder-lotus-i-spiritfarer-i-). Uma prévia do jogo relata que os espíritos podem recusar o abraço, por decisão do estúdio de tratar consentimento no toque. [DBLTAP](https://www.dbltap.com/posts/meet-your-adorable-new-spirit-family-in-spiritfarer-01e5wx7rj0jy) (fonte secundária, confiança média).
- **Aviso de conteúdo precisa ser específico.** Boyfriend Dungeon saiu com um aviso genérico sobre perseguição e manipulação; depois da reação dos jogadores, o estúdio reconheceu que o aviso descrevia mal o conteúdo e o corrigiu. [PC Gamer](https://www.pcgamer.com/boyfriend-dungeon-will-update-with-more-accurate-content-warning-about-stalking/). A lição vale para limites de NPC e para temas sensíveis: dizer o que vem, antes, e deixar sair.
- **O contraexemplo clássico:** em Tokimeki Memorial, personagens negligenciadas acumulam ressentimento e "explodem", derrubando a afeição das demais. [Wikipedia](https://en.wikipedia.org/wiki/Tokimeki_Memorial). O sistema ensina o jogador a administrar afeto como manutenção de medidores. Stardew, Palia e Animal Crossing já foram comparados nesse ponto pela r5r5t1.

### 5.2 Máquina de compromisso

```
proposto ─ aceitar ──────────► marcado ─ comparecer ─► cumprido
   │                             │  ▲
   ├─ recusar ─► recusado        │  └─ remarcar (qualquer lado, com motivo)
   └─ contrapropor ─► proposto   └─ faixa passou em jogo ─► pendente ─ desculpa/explicação ─► marcado | encerrado
```

Regras do desenho:

- **Quem propõe diz o motivo e a faixa.** Convite sem motivo parece tarefa.
- **Três respostas sempre disponíveis:** aceitar, recusar, contrapropor. Recusar não altera laço. O morador também recusa e contrapropõe, com motivo legível (regra da r5r5t1).
- **O relógio do compromisso é de jogo.** Fechar o app com um compromisso marcado não o vence. Ao voltar, o morador oferece manter ou remarcar.
- **Atraso só existe dentro do jogo:** o jogador estava em sessão, a faixa passou e ele fez outra coisa. O estado vira `pendente`, e o próximo encontro abre com uma fala curta do morador e as opções de reparação. Um ato de fala resolve. Não há multa numérica; o que se perdeu foi aquela ocasião, e ela pode ser remarcada.
- **O morador também falha.** Ele atrasa, esquece ou desmarca por causa de um evento, e pede desculpa com a mesma estrutura. Isso dá modelo de língua e equilibra a relação.
- **Presente é gesto, não moeda** (regra da r5r5t1). Compromisso cumprido gera um fato lembrado, não pontos.
- **Limite definitivo não se negocia.** Tema em `limits` com `answer: "nunca"` não volta como iniciativa nem aceita contraproposta.

## 6. Ausência, retorno e avisos

### 6.1 Padrões que punem e padrões que não punem

| Padrão | Exemplo e fonte | Leitura |
| --- | --- | --- |
| Mundo deteriora na ausência | Em Animal Crossing a cidade enche de mato e a casa de baratas depois de um tempo sem jogar. [Kill Screen](https://www.killscreen.com/rip-animal-crossing-weeds/), [Nookipedia](https://nookipedia.com/wiki/Cockroach). Saída de moradores: ver r5r5t1 | Proibido. Custo de voltar cresce com a ausência, e quem ficou fora é quem menos quer pagar |
| Sequência perdida | Quebrar uma sequência reduz a disposição de continuar, sobretudo quando o produto destaca a sequência. [Silverman e Barasch 2023](https://doi.org/10.1093/jcr/ucac029) | Não destacar sequência social. A revisão diária continua opcional, como o backlog já fixa |
| Recompensa por comparecer | Catálogo de padrões temporais. [DarkPattern.games](https://www.darkpattern.games/pattern/12/daily-rewards.html) e Zagal et al., já lidos pela r5r5t1 | Proibido como motor de retorno |
| Mesma regra, moldura oposta | World of Warcraft tinha na beta uma queda de experiência para quem jogava demais. A equipe dobrou a experiência exigida e apresentou o ritmo normal como bônus de descanso. [Game Developer](https://www.gamedeveloper.com/game-platforms/gdc-blizzard-s-core-game-design-concepts), [Psychology of Games](https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/) | Moldura importa, mas o slice não deve depender dela: aqui não há nem bônus de volta que vire obrigação |
| Mundo espera | Calendário em tempo de jogo, festival anunciado antes, tempo parado durante o evento. [Stardew Valley Wiki](https://stardewvalleywiki.com/Festivals) | Adotar |
| Resumo ao voltar | Recap de uma frase proposto pela r5r5t1 | Estender: até três linhas de "o que mudou", uma por morador, e um convite |
| Evento reabrível | Reprise e arquivo recomendados pela r7r7t1 | Adotar como estado `arquivado` com `reopen` |

### 6.2 O que a literatura diz sobre avisos e padrões enganosos

- **Volume e contexto:** um estudo de campo encontrou dezenas de notificações por dia por pessoa, com as de mensagem pessoal tratadas como as mais importantes e o volume de e-mail e redes sociais associado a emoções negativas. [Pielot et al. 2014](https://doi.org/10.1145/2628363.2628364). A aceitação de uma notificação depende do conteúdo e da relação com quem manda, além do momento. [Mehrotra et al. 2016](https://doi.org/10.1145/2858036.2858566)
- **Digest funciona:** em experimento de campo com 237 pessoas, quem recebeu as notificações em três lotes por dia, durante duas semanas, relatou mais atenção, melhor humor, mais produtividade e menos estresse que o grupo de fluxo normal. Lote de hora em hora quase não ajudou, e esconder todos os alertas deixou as pessoas mais ansiosas. [Fitz et al. 2019](https://doi.org/10.1016/j.chb.2019.07.016)
- **Otimizar por engajamento é outra meta:** o Duolingo publicou o algoritmo que escolhe o texto do lembrete para maximizar o retorno. [Yancey e Settles 2020](https://research.duolingo.com/papers/yancey.kdd20.pdf). Serve de contraste: o critério aqui é o jogador saber da novidade, não a taxa de abertura.
- **Taxonomias de padrões enganosos:** insistência, obstrução, ação forçada e interferência na interface. [Gray et al. 2018](https://doi.org/10.1145/3173574.3174108). Urgência e escassez falsas estão entre as categorias catalogadas em 11 mil sites de compras. [Mathur et al. 2019](https://doi.org/10.1145/3359183). As diretrizes europeias nomeiam o apelo emocional para conduzir a escolha (*emotional steering*). [EDPB 03/2022](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en). O Regulamento de Serviços Digitais proíbe, no artigo 25, interface de plataforma que engane ou manipule; o slice não é plataforma nesse sentido, mas a régua serve. [Regulamento (UE) 2022/2065](https://eur-lex.europa.eu/eli/reg/2022/2065/oj). Relatório da FTC sobre o tema: [comunicado de 15/09/2022](https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers)
- **Como pedir permissão:** nunca ao abrir a página; pedir quando o benefício é óbvio; mostrar antes uma explicação própria e só então o pedido do navegador; manter um interruptor nas configurações e dizer como desligar. [web.dev](https://web.dev/articles/push-notifications-permissions-ux). As plataformas têm níveis de interrupção e resumo agendado. [Apple](https://developer.apple.com/design/human-interface-guidelines/managing-notifications), [Android](https://developer.android.com/develop/ui/views/notifications)
- **Limite técnico:** no iOS, Web Push só existe para web app instalado na tela de início, e o pedido tem de vir de um gesto do usuário. [WebKit](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/). O Artifact não tem push (D-01), e a D-52 já resolveu lembretes do N-of-1 com `.ics`. O canal viável e a reutilização no código são assunto da `r6r6t2`.

### 6.3 Política de avisos proposta

| Item | Proposta *(números em curadoria)* |
| --- | --- |
| Canal principal | Quadro de avisos dentro do jogo (mural da praça e diário). Funciona no Artifact e offline |
| Canal externo | Desligado por padrão. Oferecido nas configurações e, uma vez, depois de o jogador marcar um compromisso ("quer um lembrete?") |
| Tipos, cada um com interruptor | Novidade na praça · compromisso que o jogador marcou · reprise de evento |
| Formato | Um digest por dia no máximo, no horário escolhido. Lembrete de compromisso só para compromisso aceito pelo jogador |
| Horário silencioso | 21h às 9h por padrão, ajustável |
| Teto | 1 por dia e 3 por semana |
| Recuo | Três digests sem abrir: passa a semanal. Mais dois: pausa e mostra, na próxima visita, um aviso de que os lembretes foram pausados e como religar |
| Texto | Fato neutro e curto: "Feira de sábado: a Marta trouxe mel novo." Nunca prazo falso, perda, contagem regressiva ou sequência |
| Voz | Sempre a do jogo. Personagem não escreve aviso pedindo a volta |
| Dados | Nenhum dado íntimo real no texto do aviso; nada de nome de vínculo romântico na tela de bloqueio |

## 7. Crises sem combate e episódios históricos

### 7.1 Crises

- **Primeiros cuidados psicológicos:** o guia da OMS organiza a ajuda leiga em observar, escutar e conectar a pessoa a apoio e informação, sem forçar relato nem prometer o que não pode cumprir. [OMS 2011](https://www.who.int/publications/i/item/9789241548205). Dá três verbos de jogo que são atos de fala.
- **Jogos sérios de desastre:** uma revisão do campo mostra que a maioria trabalha prevenção e preparo, com papéis de decisão e comunicação, e aponta como limite a falta de avaliação do efeito. [Solinska-Nowak et al. 2018](https://doi.org/10.1016/j.ijdrr.2018.09.001). Exemplo de referência: [Stop Disasters!](https://www.stopdisastersgame.org/)
- **Comunicação como jogabilidade:** em [Keep Talking and Nobody Explodes](https://en.wikipedia.org/wiki/Keep_Talking_and_Nobody_Explodes) um jogador vê o problema e os outros têm o manual. A lacuna de informação é o jogo. Vale copiar a lacuna e descartar o cronômetro, que castiga quem ainda formula a frase.
- **Mediação no CEFR:** o Volume Complementar descreve escalas para repassar informação específica e para facilitar a comunicação em situação delicada, desde os níveis iniciais. [Conselho da Europa](https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors) (a página bloqueou a conferência automática; ver seção 11).
- **Material autêntico em alemão:** avisos oficiais curtos e padronizados existem e servem de modelo de gênero textual, sem copiar texto. [Warn-App NINA, BBK](https://www.bbk.bund.de/DE/Warnung-Vorsorge/Warn-App-NINA/warn-app-nina_node.html), [warnung.bund.de](https://warnung.bund.de/), [DWD](https://www.dwd.de/DE/wetter/warnungen/warnWetter_node.html)
- **Jogos sem combate em que ajudar é o centro:** [Eastshade](https://en.wikipedia.org/wiki/Eastshade), [Alba](https://en.wikipedia.org/wiki/Alba:_A_Wildlife_Adventure), [Spiritfarer](https://en.wikipedia.org/wiki/Spiritfarer). A série [Disaster Report](https://en.wikipedia.org/wiki/Disaster_Report) mostra o lado a evitar no slice: sobrevivência com risco ao próprio personagem.

Desenho que sai daí: a ficção resolve o perigo imediato sozinha (bombeiros chegam, o veterinário atende, a criança já está com a vizinha). O jogador entra na segunda hora: avisar, orientar, buscar, organizar, consolar. Falhar numa tarefa muda quem ajudou e como a cena é lembrada; ninguém se machuca por causa de um erro de compreensão. Toda crise tem intensidade declarada, é opcional acima do nível 1 e pode ser encerrada com resolução assistida.

### 7.2 Episódios históricos

- **Debrief é onde se aprende.** Em jogos sérios, a discussão depois da partida é parte do jogo, não apêndice. [Crookall 2010](https://doi.org/10.1177/1046878110390784)
- **Não doutrinar, mostrar a controvérsia.** O Consenso de Beutelsbach (1976) rege a educação política alemã: proibição de sobrepujar o aluno com a opinião desejada, e o que é controverso na ciência e na política aparece como controverso. [bpb](https://www.bpb.de/die-bpb/ueber-uns/auftrag/51310/beutelsbacher-konsens/)
- **Cultura de memória em jogos, fonte alemã.** A iniciativa "Erinnern mit Games" publicou um manual, dez perguntas-guia e um banco de jogos avaliado por historiadores. [Iniciativa](https://www.stiftung-digitale-spielekultur.de/project/initiative-erinnern-mit-games/), [manual](https://www.stiftung-digitale-spielekultur.de/publications/handbuch-erinnern-mit-games/), [dez perguntas](https://www.stiftung-digitale-spielekultur.de/publications/booklet-erinnern-mit-games-zehn-leitfragen-zur-digitalen-erinnerungskultur/), [banco de jogos](https://www.stiftung-digitale-spielekultur.de/games-erinnerungskultur/)
- **Mecânica pode banalizar.** Um jogo educativo sobre o tráfico de escravizados tinha um minijogo de encaixar pessoas no porão de um navio; foi retirado depois da reação pública, e o estúdio admitiu que aquilo encobria o objetivo pedagógico. [PC Gamer](https://www.pcgamer.com/slave-tetris-cut-from-playing-history-2slave-trade-after-backlash/), [Wikipedia](https://en.wikipedia.org/wiki/Playing_History_2_-_Slave_Trade)
- **Como fazer bem:** [Attentat 1942](https://attentat1942.com/) conta a ocupação pelos olhos de sobreviventes, com entrevistas encenadas baseadas em testemunhos e material de arquivo. [When Rivers Were Trails](https://indianlandtenure.itch.io/when-rivers-were-trails) foi escrito com autores das comunidades retratadas. O modo [Discovery Tour](https://www.ubisoft.com/en-us/game/assassins-creed/discovery-tour) tira o combate e deixa a visita guiada. Para análise de jogos históricos em sala, ver [Gaming the Past](https://gamingthepast.net/).
- **Contexto legal alemão para símbolos:** desde 09/08/2018 a USK pode aplicar a cláusula de adequação social do § 86a StGB a jogos, caso a caso. [USK](https://usk.de/usk-beruecksichtigt-bei-altersfreigabe-von-spielen-kuenftig-sozialadaequanz/). Não afeta 1845; entra na conta se pós-1945 for retomado.

Para o capítulo de 1845 recomendado pela r6r6t1, o método é: cartão de entrada dizendo ano, lugar e que os personagens são inventados; o save principal fica intocado e o capítulo devolve o jogador ao ponto de onde saiu; tarefas de leitura e organização, sem pontuar sofrimento; alemão moderno adaptado, com nota quando uma palavra de época aparece; debrief de uma tela com "isto aconteceu", "isto inventamos" e as fontes; opção de pular qualquer capítulo marcado como sensível, sem perder acesso a nada.

## 8. Regras de design

Cada regra traz o requisito que atende, a fonte e um exemplo na praça. Os moradores citados (Marta, feirante; Jonas, padeiro; Lene, vizinha; Emil, garçom; Frau Keller, farmacêutica) são nomes de trabalho *(em curadoria)*. O alemão dos exemplos está em nível A1–A2 e ainda pede revisão de falante competente.

1. **Evento é dado, não código.** Todo evento usa o mesmo registro: pré-condição, conteúdo, efeito, estados e modificadores.
   - Atende: RPG-26. Fonte: [Short 2019](https://emshort.blog/2019/11/29/storylets-you-want-them/); [Kreminski e Wardrip-Fruin 2018](https://doi.org/10.1007/978-3-030-04028-4_14).
   - Freiburg: "feira-chuva" fecha a banca do lado norte, leva a Marta para as arcadas e abre três rotas. "Música de órgão na hora da feira" usa o mesmo registro, só com outros valores.
2. **Escolha por saliência, com semente.** Entre os eventos e falas possíveis, vence o mais específico para o estado; empate se resolve pela semente.
   - Atende: RPG-26 e RPG-28. Fonte: [Short 2016](https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/); [Ruskin 2012](https://www.gdcvault.com/play/1015528/AI-driven-Dynamic-Dialog-through).
   - Freiburg: no dia da chuva a Marta abre com "So ein Regen! Der Markt macht heute früher zu." *(Que chuva! A feira fecha mais cedo hoje.)* e não com a saudação de sempre. Recarregar o save dá a mesma fala.
3. **Uma interrupção por vez, e respiro depois.** Nunca duas interrupções ativas; depois de uma, as sessões seguintes só trazem eventos tranquilos. Sempre há ao menos um tranquilo disponível.
   - Atende: RPG-26. Fonte: [Booth 2009](https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf).
   - Freiburg: depois da chuva vêm a música de órgão de sábado e a chegada de um amolador de facas. O bonde parado só fica elegível mais adiante.
4. **Calendário em tempo de jogo, com anúncio.** Evento datado é anunciado no mural antes, dura faixas jogadas e volta em reprise.
   - Atende: RPG-26, com reflexo no RPG-31. Fonte: [Stardew Valley Wiki](https://stardewvalleywiki.com/Festivals); r7r7t1.
   - Freiburg: o mural mostra "Am Samstag: Weinfest auf dem Münsterplatz." *(No sábado: festa do vinho na praça.)*. Quem fecha o app na sexta e volta em três semanas encontra o sábado de jogo esperando.
5. **O mundo só anda com o jogador presente, e cada efeito vale uma vez.** Tempo fora não conta. Todo efeito tem chave idempotente.
   - Atende: RPG-26. Fonte: [r3r3t2](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md); t3; contraste com [Kill Screen](https://www.killscreen.com/rip-animal-crossing-weeds/).
   - Freiburg: depois de um mês fora, a praça está como ficou, com um passo a mais em cada objetivo de morador. Reabrir duas vezes não paga duas vezes a ajuda na chuva.
6. **Laços entre moradores são poucos, tipados e mudam por regra escrita.** Sem cálculo geral de vontade.
   - Atende: RPG-28. Fonte: [McCoy et al. 2014](https://doi.org/10.1109/TCIAIG.2014.2304692); [Ensemble](https://github.com/ensemble-engine/ensemble).
   - Freiburg: o Jonas entrega pão para a banca da Marta. Na chuva o pão atrasa e a tensão sobe um ponto. A Marta comenta: "Jonas kommt immer zu spät." *(O Jonas sempre chega atrasado.)*. O jogador pode levar um recado e baixar a tensão, ou deixar como está.
7. **Memória curta, esquecimento por dias jogados, e lembrança vaga vira pergunta.** Limites e promessas nunca se apagam. NPC não mente nem lembra errado de propósito.
   - Atende: RPG-28. Fonte: [Ryan et al. 2015](https://doi.org/10.1609/aiide.v11i3.12825); [Park et al. 2023](https://arxiv.org/abs/2304.03442) pela fórmula já usada em `memory.ts`.
   - Freiburg: muitas sessões depois, a Lene pergunta "Du hast mir mal geholfen … war das am Dienstag?" *(Você me ajudou uma vez… foi na terça?)*. O jogador reconta e o fato volta a ficar firme.
8. **Iniciativa tem orçamento por sessão e motivo declarado.** Um pedido por morador, dois na praça, sem acumular entre sessões.
   - Atende: RPG-28. Fonte: [Graham, Game AI Pro](http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf); [Pielot et al. 2014](https://doi.org/10.1145/2628363.2628364); Versu via r5r5t1.
   - Freiburg: a Lene chama uma vez: "Hast du kurz Zeit? Ich suche meinen Hund." *(Tem um minuto? Estou procurando meu cachorro.)*. Se o jogador segue adiante, ela não insiste, e no máximo mais um morador puxa conversa naquela sessão.
9. **Todo convite aceita três respostas, e recusar não custa nada.** Aceitar, recusar, contrapropor. O morador tem as mesmas três.
   - Atende: RPG-28. Fonte: [Blum-Kulka e Olshtain 1984](https://doi.org/10.1093/applin/5.3.196); r5r5t1; contraexemplo em [Tokimeki Memorial](https://en.wikipedia.org/wiki/Tokimeki_Memorial).
   - Freiburg: o Emil convida para um café depois do turno. Jogador: "Heute passt es mir nicht. Geht es am Samstag?" *(Hoje não dá para mim. Pode ser no sábado?)*. Emil: "Samstag arbeite ich. Sonntag um drei?" *(Sábado eu trabalho. Domingo às três?)*.
10. **Atraso e falta se resolvem com um ato de fala.** A reparação segue a estrutura da desculpa e é conteúdo de língua. Sem multa numérica. O morador também falha e se desculpa.
    - Atende: RPG-28. Fonte: [Blum-Kulka e Olshtain 1984](https://doi.org/10.1093/applin/5.3.196).
    - Freiburg: o jogador passou a tarde na feira e esqueceu o café. No dia seguinte: "Entschuldigung, ich habe unseren Termin vergessen. Können wir ihn verschieben?" *(Desculpa, esqueci nosso encontro. Podemos remarcar?)*. Emil: "Schon gut. Morgen um vier?" *(Tudo bem. Amanhã às quatro?)*.
11. **O motor decide, o LLM só escreve.** Estado, laço, compromisso e recompensa mudam por regra. O LLM recebe o estado já decidido e devolve fala ou rascunho, que passa por validação. Sem LLM, a fala curada do catálogo cobre tudo.
    - Atende: RPG-26 e RPG-28. Fonte: D-02 em `DECISIONS.md`; contraste com [Park et al. 2023](https://arxiv.org/abs/2304.03442).
    - Freiburg: o motor decide que a Frau Keller recusa guardar a encomenda por causa do limite "não guarda remédio de terceiros". O LLM pode variar a frase da recusa; não pode trocar a recusa por um sim.
12. **Voltar abre com resumo e convite, nunca com cobrança.** Até três linhas de "o que mudou" e uma sugestão do que fazer. Nenhum personagem comenta o tempo fora em tom de falta.
    - Atende: RPG-26 e RPG-28. Fonte: [Silverman e Barasch 2023](https://doi.org/10.1093/jcr/ucac029); r5r5t1.
    - Freiburg: "Schön, dich zu sehen! Der Honigstand ist jetzt neben dem Brunnen." *(Que bom te ver! A banca de mel agora fica ao lado da fonte.)*. O diário lista: Marta achou um apicultor; Jonas trocou o horário da entrega; o café com o Emil continua marcado.
13. **Aviso é opt-in, em digest, com silêncio e teto, e fala de novidade.** Pedido de permissão só nas configurações ou depois de o jogador marcar algo. Recuo automático quando ninguém abre.
    - Atende: RPG-26. Fonte: [Fitz et al. 2019](https://doi.org/10.1016/j.chb.2019.07.016); [web.dev](https://web.dev/articles/push-notifications-permissions-ux); [EDPB 03/2022](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en).
    - Freiburg: digest das 18h, se ligado: "Praça: sábado tem festa do vinho. Seu café com o Emil está marcado para domingo." Nunca "a Lene sente sua falta".
14. **Em crise, o socorro é garantido e o jogo é ajudar depois.** Nenhum dependente corre risco por erro de enigma ou de língua. Crise tem intensidade declarada e é opcional acima do nível 1.
    - Atende: RPG-26 e RPG-28. Fonte: [OMS 2011](https://www.who.int/publications/i/item/9789241548205); [Solinska-Nowak et al. 2018](https://doi.org/10.1016/j.ijdrr.2018.09.001); backlog.
    - Freiburg: temporal alaga um trecho da praça. Os bombeiros já isolaram a área e o cão da Lene está com ela. O jogador lê o aviso e orienta um visitante: "Der Platz ist gesperrt. Bitte gehen Sie durch die Kaiser-Joseph-Straße." *(A praça está interditada. Por favor, vá pela Kaiser-Joseph-Straße.)*. Se errar a orientação, o visitante pergunta de novo a outro morador.
15. **Episódio histórico tem moldura, ficção marcada, debrief e saída.** Entra-se sabendo o ano e o que é inventado; sai-se com as fontes e de volta ao mesmo save. Tema sensível avisa antes e pode ser pulado. Nenhuma mecânica pontua sofrimento.
    - Atende: RPG-27. Fonte: [Crookall 2010](https://doi.org/10.1177/1046878110390784); [Erinnern mit Games](https://www.stiftung-digitale-spielekultur.de/project/initiative-erinnern-mit-games/); [bpb](https://www.bpb.de/die-bpb/ueber-uns/auftrag/51310/beutelsbacher-konsens/); r6r6t1.
    - Freiburg: capítulo de 1845. Cartão de entrada: "Freiburg, 1845. A ferrovia chegou neste ano. As pessoas desta história são inventadas." O jogador lê um quadro de horários e despacha uma encomenda. O debrief separa o que as fontes da r6r6t1 sustentam do que é exemplo didático, como os horários e as tarifas ainda não verificados.

## 9. Antipadrões proibidos

Complementam os 11 já rejeitados pela r5r5t1 (decaimento por ausência, morte ou fuga de pet, presente como máquina de vendas, barra única de aprovação, sequência e FOMO, entre outros). Os de lá continuam valendo; os daqui são novos ou mais específicos.

| # | Antipadrão | Por que fica de fora | Fonte |
| --- | --- | --- | --- |
| A1 | Evento que vence em tempo civil com o app fechado | Cria perda por ausência, vetada no RPG-26 | [Nookipedia, Event](https://nookipedia.com/wiki/Event) como contraste |
| A2 | Necessidade ou humor de NPC que cai com o tempo real | É a origem do "precisa entrar para cuidar" | [Forbus e Wright](https://www.qrg.northwestern.edu/papers/Files/Programming_Objects_in_The_Sims.pdf) |
| A3 | Ressentimento acumulado por negligência | Transforma relação em manutenção de medidor | [Tokimeki Memorial](https://en.wikipedia.org/wiki/Tokimeki_Memorial) |
| A4 | NPC que mente ou lembra errado de propósito para o aprendiz | Confunde erro de compreensão com ficção | [Ryan et al. 2015](https://doi.org/10.1609/aiide.v11i3.12825), descartado nesse ponto |
| A5 | LLM por NPC em segundo plano, ou LLM que altera estado | Custo, não determinismo, contraria D-02 | [Park et al. 2023](https://arxiv.org/abs/2304.03442) |
| A6 | Iniciativa sem teto (todo morador pede algo ao chegar) | Vira lista de tarefas e ruído | [Pielot et al. 2014](https://doi.org/10.1145/2628363.2628364) |
| A7 | Recusa do jogador que custa afeto, ou convite sem opção de recusar | Coerção; nega o consentimento pedido no RPG-28 | r5r5t1; [PC Gamer](https://www.pcgamer.com/boyfriend-dungeon-will-update-with-more-accurate-content-warning-about-stalking/) |
| A8 | Multa numérica por atraso ou falta | Afeto vira moeda | [Blum-Kulka e Olshtain 1984](https://doi.org/10.1093/applin/5.3.196) dá a alternativa |
| A9 | Aviso em voz de personagem pedindo a volta, ou falando de saudade, abandono ou decepção | Apelo emocional para conduzir a escolha | [EDPB 03/2022](https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en) |
| A10 | Aviso com prazo falso, contagem regressiva ou "última chance" | Urgência falsa | [Mathur et al. 2019](https://doi.org/10.1145/3359183) |
| A11 | Pedir permissão de notificação ao abrir o app, ou ligar por padrão | Pior prática documentada | [web.dev](https://web.dev/articles/push-notifications-permissions-ux) |
| A12 | Escolher texto ou horário de aviso por taxa de abertura | Otimiza retenção, não o interesse do jogador | [Yancey e Settles 2020](https://research.duolingo.com/papers/yancey.kdd20.pdf) |
| A13 | Sequência de presença social, ou destacar que ela quebrou | Quebra destacada desmotiva | [Silverman e Barasch 2023](https://doi.org/10.1093/jcr/ucac029) |
| A14 | Crise em que dependente se fere, some ou morre por falha do jogador ou por ausência | Vetado no backlog | [OMS 2011](https://www.who.int/publications/i/item/9789241548205) para o desenho alternativo |
| A15 | Cronômetro real em tarefa de fala ou leitura de crise | Castiga quem ainda formula a frase | [Keep Talking](https://en.wikipedia.org/wiki/Keep_Talking_and_Nobody_Explodes) como contraste |
| A16 | Mecânica de pontuação sobre sofrimento histórico | Banaliza vítimas | [PC Gamer](https://www.pcgamer.com/slave-tetris-cut-from-playing-history-2slave-trade-after-backlash/) |
| A17 | Episódio histórico sem moldura, sem marcar a ficção ou sem debrief | Mistura épocas e inventa fato | [Crookall 2010](https://doi.org/10.1177/1046878110390784); r6r6t1 |
| A18 | Aviso de conteúdo genérico, ou tema sensível sem opção de pular | O aviso não informa a decisão | [PC Gamer](https://www.pcgamer.com/boyfriend-dungeon-will-update-with-more-accurate-content-warning-about-stalking/) |

## 10. O que fica para depois, com gatilho

Nada foi descartado do backlog. Estas técnicas ficam fora do primeiro contrato:

| Item | Motivo | Gatilho de retomada |
| --- | --- | --- |
| Gerente de drama com busca ou planejamento | Custo de autoria e de teste sem ganho com poucos moradores | Catálogo passar de cerca de 40 eventos, ou playtest acusar repetição mesmo com cooldown |
| Regras sociais em escala (CiF ou Ensemble completo) | Milhares de regras; licença do Ensemble com cláusula de publicidade | Mais de 10 moradores com laços cruzados, ou as regras escritas à mão passarem de cerca de 30 |
| Repasse de fatos em rede com erro e mentira | Risco pedagógico | Modo para B2 ou acima, com investigação em que a contradição é o enigma e vem sinalizada |
| Utilidade com várias considerações e curvas | Uma nota inteira basta | Dois objetivos de um mesmo morador competirem de fato (mesmo gatilho da t3) |
| Consulta dinâmica com vários papéis | Só há moradores âncora | Residentes procedurais do RPG-29 |
| Web Push | Depende de PWA instalada e de servidor; inventário é da r6r6t2 | Decisão do dono depois do playtest com o quadro de avisos interno |
| Romance adulto, família e filhos nos compromissos | Backlog manda começar por um cão e um amigo ou vizinho | Arco de amizade validado em várias sessões (RPG-23) |
| Crise de intensidade 2 | Precisa de aviso de conteúdo e de teste com jogadores | Interrupção de intensidade 1 validada sem relato de pressão |

## 11. Riscos e limites desta pesquisa

- **Nada foi medido.** Tetos de memória, orçamento de iniciativa, respiro entre interrupções e a política de avisos são hipóteses para o playtest. Não há dado próprio de retorno voluntário.
- **Fontes lidas em graus diferentes.** O conteúdo foi lido nesta sessão em: Short 2019, Kreminski e Wardrip-Fruin 2018 (seção 2), Kennedy, Ryan et al. 2015 (PDF), licenças do Ensemble e do talktown, Stardew Valley Wiki (Festivals), web.dev, bpb, Stiftung Digitale Spielekultur, USK, comunicado da FTC, Game Developer sobre Spiritfarer, e os resultados de busca sobre Fitz et al., World of Warcraft, Boyfriend Dungeon e Playing History 2. Para as demais, o link ou o DOI foi conferido e o resumo vem do conhecimento prévio da literatura: Riedl e Bulitko, Booth, Ruskin, McCoy et al., Forbus e Wright, Graham, Mark e Dill, Evans, Park et al., Blum-Kulka e Olshtain, Pielot et al., Mehrotra et al., Gray et al., Mathur et al., Silverman e Barasch, Yancey e Settles, EDPB, OMS, Solinska-Nowak et al., Crookall. Convém reler o trecho citado antes de qualquer uma virar texto de produto.
- **Bloqueio a conferência automática.** ACM, OUP, SAGE, Wiley e o Conselho da Europa devolveram 403 ao verificador, e o IEEE devolveu 202; os DOIs foram confirmados pela API da Crossref e a página do Conselho da Europa ficou sem confirmação nesta sessão. A página do relatório da FTC devolveu 404 ao `curl` e abriu pela ferramenta de leitura. Nenhum bloqueio foi contornado.
- **Fontes secundárias.** A recusa de abraço em Spiritfarer vem de uma prévia de imprensa, e os dados de Animal Crossing e Tokimeki Memorial vêm de wikis e de imprensa. Servem como ilustração de padrão, não como prova.
- **Alemão dos exemplos sem revisão nativa.** As falas são simples de propósito e precisam de revisão antes de virar conteúdo. O nome da rua no exemplo da regra 14 é real; o trajeto é ilustrativo.
- **Risco de desenho:** um mundo que só anda com o jogador presente pode parecer parado. A mitigação proposta é o passo único por morador ao abrir a sessão, mais a rotina por faixa da t3. Só o playtest diz se basta.
- **Risco de escopo:** laços, memória, objetivos, iniciativa e compromisso somam cinco estruturas novas. A `r6r6t4` deve conferir quais já cabem no núcleo `src/lib/rpg/` e no `CharacterState` do W06 antes de criar tipo novo.

## 12. Referências

Todas consultadas em 04/12/2026. Código e dados trazem a licença. Nenhum texto, asset ou regra foi copiado.

**Eventos e narrativa**
- Short, E. (2019). *Storylets: You Want Them*. https://emshort.blog/2019/11/29/storylets-you-want-them/
- Short, E. (2016). *Beyond Branching: Quality-Based, Salience-Based, and Waypoint Narrative Structures*. https://emshort.blog/2016/04/12/beyond-branching-quality-based-and-salience-based-narrative-structures/
- Kreminski, M., e Wardrip-Fruin, N. (2018). *Sketching a Map of the Storylets Design Space*. ICIDS 2018. https://doi.org/10.1007/978-3-030-04028-4_14 · https://mkremins.github.io/publications/Storylets_SketchingAMap.pdf
- Kennedy, A. *I've stopped talking about quality-based narrative, I've started talking about resource narratives*. https://weatherfactory.biz/qbn-to-resource-narratives/
- Ruskin, E. (2012). *AI-driven Dynamic Dialog through Fuzzy Pattern Matching*. GDC. https://www.gdcvault.com/play/1015528/AI-driven-Dynamic-Dialog-through
- Riedl, M., e Bulitko, V. (2013). *Interactive Narrative: An Intelligent Systems Approach*. AI Magazine 34(1). https://doi.org/10.1609/aimag.v34i1.2449
- Booth, M. (2009). *The AI Systems of Left 4 Dead*. https://steamcdn-a.akamaihd.net/apps/valve/2009/ai_systems_of_l4d_mike_booth.pdf
- Stardew Valley Wiki. *Festivals* e *Calendar*. https://stardewvalleywiki.com/Festivals · https://stardewvalleywiki.com/Calendar
- Nookipedia. *Event* e *Cockroach*. https://nookipedia.com/wiki/Event · https://nookipedia.com/wiki/Cockroach

**Simulação social**
- McCoy, J., Treanor, M., Samuel, B., Reed, A., Mateas, M., e Wardrip-Fruin, N. (2014). *Social Story Worlds With Comme il Faut*. IEEE TCIAIG 6(2). https://doi.org/10.1109/TCIAIG.2014.2304692
- *Prom Week*. https://promweek.soe.ucsc.edu/
- Ensemble. https://github.com/ensemble-engine/ensemble (BSD-4-Clause, variante UC; JavaScript)
- *Versu*. https://versu.com/
- Ryan, J., Summerville, A., Mateas, M., e Wardrip-Fruin, N. (2015). *Toward Characters Who Observe, Tell, Misremember, and Lie*. AIIDE Workshop 11(3). https://doi.org/10.1609/aiide.v11i3.12825 · https://cdn.aaai.org/ojs/12825/12825-52-16341-1-2-20201228.pdf
- talktown. https://github.com/james-owen-ryan/talktown (MIT; Python)
- neighborly. https://github.com/ShiJbey/neighborly (MIT; Python; arquivado)
- Graham, D. *An Introduction to Utility Theory*. Game AI Pro, cap. 9. http://www.gameaipro.com/GameAIPro/GameAIPro_Chapter09_An_Introduction_to_Utility_Theory.pdf
- Mark, D., e Dill, K. (2010). *Improving AI Decision Modeling Through Utility Theory*. GDC. https://www.gdcvault.com/play/1012410/Improving-AI-Decision-Modeling-Through
- Forbus, K., e Wright, W. *Some notes on programming objects in The Sims*. https://www.qrg.northwestern.edu/papers/Files/Programming_Objects_in_The_Sims.pdf
- Evans, R. (2010). *Modeling Individual Personalities in The Sims 3*. GDC. https://www.gdcvault.com/play/1012450/Modeling-Individual-Personalities-in-The
- Park, J. S., et al. (2023). *Generative Agents: Interactive Simulacra of Human Behavior*. UIST. https://arxiv.org/abs/2304.03442

**Compromissos e reparação**
- Blum-Kulka, S., e Olshtain, E. (1984). *Requests and Apologies: A Cross-Cultural Study of Speech Act Realization Patterns (CCSARP)*. Applied Linguistics 5(3). https://doi.org/10.1093/applin/5.3.196
- Game Developer. *Inside the thoughtful design of Thunder Lotus' Spiritfarer*. https://www.gamedeveloper.com/design/inside-the-thoughtful-design-of-thunder-lotus-i-spiritfarer-i-
- DBLTAP. *Meet Your Adorable New Spirit Family in Spiritfarer*. https://www.dbltap.com/posts/meet-your-adorable-new-spirit-family-in-spiritfarer-01e5wx7rj0jy
- PC Gamer. *Boyfriend Dungeon will update with 'more accurate' content warning about stalking*. https://www.pcgamer.com/boyfriend-dungeon-will-update-with-more-accurate-content-warning-about-stalking/
- Wikipedia. *Tokimeki Memorial*. https://en.wikipedia.org/wiki/Tokimeki_Memorial

**Ausência, padrões enganosos e avisos**
- Kill Screen. *No! Please don't take the weeds out of Animal Crossing*. https://www.killscreen.com/rip-animal-crossing-weeds/
- Game Developer. *GDC: Blizzard's Core Game Design Concepts*. https://www.gamedeveloper.com/game-platforms/gdc-blizzard-s-core-game-design-concepts
- Madigan, J. (2010). *Framing and World of Warcraft's Rest System*. https://www.psychologyofgames.com/2010/03/framing-and-world-of-warcrafts-rest-system/
- Silverman, J., e Barasch, A. (2023). *On or Off Track: How (Broken) Streaks Affect Consumer Decisions*. Journal of Consumer Research 49(6). https://doi.org/10.1093/jcr/ucac029
- DarkPattern.games. *Daily Rewards*. https://www.darkpattern.games/pattern/12/daily-rewards.html
- Pielot, M., Church, K., e de Oliveira, R. (2014). *An in-situ study of mobile phone notifications*. MobileHCI. https://doi.org/10.1145/2628363.2628364
- Mehrotra, A., et al. (2016). *My Phone and Me*. CHI. https://doi.org/10.1145/2858036.2858566
- Fitz, N., et al. (2019). *Batching smartphone notifications can improve well-being*. Computers in Human Behavior 101. https://doi.org/10.1016/j.chb.2019.07.016
- Yancey, K., e Settles, B. (2020). *A Sleeping, Recovering Bandit Algorithm for Optimizing Recurring Notifications*. KDD. https://research.duolingo.com/papers/yancey.kdd20.pdf
- Gray, C., et al. (2018). *The Dark (Patterns) Side of UX Design*. CHI. https://doi.org/10.1145/3173574.3174108
- Mathur, A., et al. (2019). *Dark Patterns at Scale*. CSCW. https://doi.org/10.1145/3359183 · https://arxiv.org/abs/1907.07032
- EDPB. *Guidelines 03/2022 on deceptive design patterns in social media platform interfaces*. https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en
- Regulamento (UE) 2022/2065, art. 25. https://eur-lex.europa.eu/eli/reg/2022/2065/oj
- FTC (2022). *FTC Report Shows Rise in Sophisticated Dark Patterns Designed to Trick and Trap Consumers*. https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers
- web.dev. *Permission UX*. https://web.dev/articles/push-notifications-permissions-ux
- Apple. *Managing notifications*. https://developer.apple.com/design/human-interface-guidelines/managing-notifications
- Android Developers. *About notifications*. https://developer.android.com/develop/ui/views/notifications
- WebKit. *Web Push for Web Apps on iOS and iPadOS*. https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/

**Crises e episódios históricos**
- OMS (2011). *Psychological first aid: Guide for field workers*. https://www.who.int/publications/i/item/9789241548205
- Solinska-Nowak, A., et al. (2018). *An overview of serious games for disaster risk management*. IJDRR 31. https://doi.org/10.1016/j.ijdrr.2018.09.001
- UNDRR. *Stop Disasters!* https://www.stopdisastersgame.org/
- Conselho da Europa. *CEFR Descriptors* (Volume Complementar, mediação). https://www.coe.int/en/web/common-european-framework-reference-languages/cefr-descriptors
- BBK. *Warn-App NINA*. https://www.bbk.bund.de/DE/Warnung-Vorsorge/Warn-App-NINA/warn-app-nina_node.html · https://warnung.bund.de/
- DWD. *Warnungen aktuell*. https://www.dwd.de/DE/wetter/warnungen/warnWetter_node.html
- Wikipedia. *Keep Talking and Nobody Explodes*, *Eastshade*, *Alba: A Wildlife Adventure*, *Spiritfarer*, *Disaster Report*. https://en.wikipedia.org/wiki/Keep_Talking_and_Nobody_Explodes · https://en.wikipedia.org/wiki/Eastshade · https://en.wikipedia.org/wiki/Alba:_A_Wildlife_Adventure · https://en.wikipedia.org/wiki/Spiritfarer · https://en.wikipedia.org/wiki/Disaster_Report
- Crookall, D. (2010). *Serious Games, Debriefing, and Simulation/Gaming as a Discipline*. Simulation & Gaming 41(6). https://doi.org/10.1177/1046878110390784
- bpb. *Beutelsbacher Konsens*. https://www.bpb.de/die-bpb/ueber-uns/auftrag/51310/beutelsbacher-konsens/
- Stiftung Digitale Spielekultur. *Initiative: Erinnern mit Games*, manual, dez perguntas-guia e banco de jogos. https://www.stiftung-digitale-spielekultur.de/project/initiative-erinnern-mit-games/ · https://www.stiftung-digitale-spielekultur.de/publications/handbuch-erinnern-mit-games/ · https://www.stiftung-digitale-spielekultur.de/publications/booklet-erinnern-mit-games-zehn-leitfragen-zur-digitalen-erinnerungskultur/ · https://www.stiftung-digitale-spielekultur.de/games-erinnerungskultur/
- USK (09/08/2018). *USK berücksichtigt bei Altersfreigabe von Spielen künftig Sozialadäquanz*. https://usk.de/usk-beruecksichtigt-bei-altersfreigabe-von-spielen-kuenftig-sozialadaequanz/
- PC Gamer. *"Slave Tetris" cut from Playing History 2—Slave Trade after backlash*. https://www.pcgamer.com/slave-tetris-cut-from-playing-history-2slave-trade-after-backlash/ · https://en.wikipedia.org/wiki/Playing_History_2_-_Slave_Trade
- *Attentat 1942*. https://attentat1942.com/
- *When Rivers Were Trails*. https://indianlandtenure.itch.io/when-rivers-were-trails
- Ubisoft. *Discovery Tour*. https://www.ubisoft.com/en-us/game/assassins-creed/discovery-tour
- McCall, J. *Gaming the Past*. https://gamingthepast.net/

**Do repositório:** `docs/rpg-visao-backlog.md` (em `origin/main`), `ROADMAP.md`, `DECISIONS.md` (D-01, D-02, D-52, D-84), `FINDINGS.md`, `src/lib/scenario/memory.ts`, e as entregas da missão listadas na seção 2.
