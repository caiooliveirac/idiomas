# W24 · Contratos derivados do núcleo RPG

> Referência; a fonte da verdade é src/lib/rpg. Este documento é uma proposta de 12/2026, não foi implementado como está e, onde divergir do código, vale o código.

Proposta da #202 (r8t1) para revisão do Caio. O PR #201 (`801d8be`) é o ponto de partida. Os símbolos e o comportamento atuais foram conferidos em `origin/main` (`b471adf`). A base da entrega, `mission/168` em `fb17337`, ainda antecede o núcleo. As referências a `src/` e aos dois documentos do backlog usam a revisão da main. [Núcleo na revisão conferida](https://github.com/caiooliveirac/idiomas/tree/b471adf/src/lib/rpg) · [Backlog](https://github.com/caiooliveirac/idiomas/blob/b471adf/docs/rpg-visao-backlog.md) · [Mapa de execução](https://github.com/caiooliveirac/idiomas/blob/b471adf/docs/rpg-mapa-execucao.md)

O #205 acrescentou moeda e persistência. `pilot.ts` concede 8 euros em `banca` e debita 6 por `compra-sued` via `tomar.euro`. `applyOp` aplica esse débito e aceita também uma compra que omita o custo. `Inventory.ops` guarda só IDs, sem os lançamentos necessários para auditar o saldo. `save.ts` salva inventário e progresso em documentos distintos, com `Run.version` e sem versão de schema do save. A janela `Adventure` grava no W01 com IDs de evento gerados sem vínculo à tentativa. `PILOT_NPCS` já tem IDs de conteúdo. Agenda, identidade persistida e vínculos continuam em aberto. O ID de região doméstica do fixture é `de-altstadt`, exibido como Freiburg pela janela. A viagem do núcleo muda o nó da quest, que a janela usa para mostrar a região.

## 1. Contrato por contrato

Nomes da entrega e símbolos TypeScript constam na mesma linha. O veredito indica a mudança principal. A coluna RPG indica **requisitos atendidos pelo desenho**, com cobertura parcial nos ganchos. A aceitação depende dos testes e das entregas de conteúdo.

| Contrato | Arquivo e símbolo atual em `src/lib/rpg/` | Veredito | Mudança proposta | Requisitos RPG atendidos |
|---|---|---|---|---|
| Item | `items.ts`: `ItemDef`, `ItemKind`, `Catalog`, `catalog` · `pilot.ts`: `PILOT_ITEMS` | manter | Item continua `ItemDef`. Preservar IDs, origem, usos, raridade, proteção e únicos. Versionar o conjunto de definições e validar suas referências (M-01). | RPG-01, RPG-16a e RPG-16b |
| Inventory | `items.ts`: `Inventory`, `Op`, `OpKind`, `applyOp`, `count` · `save.ts`: `cleanInventory` | estender | Manter `euro` como item, `items` como projeção de saldo e `ops` como recibos. Guardar lançamentos com entradas e saídas efetivas, impor débito na compra e tornar a recuperação verificável (M-02, M-11). | RPG-06, RPG-16a e RPG-16b, RPG-22 |
| Recipe | Não existe receita executável genérica. `collections.ts`: `montar` converte peças em um `Op` · `items.ts`: `ItemKind` tem `receita`. | falta | Criar `Recipe` com insumos e produtos no formato de `Op`. `montar` usa o mesmo executor. `Edge.receita` referencia o ID. Ler `receita` no piloto continua um desafio (M-03). | RPG-19a e RPG-17b |
| Collection | `collections.ts`: `CollectionDef`, `Progress`, `progress`, `montar` · `pilot.ts`: `MAP_COLLECTION` | estender | Collection continua `CollectionDef`. Preservar peças, pistas, produto e desbloqueios. Registrar conclusão pelo recibo de montagem, aplicar desbloqueios e suportar registro sem consumir peças (M-03). | RPG-16a, RPG-17b, RPG-20b |
| QuestGraph | `quest.ts`: `QuestDef`, `QNode`, `Edge`, `Run`, `start`, `step`, `options`, `blocked`, `restaurar`, `abandonar` · `validate.ts`: `validate` | estender | QuestGraph continua `QuestDef`. Acrescentar comandos com identidade, pré-condições verificáveis, versões fixadas por partida e um contexto de validação. O diretor fornece variantes ao mesmo grafo (M-04, M-07, M-11, M-12). | RPG-01, RPG-08, RPG-17a e RPG-18b, RPG-21b |
| Hint | `quest.ts`: `QNode.ajuda`, `Run.ajuda`, `ajuda`, `ASSISTED_FROM`, `Edge.assistida` | estender | Nomear a tupla como cinco `Hint` ordenadas. Registrar apoios por episódio de desafio e tentativa, com consumo real de solução distinguível de prática assistida (M-05). | RPG-09, RPG-17a e RPG-18b, RPG-21b, RPG-24 |
| Travel | `quest.ts`: `Edge.viagem`, `QNode.regiao`, `QuestDef.casa`, `restaurar`, `abandonar` · `validate.ts`: `structure` | estender | Extrair `Travel` do campo existente. Referenciar portal ou cena local, persistir a chegada no mesmo passo e garantir saída verificável sem recursos críticos (M-06, M-11, M-12). | RPG-15, RPG-18a e RPG-19b |
| LearningEvidence | `quest.ts`: `Evidence`, `StepResult.evidencia`, `Run.evidencias` · `curriculum.ts`: `unitStates` | renomear | `Evidence` → `LearningEvidence`, com identidade de ação e tentativa, modalidade comprovada, apoios e vínculo idempotente ao W01. Dar registro próprio no progresso para só conclusão (M-08, M-11). | RPG-01, RPG-09, RPG-18b, RPG-19b, RPG-22, RPG-24 |
| Rota | `quest.ts`: `Edge.{acao,requer,flags,tomar,dar,marca,op,desafio}`, `opIdOf`, `step` · `pilot.ts`: `pilotQuest` | estender | A rota é um caminho de `Edge`. Reusar `tomar` para custo, `dar` para prêmio, `op` para objetivo partilhado. Persistir a escolha e seus efeitos no comando executado (M-04). Registrar evidência somente da ação avaliada (M-08). | RPG-06, RPG-08, RPG-22 — Contrato de quest multirrota |
| Vínculo | Não existe contrato no núcleo. Gancho em `quest.ts`: `Edge.npc`, `Edge.marca` | falta | Referenciar um comando social autorizado e aplicar seu efeito junto do passo. Os dados de vínculo ficam no estado do personagem (M-10). | RPG-23 — Sistema de vínculos e histórias · gancho para RPG-28 |
| Desafio | `quest.ts`: `Edge.desafio`, `Modality` · `pilotLines.ts`: `PilotLine`, `LineVariant`, `lineFor`, `levelFor` · `curriculum.ts`: `Unit` | estender | Dar ID estável ao desafio e vínculo explícito à variante e ao fallback. Avaliar entrada antes de avançar e registrar o formato efetivamente usado (M-07, M-08). | RPG-21b, RPG-24 — Biblioteca de desafios linguísticos contextualizados |
| Evento de mundo | Não existe no núcleo. Gancho em `quest.ts`: `Ctx.ausentes`, `blocked` | falta | Projetar a instância e o estado de evento no contexto. Aceitar gatilho de disponibilidade por referência e testar fechamento e reentrada (M-09, M-12). | RPG-11, RPG-26 — Contrato e motor de eventos · gancho para RPG-27/31 |
| Identidade de NPC | `pilot.ts`: `PILOT_NPCS` · `quest.ts`: `Edge.npc`, `Ctx.ausentes` · `pilotLines.ts`: `PilotLine.npc` | estender | Fixar IDs já referenciados, resolver presença pelo catálogo e contexto da região. Conservar identidade e referência de voz em recarga e atualização (M-09). | RPG-03, RPG-29 — Identidade e geração persistente de NPCs · gancho para RPG-28/30 |

### Numeração do rastreio

Usam-se os sufixos do mapa enquanto a #176 estiver em revisão. A proposta da #176 (`53ece70`, fora da base) adota a lista **b** como canônica e cruza os critérios da lista **a** com ela. Abaixo estão os números e títulos do backlog, inclusive os critérios herdados de uma lista pela outra. [Lista a](https://github.com/caiooliveirac/idiomas/blob/b471adf/docs/rpg-visao-backlog.md#L53) · [Lista b](https://github.com/caiooliveirac/idiomas/blob/b471adf/docs/rpg-visao-backlog.md#L72)

| Lista a | Lista b e destino dos critérios |
|---|---|
| RPG-16a — Itens e coleções | RPG-16b — Inventário, itens e loot não-combate · RPG-17b — Coleções e fabricação |
| RPG-17a — Resiliência de quests | RPG-18b — Motor de missões resiliente · viagem em RPG-19b — Aventura entre idiomas · validação transversal em RPG-21b — Diretor e verificação transversal |
| RPG-18a — Travessia entre idiomas | RPG-19b — Aventura entre idiomas |
| RPG-19a — Descoberta e fabricação | RPG-17b — Coleções e fabricação · economia em RPG-06 |
| RPG-20a — Curadoria de aventura e classes | RPG-20b — Curadoria de enigmas, coleções e comércio · progressão e curadoria em RPG-07/13 |
| A lista a termina em RPG-20a. | RPG-21b — Diretor e verificação transversal acrescenta a separação das dificuldades, as variantes por perfil e a validação do diretor. |

## 2. Mudanças propostas no `src/lib/rpg/`

Trechos parciais de TypeScript, a implementar após revisão. Cada mudança indica os ajustes nos testes e o efeito sobre os dados e chamadores atuais.

1. **M-01 · `items.ts` — `ItemDef`, `catalog`.** Preservar a forma de `ItemDef` e o retorno `Catalog`. Acrescentar um envelope serializável para o catálogo que alimenta a função. Validar IDs únicos e estáveis, origem e usos contra o conteúdo da região ou da quest, incluindo referências sistêmicas como `trabalho` e `compra`. As ações de obtenção continuam nas arestas e nas receitas.
   ```ts
   // Antes
   function catalog(defs: readonly ItemDef[]): Catalog
   // Depois
   interface CatalogDef { version: number; items: readonly ItemDef[] }
   function catalog(defs: readonly ItemDef[] | CatalogDef): Catalog
   ```
   **Testes e piloto.** Em `rpg.test.ts`, manter o teste de ID duplicado nas duas entradas e acrescentar validação de referências do pacote. Em `pilot.ts`, versionar `PILOT_ITEMS` no envelope e preservar os IDs. **Compatibilidade.** A assinatura aceita o array atual. O envelope é exigido ao publicar conteúdo novo.

2. **M-02 · `items.ts` — `Inventory`, `Op`, `applyOp`.** Manter o saldo como `count(inv, 'euro')`. Gravar ID, motivo, origem quando conhecida, quantidades solicitadas e alterações efetivas, inclusive quando o limite de um item único descartar o excedente. Para procedência por exemplar, o lançamento identifica o lote de entrada e o consumo registra os lotes usados em ordem de aquisição. Exigir inteiro positivo seguro em `add` e `remove` e total seguro. `comprar` exige débito de euro e entrega de bem. `vender` exige consumo de bem e crédito em euro. Compra de único já possuído é recusada antes do débito. Preservar a proibição de vender/descartar protegido e autorizar seu consumo só em ação de conteúdo validada. A recuperação referencia a obtenção original, exige ausência do exemplar e objetivo ainda ativo, e tem recibo único por perda recuperável. Peças já montadas e itens já entregues não dão direito a reposição.
   ```ts
   // Antes
   interface Inventory { items: Readonly<Record<string, number>>; ops: readonly string[] }
   // Depois, campos acrescentados
   interface Inventory {
     lancamentos: Readonly<Record<string, {
       pedido: Op; aplicado: Pick<Op, 'add' | 'remove'>
       lotesConsumidos?: Readonly<Record<string, Record<string, number>>>
     }>>
   }
   interface Op { origem?: string; recuperaDe?: string }
   ```
   A repetição com o mesmo ID e pedido devolve o lançamento anterior. Um pedido divergente para um ID auditável falha. IDs legados continuam consumidos, com procedência indisponível quando o save antigo não a informa.
   **Testes e piloto.** Em `rpg.test.ts`, cobrir saldo zero/exato, compra sem débito, venda protegida, quantidades fracionárias e inválidas, débito sem entrega, recuperação e conflito de ID. Em `pilot.ts`, preservar `euro`, `banca` e os preços existentes e informar a origem da operação. **Compatibilidade.** Leitura por migração em M-11. Chamadas que usam `comprar` ou `vender` sem contrapartida passam a falhar.

3. **M-03 · `collections.ts` e `quest.ts` — `montar`, `progress`, `CollectionDef`, `Edge`.** Extrair a transformação de insumos em produto que `montar` já executa. `receitaDaColecao` agrega as peças numa receita e mantém o ID `montar:<col.id>`. O executor faz um `applyOp` de tipo `usar`. Estações e ferramentas viram pré-condições de lugar e de inventário (ferramenta exigida sem consumo). Receita repetível usa o ID do comando de fabricação, persistido antes de aceitar reenvio. `CollectionDef.modo` ausente equivale a montagem. No modo registro, as observações entram como peças colecionáveis e são conferidas sem consumo. `Progress.montada` vem do recibo. `completa` conserva o sentido de conjunto completo ou concluído. Um produto adquirido por outra fonte só implica montagem no caso de migração comprovada. Ao concluir, `step` publica `desbloqueia` nos fatos persistentes do mundo uma vez (M-04/M-11).
   ```ts
   // Antes
   function montar(inv: Inventory, col: CollectionDef, cat: Catalog): OpResult
   // Depois, montar passa a chamar fabricar
   interface Recipe extends Pick<Op, 'remove' | 'add'> {
     id: string
     add: NonNullable<Op['add']>
     requer?: Edge['requer']
     local?: string
   }
   interface CollectionDef { modo?: 'montagem' | 'registro' }
   interface Progress { montada: boolean }
   interface Edge { receita?: string } // exclusiva de montar
   interface QuestDef { receitas?: Recipe[] }
   function fabricar(inv: Inventory, receita: Recipe, opId: string, cat: Catalog, local: string): OpResult
   ```
   **Testes e piloto.** Em `rpg.test.ts`, cobrir receita com quantidades, falha sem consumir, replay, produto isolado, registro e desbloqueio após reload. Validar peças sem duplicatas (o progresso atual conta presença, a montagem atual soma repetidas). Em `pilot.ts`, manter `MAP_COLLECTION` e demonstrar uma receita simples em fixture separada. **Compatibilidade.** `montar` preserva assinatura e chave. Catálogos que dependem de peças duplicadas ou concluem coleção via produto avulso precisam migrar.

4. **M-04 · `quest.ts` — `QuestDef`, `Edge`, `StepResult`, `step`, `blocked`, `opIdOf`.** Cada `Edge` conserva condições e efeitos atuais. `tomar` é custo exibível antes da escolha, inclusive euro. `dar` é prêmio. A chegada, os fatos e as alterações de inventário entram no mesmo commit (M-11). Gravar o comando vencedor, o `edge.id`, a chave do objetivo e o custo ocorrido. `marca` continua fato da quest. `marcaMundo` publica os fatos que outras quests podem consultar por `requerMundo`. O mesmo `op` exige prêmio igual em todos os caminhos, inclusive caminhos que convergem depois de vários nós. Após quitação, as rotas de obtenção ficam indisponíveis e uma aresta explícita de continuação testa `requerOp`, sem cobrar, recompensar ou gerar nova evidência. Uma ação de revisão posterior é declarada à parte. Ciclos de prática, retorno e recuperação são permitidos.
   ```ts
   // Antes
   step(def, cat, run, inv, edgeId, ctx)
   `quest:${def.id}@${def.version}:${e.op || e.id}`
   // Depois
   step(def, cat, run, inv, comando, ctx) // StepCommand; recibo em M-11
   `quest:${def.id}:${e.op || e.id}`
   interface StepCommand { id: string; de: string; edge: string }
   interface Edge { requerOp?: string; requerMundo?: string[]; marcaMundo?: string[] }
   interface Ctx { fatosMundo?: readonly string[] }
   interface QuestDef { locale?: string; dificuldadeNarrativa?: string }
   ```
   Na variante de sucesso, `StepResult` devolve também `opIds: string[]` com as operações aplicadas e `fatosMundoAdicionados: string[]`, para o commit de M-11. **Testes e piloto.** Em `rpg.test.ts`, substituir a “troca” depois de um favor pela continuação após objetivo cumprido. Testar compra, troca/favor e descoberta com saldos, fatos e arestas distintas, mesmo prêmio e só os efeitos da rota executada. Em `pilot.ts`, acrescentar uma compra direta sem desafio, mantendo a negociação como ação linguística separada, e continuação após `karte-sued` e `carte-ouest`. `fundkiste` continua ação mecânica. Ler o aviso pode gerar evidência na sua própria ação. **Compatibilidade.** Rompe a chamada de `step` por ID solto e o comportamento de repetir rotas como se tivessem ocorrido. Reconhecer os IDs antigos no save.

5. **M-05 · `quest.ts` — `QNode.ajuda`, `Run.ajuda`, `ajuda`, `ASSISTED_FROM`.** Conservar cinco degraus do núcleo. No último, distinguir oferecer exemplo de entregar a solução. Abrir o diálogo inicia o episódio. Glosa, legenda em escuta, frase-modelo ou instrução que revela a resposta ficam no histórico do episódio e acompanham as tentativas desse desafio mesmo se a interface for fechada. Ajuda de diário fica pendente no nó até ser associada à ação a que se refere. Registrar ajuda por tentativa e calcular independência pela ajuda semântica efetivamente exposta, pela primeira resposta e pelo resultado avaliado. O nível 4 segue como padrão de assistência. Uma glosa aberta antes disso também conta. Solução mostrada e apenas confirmada produz só conclusão. Uma nova oportunidade de recuperação declarada pode ser independente.
   ```ts
   // Antes
   ajuda?: [string, string, string, string, string] // em QNode
   // Depois
   interface Hint {
     texto: string
     apoio?: 'pista-do-alvo' | 'glosa' | 'legenda' | 'modelo' | 'solucao'
   }
   interface QNode { ajuda?: [Hint, Hint, Hint, Hint, Hint] }
   interface Attempt {
     id: string
     episodio: string
     acaoId: string
     ordem: number
     nivel: 0 | 1 | 2 | 3 | 4 | 5
     apoios: NonNullable<Hint['apoio']>[]
   }
   interface Run {
     tentativas: readonly Attempt[]
     ajudaPendente: Record<string, { nivel: Attempt['nivel']; apoios: Attempt['apoios'] }>
   }
   ```
   `ajuda` passa a registrar o apoio no episódio ativo do `Run`, além de devolver texto e nível. **Testes e piloto.** Em `rpg.test.ts`, cobrir escada, glosa antecipada, segunda resposta, recarga com ajuda e episódio novo. Em `pilot.ts`, adaptar `H` para devolver a mesma ordem com os apoios marcados. **Compatibilidade.** Migrar textos da tupla e `Run.ajuda`. Sem histórico fino no legado, apoio registrado de nível 4 ou 5 continua assistido até terminar o episódio.

6. **M-06 · `quest.ts` — `Edge.viagem`, `step`, `restaurar`, `abandonar`.** Continuar usando a região do nó como posição lógica e `Travel` para alterações de região. O adaptador confirma o destino utilizável ou oferece uma passagem local equivalente antes de comprometer a ida. A confirmação grava nó, checkpoint e efeitos juntos. Depois da recarga a interface monta a cena indicada pelo save. Interrupção antes do commit deixa o jogador na origem, com a tentativa de viagem retomável. Abandono e restauração fora de casa usam o retorno declarado ou um ponto seguro na região atual, com retorno disponível. O nó só muda de região ao executar a volta declarada. Uma volta de emergência exige zero euro, zero item, zero NPC e nenhuma habilidade linguística. Esgotar saldo, gastar um insumo ou perder o destino online mantém essa saída.
   ```ts
   // Antes
   viagem?: { de: string; para: string } // em Edge
   // Depois
   interface Travel {
     de: string
     para: string
     acesso: { portal: string } | { cena: string }
     retornoSeguro?: true
   }
   interface Edge { viagem?: Travel }
   ```
   **Testes e piloto.** Em `rpg.test.ts`, validar ida/volta, portal indisponível, restart fora de casa e retorno sem `carte-ouest`. Em `pilot.ts`, declarar ida e voltas seguras, saída da padaria até o retorno e a alternativa local, preservando o motivo da viagem. **Compatibilidade.** Conteúdo legado pode ser carregado como cena de texto mediante migração explícita; as viagens novas exigem acesso verificável. A ponte física é trabalho de integração.

7. **M-07 · `quest.ts`, `pilotLines.ts` e `curriculum.ts` — `Edge.desafio`, `step`, `PilotLine`, `lineFor`, `levelFor`.** Nomear o descritor existente e referenciar conteúdo pelo ID, inclusive nas versões assistidas. `PilotLine`/`LineVariant` continuam o conteúdo do piloto, com formatos do RPG-24 como variantes ou adaptadores referenciados. Selecionar a variante com o perfil e as capacidades no idioma do desafio, fixá-la durante o episódio e devolver feedback/retentativa se a resposta for inesperada. Apenas o avaliador aceito do desafio produz a confirmação consumida por `step`; o clique numa passagem com desafio ou a falta de conteúdo correspondente não equivale a acerto. Oferecer alternativa textual e resolução guiada explícita. Uma escolha de frase é reconhecimento linguístico, não produção oral. Preservar a separação entre formato, modalidade observada, língua e objetivo ficcional.
   ```ts
   // Antes
   desafio?: { lingua: string; modalidade: Modality; alvo: string } // em Edge
   // Depois
   interface ChallengeRef { id: string; lingua: string; modalidade: Modality; alvo: string }
   interface Edge { desafio?: ChallengeRef; acaoId?: string; fallbackDe?: string }
   interface StepCommand {
     avaliacao?: {
       tentativaId: string; desafio: string; variante: string
       resultado: 'aceita' | 'guiada'
       modalidadeObservada?: Modality
     }
   }
   ```
   Uma avaliação recusada registra a tentativa e explica como continuar, sem comprometer o passo. `fallbackDe` aponta para a aresta atendida e usa o mesmo `acaoId` quando o ato for equivalente. Na forma atual, `bilhete-ajuda` revela o endereço e avança sem criar evidência porque não declara `desafio`. O conteúdo passa a declarar se há compreensão avaliada ou só resolução guiada. Quando a leitura substituir a escuta, muda a modalidade observada. Para áudio ou vídeo, a biblioteca referencia mídia com procedência/licença pelo pipeline existente e fornece texto ou outra cena local. **Testes e piloto.** Em `rpg.test.ts`, passar resultados do avaliador simulado para as ações linguísticas e testar ausência de confirmação, confirmação de outra tentativa, erro, fallback e acesso pelo perfil. Em `pilot.ts`, preservar IDs e ligar as falas existentes aos desafios, inclusive o bilhete francês lido em casa. Adaptar `pilotLines.test.ts` para a nova resolução. **Compatibilidade.** A janela existente precisa emitir o comando após avaliar. A0 continua disponível com os mesmos efeitos narrativos.

8. **M-08 · `quest.ts` e novo `evidence.ts` — `Evidence` → `LearningEvidence`, `StepResult.evidencia`.** Reusar os campos atuais e tipar o vínculo à ação sem depender de sufixo de aresta. O motor retorna evidência quando há compreensão ou produção avaliada. Compra direta, bypass técnico e confirmação da solução podem concluir o passo sem evidência. A decisão pedagógica usa a tentativa, a modalidade observada e a variante efetiva. A adaptação para W01 fica em uma função pura e entra na fila do save só ao confirmar o passo.
   ```ts
   // Antes
   interface Evidence { edge: string; lingua: string; modalidade: Modality; alvo: string; tipo: 'independente' | 'assistida' }
   // Depois
   interface LearningEvidence {
     edge: string; lingua: string; modalidade: Modality; alvo: string
     tipo: 'independente' | 'assistida'
     acaoId: string; tentativaId: string; desafio: string; variante: string
     eventoId: string
   }
   type Evidence = LearningEvidence // alias temporário
   function toEventInput(e: LearningEvidence, tentativa: Attempt, t: number): EventInput
   ```
   **Testes e piloto.** Em `rpg.test.ts`, testar francês no bilhete em `de-altstadt`, ajuda, retry e compra sem evidência. Em `pilot.ts`, manter o `alvo` legível e usar IDs estáveis para a ação e a variante. **Compatibilidade.** O alias mantém imports em transição. A evidência antiga em `Run` é histórica e não é reenviada. O W01 continua com o schema atual.

9. **M-09 · `quest.ts` e `pilot.ts` — `Ctx.ausentes`, `blocked`, `Edge.npc`, `PILOT_NPCS`.** Usar a chave existente de `PILOT_NPCS` como identidade do conteúdo. O adaptador de mundo resolve local/presença no tempo de jogo, de forma determinística, e fornece essa projeção ao núcleo. Evento de mundo entra como referência declarada e projeção de instância/estado. Disponibilidade de portal, voz, IA e modo local vem de capacidades explícitas, sem chamadas externas em `step`. Ausência e fechamento sempre têm opção de remarcar, substituição ou cena recuperável. Os dados persistentes e catálogo de NPCs serão completados por r7r7t4.
   ```ts
   // Antes
   interface Ctx { ausentes?: readonly string[] }
   // Depois, campos acrescentados a Ctx
   interface Ctx {
     tick?: number
     npcLugar?: Readonly<Record<string, string | null>>
     eventos?: Readonly<Record<string, { instancia: string; estado: string }>>
     capacidades?: Readonly<{ online: boolean; voz: boolean; ia: boolean; portais: readonly string[] }>
     perfis?: Readonly<Record<string, Level>>
   }
   interface Edge { quandoEvento?: { id: string; estado: string } }
   ```
   `ausentes` continua disponível para testes e pode forçar indisponibilidade. `blocked` usa a projeção para condições declaradas e exige o fallback quando faltam dados dessas condições. **Testes e piloto.** Em `rpg.test.ts`, validar ID referenciado, mudança de horário, fechamento e dois NPCs indisponíveis. Em `pilot.ts`, preservar as chaves e dar alternativa aos dois feirantes fora da praça. **Compatibilidade.** Aditivo para grafos sem os novos predicados.

10. **M-10 · `quest.ts` — `Edge`, `StepResult`.** Adicionar referência a um comando social curado, resolvido por regras de vínculo antes do commit. Sua aplicação usa o mesmo ID do comando de passo e a chave do personagem e NPC estáveis. O módulo de vínculo verifica convite, consentimento, recusa e registros de experiências, com texto localizado por idioma. O núcleo recebe o efeito validado e o save confirma os dois juntos. Recusa oferece alternativa quando o objetivo é principal. Ausência real preserva vínculo e dependentes. Estado relacional pertence ao personagem e ao NPC. Textos e evidência seguem o idioma da interação.
    ```ts
    // Antes
    npc?: string // em Edge
    // Depois, npc continua e Edge ganha
    vinculo?: { npc: string; comando: string }
    // No sucesso de StepResult, para confirmação de M-11
    vinculoAplicado?: { npc: string; comando: string }
    ```
    **Testes e piloto.** Em `rpg.test.ts`, cobrir comando idempotente, recusa e efeito indisponível sem perda de item. Em `pilot.ts`, nenhuma mudança obrigatória. Cão e vizinho usam o gancho numa fixture própria da r5r5t3. **Compatibilidade.** Aditivo.

11. **M-11 · `save.ts` — `loadAdventure`, `saveAdventure`, `cleanInventory`, `cleanRun`.** Migrar os documentos legados para um agregado do personagem com versão de schema e revisão. Salvar inventário, runs, recibos de comandos, fatos de mundo, efeitos sociais e a fila de evidência ainda pendente numa gravação confirmada. Reusar `db.setNow` pelo adaptador, com serialização do escritor e compare da revisão conforme §4. Ler legado apenas quando o agregado ainda não existe e a leitura confirmou ausência. Erro de leitura/escrita mantém o último save e permite retry. `activeQuest` passa a projetar o agregado.
    ```ts
    // Antes
    function saveAdventure(def: QuestDef, inv: Inventory, run: Run): void
    // Depois
    interface AdventureSave {
      v: number; rev: number; personagemId: string; catalogVersion: number
      inv: Inventory; runs: Record<string, Run>; fatosMundo: string[]
      comandos: Record<string, {
        edge: string; quest: string; questVersion: number; acaoId: string
        opIds: string[]; tentativaId?: string; eventoId?: string
      }>
      pendentesW01: EventInput[]
      // módulos de mundo e vínculo guardam aqui o estado dos efeitos aplicados
    }
    function saveAdventure(revEsperada: number, proximo: AdventureSave): Promise<AdventureSave>
    ```
    **Testes e piloto.** Em `rpg.test.ts`, cobrir cópia lógica de save e replay. O adaptador de armazenamento testa falhas de gravação, recarga, lote legado parcial e dois escritores. Em `pilot.ts`, declarar mapeamento de versões quando nó ou chave mudar. **Compatibilidade.** Migrar `rpg/inv` e `rpg/quest-<id>`. Leitores antigos passam pelo adaptador na transição. Versão desconhecida impede gravação até recuperação compatível.

12. **M-12 · `validate.ts` — `validate`, `structure`, `explore`, `keyOf`, `finishing`.** Usar o motor atualizado para enumerar estados e resultados por cenário finito. Acrescentar pré-validação de JSON, referências e perfis. Chave canônica serializa os componentes do estado que alteram a navegação, sem colidir por separadores e sem carregar timestamps ou IDs individuais de tentativas que tenham o mesmo efeito. Uma busca para cada cenário precisa prestar contas do limite, de finais alcançados e de um testemunho para cada falha.
    ```ts
    // Antes
    function validate(def: QuestDef, cat: Catalog, inicial?: Inventory): Report
    // Depois
    interface ValidationScenario {
      id: string
      fases: readonly Ctx[]
      transicoes: readonly (readonly [number, number])[]
    }
    function validate(def: QuestDef, cat: Catalog, inicial?: Inventory, cenarios?: readonly ValidationScenario[]): Report
    interface Report {
      finaisAlcancados: string[]
      falhas: { cenario: string; caminho: string[]; motivo: string }[]
      inconclusivo?: true
    }
    ```
    **Testes e piloto.** Em `rpg.test.ts`, adotar a matriz da §3 com contraexemplos e combinações de falhas. Em `pilot.ts`, manter o grafo A0/B1 e declarar saídas de contingência que tornem verdadeiros os invariantes novos. **Compatibilidade.** O quarto argumento é opcional. Grafos que passavam pelo modelo anterior podem ser reprovados pelas condições novas. A publicação de conteúdo gerado exige cenários explícitos e resultado conclusivo.

## 3. Validador e matriz para a simulação

`structure` verifica nós, IDs repetidos de nós e arestas, referências a itens/coleções e fatos declarados, cinco textos por nó não final, coerência das regiões de viagem e finais em casa. A língua oral hoje é inferida pelo prefixo da região. A exigência de ajuda é uma aresta `assistida` para o mesmo destino. O teste local de recompensa exige a mesma chave quando duas arestas do mesmo nó concedem itens e levam ao mesmo destino.

`explore` executa `step` a partir do início com um inventário dado. A chave contém nó, checkpoint, fatos, quantidades e IDs de operação. A exploração descarta ajuda e evidências e inclui `restaurar` e `abandonar` como arestas. `finishing` percorre o grafo ao contrário a partir dos estados finais. Um relatório verde atesta que todo estado modelado no cenário-base tem **algum** caminho até **algum** final. Os cenários de falha verificam a existência desse caminho desde cada estado-base relevante, removendo um NPC por vez ou uma unidade de um item desprotegido por vez, sem combinar falhas. O teto de itens é a soma do estoque inicial, dos máximos por chave e dos produtos de coleção para limitar o estoque máximo nos estados explorados. Ensaios do núcleo (no histórico de mission/168, commit 7e2cbb9).

| Caso | O que falta demonstrar no código atual | Verificação a acrescentar |
|---|---|---|
| Finais, referências e pistas | Um final declarado isolado passa. Mesmo destino é suficiente para a passagem assistida. Custo, disponibilidade, efeitos e pertinência da pista podem divergir. `structure` não resolve catálogo de NPC, local, portal, perfil, receita ou ocorrência de evento. | Exigir que cada final declarado seja alcançado no conjunto de cenários de aceitação. Para cada estado de uma quest principal, exigir um final admissível nas condições daquele cenário. Pré-validar IDs, versões, quantidades/saldos iniciais e referências. Testar a equivalência narrativa do fallback. Conferir conteúdo das pistas por revisão editorial e testar respostas com as informações disponíveis. |
| Saldo zero | O piloto parte vazio quando chamado com o default, e uma compra sem saldo bloqueia quando declara `tomar.euro`. O teste de perda retira um euro por vez e pode deixar saldo para pagar a única passagem. | Zerar `euro` em cada checkpoint e estado relevante no destino, incluindo depois de um gasto opcional e junto com uma indisponibilidade. Verificar caminho sem pagar para o objetivo principal e compra que falha sem débito/entrega. |
| Desconexão no meio do passo | `step` é síncrono e puro. O modelo não tem confirmação de save nem handoff. `saveAdventure` agenda duas gravações e `Adventure.go` chama W01 antes do save. | Injetar corte antes do commit, depois do commit/antes do W01 e depois do W01/antes de limpar a fila. Recarregar a cada corte, repetir o mesmo comando e comparar nó, saldo, itens, checkpoint e IDs W01. Exercitar corrida de duas abas e falha de persistência. |
| Resposta inesperada | `step` aceita o ID da aresta linguística sem resposta. A janela confere as escolhas e dá feedback local. O validador não explora erros, saída do desafio ou fallback textual. | Injetar resposta fora das opções, erro e resultado de outra tentativa. Verificar feedback, estado mecânico idêntico, tentativa registrada, nova tentativa, alternativa assistida e solução que só conclui. |
| Dificuldade linguística acima do perfil | `validate` não roda `levelFor`. `levelForCefr` escolhe B1 a partir de A2. `levelFor` pode promover A0/A1 após praticar unidades. `Adventure` usa o idioma do desafio para as falas e o alemão para instanciar `pilotQuest`. | Fixar variante pela língua da interação e validar que a passagem essencial tem variante acessível ou resolução assistida. Usar alemão alto com francês A0 e o inverso, além de A0 e C1 ou faixa alta de fixture. Testar que variante avançada voluntária conserva a alternativa e que o bilhete francês produz somente histórico francês. |
| Retorno com item crítico | Finais em casa e caminho abstrato até eles passam pela restauração/abandono. A perda pula itens protegidos. A ação `usar` pode consumi-los. A viagem não simula indisponibilidade do portal. | Buscar saída segura de todo estado fora de casa por arestas reais, levando o item quando íntegro e com saída também quando ausente. Confirmar recuperação sem duplicata ou resolução alternativa, com saldo zero, sem NPC/voz/IA e com interrupção na ida e na volta. |
| Restart | `explore` modela restauração e abandono em memória, retendo fatos e a bolsa. O código muda `no` para `checkpoint` ou `inicio` e pode trocar a região por esse caminho. Não exercita carregamento após alteração de definição. | Reiniciar antes e depois de trabalho, troca, viagem e montagem. Exercitar a volta permitida, migração de nó removido e quitação do mesmo objetivo em versão nova. Preservar descartes legítimos, saldo e recibos. |
| Idempotência entre sessões | `applyOp` deduplica um ID quando ele está em `Inventory.ops`. O verificador não cruza saves, repetição no tempo, versões e eventos W01. O teto permite vários ganhos declarados por chaves diferentes para o mesmo objetivo. | Comparar recibos e deltas cumulativos de recompensa para cada objetivo, atravessando vários nós. Testar JSON → reload → replay de comando, mesmo ID com outro conteúdo, duas rotas após a quitação, versões diferentes e reenvio do mesmo evento em dois lotes. |
| NPCs, evento e offline | Um NPC por vez fica ausente durante toda a busca daquele cenário. Ausências combinadas, abertura/fechamento, portal offline, voz/IA e transições de contexto ficam fora do modelo. | Na mesma busca, enumerar mudanças de contexto declaradas e combinações plausíveis para o piloto, inclusive dois feirantes ausentes e mídia indisponível. Remarcar só conta como recuperação se houver transição explícita para reentrada ou substituto. |
| Limite e relatório | `MAX_STATES = 20000` vale por exploração. O estouro na primeira vira erro e `estados: 0`. As explorações de `stuck` ficam fora do `try`. O número devolvido conta só a base. | Tratar limite em todas as explorações como inconclusivo e informar o cenário, contagem e caminho. Impedir que ciclos de fabricação ou prática gerem estados infinitos no modelo. Abstrair o que não muda as opções e validar o limite de ganho à parte. |

A simulação verifica alcançabilidade e invariantes do modelo, com o custo de cada aresta e o resultado de cada comando. Testes do adaptador verificam persistência, a fila e possíveis cortes. Revisão humana verifica suficiência de pistas, naturalidade, dificuldade real e variação da experiência. O playtest fecha a validação do conteúdo. [Pesquisa #175](pesquisa-anti-softlock-e-perfil.md)

## 4. Versões, identidades e fronteiras

| Identidade | Regra proposta |
|---|---|
| `QuestDef.id` e `QuestDef.version` | `id` identifica a quest e `version` o grafo e seu conteúdo compatível. `Run.version` fixa a definição em uso. Mudança de nó/aresta/efeito/critério requer nova definição e uma migração documentada, ou preservação da versão antiga para uma partida aberta. A dificuldade de uma variante escolhida pelo perfil pertence ao desafio e é fixada no episódio, com ID e versão da variante, sem reiniciar a quest. |
| `Edge.op` e `opIdOf` | Identificam o objetivo econômico por personagem, quest e chave estável. Subir `QuestDef.version` não cria nova recompensa. `montar:<col.id>` continua a chave de uma montagem por personagem. Receita repetível recebe uma nova chave por comando de fabricação. Um reenvio usa a mesma chave. Um objetivo genuinamente novo pode ter outra chave de conteúdo. |
| Ação, tentativa e comando | `acaoId` é a identidade estável do ato, explícita no conteúdo para um desafio e partilhada entre a variante normal e seu fallback equivalente. Rotas que apenas convergem conservam ações distintas. `Attempt.id` é persistido ao iniciar uma tentativa. Um ID de comando por confirmação permite recuperar o recibo do passo mesmo depois de o nó avançar. Reavaliar a mesma tentativa não cria evento novo, inclusive se o chamador fabricar outro ID de comando. |
| `LearningEvidence.eventoId` e W01 | Gravar com ID determinístico da tupla canônica `[personagemId, lingua, acaoId, tentativaId]` em namespace RPG (codificação sem colisões de delimitador). Persistir o horário e o payload na confirmação. Reenvio reutiliza os mesmos dados. A chave do prêmio e o ID/revisão da definição não substituem a identidade da tentativa. |
| `AdventureSave.v`, `rev`, `catalogVersion` e `EVENT_V` | `v` governa a migração do save, `rev` detecta gravação concorrente e `catalogVersion` governa leitura de itens e origens. `EVENT_V` é a versão do formato W01, hoje 1, independente da versão das quests, receitas e catálogos. |

**Save e sincronização.** O inventário e os fatos do personagem seguem a D-91 em `rpg/*`, comuns à travessia. Proposta de caminho único `rpg/save`, com outbox de eventos transitória e confirmação de escrita antes de exibir o efeito como comprometido. A migração reaproveita os saldos e os recibos `quest:<id>@<versão>:<chave>` e `montar:<id>`. Resolve apelidos de chaves/nós com mapa explícito e conserva as chaves antigas. Usa produto de coleção existente e histórico de montagem quando o legado permite verificar a origem. Ao encontrar versão ilegível, referências perdidas, leitura incompleta ou par legado incoerente, preservar os dados para recuperação e usar migração revisão a revisão. Uma evidência sem ID no legado permanece histórica.

O `store.setNow` confirma a escrita de um documento, sem compare-and-set. O primeiro slice precisa de um escritor por save: serializar leitura → verificar `rev` → gravação sob lock no mesmo armazenamento. Usar armazenamento local ao aparelho quando houver compartilhamento sem exclusão mútua comprovada. Em erro de resposta à escrita, recarregar e procurar o recibo antes de tentar de novo. `sync.ts` e `server/syncMerge.mjs` tratam o save RPG como documento genérico, com a gravação mais recente prevalecendo. Ao integrar, impedir essa regra nos caminhos RPG que movimentam saldo e preservar o W01 no W19. Habilitar o mesmo personagem em dois dispositivos só com revisão esperada na autoridade de escrita e resolução explícita de conflito. Somar bolsas mescladas ou unir IDs após duas compras simultâneas não impede gastar duas vezes o mesmo saldo.

**Adaptador W01.** `src/contracts/index.ts` reexporta `LearningEvent`, `EventInput`, `Modality` e `validateEvent` de `src/lib/events.ts`. O RPG consome esse contrato e produz `EventInput` com `id`, `t`, `lang`, `cefr`, `item` estável por ato e `meta` plano com ID da quest, versão, tentativa, variante, condição de ajuda e unidades comprovadas. A conversão mantém `ouvir → listen`, `ler → read`, `falar → speak` e `escrever → write` apenas para modalidade efetivamente testada. Selecionar resposta escrita em diálogo pode atestar compreensão ou reconhecimento por leitura conforme o avaliador. Escolha visual sem ato linguístico só conclui. Fallback textual de escuta que ainda avalia compreensão é leitura assistida. Só a produção oral avaliada usa `speak`.

Validar com `validateEvent(e, lingua)` e usar sempre `e.lang === lingua` ao entregar a `logEvent`. Uma pista francesa encontrada em Freiburg vai para `l-fr/events/<yyyy-mm>~<dispositivo>~<parte>`, pela língua avaliada. Cards, léxico, currículo e perfil permanecem no idioma avaliado. O adaptador entrega exclusivamente eventos já comprometidos no save e mantém a outbox até confirmar o ID no lote persistido, por leitura do lote ou confirmação equivalente do W01. O retorno de `logEvent` confirma enfileiramento e `readEvents` também inclui a fila local. Nenhum dos dois, isoladamente, comprova gravação durável. A união W01 por ID absorve reenvios do mesmo payload.

**Crédito pedagógico.** A D-91 registra `encounter` com zero XP. A janela atual grava `roleplay_turn` com `result: 'done'`, que também rende zero XP e é lido por `curriculum.unitStates`. Proposta para revisão: um único evento `roleplay_turn/done` por ação avaliada no piloto, com `src: 'rpg'`, sem `meta.w06`, `quote` ou `score` de outras trilhas. Nesse formato, `xpFor` devolve zero, `xpLedger` não ocupa a primeira tentativa do dia, `missionSpeak` não atribui fala e `mastery.fromEvents` do W09 não converte o turno em domínio. O currículo RPG mantém encontros assistidos como apresentação e recuperações independentes como prática. Só conclusão fica no andamento do passo, sem emissão pedagógica. Preservar os eventos legados e evitar `encounter` duplicado para a mesma tentativa: `encounter` exige `items` e pode alimentar compreensão fraca no W09. Testar também os consumidores W08/W09 e o caderno atual em conjunto. [W01](../W01-eventos.md) · [Inventário #179](inventario-desafios-evidencia.md)

### Decisões a levar ao Caio

- A moeda gastável e o inventário comum já foram autorizados pela D-91, que revê a D-84. Ainda cabe aprovar a cobertura inicial do comércio, a mudança para um save atômico e o modo de funcionamento do sync do RPG. A política de XP e de perfil por idioma continua em vigor.
- Ratificar o formato W01, explicitando a divergência entre a D-91 e a importação atual de `roleplay_turn/done` pelo currículo. O slice proposto conserva zero XP mesmo na prática independente. Caso se queira creditar XP em etapa posterior, aprovar a modalidade avaliável, um emissor por ação e a chave pedagógica transversal antes de usar `ok`. `hints` reduz XP para alguns eventos avaliados e não garante zero. Mudança semântica segue D-32 e revisão D-43. Um eventual reexport de `LearningEvidence` em `src/contracts/` usa o tipo único do RPG, com revisão D-43.
- Curar variantes, idioma e destino de demonstração, porta ou cena local de viagem, preços, receitas, elenco, efeitos sociais e conteúdo liberado. O complemento #177 exemplifica turco A0 e francês B1/C1. O piloto atual é alemão/francês A0/B1. C1 e turco entram inicialmente como fixtures de perfil e acesso. Classes, skills e balanceamento ficam para a curadoria.

## 5. Continuação pelas partes em espera

| Parte | Seção a estender | Entrega que usa esta base |
|---|---|---|
| r3r3t3 | §1 e M-01–M-06 | Completar schema e matriz dos oito contratos a partir dos símbolos existentes, com exemplos de coleção, pistas e ida/volta. |
| r4t1 | Numeração da §1, M-02–M-03, M-07–M-08 e §4 | Integrar crosswalk da #176 com os lançamentos, receitas e perfil por idioma da main atual, incorporando a D-91. |
| r4t3 | §3, M-06 e M-12 | Consumir a simulação de r8t2, fechar a matriz de falhas e distinguir conclusão lógica e retorno físico. |
| r5r5t3 | M-04 e M-07–M-10 e §4 | Especificar ações e consequências demonstráveis das rotas, consentimento e recusa, formatos de desafio e estado de arcos sobre o mesmo grafo. |
| r5r5t6 | §3 e §4, com as linhas RPG-22–24 da §1 | Simular rotas e vínculo em várias sessões, pesar custos persistidos e conferir evidência por ação no rastreio RPG-01–25. |
| r6r6t4 | M-09–M-12 e §4 | Descrever a projeção de evento/agenda no contexto, estados, retomada de instâncias, isolamento de época, agência e avisos opt-in. |
| r7r7t4 | M-09–M-11 e §4 | Completar catálogo âncora/residente/visitante, voz estável, pacotes de profissão, overlay e lembranças com procedência persistente. |

Para r8t2, usar o `pilotQuest` da main e distinguir contraexemplo atual de expectativa da W24 na fixture de falha. Para r8t3, transportar o mapa de símbolos e a cobertura parcial da §1 para o rastreio. r3r3t5, r4t4, r6r6t7 e r7r7t7 reaproveitam os mesmos IDs e critérios, registrando teste, evidência e dependência quando a cobertura ficar para integração.
