# W24 · Contratos de mundo vivo

Proposta de referência para revisão do Caio · #223 · r6r6t4 da #168 · RPG-26 P0/P1, RPG-27 e RPG-28 P1. Nomes, épocas finais, frequência, limites e números dos exemplos ficam **em curadoria do dono**.

## Base e compatibilidade

O requisito permanente é a seção “Mundo vivo, acontecimentos históricos e agência social” do backlog. A base desta branch já tem os contratos de RPG-01, exploração, multirrota e núcleo. O backlog, a seção “Frente RPG — Freiburg viva” do ROADMAP e as decisões D-88/D-91 foram lidos em `origin/main@a0f5e6c`. A spec consolidada da W24 poderá referenciar este complemento na reconciliação de RPG-01 a RPG-28. [Backlog na revisão consultada](https://github.com/caiooliveirac/idiomas/blob/a0f5e6c/docs/rpg-visao-backlog.md) · [Parecer da parte](../../missoes/issue-168/r6r6t4.md)

| Referência versionada | Integração |
|---|---|
| [RPG-01](contratos.md) | Reusa `Actor`, `Point`, `Source`, `Window`, `WorldClock`, `RegionPack`, `Npc`, `Schedule`, `Relation`, `MemoryFact` e o repositório de recibos. A definição de `WorldEvent` abaixo é a revisão de **formato** 2 do evento de RPG-01. O leitor aceita os dois formatos. |
| [Exploração](contratos-exploracao-complemento.md) e [núcleo](contratos-nucleo-rpg.md) | `QuestGraph` continua materializando `QuestDef`. Fallback e retomada usam os nós, passagens, checkpoints e `Hint` do grafo. Projete bloqueios da cena em `Ctx.ausentes` e no contexto de disponibilidade. `Travel` mantém a volta segura de viagem entre regiões. A entrada em episódio usa um comando explícito de instância com a mesma garantia de saída. |
| [Item, Inventory, Recipe e Collection](contratos-exploracao-complemento.md#2-contratos-complementares) | Efeitos de conteúdo referenciam os IDs existentes. Item, euro, fabricação e coleção passam pelos respectivos executores e pelo razão de inventário. As duas rotas de uma entrega compartilham o direito definido no grafo. |
| [QuestRoute, Bond, Challenge e StoryArc](contratos-multirrota-vinculos.md) | Evento aponta para rota ou capítulo. Desafio avalia a ação e alimenta `ActionEvidence`/`LearningEvidence`. Compromisso negociado complementa uma solicitação de `Bond`. Memória e consentimento continuam na sua origem. |

- `Ref` usa `{id, revision}` como RPG-01. `QuestRef` usa `{id, version}` como a #176 e a rodada multirrota, e serve também para referências ao `Challenge` e ao `StoryArc` daquela rodada. A tradução fica no adaptador do catálogo e cada documento de origem preserva a sua convenção. `version` nas estruturas novas é formato, `revision` é conteúdo e `rev` é cursor de escrita. As instâncias fixam as revisões que usaram.
- As bases `Actor`, `Content`, `Gate`, `Id`, `Lang`, `Point`, `Ref`, `Source`, `Window`, `WorldClock` e `WorldMinute` são as de [RPG-01](contratos.md#1-convenções). `Band`/perfil vêm da #176, `Line` e participantes da rodada multirrota. Região e referências de cena sempre resolvem na revisão fixada do pacote. IDs que entram em chaves compostas seguem as regras de RPG-01.
- O leitor valida de `unknown` para tipos fechados, resolve referências, confere limites inteiros e prova a saída dos grafos antes de aceitar o catálogo. Dois pacotes com o mesmo ID e revisão têm os mesmos bytes canônicos. Uma versão desconhecida preserva o original para leitura/exportação. Os blocos JSON são fixtures, com comentários no texto adjacente. Números, falas e entidades de apoio são dados de teste.

```ts
type QuestRef = { id: Id; version: number }
type QuestRouteLink = { quest: QuestRef; routeId: Id }
type LocalLine = { text: string; glossPt: string }
```

## 1. GameCalendar · relógio do personagem

```ts
interface GameCalendar {
  version: 1
  actor: Actor
  clock: WorldClock
  policy: {
    advance: 'active_foreground_or_action'
    minutesPerDay: number
    realMsPerGameMinute: number
    absence: 'freeze'
  }
}
```

Há um `WorldClock` por save e personagem. `GameCalendar` fixa sua política em `clock.ruleRevision`. O dia é `floor(minute / minutesPerDay)` e as agendas usam o minuto dentro do dia. Janelas usam `[from, until)`. O jogo aceita minutos explícitos de uma ação confirmada e minutos acumulados enquanto a cena jogável está ativa em primeiro plano e sem pausa. O adaptador usa delta monotônico de sessão, converte apenas minutos inteiros e reinicia a amostra na pausa, perda de visibilidade ou suspensão do host. Sobras inferiores a um minuto são efêmeras. Registrar o avanço aceito com ID de comando estável permite replay sem consultar o aparelho. Uma mesma ação com custo fixo desconta esse custo uma vez e pausa a amostragem passiva durante sua execução.

O avanço processa todas as fronteiras entre os minutos antigo e novo em ordem, incluindo os horários atravessados por ações longas. Num mesmo minuto, o motor encerra as janelas que venceram, depois projeta agenda e gatilhos de início e avalia as iniciativas elegíveis. O comando de ação verifica disponibilidade no minuto em que foi aceito antes de aplicar seu custo. `Date.now`, fuso, calendário de estudos e timestamp de auditoria ficam fora da simulação. A fase do dia que move a rotina vem do relógio de jogo. Data civil pode destacar uma tradição no mural, cuja reprise já está acessível pelos dados de jogo.

Fechar, recarregar, alternar de idioma, abrir o diário ou voltar de semanas ausente conserva o minuto aceito, os estados e o orçamento da sessão lógica. Na volta, o resumo é uma leitura dos recibos. A entrada numa visita histórica suspende este relógio e usa um cursor da própria visita.

No fixture, o relógio já chegou a 590 por avanço aceito, passando pela abertura da feira em 580. Quinze minutos de jogo aceitos levam de 590 a 605. Quinze dias reais com o app fechado mantêm 590. A duração do dia e a taxa usam números de teste.

```json
{
  "version": 1,
  "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
  "clock": {"version": 1, "seed": "freiburg-demo", "ruleRevision": 1, "minute": 590, "paused": false},
  "policy": {"advance": "active_foreground_or_action", "minutesPerDay": 1440, "realMsPerGameMinute": 15000, "absence": "freeze"}
}
```

## 2. WorldEvent · definição e ocorrência

```ts
type EventGate = Gate
  | { kind: 'bond_consent'; bondId: Id }
  | { kind: 'chapter_open'; arc: QuestRef; chapterId: Id }

type Trigger =
  | { kind: 'calendar'; first: Window; repeatEvery?: number }
  | { kind: 'progress'; flagId: Id; offerMinutes: number }
  | { kind: 'story'; entryKey: Id; offerMinutes: number }

type Modifier =
  | { kind: 'environment'; placeId: Id; weather: 'clear' | 'rain'; cueId: Id }
  | { kind: 'routine'; npcId: Id; point: Point; activityId: Id }
  | { kind: 'establishment'; establishmentId: Id; status: 'open' | 'closed';
      actions: readonly ('buy' | 'sell' | 'order' | 'ask' | 'work' | 'enter')[] }

type EventRoute = QuestRouteLink & { role: 'activity' | 'recovery' }

type EventEffect = {
  key: Id
  on: 'activate' | 'complete'
  effect: { kind: 'flag'; flagId: Id } | { kind: 'rule'; ruleId: Id }
}

interface EventDefinition {
  version: 2
  id: Id
  revision: number
  region: Ref
  lang: Lang
  title: LocalLine
  trigger: Trigger
  prerequisites: readonly EventGate[]
  activation: 'automatic' | 'confirm'
  durationMinutes: number
  intensity: 'calm' | 'interruption' | 'crisis'
  skip: { action: 'close_to_archive'; labelPt: string }
  modifiers: readonly Modifier[]
  routes: readonly EventRoute[]
  effects: readonly EventEffect[]
  sources: readonly Source[]
  fallback: { point: Point; line: LocalLine; routeId: Id; mode: 'local_text' }
  reentry: { live: 'resume_checkpoint'; afterClose: 'archive_replay' }
  closure: { onTimeout: 'recovery_then_archive'; onComplete: 'archive' }
}

type WorldEvent = EventDefinition & (
  | { kind: 'contemporary'; era: 'contemporary' }
  | { kind: 'personal'; era: 'contemporary'; bondId: Id; activation: 'confirm' }
  | { kind: 'historical'; era: 'historical'; episode: Ref; activation: 'confirm' }
)

type EventPhase = 'announced' | 'active' | 'resolving' | 'closed' | 'archived'
type EventReason = 'completed' | 'skipped' | 'window_passed' | 'timed_out' | 'withdrawn'
type OccurrenceScope =
  | { kind: 'main' }
  | { kind: 'episode'; visitId: Id }
  | { kind: 'replay'; replayId: Id; originalOccurrenceId: Id; visitId?: Id }

interface WorldEventOccurrence {
  version: 1
  id: Id
  actor: Actor
  event: Ref
  scope: OccurrenceScope
  startMinute: WorldMinute
  offerUntil: WorldMinute
  phase: EventPhase
  activeUntil: WorldMinute | null
  questRunId: Id | null
  reason: EventReason | null
  rev: number
}
```

`kind` decide a família e o escopo. `intensity` decide a apresentação. Um contemporâneo encena ficção na cidade atual, com referências factuais para o contexto quando couber. Pode ser tranquilo ou interromper a rotina. O pessoal exige consentimento atual dos participantes do `Bond`, inclusive ao aceitar e ao continuar. A instância histórica confirma entrada pelo diário e usa a visita como escopo das rotas, dos efeitos e do overlay. Uma crise exige aviso de conteúdo antes da entrada, confirmação e saída imediata. Socorro a dependentes é garantido na entrada da ficção. A rota que socorre é imediata, sem pré-condição direta ou transitiva de desafio, dinheiro, item, proficiência, vínculo ou NPC único. As ações opcionais vêm depois do socorro. [Vínculos e emergência fictícia](contratos-multirrota-vinculos.md#4-bond-companion-e-memoryevent--rpg-23-p1)

| De → para | Regra |
|---|---|
| Elegível → `announced` | Avaliar pré-condições sobre a revisão aceita e registrar a ocorrência uma vez. `calendar` usa a janela lógica e a recorrência opcional, com orçamento de interrupções. `progress` usa a primeira confirmação da flag. `story` usa um recibo de marco de capítulo, entrada voluntária ou arquivo, conforme o catálogo. Minuto de abertura vem do gatilho. `offerUntil` é o fim da janela ou `startMinute + offerMinutes`. |
| `announced` → `active` | Início automático se elegível ou confirmação explícita durante a janela, de acordo com `activation`. Recebe `activeUntil = minuto aceito + durationMinutes`. O motor confere consentimento e disponibilidade atuais. Crise, evento pessoal e capítulo histórico exigem confirmação explícita. Efeitos de ativação e mudança de fase entram no mesmo recibo. |
| `active` → `resolving` | Receber a conclusão verificável da rota inscrita, vencer a duração em jogo, usar **Pular** ou perder consentimento. Concluir é atingir o estado final da rota no grafo vinculado à ocorrência. Ao entrar em `resolving`, retirar os modificadores. Recarregar no meio de uma rota preserva o grafo e seu checkpoint. |
| `announced` → `closed` | Oferta passa pelo fim da janela de jogo, é pulada ou perde consentimento antes da ativação. O arquivo retém o acesso a uma reprise elegível. |
| `resolving` → `closed` → `archived` | Conclusão ou retirada/pulo fecha com o motivo. Com duração esgotada, oferecer resolução textual/assistida no grafo a partir do checkpoint, ou arquivar a ocorrência por escolha do jogador. A confirmação da conclusão grava seus efeitos uma vez. Pulo, arquivamento sem conclusão e retirada guardam apenas o desfecho. Fechar e indexar o arquivo são parte da mesma transação. |
| `archived` → reprise | Abrir execução em escopo `replay` com cursor e projeção locais, mantendo a ocorrência original consultável. Para um histórico, o escopo também referencia sua visita isolada. Os efeitos da reprise ficam no grafo local. Participação original posterior, quando prevista por recorrência, tem sua própria janela e respeita os direitos já quitados. |

`durationMinutes` e `offerMinutes` são positivos. Uma janela inicial tem fim posterior ao começo e recorrência que não sobrepõe as próprias janelas. O seletor admite no máximo uma interrupção ou crise ativa por região da linha principal, com intervalo de respiro em minutos de jogo configurado no pacote. Se houver disputa, usar ordem publicada de prioridade e desempate por hash versionado de seed, minuto lógico e ID estável. Uma oferta cuja janela se esgotou enquanto aguardava fica no arquivo. Eventos tranquilos continuam elegíveis no respiro. Nenhum frame, visita civil ou pedido de aviso consome a janela.

`Modifier` é projeção reversível. O ativo propõe clima e sinal visual/textual, destino de rotina e ações de estabelecimento. `cueId` resolve luz, som acessível, adereços e suas alternativas no pacote. O renderizador recebe a projeção. Encerrar recalcula com os modificadores restantes sobre a base. Para o mesmo alvo e campo, crise > interrupção > tranquilo, depois ID estável em ordem ASCII. Para localização de NPC, valem primeiro disponibilidade do local e limites, depois compromisso aceito, override e agenda base. Se o ponto combinado estiver indisponível, usar o fallback ou oferecer remarcação. `closed` de estabelecimento projeta zero ações naquele ponto. A rota de recuperação pode oferecer diálogo ou ajuda em outro ponto. Os IDs de rota são únicos no evento e apontam para um único grafo e revisão, de modo que a alternativa possa retomar o mesmo `Run`. O carregador rejeita pré-condições que dependem de um modificador do próprio evento para se tornarem verdadeiras. Toda rota essencial preserva saída sob a combinação de saldo zero, NPC indisponível, fechamento de local e mídia, voz e rede desligadas.

**Persistência e chaves.** Cada ocorrência é derivada da tupla canônica `[escopo, event.id, início lógico]`. Para gatilhos não periódicos e para propostas concorrentes com mesmo início, o catálogo deve garantir uma abertura por evento e minuto no mesmo escopo, referenciando seu primeiro recibo. A ativação não altera a identidade. O escopo principal preserva as chaves `world:S:eventId:startMinute:phase` de RPG-01. Visitas e reprises acrescentam o ID do próprio escopo. Para efeitos de ocorrência, o motor grava a chave `effect:S:occurrenceId:key` com ID, tipo e payload resolvidos no recibo. `key` é estável entre revisões e única na definição. Uma regra que concede item, receita ou acesso durável usa também a chave semântica de direito do executor relevante, fora do ciclo de janela e revisão. Retry consulta o recibo antes de checar fase e revisão corrente. A mesma chave com o mesmo payload retorna o recibo. Um payload distinto gera conflito. Repetir desafio ou recompensa por reentrada segue os contratos anteriores.

**Leitura v1/v2.** `RegionPack.entries.events` segue apontando para `id/revision`. A atualização publica nova revisão de catálogo e mantém a v1 disponível para retomar. O adaptador lê `kind: fair|festival` v1 como família contemporânea e conserva o subtipo na definição original. Normaliza `slots` e `openEstablishmentIds` em projeções e `onEnterRuleIds` em regras autorizadas. A janela da v1 preserva início e fim originais, inclusive o encerramento no fim da oferta em retomadas. A flag da v1 preserva seu prazo. Fallback legado conserva o ponto, texto e política `next_occurrence|archive`. Se a v1 não tem ligações de rota, a reprise jogável exige revisão de conteúdo com rota validada. O leitor antigo segue recebendo seu pacote v1. Ocorrência já gravada preserva chave, fase e recibos e continua na revisão em que entrou até migração explícita. O repositório de RPG-01 aceita recibos v1 e uma revisão de formato para os novos payloads de ocorrência, visita e compromisso. Ambos usam a mesma sequência de `rev`. Leitores antigos consultam a última revisão compatível. Nenhum domínio de mundo reaproveita o enum de eventos W01.

### Fixtures de evento

Os dois registros usam `WorldEvent` v2, os mesmos campos e as mesmas variantes de gatilho, modificador, efeito e fallback. Entre 590 e 605, a chuva assume os campos em conflito enquanto a banca tranquila continua por trás. A ocorrência de chuva começa em 600 e pode passar a resolução a partir de 630. Fechar ou pular a chuva retira apenas seus modificadores e revela a feira se ela ainda estiver ativa. Catálogo de lugar, estabelecimento e feirante vem de `freiburg.catalog.json` em RPG-01. Os grafos novos desta demonstração estão descritos na [tabela de ligações](#ligações-das-fixtures).

**Feira tranquila.** A ação principal é conferir a caixa do pedido com a feirante. O painel permite verificar o pedido se ela estiver ocupada, sem depender de compra.

```json
{
  "version": 2,
  "id": "manha-na-feira",
  "revision": 1,
  "kind": "contemporary",
  "era": "contemporary",
  "region": {"id": "de-freiburg", "revision": 1},
  "lang": "de",
  "title": {"text": "Auf dem Markt", "glossPt": "Na feira"},
  "trigger": {"kind": "calendar", "first": {"from": 580, "until": 660}},
  "prerequisites": [],
  "activation": "automatic",
  "durationMinutes": 80,
  "intensity": "calm",
  "skip": {"action": "close_to_archive", "labelPt": "Pular"},
  "modifiers": [
    {"kind": "environment", "placeId": "banca-frutas", "weather": "clear", "cueId": "tempo-aberto"},
    {"kind": "routine", "npcId": "yilmaz-freiburg", "point": {"placeId": "banca-frutas", "anchorId": "balcao"}, "activityId": "conferir-pedidos"},
    {"kind": "establishment", "establishmentId": "banca-yilmaz", "status": "open", "actions": ["buy", "ask", "work"]}
  ],
  "routes": [
    {"quest": {"id": "pedido-da-feira", "version": 1}, "routeId": "balcao", "role": "activity"},
    {"quest": {"id": "pedido-da-feira", "version": 1}, "routeId": "painel", "role": "recovery"}
  ],
  "effects": [{"key": "pedido-conferido", "on": "complete", "effect": {"kind": "flag", "flagId": "pedido-conferido"}}],
  "sources": [{"id": "ficcao-pedido-feira", "kind": "fiction", "title": "Pedido e feirante criados para a demonstração"}],
  "fallback": {"point": {"placeId": "banca-frutas", "anchorId": "painel"}, "line": {"text": "Hier steht Ihre Bestellung.", "glossPt": "Seu pedido está aqui."}, "routeId": "painel", "mode": "local_text"},
  "reentry": {"live": "resume_checkpoint", "afterClose": "archive_replay"},
  "closure": {"onTimeout": "recovery_then_archive", "onComplete": "archive"}
}
```

**Chuva na feira.** O balcão suspende atendimento. O painel representa o ponto abrigado desta fixture. O jogador pode chamar a feirante ali para desviar a entrega ou seguir o recado e registrar o destino alternativo. A mudança de destino fica no diário.

```json
{
  "version": 2,
  "id": "chuva-na-feira",
  "revision": 1,
  "kind": "contemporary",
  "era": "contemporary",
  "region": {"id": "de-freiburg", "revision": 1},
  "lang": "de",
  "title": {"text": "Regen auf dem Markt", "glossPt": "Chuva na feira"},
  "trigger": {"kind": "calendar", "first": {"from": 600, "until": 630}},
  "prerequisites": [],
  "activation": "automatic",
  "durationMinutes": 30,
  "intensity": "interruption",
  "skip": {"action": "close_to_archive", "labelPt": "Pular"},
  "modifiers": [
    {"kind": "environment", "placeId": "banca-frutas", "weather": "rain", "cueId": "chuva-no-balcao"},
    {"kind": "routine", "npcId": "yilmaz-freiburg", "point": {"placeId": "banca-frutas", "anchorId": "painel"}, "activityId": "receber-na-cobertura"},
    {"kind": "establishment", "establishmentId": "banca-yilmaz", "status": "closed", "actions": []}
  ],
  "routes": [
    {"quest": {"id": "entrega-na-chuva", "version": 1}, "routeId": "com-feirante", "role": "activity"},
    {"quest": {"id": "entrega-na-chuva", "version": 1}, "routeId": "seguir-recado", "role": "recovery"}
  ],
  "effects": [{"key": "entrega-redirecionada", "on": "complete", "effect": {"kind": "flag", "flagId": "entrega-redirecionada"}}],
  "sources": [{"id": "ficcao-chuva-feira", "kind": "fiction", "title": "Interrupção e recado inventados para a demonstração"}],
  "fallback": {"point": {"placeId": "banca-frutas", "anchorId": "painel"}, "line": {"text": "Die Kisten kommen unter das Dach.", "glossPt": "As caixas vão para debaixo da cobertura."}, "routeId": "seguir-recado", "mode": "local_text"},
  "reentry": {"live": "resume_checkpoint", "afterClose": "archive_replay"},
  "closure": {"onTimeout": "recovery_then_archive", "onComplete": "archive"}
}
```

## 3. HistoricalEpisode · capítulo e visita isolada

```ts
type HistoricalDate = { value: string; precision: 'year' | 'month' | 'day' }
type HistoricalFact = {
  id: Id
  date: HistoricalDate
  place: string
  summaryPt: string
  citations: readonly { sourceId: Id; locator: string }[]
}
type HistoricalFiction = {
  id: Id
  kind: 'character' | 'dialogue' | 'prop' | 'scene'
  labelPt: string
}

interface HistoricalEpisode extends Content {
  region: Ref
  setting: { date: HistoricalDate; place: string }
  title: LocalLine
  entry: { event: Ref; point: Point; framingPt: string; action: 'confirm' }
  overlay: { hideIds: readonly Id[]; addAssetIds: readonly Id[] }
  sources: readonly Source[]
  facts: readonly HistoricalFact[]
  fiction: readonly HistoricalFiction[]
  locales: readonly {
    lang: Lang
    speech: 'modern'
    languageNotePt: string
    variants: readonly { bands: readonly Band[]; notice: LocalLine; challenge: QuestRef }[]
  }[]
  routes: readonly QuestRouteLink[]
  accessibility: {
    intensity: 'low' | 'medium' | 'high'
    warningPt: string
    skip: 'debrief_or_return'
    mediaFallback: 'local_text'
    labels: readonly LocalLine[]
    exitLabelPt: string
  }
  debrief: { factIds: readonly Id[]; fictionIds: readonly Id[]; notePt: string }
  transfer: {
    items: 'episode_only'
    currency: 'episode_only'
    evidence: 'validated_to_w01'
    return: 'entry_point_or_region_fallback'
  }
}

interface HistoricalVisit {
  version: 1
  id: Id
  actor: Actor
  episode: Ref
  status: 'active' | 'paused' | 'returned'
  minute: WorldMinute
  returnTo: { region: Ref; point: Point; fallback: Point }
  checkpoint: { questRunId: Id; nodeId: Id }
  inventoryRef: Id
  evidenceIds: readonly Id[]
  rev: number
}

interface HistoricalEpisodeFixture {
  episode: HistoricalEpisode
  event: WorldEvent & { kind: 'historical' }
  visit: HistoricalVisit
}
```

1. **Entrar.** O diário mostra lugar, época, sensibilidade e a convenção de linguagem. Um comando aceito captura a âncora contemporânea e o fallback da região, fixa as revisões de episódio, kit e grafo, cria a visita e suspende o cursor principal. O mesmo recibo atende ao gatilho de história e confirma a ocorrência histórica no cursor local. A seleção do episódio é independente da data real. O jogador pode consultar o debrief sem entrar. A visita recebe identidade do jogador, catálogo de referência e perfil de cada idioma, em leitura. O histórico de tentativas permanece no W01. O validador exige que as rotas de episódio e evento apontem para o mesmo conjunto de ligações. O grafo ganha uma bolsa inicial declarada no pacote da visita. A moeda didática, se usada, é item desse catálogo isolado. Bolsa, euros, itens críticos, relações, flags, compromissos e agenda contemporâneos ficam no agregado principal.
2. **Jogar e pausar.** O estado do episódio participa do mesmo repositório transacional, com escopo da visita, projeção própria e comandos que só atuam nesse escopo. Guarda cursor, checkpoint do `QuestGraph`, inventário e recibos de cada ação, incluindo observações linguísticas avaliadas à espera de retorno. Overlay lê a planta-base empacotada, oculta elementos catalogados e monta um kit leve de época, inclusive colisões e alvos de interação correspondentes. A rota local oferece texto legível, transcrição, controles por teclado, rótulos de leitor de tela, indicações além de cor ou som e saída visível de qualquer nó. Se um ativo visual faltar, a mesma passagem pode ser executada em texto. Perfil por idioma e modalidade escolhe variantes de `Challenge` e ajuda de `Hint`, com glosa até A2. Fixar variante e forma no checkpoint. A adaptação muda a linguagem e os apoios, preservando a decisão e os efeitos do grafo.
3. **Retornar.** “Voltar ao presente” funciona de todo nó, sem saldo, NPC, desafio, resolução do capítulo ou espera. O comando atômico fecha ou estaciona a visita e retoma a âncora contemporânea capturada ou o ponto seguro da região quando a âncora estiver indisponível. O meio de sair existe no repositório mesmo quando a revisão do episódio, seu kit ou o renderizador não carregam. Nenhuma restauração sobrescreve o save contemporâneo com a cópia da visita. Item e moeda ficam na bolsa da visita, inclusive ao revisitar. O diário principal pode receber o marcador do capítulo e seu debrief, e apenas observações já validadas entram na fila W01 do idioma da ação. Fechar o app e voltar para continuar a visita mantém o mesmo ID. Sair sem tentativa, pular e consultar o debrief não geram evidência. Retornar de novo usa o recibo anterior e o mesmo ID de evidência. A reprise mantém as ocasiões consumidas. Uma recuperação posterior avaliada pede outra situação aprovada. [LearningEvidence e perfis](contratos-exploracao-complemento.md#24-learningevidence-v1-proposta) · [Projeção W01 proposta em RPG-01](contratos.md#3-eventos-e-identidade-de-efeitos)

O leitor abre dados de visita só para o dono do save. No save local, o commit e sua fila de evidência confirmam juntos. Num futuro save conectado, a mesma autoridade valida a revisão e impede duas visitas ativas ou escrita concorrente na linha principal enquanto a visita está em curso. Sem confirmação do repositório, a UI preserva a última posição durável e pode reenviar o comando. Ausência real pausa ambos os cursores.

Fatos têm data com precisão explícita (`AAAA`, `AAAA-MM` ou `AAAA-MM-DD`), lugar e referência editorial. Abra a fonte pelo link. A tela de debrief distingue fatos, reconstituição, adereços e personagens inventados. Somente fatos curados podem ser afirmados como históricos. Cenas sensíveis mantêm o contexto e as vítimas, sem pontuar sofrimento. O jogador vê aviso antes de optar pela entrada e pode ir direto ao debrief ou voltar. [Pesquisa histórica, §4–10](pesquisa-episodios-historicos.md#4-candidato-b--chegada-do-trem-a-freiburg-1845)

### Fixture de 1845

O capítulo começa na praça, onde se organiza uma encomenda para o trem, usando um quadro de horário didático. O dossiê sustenta o ano e a ligação com Offenburg, além da portaria sobre os relógios. O horário e a encomenda são ficção sinalizada. O recado indica a tarefa. A partida a identificar aparece no material do `Challenge` ou na guia com solução. O overlay prevê um balcão de despacho estilizado. A visita começou no nó `despacho`. Retomar no presente volta para o painel da feira, com bolsa e minuto contemporâneos preservados.

```json
{
  "episode": {
    "version": 1,
    "id": "trem-de-1845",
    "revision": 1,
    "region": {"id": "de-freiburg", "revision": 1},
    "setting": {"date": {"value": "1845-08", "precision": "month"}, "place": "Münsterplatz, Freiburg im Breisgau"},
    "title": {"text": "Der erste Zug", "glossPt": "O primeiro trem"},
    "entry": {
      "event": {"id": "visita-do-trem", "revision": 1},
      "point": {"placeId": "banca-frutas", "anchorId": "painel"},
      "framingPt": "Freiburg, agosto de 1845. A ferrovia chegou à cidade. Pessoas, falas e horários desta cena são criações do jogo.",
      "action": "confirm"
    },
    "overlay": {"hideIds": ["litfass", "ubahn", "car", "ambulance"], "addAssetIds": ["quadro-de-madeira", "relogio-de-parede", "placa-da-estacao"]},
    "sources": [
      {"id": "k33-1", "kind": "fact", "title": "Landesarchiv Baden-Württemberg · 175 Jahre Eisenbahn am Oberrhein, Teil 1", "url": "https://www.landesarchiv-bw.de/sixcms/media.php/120/K33_175_Jahre_Eisenbahn_am_Oberrhein_Text_Teil1.pdf", "checkedOn": "2026-12-04"},
      {"id": "k33-2", "kind": "fact", "title": "Landesarchiv Baden-Württemberg · 175 Jahre Eisenbahn am Oberrhein, Teil 2", "url": "https://www.landesarchiv-bw.de/sixcms/media.php/120/K33_175_Jahre_Eisenbahn_am_Oberrhein_Text_Teil2.pdf", "checkedOn": "2026-12-04"}
    ],
    "facts": [
      {"id": "F1845-02", "date": {"value": "1845", "precision": "year"}, "place": "Trecho Offenburg–Freiburg, Baden", "summaryPt": "A ferrovia de Baden chegou a Freiburg em 1845.", "citations": [{"sourceId": "k33-1", "locator": "p. 45"}]},
      {"id": "F1845-03", "date": {"value": "1845-06-19", "precision": "day"}, "place": "Grão-Ducado de Baden", "summaryPt": "Uma portaria determinou o acerto dos relógios públicos pela hora do Kaufhaus de Mannheim.", "citations": [{"sourceId": "k33-2", "locator": "p. 81, portaria nº 7600"}]}
    ],
    "fiction": [
      {"id": "ida-despachante", "kind": "character", "labelPt": "Ida é uma despachante criada para o capítulo."},
      {"id": "quadro-didatico", "kind": "prop", "labelPt": "Os horários do quadro são exemplos para a tarefa."},
      {"id": "encomenda-ida", "kind": "scene", "labelPt": "A encomenda e as falas sobre a entrega são ficção."}
    ],
    "locales": [{
      "lang": "de",
      "speech": "modern",
      "languageNotePt": "Usamos alemão atual. Documentos de 1845 tinham outra ortografia e a fala local podia ser alemânica.",
      "variants": [
        {"bands": ["A0", "A1", "A2"], "notice": {"text": "Eine Kiste für Offenburg. Wann fährt der Zug?", "glossPt": "Uma caixa para Offenburg. A que horas sai o trem?"}, "challenge": {"id": "ler-horario-1845", "version": 1}},
        {"bands": ["B1", "B2", "C1", "C2"], "notice": {"text": "Die Kiste muss nach Offenburg. Such auf dem Fahrplan die passende Verbindung.", "glossPt": "A caixa precisa ir para Offenburg. Procure a partida no quadro de horários."}, "challenge": {"id": "ler-horario-1845", "version": 1}}
      ]
    }],
    "routes": [
      {"quest": {"id": "despacho-1845", "version": 1}, "routeId": "conferir-quadro"},
      {"quest": {"id": "despacho-1845", "version": 1}, "routeId": "guia-escrita"}
    ],
    "accessibility": {
      "intensity": "low",
      "warningPt": "A cena inclui sons de estação. É possível silenciar o áudio e seguir pelo texto.",
      "skip": "debrief_or_return",
      "mediaFallback": "local_text",
      "labels": [{"text": "Fahrplan", "glossPt": "Quadro de horários"}],
      "exitLabelPt": "Voltar ao presente"
    },
    "debrief": {"factIds": ["F1845-02", "F1845-03"], "fictionIds": ["ida-despachante", "quadro-didatico", "encomenda-ida"], "notePt": "A praça representa o ponto de despacho da cena. O quadro foi escrito para praticar como perguntar e entender horários."},
    "transfer": {"items": "episode_only", "currency": "episode_only", "evidence": "validated_to_w01", "return": "entry_point_or_region_fallback"}
  },
  "event": {
    "version": 2,
    "id": "visita-do-trem",
    "revision": 1,
    "kind": "historical",
    "era": "historical",
    "episode": {"id": "trem-de-1845", "revision": 1},
    "region": {"id": "de-freiburg", "revision": 1},
    "lang": "de",
    "title": {"text": "Der erste Zug", "glossPt": "O primeiro trem"},
    "trigger": {"kind": "story", "entryKey": "abrir-visita-1845", "offerMinutes": 60},
    "prerequisites": [],
    "activation": "confirm",
    "durationMinutes": 60,
    "intensity": "calm",
    "skip": {"action": "close_to_archive", "labelPt": "Pular capítulo"},
    "modifiers": [],
    "routes": [
      {"quest": {"id": "despacho-1845", "version": 1}, "routeId": "conferir-quadro", "role": "activity"},
      {"quest": {"id": "despacho-1845", "version": 1}, "routeId": "guia-escrita", "role": "recovery"}
    ],
    "effects": [],
    "sources": [{"id": "ficcao-despacho-1845", "kind": "fiction", "title": "Despacho criado para a demonstração"}],
    "fallback": {"point": {"placeId": "posto-de-despacho", "anchorId": "quadro"}, "line": {"text": "Diese Kiste fährt nach Offenburg.", "glossPt": "Esta caixa vai para Offenburg."}, "routeId": "guia-escrita", "mode": "local_text"},
    "reentry": {"live": "resume_checkpoint", "afterClose": "archive_replay"},
    "closure": {"onTimeout": "recovery_then_archive", "onComplete": "archive"}
  },
  "visit": {
    "version": 1,
    "id": "visita-1845-demo",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "episode": {"id": "trem-de-1845", "revision": 1},
    "status": "active",
    "minute": 0,
    "returnTo": {
      "region": {"id": "de-freiburg", "revision": 1},
      "point": {"placeId": "banca-frutas", "anchorId": "painel"},
      "fallback": {"placeId": "banca-frutas", "anchorId": "balcao"}
    },
    "checkpoint": {"questRunId": "run-despacho-1845-demo", "nodeId": "despacho"},
    "inventoryRef": "bolsa-1845-demo",
    "evidenceIds": [],
    "rev": 1
  }
}
```

## 4. NpcAgency · iniciativa e compromisso

```ts
type NpcTie = { relationId: Id; otherNpcId: Id; role: 'supplier' | 'neighbor' | 'family' | 'colleague' | 'rival' }
type MemoryPointer = {
  origin: { kind: 'memory_fact'; id: Id } | { kind: 'bond_memory'; bondId: Id; id: Id }
  factId: Id
  learnedAt: WorldMinute
  importance: number
}
type Goal = {
  id: Id
  motive: LocalLine
  priority: number
  steps: readonly { id: Id; requires: readonly EventGate[]; doneFlagId: Id }[]
}
type CommitmentTerms = { time: Window; point: Point; proposalBy: Participant; seq: number }
type CommitmentStatus =
  | 'proposed' | 'accepted' | 'declined' | 'rescheduling'
  | 'fulfilled' | 'missed' | 'repaired' | 'cancelled'

interface Commitment {
  version: 1
  id: Id
  actor: Actor
  participants: readonly [Participant, Participant]
  bondRequest: { bondId: Id; requestId: Id } | null
  topicId: Id
  goalId: Id
  status: CommitmentStatus
  pending: CommitmentTerms | null
  agreement: CommitmentTerms | null
  lastSeq: number
  fallback: QuestRouteLink
  repair: { actionId: Id; line: LocalLine }
  rev: number
}

interface Initiative extends Content {
  goalId: Id
  when: readonly EventGate[]
  priority: number
  cost: number
  cooldownMinutes: number
  reason: LocalLine
  proposal:
    | { kind: 'commitment'; topicId: Id; fallback: QuestRouteLink }
    | { kind: 'quest'; route: QuestRouteLink }
    | { kind: 'hint'; hintId: Id }
}

interface NpcAgency extends Content {
  npc: Ref
  lang: Lang
  ties: readonly NpcTie[]
  memoryPolicy: { maxEntries: number; recallLimit: number; lowPriorityTtlDays: number }
  goals: readonly Goal[]
  preferences: readonly { topicId: Id; attitude: 'likes' | 'dislikes' }[]
  boundaries: readonly { topicId: Id; decision: 'never' | 'unavailable_now'; line: LocalLine }[]
  budget: { perNpcPerSession: number; perSavePerSession: number }
  initiatives: readonly Initiative[]
}

interface NpcAgencyState {
  version: 1
  actor: Actor
  agency: Ref
  memory: readonly MemoryPointer[]
  goalSteps: Readonly<Record<Id, Id>>
  commitments: readonly Commitment[]
  session: { id: Id; spentForNpc: number; spentAcrossSave: number; lastOfferMinute: Readonly<Record<Id, WorldMinute>> }
  rev: number
}

interface NpcAgencyFixture { agency: NpcAgency; state: NpcAgencyState; relation: Relation }
```

- **Identidade e relações.** `Npc` e `Schedule` conservam identidade, voz e rotina. Cada laço dirigido NPC–NPC reusa o ID de `Relation` e tipa seu contexto. `Bond` continua dono de consentimento, descanso e acompanhamento do jogador. Confiança e tensão, quando previstas em regra curada, descrevem fatos específicos da relação. Recusar, faltar, remarcar ou reparar um compromisso não debita afeto. Fato lembrado não é autorização. O recorte inicial admite amizade e vizinhança, com limite e opt-in do responsável onde houver dependente. [Contrato de vínculo](contratos-multirrota-vinculos.md#4-bond-companion-e-memoryevent--rpg-23-p1)
- **Memória limitada.** Indexar fatos validados por NPC e escopo de save a partir do recibo, com referência à origem. Deduplicar pelo mesmo fato e causa. Para lembrar, ordenar fatos pertinentes pelo tópico e importância, depois recência em jogo e ID estável. Expirar entradas dispensáveis de baixa importância após dias de jogo e podar as menos importantes e mais antigas ao alcançar o teto. Compromissos, limites, consentimentos e fatos necessários ao progresso permanecem em seus próprios registros. Se faltar contexto, perguntar com fala curada. Dados íntimos reais, transcrição, áudio e evidência ficam fora desse índice e do prompt padrão.
- **Agir com motivo.** Em um avanço aceito, fecho de diálogo ou efeito validado de evento, calcular a próxima etapa cujo fato ainda falta. Filtrar disponibilidade, preferência, consentimento, limites, orçamento, pendência equivalente e respiro por iniciativa. Escolher por prioridade de objetivo, prioridade de iniciativa e desempate determinístico pelo ID. Publicar uma oferta reserva seu custo na mesma transação e grava a origem da oferta. O teto global se lê de uma só sessão do save, mesmo se vários NPCs estiverem elegíveis. Recarregar e reabrir o painel retomam a sessão lógica e os recibos. O próximo orçamento exige início explícito de sessão após respiro em minutos de jogo. Uma proposta tem razão, alternativa sem o NPC e estado consultável no diário. `StoryArc` recebe o fato aprovado para abrir o capítulo, mantendo seu checkpoint.
- **LLM e diálogo.** O motor escolhe a intenção, os fatos, os participantes, as opções e a fase antes de montar o texto. O LLM só realiza a fala ou redige um rascunho editorial fora da sessão. Limitar contexto aos fatos autorizados, no idioma da interação. Saída que inventa acordo, fala em nome de outro participante, atribui fato ausente ou viola um limite cai na fala curada. Como texto livre pode mentir mesmo com schema, os termos, a decisão e o botão de confirmar vêm sempre do motor. Só um comando autenticado do ator ou uma regra de NPC revisada pode gravar estado. Silêncio, saída da tela e texto do modelo jamais aceitam proposta. [D-02](../../../DECISIONS.md#d-02--o-software-é-dono-do-estado-o-llm-interpreta-e-narra-2026-12-03)

| De → para | Comando validado |
|---|---|
| Sem compromisso → `proposed` | Qualquer parte propõe termos e alternativa. Regra de iniciativa no caso de NPC, gesto explícito no caso do jogador. O destinatário pode aceitar ou recusar. |
| `proposed` → `accepted` / `declined` | Só o destinatário responde à sequência atual. Ao aceitar, a janela futura, disponibilidade e limites de ambos são revalidados. `pending` vira `agreement`. Ao recusar, limpa `pending` e oferece a alternativa sem custo. |
| `proposed` / `accepted` / `missed` → `rescheduling` | Uma das partes sugere outro lugar ou janela. Incrementa `lastSeq` e publica termos em `pending`. Mantém o acordo anterior como referência e suspende a regra de falta durante a negociação. |
| `rescheduling` → `accepted` / `declined` / `cancelled` | A outra parte aceita a sequência atual e substitui o acordo, ou recusa. Na recusa, restaura um acordo anterior ainda executável e vigente, ou fecha indicando a rota alternativa. Sem acordo anterior, vale `declined`. Nova contraproposta troca `pending` com nova sequência. |
| `accepted` → `fulfilled` / `missed` | Ação confirmada dentro da janela cumpre o trato. Fim da janela por jogo ativo pode registrar falta. Se a rota combinada ficar indisponível, oferecer remarcação ou resolução de fallback, sem atribuir falta à pessoa pelo bloqueio. |
| `missed` → `repaired` | Conversa autorizada, opção textual simples ou gesto assistido reconhece o desencontro e oferece próximo passo. Remarcar continua disponível. |
| Aberto → `cancelled` | Retirada explícita, revogação de consentimento ou limite definitivo. Desarma iniciativa equivalente quando o limite for definitivo e mantém a saída alternativa. |

A máquina grava revisão, sequência, ator e termos pela autoridade do save, com recibo por comando. Duplicatas retornam o resultado e uma resposta a termos antigos exige ler a proposta atual. Regras de alteração de laço, fatos da memória e reparação produzem efeitos idempotentes separados no mesmo recibo. Quando um compromisso referencia `BondRequest`, há um escritor para o acordo. Depois de migração explícita, o estado negociado projeta `BondRequest` no formato anterior. Proposta aparece como `offered`, remarcação pendente como `rescheduled`, aceitação vigente como `accepted`, rejeição como `declined`, cumprimento/reparação como `fulfilled` e cancelamento como `cancelled`. Falta recuperável aparece como `rescheduled`, acompanhada da opção de reparação na UI nova. O gate legado de aceite consulta a projeção da revisão aceita. Pedidos legados sem compromisso gerenciado seguem suas regras já publicadas.

### Fixture de iniciativa e compromisso

O vizinho pede ajuda para organizar uma barraca. A instância inicia com a proposta enviada. A rota independente do quadro permanece acessível se o jogador recusar. Com aceite explícito, a sessão pode continuar até 610, remarcar ou deixar passar 630 apenas com jogo ativo. Em falta, o vizinho pode reconhecer o desencontro e a conversa pode terminar com a decisão de seguir por outra rota. O laço NPC–NPC registra que o vizinho conhece a feirante local. Esta fixture usa o elenco e a solicitação de `bond-vizinho.exemplo.json`. O alias `mundo-fixture` identifica o mesmo save nas duas convenções.

```json
{
  "agency": {
    "version": 1,
    "id": "agencia-vizinho",
    "revision": 1,
    "npc": {"id": "vizinho-fixture", "revision": 1},
    "lang": "de",
    "ties": [{"relationId": "vizinho-conhece-feirante", "otherNpcId": "feirante-fixture", "role": "neighbor"}],
    "memoryPolicy": {"maxEntries": 12, "recallLimit": 3, "lowPriorityTtlDays": 6},
    "goals": [{
      "id": "arrumar-barraca",
      "motive": {"text": "Die Kisten stehen noch im Weg.", "glossPt": "As caixas ainda estão no caminho."},
      "priority": 2,
      "steps": [{"id": "organizar-caixas", "requires": [{"kind": "flag", "id": "barraca-por-arrumar"}], "doneFlagId": "favor-cumprido"}]
    }],
    "preferences": [{"topicId": "barraca", "attitude": "likes"}],
    "boundaries": [{
      "topicId": "emprestar-alicate",
      "decision": "unavailable_now",
      "line": {"text": "Heute brauche ich die Zange selbst.", "glossPt": "Hoje eu mesmo preciso do alicate."}
    }],
    "budget": {"perNpcPerSession": 1, "perSavePerSession": 2},
    "initiatives": [{
      "version": 1,
      "id": "convite-da-barraca",
      "revision": 1,
      "goalId": "arrumar-barraca",
      "when": [{"kind": "bond_consent", "bondId": "vinculo-vizinho"}, {"kind": "flag", "id": "barraca-por-arrumar"}],
      "priority": 1,
      "cost": 1,
      "cooldownMinutes": 60,
      "reason": {"text": "Hilfst du mir nachher mit den Kisten?", "glossPt": "Você me ajuda com as caixas mais tarde?"},
      "proposal": {"kind": "commitment", "topicId": "barraca", "fallback": {"quest": {"id": "quadro-comunitario", "version": 1}, "routeId": "descoberta"}}
    }]
  },
  "state": {
    "version": 1,
    "actor": {"saveId": "mundo-fixture", "playerId": "jogador-fixture", "characterId": "personagem-fixture"},
    "agency": {"id": "agencia-vizinho", "revision": 1},
    "memory": [{"origin": {"kind": "bond_memory", "bondId": "vinculo-vizinho", "id": "lemb-alicate"}, "factId": "ferramenta-em-uso", "learnedAt": 570, "importance": 1}],
    "goalSteps": {"arrumar-barraca": "organizar-caixas"},
    "commitments": [{
      "version": 1,
      "id": "combinado-da-barraca",
      "actor": {"saveId": "mundo-fixture", "playerId": "jogador-fixture", "characterId": "personagem-fixture"},
      "participants": [{"kind": "npc", "id": "vizinho-fixture"}, {"kind": "player", "id": "personagem-fixture"}],
      "bondRequest": {"bondId": "vinculo-vizinho", "requestId": "ajuda-barraca"},
      "topicId": "barraca",
      "goalId": "arrumar-barraca",
      "status": "proposed",
      "pending": {"time": {"from": 610, "until": 630}, "point": {"placeId": "praca-fixture", "anchorId": "quadro"}, "proposalBy": {"kind": "npc", "id": "vizinho-fixture"}, "seq": 1},
      "agreement": null,
      "lastSeq": 1,
      "fallback": {"quest": {"id": "quadro-comunitario", "version": 1}, "routeId": "descoberta"},
      "repair": {"actionId": "reparar-encontro", "line": {"text": "Wir haben uns verpasst. Wollen wir einen neuen Termin suchen?", "glossPt": "A gente se desencontrou. Vamos combinar outro horário?"}},
      "rev": 1
    }],
    "session": {"id": "sessao-da-barraca", "spentForNpc": 1, "spentAcrossSave": 1, "lastOfferMinute": {"convite-da-barraca": 590}},
    "rev": 1
  },
  "relation": {
    "version": 1,
    "id": "vizinho-conhece-feirante",
    "actor": {"saveId": "mundo-fixture", "playerId": "jogador-fixture", "characterId": "personagem-fixture"},
    "npcId": "vizinho-fixture",
    "counterpart": {"kind": "npc", "npcId": "feirante-fixture"},
    "rapport": 0,
    "facts": []
  }
}
```

## 5. NoticePreference · mural, digest e aviso externo

```ts
type NoticeKind = 'town_news' | 'accepted_commitment' | 'event_replay'
type QuietWindow = { fromMinute: number; untilMinute: number }

interface NoticePreference {
  version: 1
  enabledByKind: Readonly<Record<NoticeKind, boolean>>
  quiet: { timeZone: string; window: QuietWindow | null }
  external: { channel: 'off' | 'site_pwa'; daily: number; weekly: number; atMinute: number }
  digest: { cadence: 'off' | 'on_open'; maxItems: number }
}
```

O diário e o mural passivo mostram o que está disponível em texto local. O digest seleciona tipos opt-in e agrupa fatos confirmados inéditos em até `maxItems`, com ações para abrir o local, o combinado aceito ou o arquivo. Ler ou silenciar o digest apenas altera a marca de leitura, fora do save de mundo. Um convite pendente pode estar no diário. O aviso de compromisso exige aceite do jogador. Os tipos e o canal externo começam desligados. A caixa de resumo aparece em Hoje e no Diário quando habilitada. O jogo funciona com os mesmos dados no site e no Artifact.

O site poderá oferecer o adaptador de W22 após revisão, condicionado à permissão do aparelho e ao opt-in por tipo. Se houver canais externos, compartilhar a reserva diária com o lembrete de estudo, que tem prioridade quando os dois forem elegíveis no mesmo instante. Teto diário e semanal são por instalação e compartilhados entre tipos e idiomas. Valem na hora de mostrar, com semana ISO e janelas civis no fuso IANA escolhido. Silêncio usa minutos civis de 0 a 1439, pode cruzar a meia-noite e é semiaberto. Exige limites distintos, e `null` deixa o silêncio desligado. `atMinute` é o início da faixa desejada naquela data, com tolerância do agendamento da plataforma. Antes de mostrar, reler preferências, permissão, tipo e atualidade do candidato. Reserva atômica por instalação e ID do aviso impede dois envios por retry. Se a entrega ficar incerta, a reserva continua consumida e o sistema evita duplicata. Avisos que perderam a faixa ou ficaram obsoletos mantêm a informação no mural. Mudança de fuso ou ajuste do relógio preserva os envios já contados nas janelas de dia/semana em curso.

O envelope é texto neutro do sistema em português, com opção de desligar na mesma área de ajustes. Por exemplo, “Há um recado novo na feira.” e “Seu combinado está no diário.” No elemento interno, fala de jogo pode aparecer no idioma-alvo com glosa até A2. Aviso externo omite conteúdo íntimo e nome do personagem. Texto e priorização descartam contagem regressiva, urgência falsa, perda de sequência, culpa por ausência e apelo na voz do NPC. Fechar ou revogar preferências suprime o canal na próxima tentativa de entrega. Recuo por desinteresse fica para avaliação com dados de leitura consentidos, sem otimizar por taxa de abertura. [Inventário W22](inventario-motor-eventos.md#3-capacidade-real-de-notificação) · [Política do dossiê](pesquisa-mundo-vivo-agencia.md#63-política-de-avisos-proposta)

A fixture mostra alguém que escolheu o resumo de notícias e reprises. Silêncio vai das 21h às 9h, no fuso escolhido. O teto externo é ilustrativo para um canal desligado neste estado. Em teste futuro, após opt-in externo, o segundo aviso do mesmo dia e o terceiro da semana são suprimidos.

```json
{
  "version": 1,
  "enabledByKind": {"town_news": true, "accepted_commitment": false, "event_replay": true},
  "quiet": {"timeZone": "America/Sao_Paulo", "window": {"fromMinute": 1260, "untilMinute": 540}},
  "external": {"channel": "off", "daily": 1, "weekly": 2, "atMinute": 600},
  "digest": {"cadence": "on_open", "maxItems": 3}
}
```

## Ligações das fixtures

O envelope de teste abaixo carrega o `QuestDef` materializado do núcleo, suas rotas de RPG-22 e o desafio de RPG-24. A validação de ligações usa `quest.id/version`, `routeId` e, no desafio, `id/version`. As flags do grafo ficam no `Run`. O efeito `complete` pode projetar o fato correspondente no save de mundo por uma chave de ocorrência. As passagens locais de recuperação dispensam débito e entrega de itens. [Grafos e desafio de apoio](fixtures/mundo-vivo.rotas.json)

```ts
interface WorldFixtureRoutes {
  version: 1
  graphs: readonly { quest: QuestDef; multirrota: QuestRoutesV1 }[]
  challenges: readonly Challenge[]
}
```

| Fixture | Dados de apoio | Resultado verificável |
|---|---|---|
| Feira tranquila | `pedido-da-feira@1`, de `pedido` a `pedido-pronto` pelas rotas `balcao` ou `painel` | Pedido conferido uma vez, com ou sem a feirante. |
| Chuva na feira | `entrega-na-chuva@1`, de `entrega` a `destino-confirmado` pelas rotas `com-feirante` ou `seguir-recado` | Caixa redirecionada e balcão restabelecido após a resolução da chuva. |
| 1845 | `despacho-1845@1`, de `despacho` a `despachado` pelas rotas `conferir-quadro` ou `guia-escrita`. `ler-horario-1845@1` avalia a primeira. `posto-de-despacho/quadro` é a âncora do overlay local. `bolsa-1845-demo` começa com `Inventory` vazio. | As duas rotas despacham a caixa. A guia já resolvida gera só conclusão. A leitura avaliada pode gerar evidência conforme os apoios efetivamente usados. |
| Agência | [Grafo do quadro](fixtures/quest-multirrota.exemplo.json) e [vínculo do vizinho](fixtures/bond-vizinho.exemplo.json). `praca-fixture/quadro` é a âncora de interação do fixture. | Recusar e seguir `descoberta` conserva o andamento. Aceitar permite cumprir o combinado na rota de favor. O teste fixa o estado anterior à obtenção da presilha, aproveitando os IDs e fatos do vínculo. |

As âncoras e os assets novos da instância são IDs do manifesto de teste. A revisão final do manifesto deve mapear esses IDs para peças com procedência, direitos e fallback. Em C1, o adaptador textual resolve as âncoras de teste mesmo sem peças 3D. Os efeitos de exemplo apenas marcam fatos narrativos.

## Invariantes verificáveis

| Nº | Teste | Resultado esperado |
|---|---|---|
| 1 | Reproduzir os mesmos comandos aceitos mudando relógio civil, data, fuso e idioma do caderno | Mesmos recibos e estado de mundo, inclusive fase e presença. Avisos e timestamps de auditoria podem variar. |
| 2 | Comparar o save com app fechado, após pausa, reload e 14 dias reais de ausência | Mesmo minuto, compromissos e orçamento, itens e saldo, vínculos, progresso e conteúdo acessível. Nenhuma idade de jogo é inferida. |
| 3 | Avançar 590 → 605 em um comando ou pela mesma sequência de fronteiras em dois comandos, sem ação intermediária | Feira e chuva elegíveis em ordem determinística. Modificadores da chuva prevalecem. Resolver ou pular a chuva restaura a projeção da feira se a janela dela ainda estiver ativa. |
| 4 | Conferir a definição de crise e percorrer dependências diretas e transitivas do socorro | Nenhuma trajetória de proteção de dependente depende de desafio, saldo, item, vínculo ou NPC único. Entrada já garante o socorro mesmo com mídia, voz e rede desligadas. |
| 5 | Aplicar o mesmo comando ou efeito duas vezes, recarregar entre tentativas e reenviar por outro canal | Mesmo recibo e mesmas alterações na bolsa, no diário e no W01. Payload conflitante é recusado. Nova revisão de conteúdo não reabre um direito quitado. |
| 6 | Simular chuva, fechamento do balcão, feirante indisponível, saldo zero e mídia/IA/voz ausentes, em conjunto e a partir de cada checkpoint | O recado local abre a passagem que chega ao destino confirmado. Fechar a janela de jogo no meio da rota conserva o checkpoint e a resolução. Pular ou ignorar mantém o arquivo acessível quando elegível. |
| 7 | Entrar em 1845, avançar, suspender, retomar e sair com a planta ou a revisão do episódio indisponível | Cursor principal, bolsa, euro, quests e vínculos contemporâneos preservados. Âncora original ou fallback seguro. Sem item nem moeda da visita no inventário principal. |
| 8 | Fazer o desafio em 1845 por leitura independente, por leitura glosada e pela guia resolvida. Repetir o retorno. | Os dois primeiros casos registram a modalidade realizada e distinguem independência de assistência. A guia pronta só conclui. Uma ocasião credita no máximo uma observação, em `l-de/events/…`, sem XP na política do piloto. Mesmo objetivo com perfil A0/A1 e B1–C1. |
| 9 | Trocar texto por voz, forçar resposta do modelo que inventa acordo e repetir aceitação ou reparação com outra revisão | Termos canônicos e limites preservados. Texto inconsistente usa fala curada. Confirmação válida e atual é a única que muda o compromisso. |
| 10 | Com a oferta do vizinho pendente, testar recusa, aceite válido, remarcação pelos dois lados, cruzamento de 630 em jogo após aceite e reparação | A alternativa continua aberta após recusa e mudanças. Falta ocorre apenas após janela aceita em jogo. Reparação é opcional e o saldo afetivo fica intacto. |
| 11 | Forçar excesso de fatos, propostas simultâneas, reload e revogação do vínculo | Memória poda de forma determinística sem apagar fatos essenciais, combinados ou limites. O teto por NPC e por save vale sob concorrência. Revogação encerra propostas dependentes. |
| 12 | Habilitar o canal simulado com dois candidatos no dia, três na semana e tentativas às 20h59, 21h, 08h59 e 09h | Silêncio vale de 21h a 09h. A preferência, o teto e a reserva compartilhada com W22 são conferidos na entrega. Tipos desligados e destinos obsoletos não disparam. Nenhum texto cria urgência ou pressão afetiva. |
| 13 | Carregar a feira v1 de RPG-01, retomar ocorrência legada e abrir pacote com formato desconhecido | A definição legada, seu subtipo, janela e chaves seguem recuperáveis. A revisão desconhecida fica preservada, com acesso à última projeção legível. |
| 14 | Validar os dois eventos de Freiburg passando as fixtures pelo mesmo leitor e pelo mesmo redutor de tipo | Mesma forma e mesmas operações de gatilho, modificador, efeito e fallback. O resultado diferente se explica pelos valores e os grafos, sem condicional por ID de evento. |

## Propostas de decisão para revisão

| Decisão proposta | Alternativa rejeitada e motivo | Consequência verificável |
|---|---|---|
| Avançar só em jogo, com um relógio por save e personagem | A #181 admite hora civil para rotina e novidade. A #182 sugere um passo por NPC na volta. Estado no retorno passaria a variar com o dispositivo ou com a quantidade de reaberturas. | Reentrada lê o diário. Mudança de disponibilidade civil é destaque de UI. Invariantes 1–3. |
| Storylet declarativo sobre o grafo e recibos de uma autoridade | Um script por evento dificulta reaproveitar o motor. Registros mutáveis por idioma ou união de operações concorrentes antes de validar podem dividir patrimônio ou duplicar créditos. | Leitor v1/v2, pacote fixado e recibos compatíveis com RPG-01. Invariantes 5, 6, 13 e 14. |
| Validar 1845 primeiro por overlay e visita isolada | 1120 exigiria trocar mais do cenário e confirmar a edição crítica da carta. Reusar o próprio save contemporâneo como instância permitiria anacronismos e vazamento de moeda, itens e relações. | Retorno por âncora com escopo próprio e portabilidade do catálogo. Invariantes 7 e 8. |
| Limitar iniciativa a regras, termos e ações verificáveis | Rodar LLM por NPC, lembrar em texto livre ou aplicar pontuação de afeto por falta torna o estado não reprodutível e contraria D-02. | Negociação bilateral e reparação opcional com fala separada da ação. Invariantes 9–11. |
| Mural e digest local como primeira entrega. Avisos externos opt-in com teto único. | Push obrigatório reduz o alcance no Artifact e no offline. Orçamento separado da W22 permite saturar o mesmo aparelho. | Site e Artifact leem o mesmo diário. Transportes externos podem entrar como adaptadores. Invariante 12. |

As hipóteses de inovação, frequência e retorno voluntário pedem teste com jogadores após a revisão. A curadoria mantém as épocas candidatas e seus gatilhos de pesquisa no dossiê histórico. A rodada r7 pode ligar identidade, profissão, calendário cultural e lembranças a `Npc`, `Source`, `Modifier` e aos recibos aqui referenciados. [Épocas e gatilhos](pesquisa-episodios-historicos.md#9-panorama-das-demais-épocas-do-backlog-pendentes-com-gatilho-de-retomada) · [Adiamentos de agência](pesquisa-mundo-vivo-agencia.md#10-o-que-fica-para-depois-com-gatilho)

## Frentes independentes após a revisão

| Frente | Entrega por contrato | Dependência de integração e aceite |
|---|---|---|
| Engine/eventos · RPG-26 | Leitor de catálogo v1/v2, avanço, ocorrências, projeção reversível, recuperação, chaves e repositório local. Fornece relógio, contexto de disponibilidade e recibos aos demais. | Reaproveita núcleo RPG, RPG-01, RPG-18 e RPG-22. C1 usa mock textual. Testar relógio, cortes entre gravações, duas abas, reprise, NPC ausente e os dois eventos declarativos. |
| Pesquisa e conteúdo histórico · RPG-27 | Fontes, roteiro/evidência de curadoria, capítulo curto de 1845, manifesto de overlay, variantes, debrief e alternativa acessível. | Pode produzir dados com mocks desde C0. Para C2, precisa da fronteira de visita e checkpoint da Engine, do adaptador pedagógico e da saída textual da UI. O encaixe visual passa pelo atlas/kit coordenado com #122 e #141. |
| Agência de NPC · RPG-28 | Regras de seleção e orçamento, laços, memória, comandos de compromisso e falas aprovadas, com o arco do vizinho como ensaio. | Pode exercitar a máquina com relógio e recibos injetados. Em C2 consome relógio, eventos e comandos validados da Engine, `Bond`/arcos de RPG-23/25 e IDs estáveis do catálogo. Publica estados e fatos read-only para o mural. |
| UI/notificações · RPG-26/27/28 | Mural/diário, aviso de conteúdo e saída, propostas e remarcação, preferências e digest. | Pode montar estados com estas fixtures. Só consome projeções e envia comandos. Integrar Engine no C2, histórico e agência em seguida. Canal externo fica condicionado à revisão e ao adaptador da W22. |

A entrega desta parte termina na revisão do Caio. O roteiro da feira e de 1845 cabe a r6r6t5, a história em sessões e os textos de aviso a r6r6t6, a simulação e reconciliação RPG-01 a RPG-28 a r6r6t7 e a revisão do pacote a r6r6t8. C3 e a coordenação de arquivos compartilhados aguardam o portão da W24. #137 recebe o encaixe de rastreio na reconciliação da spec.
