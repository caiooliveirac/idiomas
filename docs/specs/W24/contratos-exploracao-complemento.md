# W24 · Contratos de exploração: numeração canônica e complemento (r4t1, #176)

> Referência; a fonte da verdade é src/lib/rpg. Este documento é uma proposta de 12/2026, não foi implementado como está e, onde divergir do código, vale o código.

Situação em 04/12/2026. Documento de proposta para a revisão do dono. Nada aqui está implementado e nenhum arquivo fora de `docs/` mudou. O requisito continua em [docs/rpg-visao-backlog.md](https://github.com/caiooliveirac/idiomas/blob/e73db47/docs/rpg-visao-backlog.md) (hoje só na `main`); este documento o referencia, não o substitui.

Ele faz duas coisas:

1. Fixa qual das duas listas RPG-16 a RPG-20 vale e mostra para onde foi cada critério de aceite da outra.
2. Propõe os contratos que ainda não tinham nome: `Inventory`, `Recipe`, `LearningEvidence`, `LanguageProfile` e o schema de quest do diretor (`DirectorQuest`, RPG-21), com invariantes e fixtures.

## 0. Base consultada e o que não existia

| Fonte | Revisão | Uso |
|---|---|---|
| Backlog `docs/rpg-visao-backlog.md` | `origin/main@e73db47` (lido inteiro, 121 linhas) | requisito |
| Núcleo `src/lib/rpg/{items,collections,quest,validate,pilot}.ts` | `origin/main@801d8be` (PR #201) | definição de fato de item, coleção, grafo, ajuda e viagem |
| Mapa `docs/rpg-mapa-execucao.md` | `origin/main@801d8be` | quem está com cada item; notação 16a/16b |
| Pesquisa r3r3t2 (#175, PR #190) | [pesquisa-anti-softlock-e-perfil.md](pesquisa-anti-softlock-e-perfil.md) neste branch | invariantes, falhas, perfil por idioma |
| Pesquisa do diretor r2t2 (#173, PR #193) | `origin/agente/173-…:docs/specs/W24/pesquisa-diretor.md`, fora da `mission/168` | inventário do que o diretor reaproveita |
| Código do app | este branch (`src/` igual a `5e9be27`, mais o timeout de `lex.test.ts`) | toda afirmação "hoje no código" |

Três entregas citadas no enunciado **não existem em nenhuma ref** consultada (`git ls-tree` em todas as branches remotas, busca por `docs/specs/W24*`): r3r3t3 (contratos de Item, Collection, QuestGraph, Hint e Travel), r2t1 (inventário C0) e r2t3 (contratos RPG-01). O plano as mostra como bloqueada, rodando e em espera. Por isso a seção 4 faz a referência cruzada com o núcleo da PR #201, que é onde esses cinco conceitos estão definidos hoje, e deixa escrito o que a r3r3t3 e a r8t1 precisam respeitar. O núcleo está na `main` e ainda não na `mission/168`; cito sempre com a revisão.

Convenção de marcação neste documento: **[código]** é fato conferido no arquivo e símbolo citados; **[proposta]** é desenho novo, sujeito à revisão.

## 1. Numeração canônica de RPG-16 a RPG-21

### 1.1 Decisão

Vale a lista da seção "Direção de produto aprovada pelo dono — exploração, coleções e viagens" (commit `f8e6001`, linhas 73–78 do backlog em `e73db47`). É a mais recente das duas, é a única que tem RPG-21 e é a que o dono citou no último pedido.

A lista da seção "Adendo de direção aprovado pelo dono — descoberta, viagens e coleções" (commit `f10ae23`, linhas 54–58) deixa de ter números próprios. Quando for preciso citá-la, use **AD-16 a AD-20** (AD de adendo), nunca "RPG-16" sem qualificar. No mapa de execução, "16a" equivale a AD-16 e "16b" a RPG-16.

Nenhum critério da lista antiga foi descartado. Os que a lista canônica não repete viram **critérios herdados** do ID canônico de destino, com sufixo `h` (ex.: `RPG-18.h2`), e passam a valer como critérios de aceite dele. Remover qualquer um continua dependendo de decisão explícita do dono (backlog, linha 25).

| ID canônico | Prioridade | Título (lista canônica) |
|---|---|---|
| RPG-16 | P0 | Inventário, itens e loot não-combate |
| RPG-17 | P0 | Coleções e fabricação |
| RPG-18 | P0 | Motor de missões resiliente |
| RPG-19 | P0/P1 | Aventura entre idiomas |
| RPG-20 | P1 | Curadoria de enigmas, coleções e comércio |
| RPG-21 | P0 | Diretor e verificação transversal |

Mudança de prioridade que a decisão traz: fabricação era P1 em AD-19 e passa a P0 dentro de RPG-17. Vale a prioridade canônica.

### 1.2 Critérios da lista canônica, com identificador

Cada critério recebe um identificador estável para o rastreio (r4t4). O texto é o do backlog, só partido em itens.

| ID | Critérios próprios |
|---|---|
| RPG-16 | `.1` catálogo versionado com origem, usos, raridade e aquisição · `.2` stacks e únicos · `.3` itens de missão protegidos · `.4` inspecionar item · `.5` persistência · `.6` testar coleta, troca, consumo, recarga e não duplicação · `.7` itens reais no cenário e no diálogo · `.8` sem lootbox paga · `.9` complementa RPG-06 |
| RPG-17 | `.1` conjuntos com peças · `.2` receitas e insumos · `.3` recompensa útil · `.4` álbum ou exposição · `.5` progressão sem grind · `.6` uma coleção completável localmente · `.7` uma coleção estendida entre regiões · `.8` duas maneiras de adquirir pelo menos uma peça · `.9` crafting com transação atômica · `.10` fronteiras com RPG-06/07/12 |
| RPG-18 | `.1` grafo validado · `.2` precondições e efeitos · `.3` diário · `.4` pistas graduais · `.5` fallback · `.6` abandonar e retomar · `.7` checkpoint · `.8` simular caminho válido · `.9` simular falhas: NPC indisponível, item perdido, dinheiro insuficiente, resposta inesperada, desconexão, idioma difícil, duplicação · `.10` toda quest principal demonstrada tem final alcançável, inclusive assistido · `.11` sem falsa evidência de maestria · `.12` complementa RPG-08 |
| RPG-19 | `.1` contrato de viagem e portais · `.2` handoff de quest · `.3` perfil linguístico por região · `.4` fixture de segundo idioma em C1 · `.5` aventura Freiburg → região secundária → Freiburg em C2/C3, depois da integração · `.6` saída garantida · `.7` alternativa local até a região existir · `.8` testar nível zero/A1 e nível mais alto · `.9` eventos isolados por idioma · `.10` inventário persistente · `.11` pistas e tradução · `.12` não escalar mapa para provar contrato |
| RPG-20 | `.1` biblioteca de padrões (entrevista, pistas cruzadas, carta, lacuna, palavras cruzadas, encomenda, troca, receita, rota) · `.2` conteúdo cultural com fontes e licenças · `.3` pelo menos 2 modalidades de negócio simuladas · `.4` 3 tipos de coleções · `.5` revisar naturalidade de nomes, diálogos e efeitos de skills com playtest · `.6` priorizar ações úteis no cotidiano · `.7` não fechar classe só por nome |
| RPG-21 | `.1` schema de quest com locale · `.2` dificuldade narrativa separada da linguística · `.3` ajuda graduada · `.4` variantes por CEFR · `.5` parâmetros de interesses · `.6` seed · `.7` validação estática e simulação · `.8` deduplicação · `.9` fontes · `.10` custo · `.11` logs · `.12` fallback curado · `.13` teste com duas línguas e níveis diferentes · `.14` sem hardcode de conhecimento do dono · `.15` complementa RPG-09/10 |

### 1.3 Crosswalk: para onde foi cada critério da lista antiga

"Coberto por" quer dizer que o texto canônico já pede a mesma coisa. "Herdado" quer dizer que o texto canônico não repete o critério e ele entra com o identificador indicado.

**AD-16 · Itens e coleções (P0)** → RPG-16 e RPG-17

| Critério antigo | Destino | Situação |
|---|---|---|
| catálogo tipado | RPG-16.1 | coberto |
| proveniência | RPG-16.1 (origem) e **RPG-16.h1**: a procedência fica gravada por exemplar obtido, não só no catálogo (INV-11 e INV-12 da 2.2: por aquisição, também para empilhável) | herdado |
| inventário e uso | RPG-16.2, RPG-16.6 (consumo) | coberto |
| diário de coleção | RPG-17.4 e **RPG-17.h1**: o progresso da coleção aparece no diário, com pista das peças que faltam | herdado |
| recompensa concreta | RPG-17.3 | coberto |
| teste: conjunto de 3 itens | **RPG-17.h2**: a coleção local demonstrada tem 3 peças | herdado |
| teste: duplicatas | RPG-16.2, RPG-16.6 (não duplicação) | coberto |
| teste: persistência | RPG-16.5, RPG-16.6 (recarga) | coberto |
| teste: proteção e recuperação de itens críticos | RPG-16.3 (proteção) e **RPG-16.h2**: item crítico perdido por falha tem recuperação, sem segunda cópia | herdado |
| teste: uso em fabricação | RPG-17.2, RPG-17.9 | coberto |
| vincular a RPG-06/12 | RPG-16.9 (RPG-06), RPG-17.10 (RPG-06/07/12) e **RPG-16.h3**: vínculo de RPG-16 com RPG-12 | herdado |

**AD-17 · Resiliência de quests (P0)** → RPG-18, com partes em RPG-19 e RPG-21

| Critério antigo | Destino | Situação |
|---|---|---|
| grafo | RPG-18.1 | coberto |
| validador | RPG-18.1, RPG-21.7 | coberto |
| checkpoints | RPG-18.7 | coberto |
| ajuda escalonada | RPG-18.4, RPG-21.3 | coberto |
| rotas alternativas | RPG-18.5 e **RPG-18.h1**: a quest demonstrada tem rota alternativa de verdade, não só fallback técnico (ver também RPG-22) | herdado |
| teste de todos os estados alcançáveis no slice | **RPG-18.h2**: a simulação enumera todos os estados alcançáveis do slice, não só um caminho feliz e uma lista de falhas | herdado |
| teste: pistas suficientes | **RPG-18.h3**: as pistas disponíveis bastam para inferir a resposta (validação V-09 da seção 3) | herdado |
| teste: NPC ausente | RPG-18.9 | coberto |
| teste: item perdido | RPG-18.9 | coberto |
| teste: saldo insuficiente | RPG-18.9 | coberto |
| teste: viagem interrompida | RPG-19.6 e **RPG-19.h1**: viagem interrompida no meio retoma na origem ou no destino sem cobrar nem entregar duas vezes | herdado |
| teste: reinício | **RPG-18.h4**: reiniciar a quest não duplica ganho nem deixa estado órfão | herdado |
| teste: reload | RPG-18.7, RPG-18.9 (desconexão) e **RPG-18.h5**: recarregar a página no meio de um passo | herdado |
| teste: duplicação de recompensa | RPG-18.9 | coberto |
| teste: IA ou voz offline | RPG-18.5, RPG-21.12 e **RPG-18.h6**: a quest começa e termina com IA e voz indisponíveis | herdado |
| teste: abandono | RPG-18.6 | coberto |
| nenhuma falha conhecida deixa o jogador sem caminho de recuperação | RPG-18.10 e **RPG-18.h7**: vale para toda falha conhecida, em todo estado, não só para o final | herdado |
| vincular a RPG-08/09 | RPG-18.12 (RPG-08), RPG-21.15 (RPG-09) e **RPG-18.h8**: vínculo de RPG-18 com RPG-09 | herdado |

**AD-18 · Travessia entre idiomas (P0/P1)** → RPG-19

| Critério antigo | Destino | Situação |
|---|---|---|
| protótipo controlado com Freiburg e segundo destino | RPG-19.4, RPG-19.5, RPG-19.7 | coberto |
| ida e volta motivadas por pista, item ou NPC | RPG-19.2 e **RPG-19.h2**: a ida e a volta têm motivo narrativo declarado na quest | herdado |
| testar perfis CEFR distintos, incluindo A0/A1 | RPG-19.8, RPG-21.13 | coberto |
| tradução e pistas | RPG-19.11 | coberto |
| retorno garantido | RPG-19.6 | coberto |
| histórico de cada língua intacto | RPG-19.9 | coberto |
| integração com #122 e RPG-15 | RPG-19.5 e **RPG-19.h3**: a integração é com o motor de regiões da #122, e o pacote de região segue RPG-15 | herdado |
| não expandir 25 mapas antes de validar | RPG-19.12 | coberto |

**AD-19 · Descoberta e fabricação (P1)** → RPG-17, com partes em RPG-16 e RPG-20

| Critério antigo | Destino | Situação |
|---|---|---|
| coleta | RPG-16.6 | coberto |
| encomendas | RPG-20.1 (padrão encomenda) e **RPG-16.h4**: encomenda é uma forma de aquisição prevista no catálogo | herdado |
| receitas | RPG-17.2 | coberto |
| troca | RPG-16.6, RPG-20.1 | coberto |
| montagem de colecionáveis | RPG-17.1, RPG-17.9 | coberto |
| pelo menos uma cadeia de itens com recompensa não monetária | RPG-17.3 e **RPG-17.h3**: a cadeia demonstrada paga em algo que não é moeda | herdado |
| caminhos de aquisição alternativos | RPG-17.8 | coberto |
| utilidade real | RPG-17.3 | coberto |
| economia simples, sem depender de multiplayer | **RPG-17.h4**: a cadeia fecha só com NPCs, sem mercado de jogadores | herdado |
| vincular a RPG-06/12/16 | RPG-17.10 e **RPG-17.h5**: vínculo de RPG-17 com RPG-16 | herdado |

**AD-20 · Curadoria de aventura e classes (P1)** → RPG-20

| Critério antigo | Destino | Situação |
|---|---|---|
| avaliar jogos de exploração, coleção e crafting (Ragnarok, Stardew Valley, Palia, Zelda, Pokémon), com licenças e fontes | RPG-20.2 e **RPG-20.h1**: estudo comparado desses jogos como referência de mecânica, registrado com fontes | herdado, **sem dono**: a parte r3r3t1 (#174), que faria esse estudo, falhou |
| prototipar primeiro as mecânicas e testar o interesse do dono | RPG-20.5 e **RPG-20.h2**: protótipo de mecânica antes de qualquer nome | herdado |
| só então aprovar nomes convencionais e efeitos de skills, classes e job | RPG-20.7 | coberto |
| cada skill precisa de ação, efeito, frequência e razão para subir de nível | **RPG-20.h3** | herdado |
| rejeitar nomes artificiais e habilidades que só abrem conversa sem consequência | **RPG-20.h4** | herdado |
| vincular a RPG-07/13 | **RPG-20.h5**: vínculo de RPG-20 com RPG-07 e RPG-13 | herdado |

**RPG-21** não tem antecessor na lista antiga. Recebe de AD-17 o validador e o fallback sem IA (já contados acima em RPG-21.7 e RPG-21.12).

Conferência: AD-16 tem 11 critérios, AD-17 tem 18, AD-18 tem 8, AD-19 tem 10 e AD-20 tem 6. São 53, todos com destino nas tabelas. São 25 critérios herdados: RPG-16.h1–h4, RPG-17.h1–h5, RPG-18.h1–h8, RPG-19.h1–h3, RPG-20.h1–h5.

### 1.4 Entregas que usaram a numeração antiga ou mista

| Entrega | O que usa | Leitura correta |
|---|---|---|
| Núcleo `src/lib/rpg/collections.ts` (cabeçalho, `origin/main@801d8be`) | "RPG-16/17/19 do backlog" | antiga: o 19 é AD-19 (descoberta e fabricação). Canônico: RPG-16/17 |
| Núcleo `quest.ts` e `validate.ts` (cabeçalhos) | "RPG-17/18 do backlog" | mista: o 17 é AD-17 (resiliência). Canônico: RPG-18 |
| Núcleo `pilot.ts` (cabeçalho) | "RPG-16..19/22" | serve nas duas leituras. Canônico: RPG-16 a RPG-19 e RPG-22 |
| Núcleo `rpg.test.ts` | "inventário (RPG-16)", "coleção (RPG-16/17)" | já canônico |
| `docs/rpg-mapa-execucao.md` | linhas "16a/16b", "17a/17b/18b", "18a/19b", "19a/17b", "21b" | trocar por RPG-16, RPG-17, RPG-18, RPG-19, RPG-21; tarefa da r8t3 |
| r3r3t2 · [pesquisa-anti-softlock-e-perfil.md](pesquisa-anti-softlock-e-perfil.md) e r3r3t2.md (no histórico de mission/168, commit 7e2cbb9) | as duas listas, sempre com a seção de origem ("adendo:" ou "direção:") | sem ambiguidade; "adendo: RPG-n" = AD-n |
| r5r5t1 · [pesquisa-vinculos-multirrota.md](pesquisa-vinculos-multirrota.md), linhas 43–44 | "RPG-16/17 — Itens, coleções e fabricação" e "RPG-17/19 — Descoberta, coleções e fabricação" | a segunda é mista (19 = AD-19). Canônico: RPG-17 nas duas |
| r6r6t1 e r7r7t1 · [pesquisa-episodios-historicos.md](pesquisa-episodios-historicos.md), [pesquisa-calendario-profissoes.md](pesquisa-calendario-profissoes.md) | "RPG-18/19" para viagem entre regiões | mista (18 = AD-18). Canônico: RPG-19 |
| r2t2 · `pesquisa-diretor.md` (branch da #173) | "RPG-17/18" para ajuda e anti-softlock; "RPG-16" para itens protegidos; "RPG-21" | o 17 é AD-17. Canônico: RPG-18 |
| `ROADMAP.md`, seção "Frente RPG" | "backlog obrigatório RPG-01 a RPG-20" | desatualizado: o backlog vai até RPG-31. Fica para a r4t4/r8t3, porque o arquivo está fora de `docs/` |

Nenhum desses documentos foi reescrito aqui. A r4t4 e a r8t3 aplicam a tabela ao reconciliar o rastreio.

## 2. Contratos complementares

### 2.1 Convenções

- Todo documento persistido tem `v` (versão do schema, inteiro). Leitor que encontra `v` maior do que conhece não grava por cima: abre em modo de leitura e avisa. Migração é função pura `vN → vN+1`, com fixture do formato antigo.
- **[proposta] Estado de mundo é neutro de idioma.** Inventário, receitas conhecidas e andamento de quests ficam num agregado único fora de `l-<lang>/`, em `rpg/save`, gravado de uma vez. O motivo: um item obtido na França é usado em Freiburg, e o backlog pede inventário persistente na viagem (RPG-19.10). **Evidência de aprendizagem nunca vai para esse agregado**: ela vai para o log do idioma da interação, `l-<lang>/events/…`. Assim a regra do repositório ("nunca misture dados entre idiomas") continua valendo para tudo o que é dado linguístico. Precedente de documento fora de `l-<lang>/`: `db.put('global', …)` em `src/state.tsx` (`saveGlobal`) **[código]**.
- Agregado único porque o sync de documento genérico é "último a gravar vence" por timestamp, e três documentos separados poderiam ressuscitar saldo ou item depois de uma falha (r3r3t2, seção "Persistência, recarga e idempotência").
- Nomes de campo: `Inventory` e `Recipe` seguem o vocabulário em português do núcleo (`obter`, `usar`, `trocar`, `protegido`, `unico`). `LearningEvidence` e `LanguageProfile` seguem o inglês curto de `LearningEvent` (`lang`, `modality`, `result`, `hints`), porque se projetam nele.
- Nenhum contrato abaixo paga XP, concede nível ou altera `LearningEvent`. A regra D-43 só é acionada se a implementação tocar `src/lib/events.ts` ou `src/contracts/**`, e a proposta foi desenhada para não tocar.

### 2.2 `Inventory` v1 **[proposta]**

Ponto de partida **[código]**: o núcleo tem `Inventory { items: Record<string, number>; ops: string[] }` e `applyOp` em `src/lib/rpg/items.ts` (`origin/main@801d8be`). `applyOp` é tudo ou nada, ignora operação já aplicada (`inv.ops.includes(op.id)`), recusa `vender` e `descartar` de item `protegido` e limita item `unico` a 1. Falta nele: versão, revisão para concorrência, procedência por aquisição (único e empilhável), razão auditável (só guarda os ids das operações) e regra para `recuperar` (o tipo `OpKind` tem o valor, `applyOp` não o trata de modo especial).

```ts
/** Documento persistido dentro de rpg/save. Neutro de idioma. */
interface InventoryV1 {
  v: 1
  owner: string                       // id estável do jogador; 'local' enquanto for single-player
  rev: number                         // revisão; cresce 1 a cada lançamento aplicado
  stacks: Record<ItemId, number>      // empilháveis: inteiro ≥ 1; chave ausente = zero
  uniques: Record<ItemId, UniqueHeld> // únicos: no máximo um exemplar por item
  ledger: LedgerEntry[]               // razão append-only; a verdade do inventário
}
/** Procedência de uma aquisição: onde, de quem, por qual quest ou receita. */
interface Origem { regiao: string; npc?: string; lugar?: string; quest?: string; receita?: string }
interface UniqueHeld {
  iid: string                         // identidade do exemplar, estável: '<item>#<n>', n = vez em que o item entrou
  op: string                          // lançamento que o trouxe
  t: number
  origem: Origem                      // cópia da `origem` do lançamento `op`
  protegido: boolean                  // catálogo no momento da obtenção, ou herdado das peças consumidas (INV-6)
}
/** Parte de uma saída de empilhável: quantas unidades saíram do lote aberto pelo lançamento `op`. */
interface LoteRef { op: string; qtd: number }
interface LedgerEntry {
  op: string                          // chave de idempotência, única no razão
  rev: number                         // revisão que este lançamento criou
  kind: 'obter' | 'usar' | 'trocar' | 'comprar' | 'vender' | 'descartar' | 'recuperar'  // OpKind do núcleo
  t: number
  add?: Record<ItemId, number>
  remove?: Record<ItemId, number>
  origem?: Origem                     // obrigatória quando há `add`: vale para tudo o que este lançamento trouxe
  lotes?: Record<ItemId, LoteRef[]>   // obrigatório para cada empilhável em `remove`: de que aquisições saiu
}
/** Todo pedido de mudança chega como comando; a resposta é dado, nunca exceção. */
interface InventoryCommand { v: 1; op: string; kind: LedgerEntry['kind']; expectedRev: number; t: number; add?: Record<ItemId, number>; remove?: Record<ItemId, number>
  origem?: Origem                     // obrigatória quando há `add`
  lotes?: Record<ItemId, LoteRef[]>   // opcional: escolhe os lotes; ausente = o mais antigo primeiro (INV-12)
}
type InventoryResult = { ok: true; inv: InventoryV1; repetida: boolean } | { ok: false; inv: InventoryV1; motivo: string }
```

Invariantes:

| # | Invariante | Como se testa |
|---|---|---|
| INV-1 | Quantidades são inteiros positivos e todo id existe no catálogo. | leitura do documento; fixture |
| INV-2 | Item `unico` do catálogo só aparece em `uniques`; empilhável só em `stacks`. Nunca nos dois. | fixture |
| INV-3 | **Não perda e não duplicação:** para cada item, a quantidade em mãos é a soma de `add` menos a soma de `remove` no razão. Nada aparece nem some sem lançamento. | recalcular a projeção a partir do razão e comparar |
| INV-4 | **Idempotência:** cada `op` entra no razão no máximo uma vez. Reenviar um comando já aplicado devolve `ok` com `repetida: true` e o mesmo documento. | repetir comando; recarregar e repetir |
| INV-5 | **Atomicidade:** um comando aplica tudo ou nada. Falha devolve o documento de entrada intacto e um motivo em português. | comando com insumo faltando |
| INV-6 | **Item de missão protegido:** item `protegido` não sai por `vender`, `descartar` nem `trocar` fora de quest. Só sai por `usar`, quando a receita, a coleção ou a quest que o consome está nos `usos` do item. O produto de uma montagem que consome peças protegidas nasce protegido. | tentar cada saída proibida |
| INV-7 | **Recuperação sem segunda cópia:** `recuperar` só é aceito para item protegido que o razão mostra como obtido, que não está em mãos e que não foi consumido por um `usar` legítimo. O exemplar volta com o mesmo `iid` e o lançamento `recuperar` repete a `origem` da aquisição original. | perder por falha injetada, recuperar, tentar recuperar de novo |
| INV-8 | O inventário não tem campo de idioma e não guarda evidência. O nome exibido vem do catálogo. | leitura do schema |
| INV-9 | **Concorrência:** comando com `expectedRev` diferente de `rev` é recusado sem efeito, salvo se o `op` já está no razão (aí vale INV-4). `rev` é igual ao número de lançamentos. | duas abas; fixture |
| INV-10 | O jogador só vê "feito" depois que o agregado foi gravado. Falha de gravação deixa o comando pendente, nunca confirmado. | corte antes e depois da gravação |
| INV-11 | **Procedência por aquisição (RPG-16.h1):** todo lançamento com `add` tem `origem`, uma só; o que vem de duas origens são dois lançamentos. Para empilhável, cada lançamento que o traz abre um **lote** `(op, item)` com a quantidade e a `origem` do lançamento. O saldo de um lote é o que entrou menos o que os `lotes` de saídas posteriores tiraram dele; nunca fica negativo, e a soma dos saldos dos lotes de um item é igual a `stacks[item]`. Para único, `uniques[item].origem` é igual à `origem` do lançamento `uniques[item].op`. Comando com `add` e sem `origem` é recusado. | recalcular os lotes abertos a partir do razão e comparar com `stacks`; entrada sem origem |
| INV-12 | **Consumo por lote:** toda saída de empilhável grava em `lotes[item]` de que lotes saiu, somando exatamente a quantidade removida, sem lote repetido. Se o comando não nomeia lotes, sai primeiro o mais antigo (menor `rev`), seguindo até completar. O comando pode nomear os lotes quando a ficção pede um exemplar específico ("os morangos da Frau Yilmaz"). Lote inexistente, de outro item ou sem saldo recusa o comando sem efeito. A escolha fica gravada no lançamento e nunca é recalculada. Único não usa `lotes`: o lote dele é o próprio `uniques[item].op`. | saída sem lote nomeado, com lote nomeado e com lote sem saldo |

Onde a procedência do empilhável fica gravada: no razão, que é persistido inteiro. `stacks` continua sendo só o total, uma projeção para leitura rápida, como `uniques`. Os lotes abertos são outra projeção do mesmo razão (entradas com `origem` menos as saídas com `lotes`), e é ela que a tela de inspeção do item (RPG-16.4) mostra: "2 da oficina do pátio, 1 de Herr Brandt". Não há um segundo mapa de lotes no documento para não criar duas verdades que possam divergir.

Relação com o núcleo: `items` do núcleo é `stacks` mais um `1` para cada chave de `uniques`; `ops` é a lista de `ledger[].op`. A função de projeção é trivial e mantém `applyOp`, `montar`, `step` e `validate` funcionando sem mudança. Diferença a registrar: quando chega um item `unico` que já está em mãos, o `applyOp` do núcleo aceita a operação e descarta o excedente; este contrato recusa o comando inteiro (R-9), para que uma fabricação não gaste insumo sem entregar produto. O que o contrato pede ao núcleo fica na seção 4.

Em aberto: compactação do razão quando ficar grande (proposta: fotografia do estado, mais o conjunto de `op` já aplicados para manter INV-4, mais os lotes abertos com saldo e `origem` para manter INV-11 e INV-12); dono do `owner` quando houver mais de um jogador.

Fixture: [fixtures/inventory.exemplo.json](fixtures/inventory.exemplo.json), com catálogo de apoio em [fixtures/catalogo.exemplo.json](fixtures/catalogo.exemplo.json). As ripas (`holzleiste`) vêm de duas origens, a oficina e Herr Brandt, e a troca dos morangos grava o lote de onde saiu.

### 2.3 `Recipe` v1 **[proposta]**

Ponto de partida **[código]**: o núcleo só fabrica por `montar(inv, col, cat)` em `src/lib/rpg/collections.ts`: consome uma unidade de cada peça de uma `CollectionDef`, entrega `col.produto` e usa a chave fixa `` `montar:${col.id}` ``. Não há receita com quantidades, ferramenta que não se gasta nem fabricação repetível.

```ts
interface RecipeV1 {
  v: 1
  id: string
  version: number                     // muda quando insumo ou produto muda
  kind: 'fabricar' | 'montar'         // 'montar' = a montagem de coleção do núcleo, uma vez só
  nome: string                        // no idioma da região; glosa em português até o A2
  glosa: string
  insumos: { item: ItemId; qtd: number; consome: boolean }[]   // consome: false = ferramenta
  produto: { item: ItemId; qtd: number }[]
  onde?: { regiao: string; lugar?: string; npc?: string }      // bancada ou pessoa; ausente = em qualquer lugar
  aprende: { tipo: 'inicial' } | { tipo: 'item'; item: ItemId } | { tipo: 'fato'; fato: string }
  repete: 'uma_vez' | 'sempre'
  desbloqueia?: string[]              // efeitos no mundo, como em CollectionDef.desbloqueia
}
interface CraftCommandV1 {
  v: 1
  key: string                         // chave de idempotência; vira o `op` do lançamento
  recipe: string
  recipeVersion: number
  expectedRev: number
  t: number
  onde?: { regiao: string; lugar?: string }   // obrigatório quando a receita não tem `onde`
}
```

A fabricação é um comando de inventário (2.2) com `kind: 'usar'`, `op` igual a `key`, `remove` com os insumos de `consome: true`, `add` com o produto e `origem` igual ao `onde` da receita (ou do comando) mais `receita: <id>`. Vale tudo o que vale para qualquer comando: único entra e sai por `uniques`, empilhável por `stacks`, e a saída de empilhável grava os lotes (INV-12).

Chave de idempotência: para `repete: 'uma_vez'`, a chave é fixa, `craft:<id>` (mesma ideia do `montar:<coleção>` do núcleo). Para `repete: 'sempre'`, o cliente gera `craft:<id>@<version>:<sufixo>` **antes** de enviar e a guarda junto do comando pendente; clique duplo, reenvio e recarga reusam a mesma chave.

| # | Invariante | Como se testa |
|---|---|---|
| R-1 | **Transação atômica:** ou todos os insumos existem, os consumíveis saem e o produto entra num único lançamento `usar`, ou nada muda. | fabricar com tudo; fabricar faltando um insumo |
| R-2 | **Idempotência por chave:** o mesmo `key` fabrica uma vez. A repetição devolve o resultado já registrado. | repetir o comando |
| R-3 | Insumos e produtos existem no catálogo, com quantidades inteiras positivas. Item `unico` só aparece com quantidade 1. | validação estática |
| R-4 | Receita não consome item protegido, salvo se o produto também é protegido e a receita está nos `usos` do item (INV-6). | validação estática |
| R-5 | **Sem ganho em ciclo:** no grafo de receitas, nenhum ciclo devolve mais do que consome (A → 2 A, direto ou por outras receitas). | busca de ciclo no catálogo de receitas |
| R-6 | Fabricar não paga XP nem gera evidência. Se a receita exigir ler uma instrução, o desafio é uma passagem da quest, e a evidência sai dela (2.4). | leitura do schema |
| R-7 | `recipeVersion` diferente da versão atual recusa o comando sem efeito; o jogador vê a receita atualizada. | comando com versão velha |
| R-8 | Receita `uma_vez` cujo produto é `unico`: depois de feita, o comando sempre devolve `repetida`. | repetir depois de recarregar |
| R-9 | **Únicos na fabricação:** insumo `unico` consumido sai de `uniques` e nunca toca `stacks`; insumo `unico` com `consome: false` só precisa estar em `uniques`. Produto `unico` entra em `uniques` com `iid`, `op` igual à chave, `origem` da fabricação e `protegido` pelo catálogo ou herdado das peças (INV-6). Se o produto `unico` já está em mãos, o comando é recusado sem gastar insumo. Depois de qualquer fabricação valem INV-2, INV-3 e INV-11. | fabricar consumindo um único; montar três únicos num único; fabricar único que já se tem |

Relação com coleção: a montagem de uma `CollectionDef` é o caso `kind: 'montar'`, `repete: 'uma_vez'`, insumos iguais a uma unidade de cada peça. O contrato não troca `montar` do núcleo; diz que as duas coisas obedecem aos mesmos R-1 a R-9.

Fixtures: [fixtures/recipe.exemplo.json](fixtures/recipe.exemplo.json), o comando com resultado esperado em [fixtures/craft.exemplo.json](fixtures/craft.exemplo.json) (lançamento com `lotes` e `origem`, e os lotes que sobram) e [fixtures/recipe.montar.exemplo.json](fixtures/recipe.montar.exemplo.json), a montagem do mapa do núcleo escrita como receita: três peças únicas protegidas viram um produto único protegido. Os nomes (`Bilderrahmen`, `Holzleiste`) são exemplo e passam pela curadoria.

### 2.4 `LearningEvidence` v1 **[proposta]**

O que existe **[código]**:

- `LearningEvent` em `src/lib/events.ts` tem `lang`, `modality`, `result`, `hints?` (contagem), `cefr?`, `src`, `item?` e `meta?` (valores escalares). `validateEvent` aceita qualquer `src` e qualquer chave em `meta`.
- `xpFor` em `src/lib/game/economy.ts` paga `drill` e `roleplay_turn` com `result: 'ok'`: 10 sem pista, 3 com `hints > 0` (`XP_FIRST`, `XP_HINT`, `baseOf`). Devolve 0 para `result: 'done'` e `'fail'`. `xpLedger` só reserva a "1ª tentativa do dia" para eventos com `result` diferente de `'done'`.
- `missionSpeak` em `src/lib/game/tracks.ts` conta na trilha Falar todo `roleplay_turn` falado com `meta.w06 === 'objective'` e citação, sem olhar pista.
- `fromEvents` em `src/lib/mastery/evidence.ts` não gera domínio a partir de `roleplay_turn` nem de `drill`.
- O núcleo já separa os dois tipos: `Evidence.tipo: 'independente' | 'assistida'` e `ASSISTED_FROM = 4` em `src/lib/rpg/quest.ts` (`origin/main@801d8be`). Mas a `Evidence` do núcleo não tem id, hora, resultado, nível de ajuda nem versão da quest, e nada a grava.
- O W06 não registra ajuda no evento: `toEventInput` em `src/lib/scenario/evidence.ts` não envia `hints` (achado da r3r3t2).

Consequência: se a quest gravasse um ato assistido como `roleplay_turn` com `result: 'ok'` e `hints: 2`, ele pagaria XP de maestria hoje. O contrato fecha essa porta sem mudar `events.ts`.

```ts
type HelpLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6   // escada da 2.4.1
type Support = 'instrucao_pt' | 'glosa' | 'traducao' | 'audio_lento' | 'legenda' | 'modelo' | 'opcoes' | 'imagem' | 'solucao'
type Band = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

interface LearningEvidenceV1 {
  v: 1
  id: string                          // estável; é também o id do LearningEvent derivado
  attempt: string                     // id da tentativa, gerado antes do envio e gravado com o comando da quest
  t: number
  lang: string                        // idioma DA INTERAÇÃO (do desafio), nunca o da região de casa nem o caderno aberto
  band: Band                          // variante servida (2.5)
  quest: { id: string; version: number; node: string; edge: string }
  unit: string                        // unidade de avaliação: 'rpg:<quest>:<desafio>'. Rotas diferentes para o mesmo desafio compartilham
  target: string                      // o ato linguístico pedido
  modality: 'read' | 'listen' | 'speak' | 'write'   // a modalidade de fato realizada
  modalityPlanned: 'read' | 'listen' | 'speak' | 'write'
  result: 'ok' | 'partial' | 'fail'
  mode: 'independent' | 'assisted'
  help: {
    max: HelpLevel                    // degrau mais alto aberto neste nó antes do envio
    touchedTarget: boolean            // alguma pista aberta mostrou a forma ou o sentido do alvo
    supports: Support[]               // apoios ligados na tentativa, pedidos ou vindos da variante
    assistedEdge: boolean             // a passagem escolhida era a versão assistida
  }
  mastery: boolean                    // derivado; ver LE-1
}
```

#### 2.4.1 Escada de ajuda usada no registro

As três fontes têm escadas diferentes: 6 degraus no adendo (backlog, linha 52), 4 na direção aprovada (linha 69) e 5 no núcleo (`QNode.ajuda`). O registro usa a mais fina, a de 6, porque dela se chega às outras sem perder informação.

| `HelpLevel` | Degrau | Direção (4 níveis) | Núcleo (5 níveis) | Evidência |
|---|---|---|---|---|
| 0 | nenhuma ajuda | — | 0 | independente |
| 1 | lembrar objetivo e diário | 1 | 1 | independente |
| 2 | indicar NPC ou local | 2 | 2 | independente |
| 3 | destacar pista | 2 | 3 | independente, **salvo** se a pista mostra o alvo (`touchedTarget`) |
| 4 | glosar ou traduzir | 3 | 4 | assistida |
| 5 | exemplo ou opções | 4 | 5 | assistida |
| 6 | solução guiada ou rota alternativa | 4 | 5 e passagem `assistida` | assistida |

#### 2.4.2 Invariantes

| # | Invariante |
|---|---|
| LE-1 | **Evidência assistida nunca conta como maestria.** `mastery` é verdadeiro só quando `mode === 'independent'` e `result === 'ok'`. Com `mode === 'assisted'`, a evidência não paga XP de maestria, não sobe stat, não conta para trilha, conquista, skill, promoção de CEFR nem prova sem ajuda. |
| LE-2 | `mode` é `independent` só se **todas** valem: `help.max ≤ 3`, `help.touchedTarget` falso, `help.supports` vazio e `help.assistedEdge` falso. Qualquer dúvida resolve para `assisted`. |
| LE-3 | `lang` é o idioma do desafio. O evento derivado vai para `l-<lang>/events/…` e é validado com `validateEvent(e, lang)`. O adaptador passa o mesmo idioma no payload e no argumento, porque `makeEvent` prefere `x.lang` ao argumento **[código]**. |
| LE-4 | Uma tentativa gera no máximo uma evidência (`id` derivado de `attempt`). Reenviar não duplica: o log une por id. |
| LE-5 | `unit` identifica o que foi avaliado. Rotas, telas ou cenários diferentes que avaliam a mesma coisa usam a mesma `unit`, para o crédito sair uma vez por dia (regra de 1ª tentativa de `xpLedger`). |
| LE-6 | `modality` é a que aconteceu. Se o áudio falhou e o jogador leu, grava-se `read` e `modalityPlanned: 'listen'`. |
| LE-7 | Concluir a passagem e ganhar o item não dependem de `mode` nem de `result`: o resultado narrativo é do grafo, a evidência é um registro à parte. Passagem sem desafio (pagar, pegar, viajar) não gera evidência nenhuma. |
| LE-8 | A evidência assistida guarda `band`, `help` e `supports`. Ela serve para o diretor oferecer depois uma tentativa independente do mesmo alvo, com outra `attempt`. |
| LE-9 | Evento antigo do W06 sem informação de ajuda é tratado como "ajuda desconhecida" quando for preciso afirmar independência. Nada é reescrito no log. |
| LE-10 | **Ida e volta sem perda.** `reconstruir(projetar(e))` é igual a `e` para toda evidência válida, pela tabela da 2.4.4. Evento `rpg` sem alguma chave obrigatória não vira evidência independente. Campo novo na evidência só entra com a sua chave em `meta` e com `meta.rpg` incrementado. |

#### 2.4.3 Como se projeta em `LearningEvent`, sem alterá-lo

Uma evidência vira um `EventInput` comum. Nenhum tipo, campo ou validação de `src/lib/events.ts` muda; `src: 'rpg'` e as chaves de `meta` já são aceitas hoje.

| Campo do evento | Independente | Assistida |
|---|---|---|
| `id` | `evidence.id` | `evidence.id` |
| `lang`, `t`, `modality` | iguais aos da evidência | iguais |
| `kind` | `roleplay_turn` se a passagem tem NPC e a modalidade é `speak` ou `write`; senão `drill` | o mesmo |
| `item` | `evidence.unit` | `evidence.unit` |
| `result` | `ok`, `partial` ou `fail` | **sempre `done`** (atividade concluída sem nota); o desfecho vai em `meta.outcome` |
| `hints` | ausente | `max(1, help.supports.length)` |
| `cefr` | `band` | `band` |
| `src` | `'rpg'` | `'rpg'` |
| `meta` | as chaves da tabela abaixo, com `mode: 'independent'` | as mesmas, com `mode: 'assisted'` e `outcome` |
| proibido em `meta` | — | `w06`, `score`, `comprehension`, `asr` (são as chaves que as trilhas leem como prova) |

Por que `done` na assistida: é o único valor de `Result` que `xpFor` zera **e** que `xpLedger` não trata como 1ª tentativa. A assistida não paga e também não "gasta" a vez de uma tentativa independente do mesmo alvo no mesmo dia. Conferido contra o código atual em [fixtures/contratos.check.ts](fixtures/contratos.check.ts): a fixture assistida dá `xpFor = 0`, `xpLedger.total = 0`, `missionSpeak = false`, trilha Falar 0, `levels.evidence().total = 0` e nenhuma evidência de domínio; a independente posterior do mesmo alvo ainda paga; e o mesmo ato gravado como `ok` com pista pagaria XP, que é o erro que o contrato impede.

Usar `done` para "concluído com ajuda" é um uso novo de um valor existente. Proponho registrar isso numa decisão nova (D-32 pede entrada em `DECISIONS.md` quando a semântica de um contrato muda), com revisão do Codex se a implementação preferir um campo opcional novo em `LearningEvent`.

#### 2.4.4 Reconstrução: o evento guarda a evidência inteira

O log continua a única fonte (D-04) e não há um segundo arquivo de evidências. Para isso valer, **todo** campo de `LearningEvidenceV1` tem lugar no evento. `meta` só aceita valor escalar (`validateEvent` **[código]**), então cada campo composto vira chaves planas:

| Campo da evidência | Onde fica no evento | Forma |
|---|---|---|
| `v` | `meta.rpg` | número; `1` nesta versão |
| `id`, `t`, `lang` | `id`, `t`, `lang` | iguais |
| `attempt` | `meta.attempt` | texto |
| `band` | `meta.band` (e `cefr`, que é cópia) | texto |
| `quest.id` | `meta.quest` | texto |
| `quest.version` | `meta.qv` | número |
| `quest.node` | `meta.node` | texto |
| `quest.edge` | `meta.edge` | texto |
| `unit` | `item` | igual |
| `target` | `meta.target` | texto; vai por extenso porque a versão da quest pode sair do catálogo |
| `modality` | `modality` | igual |
| `modalityPlanned` | `meta.planned` | texto; **sempre gravado**, mesmo quando igual a `modality` |
| `result` | independente: `result`. Assistida: `meta.outcome` | texto |
| `mode` | `meta.mode` | texto |
| `help.max` | `meta.help` | número de 0 a 6 |
| `help.touchedTarget` | `meta.tt` | `0` ou `1` |
| `help.assistedEdge` | `meta.ae` | `0` ou `1` |
| `help.supports` | `meta.sup` | apoios na ordem, separados por `\|`; chave ausente quando a lista é vazia |
| `mastery` | não se grava | recalculado por LE-1 |

O único dado que a ida precisa e a evidência não tem é `kind`, que vem da passagem (tem NPC ou não). A volta não precisa dele.

`reconstruir(evento) → LearningEvidenceV1` é função pura dessas chaves. Um evento com `meta.rpg === 1` a que falte qualquer chave obrigatória **não** é reconstruído por adivinhação: é tratado como "ajuda desconhecida" e nunca como independente, igual ao LE-9. Isso está no invariante LE-10.

Conferido em [fixtures/contratos.check.ts](fixtures/contratos.check.ts): para as três fixtures, `projetar(evidência)` é igual ao evento da fixture, o evento passa em `validateEvent` e `reconstruir(projetar(evidência))` devolve a evidência campo a campo. A terceira fixture é o caso que sem `planned` se perderia: escuta planejada, áudio indisponível, tentativa concluída por leitura (LE-6). O teste também mostra que, sem `meta.planned`, ela ficaria igual a uma leitura planejada, e que um evento sem uma das chaves é recusado.

Fixtures: [fixtures/evidence.independente.json](fixtures/evidence.independente.json), [fixtures/evidence.assistida.json](fixtures/evidence.assistida.json) e [fixtures/evidence.fallback-leitura.json](fixtures/evidence.fallback-leitura.json), cada uma com a evidência e o evento derivado.

### 2.5 `LanguageProfile` v1 **[proposta]**

É um **valor calculado na hora** de servir uma interação, não um documento novo. Ele junta o que o app já guarda sobre o idioma e diz qual variante usar. Fica gravado apenas dentro do checkpoint da quest (faixa e regra usadas), para a retomada servir a mesma variante.

De onde cada valor é lido hoje **[código]**:

| Dado | Onde está | Observação |
|---|---|---|
| Nível declarado | `Global.langs[code].level` em `src/state.tsx`, gravado no documento `global` por `saveGlobal`; alterado por `setLevel` | `loadLang` copia esse valor para `prof.level` a cada carga (`d.prof.level = lvl`), então a fonte efetiva é o `global` |
| Tipo do nível declarado | `Level` em `src/lib/languages.ts`: `'A0' \| 'A1' \| … \| 'C2'`, com `B2.1` e `B2.2` | **o A0 existe aqui** |
| Tipo do nível de texto | `Cefr` em `src/lib/cefr/estimate.ts`: `A1` a `C2` | **não tem A0**. `cefrNum('A0')` devolve 0,5 e `cefrName(0.5)` devolve `'A1'`: o A0 se perde ao formatar |
| Valor inicial | `defaultGlobal` em `src/state.tsx`: `de` B2.1 em foco, `en` B2 em manutenção, os outros 23 em `A0` e `later` | não há campo que diga se o A0 foi escolhido ou é só o padrão |
| Situação do idioma | `Global.langs[code].status`: `focus`, `maintain`, `later` | |
| Medidas por habilidade | `Assessment` em `src/lib/cefr/assess.ts`, em `l-<lang>/cefr/assess/<id>`; `latest(list, skill)` ignora autoavaliação por padrão | sondas de leitura e escuta vão de A1 a C1 |
| Léxico pessoal | `LangData.lex` e `lx` em `src/state.tsx`; `fitFor` em `estimate.ts` só usa a cobertura com 300 entradas ou mais | |
| Lacunas | `LangProfile.gaps`, `gapEx`, `interf` em `src/state.tsx` | |
| Nível no evento | `LearningEvent.cefr` | é o declarado no momento |
| Escrita | `Lang.script` em `src/lib/languages.ts` | decide se o iniciante precisa de transliteração |
| Código desconhecido | `byCode` em `languages.ts` devolve o primeiro idioma (`de`) | validar o código contra `LANGS` antes de consultar |

```ts
interface LanguageProfileV1 {
  v: 1
  rule: 1                             // versão da regra de resolução abaixo
  lang: string                        // tem de estar em LANGS
  resolvedAt: number
  script: Lang['script']
  declared: {
    level: Level | null               // null = idioma sem entrada em global.langs
    status: 'focus' | 'maintain' | 'later' | null
    source: 'usuario' | 'padrao' | 'ausente'
  }
  measured: Partial<Record<'leitura' | 'escuta' | 'escrita' | 'fala' | 'vocabulario', { x: number; method: string; date: string; t: number }>>
  lexicon: { entries: number; informative: boolean }   // informative = entries ≥ 300
  history: { profileDoc: boolean; events: number; lastT: number | null }
  band: Band                          // faixa geral servida
  byModality: Record<'read' | 'listen' | 'speak' | 'write', Band>
  absoluteBeginner: boolean
  confidence: 'sem_dados' | 'declarado' | 'medido'
  supports: Support[]                 // apoios ligados por padrão nesta faixa
}
```

Regra de resolução `rule: 1`:

1. `declared.source` é `ausente` se o código não tem entrada em `global.langs`. É `padrao` se o nível é `A0`, o status é `later`, não existe documento `l-<lang>` e o log do idioma está vazio. Nos outros casos é `usuario`. (Para `de` e `en` o padrão de fábrica não é distinguível de uma escolha; ver a pendência P-3.)
2. `band` é o nível declarado, com `B2.1` e `B2.2` lidos como `B2`. Com fonte `padrao` ou `ausente`, `band` é `A0`.
3. `byModality[m]` começa igual a `band`. Se existe medida objetiva da habilidade correspondente (leitura → `read`, escuta → `listen`, fala → `speak`, escrita → `write`) e ela dá uma faixa **mais baixa**, usa-se a mais baixa. Medida mais alta do que o declarado não sobe nada sozinha: vira oferta ao jogador.
4. `absoluteBeginner` é `band === 'A0'`.
5. `confidence`: `sem_dados` com fonte `padrao` ou `ausente`; `medido` se alguma medida objetiva entrou no passo 3; senão `declarado`.
6. Para `absoluteBeginner`, `supports` traz no mínimo `instrucao_pt`, `glosa`, `traducao`, `audio_lento`, `modelo` e `opcoes`. Se `script` não é `latin`, a variante também traz transliteração.

| # | Invariante |
|---|---|
| LP-1 | O perfil é resolvido pelo idioma da interação. O caderno aberto (`global.current`) e o idioma da região de casa não entram. |
| LP-2 | **Iniciante absoluto é um valor de primeira classe:** `band: 'A0'` nunca é convertido em A1, nem ao formatar. Quem precisar de número usa `cefrNum`; quem precisar de rótulo usa `Band`, não `cefrName`. |
| LP-3 | Falta de dado nunca vira nível: sem declaração e sem histórico, a faixa é `A0` com `confidence: 'sem_dados'`. O jogo oferece subir, não presume. |
| LP-4 | Nenhuma modalidade é servida acima do declarado sem o jogador aceitar. Abaixo, sim. |
| LP-5 | Ler o perfil de um idioma não grava nada nele e não carrega o caderno. Um idioma em `later` continua em `later` depois de uma visita. |
| LP-6 | O perfil não é evidência e não muda com riqueza, Base Lv, Job Lv nem itens. |
| LP-7 | Código fora de `LANGS` é erro de validação, nunca cai no primeiro idioma. |
| LP-8 | A faixa servida numa quest fica no checkpoint. Retomar serve a mesma variante até o jogador pedir outra. |

Fixtures: [fixtures/profile.tr-iniciante.json](fixtures/profile.tr-iniciante.json) (turco sem histórico, `A0` por padrão) e [fixtures/profile.fr-intermediario.json](fixtures/profile.fr-intermediario.json) (francês B1 declarado, leitura medida em B1 e escuta medida em A2, que baixa só a escuta).

## 3. Schema de quest do diretor (RPG-21): `DirectorQuest` v1 **[proposta]**

É o envelope que o diretor (curador humano ou LLM) entrega. Ele **não substitui** o `QuestDef` do núcleo: guarda o grafo sem texto, as variantes por faixa e os metadados que o núcleo não tem. Para jogar, uma função pura `materializar(dq, band) → QuestDef` junta o grafo com a variante da faixa, e o `validate` do núcleo roda sobre o resultado. O LLM só preenche este schema; quem muda inventário e estado é o motor (D-02).

Ponto de partida **[código]**: `QuestDef { id, version, titulo, casa, inicio, fins, nos, colecoes }` em `src/lib/rpg/quest.ts` (`origin/main@801d8be`); a variação por nível hoje é uma função com tabela fixa, `pilotQuest(level: 'A0' | 'B1')` e `ALVO`, em `pilot.ts`.

```ts
interface DirectorQuestV1 {
  v: 1
  id: string
  version: number
  seed: string                        // semente da escolha de tema, NPC e fonte. Mesma semente e mesma entrada = mesma quest
  dedupKey: string                    // '<padrão>|<npc principal>|<item ou tema>'; o diretor não repete chave recente
  origin: { by: 'curado' | 'diretor'; provider?: string; model?: string; promptV?: number; createdAt: number; review: 'pendente' | 'aprovada' | 'rejeitada' }
  locale: {
    home: string                      // região onde começa e termina
    regions: string[]                 // todas as regiões pisadas
    langs: string[]                   // idiomas de interação; cada um resolve um LanguageProfile próprio
    ui: 'pt'
  }
  difficulty: { mechanics: 1 | 2 | 3 | 4 | 5; narrative: 1 | 2 | 3 | 4 | 5 }   // passos, lógica, raridade. Sem eixo linguístico
  interests: { tags: string[]; params?: Record<string, string | number | boolean> }   // temas que o jogador configurou
  sources: { id: string; kind: 'fato' | 'ficcao'; title: string; url?: string; license?: string; refDate?: string; checkedAt?: string }[]
  materials: Record<string, DirectorMaterial>   // o conteúdo jogável: o texto que se lê, a transcrição do que se ouve
  entities: { npcs: string[]; items: string[]; places: string[]; recipes: string[]; collections: string[] }   // mundo fechado
  challenges: Record<string, { lang: string; modality: 'read' | 'listen' | 'speak' | 'write'; unit: string; accepts: 'literal' | 'parafrase' | 'escolha' }>
  graph: {
    inicio: string
    fins: string[]
    nos: { id: string; regiao: string; lugar: string; checkpoint?: boolean; saidas: DirectorEdge[] }[]
  }
  variants: {
    bands: Band[]                     // faixas que esta variante atende
    nodes: Record<string, { objetivo: string; ajuda: [string, string, string, string, string, string] }>   // degraus 1 a 6 da 2.4.1
    edges: Record<string, string>     // texto da ação, em português
    challenges: Record<string, { alvo: string; supports: Support[]; material?: string }>   // material = id em materials
  }[]
  budget: { llmCallsToPlay: 0; generation?: { tokensIn: number; tokensOut: number; usd: number } }
}
/** O material que o jogador de fato lê ou ouve. `sources` diz de onde veio; aqui está o conteúdo. */
interface DirectorMaterial {
  source: string                      // id em sources (procedência e licença)
  lang: string                        // idioma do conteúdo; igual ao do desafio que o usa
  kind: 'texto' | 'audio' | 'imagem'
  text: string                        // obrigatório: o texto a ler, ou a transcrição do áudio (é o caminho por texto de V-19)
  gloss?: string                      // tradução em português; obrigatória se algum apoio ou degrau oferece tradução
  item?: string                       // item do inventário que carrega o material (o bilhete, a carta)
  form?: 'impresso' | 'manuscrito'    // só apresentação
  asset?: string                      // arquivo empacotado com o jogo (ex.: 'audio/fr/…mp3'); nunca URL externa. Sem ele, joga-se pelo `text`
}
/** Igual à Edge do núcleo, sem `texto` e com `challenge` (id) no lugar de `desafio`. */
interface DirectorEdge {
  id: string; acao: string; para: string; npc?: string
  requer?: Record<string, number>; flags?: string[]; tomar?: Record<string, number>; dar?: Record<string, number>; marca?: string[]
  op?: string; challenge?: string; assistida?: boolean; viagem?: { de: string; para: string }; montar?: string
}
```

Como o schema separa as duas dificuldades: `difficulty` e `graph` são os mesmos para todo jogador. `variants` muda só texto, alvo linguístico, apoios e material: cada variante aponta para um id de `materials`, e duas variantes podem ler versões diferentes do mesmo bilhete sem mudar o grafo. O conteúdo fica no próprio documento (`materials[…].text`), porque `sources` só guarda procedência e sem o texto a quest não se joga sem LLM. A faixa de cada idioma sai do `LanguageProfile` daquele idioma, então uma quest com `langs: ['de', 'fr']` pode servir alemão em B2 e francês em A0 na mesma partida.

### 3.1 Validações estáticas antes de publicar

Uma quest só entra no jogo se todas passam. Falha em qualquer uma manda a proposta para o fallback curado (RPG-21.12) e grava o diagnóstico. A coluna "Núcleo" diz se `validate` ou `structure` em `src/lib/rpg/validate.ts` (`origin/main@801d8be`) já faz a checagem.

| # | Validação | Núcleo |
|---|---|---|
| V-01 | `v` conhecido, `id`, `version`, `seed` e `dedupKey` presentes; ids de nó e de passagem únicos; início e finais existem. | sim (`structure`: nó e passagem duplicados, início e final inexistentes) |
| V-02 | **Mundo fechado:** todo NPC, item, local, região, receita e coleção citado no grafo está em `entities` e existe no catálogo do mundo na versão atual. | parcial: confere item e coleção; **não confere NPC, local nem região** |
| V-03 | Todo idioma de `locale.langs` e de `challenges` está em `LANGS` (sem usar `byCode`, que mascara o erro). | não |
| V-04 | **Alcançabilidade de cada final:** existe sequência de passos do início até cada final declarado. | parcial: confere que algum final é alcançável, não cada um |
| V-05 | **Sem estado morto:** de todo estado alcançável (nó, checkpoint, fatos, inventário) há caminho até um final, contando restaurar checkpoint e abandonar; vale também com cada NPC ausente. | sim (`validate`: busca reversa, `stuck` por NPC) |
| V-06 | **Sem dependência circular:** no grafo "passagem precisa de item ou fato → passagens que o produzem", todo requisito tem produtor alcançável sem passar por quem o exige. Vale entre quests (pré-requisito A ↔ B) e entre receitas. Ciclo de nova tentativa com saída é permitido. | parcial: o estado morto aparece em V-05; não há diagnóstico próprio nem checagem entre quests |
| V-07 | Todo fato exigido em `flags` é revelado por alguma passagem alcançável antes do uso. | sim (`structure`: "pede o fato que nenhuma passagem revela") |
| V-08 | Toda passagem com desafio tem uma passagem assistida para o mesmo destino, com a mesma recompensa e a mesma chave `op`. | sim para destino; **não compara recompensa** |
| V-09 | **Pistas suficientes:** todo nó não final tem os 6 degraus preenchidos em todas as variantes; a informação necessária para resolver cada desafio está em material ou fato já entregue ao jogador naquele ponto e registrado no diário; o degrau 6 leva de fato a uma passagem disponível. | parcial: confere 5 degraus não vazios; não confere conteúdo |
| V-10 | **Retorno de viagem:** todo final está na região `home`; de todo nó fora de `home` há caminho de volta que não exige moeda, item consumível, desafio linguístico nem NPC. | parcial: final fora de casa e viagem não declarada; **não confere custo nem desafio na volta** |
| V-11 | Toda mudança de região é uma passagem `viagem` declarada e as regiões batem com os nós; as regiões existem no atlas e têm saída de volta. | parcial: declara e confere regiões dos nós; não consulta o atlas da #122 |
| V-12 | Item único necessário é protegido, ou perder qualquer item não protegido ainda deixa caminho. Nenhuma passagem indispensável consome o único exemplar de algo que outra passagem indispensável exige. | sim (`validate`: perda de item não protegido) |
| V-13 | **Cobertura de faixas:** as `bands` das variantes cobrem `A0` a `C2`, cada faixa em exatamente uma variante. | não |
| V-14 | **Variantes não mudam o jogo:** toda variante tem texto para os mesmos nós, passagens e desafios; nenhuma muda grafo, recompensa ou requisito. | não (hoje é garantido por construção em `pilotQuest`) |
| V-15 | A variante que contém `A0` traz, em todo desafio, `instrucao_pt` e `glosa`; em desafio de fala, também `modelo` ou `opcoes`; em desafio de escuta, `audio_lento` ou `legenda`. | não |
| V-16 | `difficulty` só tem `mechanics` e `narrative`. Nenhuma passagem exige faixa mínima de CEFR, Base Lv ou stat para o caminho essencial. | não |
| V-17 | **Fontes:** todo `materials[…].source` existe em `sources`; fonte `fato` tem `url`, `refDate` e licença que permite o uso; ficção é marcada como ficção; nada de medicina (D-09) nem de dado real de pessoa. | não |
| V-18 | **Deduplicação:** `dedupKey` não está entre as quests ativas nem entre as N últimas concluídas (N em curadoria). | não |
| V-19 | **Sem IA para jogar:** `budget.llmCallsToPlay` é 0; todo texto necessário ao caminho essencial está no próprio documento; fala e escuta têm caminho por texto. | não |
| V-20 | **Recompensa idempotente:** rotas alternativas para o mesmo destino compartilham `op`; nenhum estado alcançável tem mais de um item do que a soma das recompensas permite. | sim (`structure` e teto de duplicação em `validate`) |
| V-21 | Sem sorte obrigatória nem janela que não reabre: nenhuma passagem essencial depende de sorteio ou de horário real; `seed` só escolhe conteúdo. | não (o núcleo não tem tempo nem sorteio) |
| V-22 | A exploração termina dentro do limite de estados. Estourar o limite é reprovação ("inconclusiva"), não aprovação. | sim (`MAX_STATES = 20000`, vira erro) |
| V-23 | Fala e escuta acontecem no idioma da região do nó; leitura e escrita podem trazer outro idioma. O idioma do desafio é o que vai para a evidência (LE-3). | sim (`structure`: "desafio em … numa região de outra língua") |
| V-24 | O LLM não inventa efeito: toda chave de `dar`, `tomar`, `montar` e `desbloqueia` é de um vocabulário fechado, com quantidades dentro do teto por raridade (teto em curadoria). | parcial: item fora do catálogo é erro; não há teto |
| V-25 | **Material jogável:** todo desafio de leitura ou escuta tem `material` em todas as variantes; o id resolve em `materials`; o material tem `text` não vazio, `lang` igual ao do desafio e `source` existente; `item`, se houver, está em `entities.items`; `asset`, se houver, é caminho empacotado (não URL) e existe no pacote. Se a variante liga o apoio `traducao`, ou se o desafio tem passagem assistida, o material tem `gloss`. Toda palavra do idioma-alvo citada num degrau de ajuda do nó do desafio aparece no `text` da mesma variante. | não |

As cinco validações que o enunciado nomeia estão em V-04 e V-05 (alcançabilidade do final), V-02 (existência de NPC, item e local), V-06 (dependência circular), V-07 a V-09 e V-25 (pistas suficientes, com o material presente) e V-10 e V-11 (retorno de viagem).

Depois das estáticas vem a simulação (RPG-21.7), que é da r4t3 e da r8t2: materializar cada variante, rodar `validate` e repetir com as falhas da r3r3t2 (NPC ausente, item perdido, saldo zero, IA e voz desligadas, recarga no meio).

Custo e logs (RPG-21.10 e .11): `origin` e `budget.generation` registram quem gerou, com que prompt e a que custo. O teto diário e o cache seguem o molde de `server/tts.mjs` apontado na pesquisa do diretor (#173). Provedor e orçamento continuam em aberto.

Fixture: [fixtures/director-quest.exemplo.json](fixtures/director-quest.exemplo.json), uma quest local mínima com três variantes (`A0–A1`, `A2–B1`, `B2–C2`) e um desafio de leitura em francês dentro de Freiburg. O bilhete vem inteiro em `materials`, em duas versões: a direta, lida de A0 a B1, e a manuscrita com o pedido subentendido, de B2 a C2. As duas são texto inventado e ainda não passaram por falante nativo.

## 4. Encaixe com Item, Collection, QuestGraph, Hint e Travel

A r3r3t3 ainda não entregou esses cinco contratos. A tabela usa a definição que existe hoje, a do núcleo (`origin/main@801d8be`), e diz o que cada contrato deste documento espera dela. Nada é redefinido aqui; a coluna "Pedido" é entrada para a r3r3t3 e para a crítica da r8t1.

| Contrato vizinho | Definição de hoje (núcleo) | Como os contratos daqui se encaixam | Pedido a quem fechar o contrato |
|---|---|---|---|
| **Item** | `ItemDef` e `Catalog` em `items.ts`: `id`, `kind`, `nome`, `glosa`, `origem`, `usos`, `raridade`, `protegido?`, `unico?` | `Inventory` usa `unico` para escolher entre `stacks` e `uniques` e `protegido` para INV-6. `Recipe` cita itens por id. `LedgerEntry.origem` é a procedência de cada aquisição (lote de empilhável ou exemplar único, INV-11); `ItemDef.origem` continua sendo a do catálogo | `ItemDef` não tem `v`, não tem idioma do `nome` (hoje vem implícito da região) e não lista as formas de aquisição (RPG-16.1, RPG-16.h4). `usos` precisa aceitar id de receita |
| **Collection** | `CollectionDef`, `progress`, `montar` em `collections.ts` | A montagem é o caso `kind: 'montar'` de `Recipe`, com os mesmos R-1 a R-9. O produto herda proteção (INV-6) | `CollectionDef` não tem `v` nem versão; a chave `montar:<id>` não leva versão. Faltam coleção entre regiões como dado e segunda forma de obter peça (RPG-17.7, .8), que hoje só existem dentro da quest-piloto |
| **QuestGraph** | `QuestDef`, `QNode`, `Edge`, `Run`, `step`, `restaurar`, `abandonar` em `quest.ts`; `validate` em `validate.ts` | `DirectorQuest.graph` é o `QuestDef` sem texto; `materializar` devolve um `QuestDef`. `step` devolve `Evidence`, que o adaptador completa até `LearningEvidence` | `Run` precisa guardar a faixa servida por idioma (LP-8) e o id de tentativa (LE-4). `Evidence` precisa de `result`: hoje passar pela passagem é sempre sucesso, então não há como registrar erro nem resposta parcial (RPG-18.9, "resposta inesperada"). `Edge.desafio` precisa de um id de desafio para a `unit` (LE-5) |
| **Hint** | `QNode.ajuda` (tupla de 5 textos), `ajuda()` e `ASSISTED_FROM = 4` em `quest.ts` | `LearningEvidence.help.max` usa a escada de 6 da 2.4.1, com a tabela de conversão | Decidir 5 ou 6 degraus (proponho 6, separando "exemplo" de "solução guiada"). Marcar por degrau se ele mostra o alvo (`touchedTarget`): na quest-piloto o degrau 3 do nó `markt` cita "Karte" e "fehlt", que são o alvo de escuta, e hoje a evidência sai independente. `Run.ajuda` conta a ajuda por nó, mas a pista vista num nó pode valer para o desafio do seguinte |
| **Travel** | `Edge.viagem { de, para }` e a regra "final na região de casa" em `validate.ts`; regiões pelos ids do atlas da #122 (`de-altstadt`, `fr-saint-claire`) | `Inventory` é neutro de idioma e atravessa a viagem intacto (RPG-19.10). Ao chegar, o próximo desafio resolve o `LanguageProfile` do idioma do desafio (LP-1). A evidência vai para o log desse idioma (LE-3) | Falta o estado de viagem em si (partida confirmada, chegada confirmada, retomada) e o custo; sem eles RPG-19.h1 não tem onde ser testado. V-10 pede volta sem moeda e sem desafio. O adaptador para `RegionExit` da #122 fica com quem fechar `Travel`, sem tocar na #122 |

Divergências entre fontes que este documento resolve ou aponta:

| Tema | Fontes | Posição |
|---|---|---|
| Degraus de ajuda | 6 (adendo), 4 (direção), 5 (núcleo) | registrar em 6; converter pelas colunas da 2.4.1 |
| Quando a ajuda vira "assistida" | núcleo: degrau ≥ 4; r3r3t2: quando a ajuda revela a resposta | as duas: degrau ≥ 4 **ou** pista que mostra o alvo **ou** qualquer apoio ligado (LE-2) |
| Onde mora o A0 | `Level` tem; `Cefr` não tem | `Band` próprio, com A0; nunca passar por `cefrName` (LP-2) |
| Nível de quem nunca abriu o idioma | r3r3t2: distinguir ausência, padrão e declaração; código: tudo é `A0` | `declared.source` com três valores e regra explícita (2.5) |
| Onde gravar inventário | regra do repositório: `l-<lang>/…`; backlog: inventário atravessa idiomas | agregado neutro `rpg/save`; evidência sempre em `l-<lang>/` (2.1) |
| Fabricação | AD-19 era P1; RPG-17 é P0 | P0 |
| Variação por nível | núcleo: função `pilotQuest('A0' \| 'B1')`; backlog: A0/A1, B1 e C1 | variantes como dado, cobrindo as sete faixas (V-13) |

## 5. Fixtures

Todas em [fixtures/](fixtures/). São exemplos mínimos, com nomes provisórios.

| Arquivo | Contrato | O que mostra |
|---|---|---|
| `inventory.exemplo.json` | `Inventory` v1 | 3 empilháveis, 4 únicos (3 protegidos), razão de 6 lançamentos com `origem` e `lotes` que fecha com o estado; ripas de duas origens |
| `catalogo.exemplo.json` | apoio (forma de `ItemDef` do núcleo) | os 8 itens citados |
| `recipe.exemplo.json` | `Recipe` v1 | 2 insumos consumidos, 1 ferramenta, 1 produto, repetível |
| `craft.exemplo.json` | `CraftCommand` v1 | comando com chave, o inventário esperado depois e os lotes que sobram |
| `recipe.montar.exemplo.json` | `Recipe` v1 | montagem `uma_vez` de três peças únicas protegidas num produto único protegido |
| `profile.tr-iniciante.json` | `LanguageProfile` v1 | turco, iniciante absoluto, sem dados |
| `profile.fr-intermediario.json` | `LanguageProfile` v1 | francês B1 declarado, escuta medida mais baixa |
| `evidence.independente.json` | `LearningEvidence` v1 | leitura em francês com ajuda só de navegação; evento que paga |
| `evidence.assistida.json` | `LearningEvidence` v1 | fala em turco com modelo e tradução; evento que não paga |
| `evidence.fallback-leitura.json` | `LearningEvidence` v1 | escuta planejada, concluída por leitura; só `meta.planned` a distingue de uma leitura planejada |
| `director-quest.exemplo.json` | `DirectorQuest` v1 | quest local com três variantes de faixa e o texto do bilhete em `materials` |

Verificação: [fixtures/contratos.check.ts](fixtures/contratos.check.ts) confere as fixtures contra os invariantes INV, R, LP, LE e as validações V que cabem numa quest sem viagem, importando `events.ts`, `economy.ts`, `tracks.ts`, `levels.ts`, `mastery/evidence.ts`, `languages.ts` e `cefr/estimate.ts` do app. Fica fora do `npm run check`. Para rodar, da raiz:

```
npx vitest run --config docs/specs/W24/fixtures/vitest.config.ts
```

Resultado em 04/12/2026: 53 testes, todos passando. Saída em docs/evidencias/issue-176/fixtures-check.txt (no histórico de mission/168, commit 7e2cbb9).

O que as fixtures não cobrem: `recuperar` (INV-7), corte de gravação (INV-10), ciclo de receitas (R-5), viagem (V-10, V-11) e dependência entre quests (V-06). São casos para a simulação da r4t3 e da r8t2.

## 6. O que congela em C0 e o que continua aberto

O backlog (linha 80) manda C0 congelar só contratos estáveis: Item, Inventory, Recipe, Collection, QuestGraph, Hint, Travel e LearningEvidence, com fixtures.

**Congela em C0, depois da revisão do dono:**

- A numeração da seção 1: RPG-16 a RPG-21 pela lista canônica, AD-16 a AD-20 como apelido da antiga, e os 25 critérios herdados.
- Em `Inventory`: a forma `stacks` + `uniques` + `ledger`, o campo `v`, a chave de idempotência por operação e os invariantes INV-1 a INV-12, com a procedência por aquisição no razão e a saída por lote.
- Em `Recipe`: insumo com `consome`, produto, `repete`, comando com chave e os invariantes R-1 a R-9.
- Em `LearningEvidence`: os dois modos, a regra LE-2 que os separa, a regra LE-1 (assistida não vale maestria), o idioma da interação (LE-3) e a projeção em `LearningEvent` sem mudar `events.ts` e a ida e volta sem perda (LE-10, chaves de `meta` da 2.4.4).
- Em `LanguageProfile`: `Band` com A0, as três fontes do nível declarado, a regra de não servir acima do declarado e os invariantes LP-1 a LP-8.
- Em `DirectorQuest`: a separação entre grafo e variantes, os campos `locale`, `difficulty` sem eixo linguístico, `seed`, `sources`, `materials`, e a lista V-01 a V-25 como condição de publicação.
- A regra de armazenamento: mundo num agregado neutro, evidência no idioma.

**Continua aberto para curadoria do dono:**

- Classes, nomes de skills e de stats, e qualquer árvore (RPG-20.7, RPG-20.h2 a h4).
- Nomes de itens, receitas, NPCs, lugares e quests das fixtures.
- Balanceamento: preços, tetos de quantidade por raridade (V-24), limite de pilha, número de quests recentes na deduplicação (V-18), quantos apoios cada faixa liga por padrão.
- Modalidades de negócio e tipos de coleção (RPG-20.3, .4).
- Moeda gastável: depende de rever a D-84, que hoje deixa a Campanha sem loja. Os contratos aceitam `comprar` e `vender`, mas nenhuma fixture usa dinheiro.
- Provedor, modelo e orçamento do diretor (RPG-21.10).
- Destino real da segunda região e região de teste do turco.

**Continua aberto para as próximas partes técnicas:**

| # | Pendência | Quem |
|---|---|---|
| P-1 | 5 ou 6 degraus de ajuda no `Hint`, e a marca "mostra o alvo" por degrau | r3r3t3, r8t1 |
| P-2 | `result` na `Evidence` do núcleo e id de desafio na `Edge` | r8t1 |
| P-3 | Como saber se o nível de `de` e `en` foi escolhido: `defaultGlobal` fixa B2.1 e B2, e `LEARNER` em `src/lib/prompts.ts` descreve o dono no código. RPG-21.14 pede o fim desse hardcode | implementação de RPG-21 |
| P-4 | Estado de viagem e custo no contrato `Travel` | r3r3t3 |
| P-5 | Compactação do razão e política de dois aparelhos gravando `rpg/save` | implementação de RPG-16 |
| P-6 | Entrada em `DECISIONS.md` para o uso de `result: 'done'` em evidência assistida e para o agregado neutro | antes de implementar |
| P-7 | RPG-20.h1 (estudo comparado de jogos) ficou sem dono com a falha da r3r3t1 | orquestração da #168 |
| P-8 | Renumerar os cabeçalhos do núcleo, o mapa de execução e o `ROADMAP.md` conforme a 1.4 | r8t3, r4t4 |
| P-9 | Simular as fixtures com `recuperar`, corte de gravação, ciclo de receitas e viagem | r4t3, r8t2 |
