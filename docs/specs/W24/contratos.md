# W24 · Contratos do RPG de Freiburg (RPG-01)

Proposta para revisão do dono · #214 · parte r2t3 da #168 · 04/12/2026.

O núcleo de quests, itens e coleções da PR #201 é a base. Esta proposta define as fronteiras para as frentes trabalharem com os mesmos dados no C1. O recorte de Freiburg é uma cena de teste da Münsterplatz. A cadeia do mapa entre Alemanha e França continua sendo o piloto de viagem.

O [inventário C0](c0-inventario.md) descreve a Campanha e o núcleo inicial; a revisão local `origin/main@b471adf` já tem a Aventura jogável, o save em `src/lib/rpg/save.ts`, o currículo em `curriculum.ts` e a D-91. O [backlog obrigatório](../../rpg-visao-backlog.md) (RPG-01 a RPG-15 e C0–C4, com adendos) e o mapa `docs/rpg-mapa-execucao.md` estão nessa revisão local. Na base da missão, leia-os com `git show b471adf:docs/rpg-visao-backlog.md` e `git show b471adf:docs/rpg-mapa-execucao.md`. O [parecer r2t3](../../missoes/issue-168/r2t3.md) registra as divergências e a decisão sobre cada uma.

## 1. Convenções

- `version` é a versão do formato novo, `revision` identifica uma revisão publicada do conteúdo, `rev` ordena gravações aceitas e `v` continua sendo o campo do W01. `QuestDef.version` e `Run.version` do núcleo atual significam revisão de conteúdo. O adaptador faz essa tradução. Campos opcionais surgem de forma aditiva, com defaults explícitos. Mudança incompatível ganha leitor/migrador e fixtures de ambas as versões.
- IDs de catálogo são estáveis e únicos por tipo, registrados no pacote. Títulos, labels, posições, esquema, revisão, faixa, canal e aparelho podem mudar sem trocar a identidade. Componentes de chaves compostas usam IDs opacos de catálogo/sessão, sem o delimitador `:`. IDs legados mantêm o valor original. Referências a conteúdo mutável guardam par `id/revision` ou resolvem no pacote fixado. Quantidades, minutos, revisões e valores de moeda são inteiros seguros validados em runtime.
- `lang` é um código do catálogo em `languages.ts`. `Level` é o nível do perfil existente, inclusive A0 e subdivisões de B2. A faixa servida pelo conteúdo pode ser diferente. Glosas da UI em português até A2. Perfis, estatísticas pedagógicas, transcrições privadas e evidências ficam no idioma da ação. Um personagem atravessa regiões com o mesmo inventário, as mesmas quests e o mesmo relógio (D-91). `playerId` vem da identidade do save, nunca do provedor nem da troca de aparelho.
- O carregador recebe `unknown`, valida versão, campos e limites, depois cruza as referências. Um pacote candidato inválido fica em revisão e o carregador oferece a última revisão válida ou o fallback curado. O seletor aceita objetos tipados e imutáveis. Um reducer puro recebe o estado, um comando e regras validadas e devolve os efeitos. Apenas o repositório do save confirma a transação. UI, voz, NPC, editor e LLM usam as portas dessa camada (D-02).

```ts
import type { EventInput, LearningEvent, Modality, Result } from '../../../src/contracts/index'
import type { Level } from '../../../src/lib/languages'
import type { StatId } from '../../../src/lib/game/levels'

// As importações acima são relativas a este documento para conferir a proposta.
type Id = string
type Lang = string
type WorldMinute = number
type HelpLevel = 0 | 1 | 2 | 3 | 4 | 5 | 6
type Qty = Readonly<Record<Id, number>>
interface Versioned { readonly version: 1 }
interface Content extends Versioned { id: Id; revision: number }
interface Ref { id: Id; revision: number }
interface Actor { saveId: Id; playerId: Id; characterId: Id }
interface Point { placeId: Id; anchorId: Id }
interface Window { from: WorldMinute; until: WorldMinute } // [from, until)
type Source =
  | { id: Id; kind: 'fact'; title: string; url: string; checkedOn: string }
  | { id: Id; kind: 'fiction'; title: string }
```

## 2. Catálogo e estado

### Região, local e estabelecimento

```ts
interface Region extends Content {
  lang: Lang
  name: string
  era: 'contemporary' | 'historical'
  seed: string
  landmarks: readonly { name: string; sourceId: Id }[]
  fallbackPlaceId: Id
  placeIds: readonly Id[]
}
interface Place extends Content {
  regionId: Id
  name: string
  kind: 'square' | 'stall' | 'interior' | 'street'
  anchors: readonly Id[]
  fallbackText: string
}
interface Establishment extends Content {
  placeId: Id
  kind: 'market' | 'pharmacy' | 'cafe' | 'tavern' | 'home'
  npcIds: readonly Id[]
  actions: readonly ('buy' | 'sell' | 'order' | 'ask' | 'work' | 'enter')[]
  hours: readonly Window[] // minutos dentro do dia de jogo, normalizados
  priceIds: readonly Id[]
  jobIds: readonly Id[]
  whenClosed: { point: Point; text: string }
}
```

Cidade escreve região e lugar; Estabelecimentos escreve ações, horário e fallback. NPCs, quests, calendário, HUD, economia e pacote leem. Uma âncora é um ponto de interação em dados. O adaptador de W21 usa `worldFor`, planta e posições quando disponíveis. O atlas de #122 pode fornecer os pontos de chegada quando integrado. Com ou sem renderizador, os mesmos IDs abrem as mesmas ações. Toda ação tem um uso verificável. Fora do horário, diário e texto informam como continuar. Local e estabelecimento têm identidades próprias: a primeira resolve presença e navegação, a segunda, serviços, compras e trabalho.

### NPC, agenda, relação e memória

```ts
interface Npc extends Content {
  kind: 'anchor' | 'resident' | 'visitor'
  lang: Lang
  name: string
  home: Point
  occupation: string
  personality: readonly string[]
  goals: readonly string[]
  preferences: readonly string[]
  schedule: Ref
  voiceKey: string
  spawnSeed?: string
}
interface Schedule extends Content {
  npcId: Id
  slots: readonly {
    id: Id; time: Window; activity: string; points: readonly Point[]
  }[] // janelas diárias, sem sobreposição
  fallback: Point
}
interface Relation extends Versioned {
  id: Id
  actor: Actor
  npcId: Id
  counterpart: { kind: 'player' } | { kind: 'npc'; npcId: Id }
  rapport: number
  facts: readonly Id[]
}
interface MemoryFact extends Versioned {
  id: Id
  actor: Actor
  npcId: Id
  lang: Lang
  minute: WorldMinute
  sourceEffectKey: string
  text: string
  tags: readonly string[]
  importance: number
}
```

NPCs autoram âncoras e agendas. O motor grava identidade gerada de residentes ou visitantes no primeiro encontro, fixa a chave de voz e registra fatos e relações de efeitos aceitos. Diálogo, quests, calendário e HUD leem. O mesmo ID atravessa recarga, relógio e pacote. Visitante requerido tem pista, substituto ou saída. O W06 fornece precedentes de relação e memória. Use as faixas e os tetos existentes do W06 (`RAPPORT_MIN/MAX`, `MEM_CAP`, truncamento de texto e top-k de `recall`) como ponto de partida para a demo, conferidos em `scenario/{engine,memory}.ts` em `fb17337`. A ordenação da projeção recebe minutos de jogo e desempate por ID. Deixe compromissos e fatos essenciais em estado próprio consultável pelo diário, fora da evicção. Qualquer nota livre ou íntima fica fora do prompt padrão. O W06 mantém a sua memória por idioma e só uma associação editorial confirmada liga seus personagens ao NPC de mundo.

### Diálogo e turno

```ts
interface Dialogue extends Content {
  lang: Lang
  npcId: Id
  placeId: Id
  opening: string
  openingPt: string
  channels: readonly ('text' | 'voice')[]
  intentIds: readonly Id[]
}
type VoiceTurn = {
  channel: 'voice'
  transcript: string
  confirmed: boolean
} | {
  channel: 'text'
  text: string
  fallbackFrom?: 'voice'
}
interface Turn extends Versioned {
  id: Id
  actionId: Id
  actor: Actor
  dialogue: Ref
  lang: Lang
  speaker: 'player' | 'npc'
  replyTo?: Id
  input: VoiceTurn
  intentId?: Id
}
```

Conteúdo escreve `Dialogue`. A frente Voz abre o turno, registra a modalidade executada e propõe intenção; o jogador confirma transcrição, item e quantidade quando houver consequência. A regra da ação valida a intenção contra o contexto e o catálogo. HUD, quests e evidência leem. Em texto ou voz a mesma ação confirmada conserva `actionId`. Uma análise que chega após cancelar ou trocar turno é descartada. A mesma transcrição reentregue é retry. Um texto editado pode salvar a ação narrativa, mas a produção validada passa a escrita assistida, quando houver avaliação. Selecionar uma frase pronta avalia compreensão ou reconhecimento sob rubrica apropriada. Falar requer produção oral efetiva; confiança do ASR mede reconhecimento, conforme D-12.

O site usa push-to-talk com autenticação no servidor, falas comuns em cache por voz/idioma/revisão/texto autorizado e fallback para a árvore local em texto. Artifact usa texto e capacidades do host onde houver. Áudio bruto, chaves, transcrição privada e conversa aberta ficam fora de cache compartilhado e do ledger. Por padrão, o turno livre é transitório. Se houver histórico privado opt-in, ele vai para o namespace do idioma, com exclusão e retenção próprias. A evidência guarda identificadores e resultado, sem áudio ou fala privada. Custo, franquia, latência, retenção do provedor e precisão de ASR em alemão ficam **a medir** pelo protocolo de #170; acesso de chat e credenciais da API são distintos. [Pesquisa de voz](../../research/freiburg-viva/02-voz-elevenlabs.md)

### Economia

```ts
interface Price extends Content {
  establishmentId: Id
  itemId: Id
  currency: 'euro'
  unitAmount: number
}
interface LedgerEntry extends Versioned {
  id: string // chave semântica da operação confirmada
  actor: Actor
  commandId: Id
  rev: number
  minute: WorldMinute
  kind: 'purchase' | 'sale' | 'wage' | 'quest_reward' | 'exchange' | 'craft'
    | 'obtain' | 'use' | 'discard' | 'recover'
  add: Qty
  remove: Qty
  cause:
    | { type: 'price'; ref: Ref; purchaseId: Id }
    | { type: 'shift'; shiftId: Id }
    | { type: 'quest'; questId: Id; instanceId: Id; entitlementId: Id }
    | { type: 'world_rule'; ruleId: Id; actionId: Id }
}
interface Inventory extends Versioned {
  actor: Actor
  asOfRev: number
  items: Qty
  opIds: readonly string[] // projeção do índice durável de operações
}
```

Economia publica `Price` com Estabelecimentos e materializa operações por `applyOp` de `items.ts`. O repositório escreve `LedgerEntry`; a projeção de `Inventory` é reconstruível. Quests, loja, viagens, coleção e HUD leem. O catálogo do núcleo é o catálogo de itens: `euro` é um stack da D-91, com a unidade inteira do piloto atual; venda tem regra própria, estoque e preço fixados na revisão. `Price` informa uma oferta; no commit são conferidos quantidades, autorização, preços e regra de compra. Se a revisão do preço mudou durante a confirmação, emitir nova oferta e pedir confirmação. Inventário, carteira e direitos adquiridos são verificáveis pela abertura migrada e pelas operações aceitas. Débito e entrega entram juntos, com checagem de saldo, item único, proteção e procedência. Valide o excesso antes de chamar `applyOp` (o núcleo atual satura item único silenciosamente). Obter, usar, trocar e fabricar preservam o mesmo contrato; nenhum item crítico some sem uma recuperação ou consumo autorizado. Sem efeito monetário vindo de aula, avaliação ou evidência.

### Ofício, turno, skill, stat e reputação

```ts
interface Job extends Content {
  establishmentId: Id
  role: string
  requiredMilestones: readonly Id[]
  tasks: readonly Id[]
  wage: { currency: 'euro'; amount: number }
}
interface Shift extends Versioned {
  id: Id
  actor: Actor
  job: Ref
  window: Window
  tasksDone: readonly Id[]
  status: 'open' | 'completed' | 'cancelled'
  wageEntryId?: string
}
interface Skill extends Content {
  name: string
  requirements: readonly { kind: 'job_milestone' | 'demonstrated_action'; id: Id }[]
  effect: { action: 'reveal_source' | 'open_recipe' | 'start_shift' | 'ask_supplier'; targetId: Id }
}
interface Stat extends Versioned {
  lang: Lang
  id: StatId
  source: 'w08-sheet'
  points: number
  level: number
  next: number | null
  frac: number
}
interface Reputation extends Versioned {
  actor: Actor
  groupId: Id
  standing: 'unknown' | 'known' | 'trusted'
  sourceEffectKeys: readonly string[]
}
```

Estabelecimentos e Progressão definem `Job`; o motor abre e conclui `Shift` no horário de mundo, a partir de tarefas autorizadas, uma vez por vaga recorrente. A mesma vaga do mesmo ofício, personagem e janela gera o mesmo ID. Cancelamento permite retomar/remarcar sem salário indevido. `Shift.completed` só se confirma na transação com o salário quando previsto. Progressão deriva marcos de ofício de ações concretas aceitas, em separado do Job Lv do W08. Skills de mundo são oportunidades verificáveis: localizar um fornecedor abre um fornecedor real no catálogo, e a skill não responde pelo jogador. Reputação deriva de compromissos narrativos confirmados, sem decaimento por ausência. Progresso de ofício e reputação podem abrir responsabilidades e convites. `Stat` é projeção de leitura de `sheet()` do W08 com os eventos e dados de estudo daquele idioma. Os readers são ficha, diretor, diário e interações. As definições de W08 e suas escalas vêm de `game/levels.ts`; o RPG lê o resultado pelo adaptador.

A separação é testável por entradas e saídas. O reducer de mundo retorna apenas alterações de mundo e, quando há uma observação linguística validada, um registro para a ponte W01. Os seletores de W08 recebem os eventos do idioma e os seus dados de estudo. O perfil CEFR vem da declaração do usuário e das avaliações do W13, por idioma; o RPG não possui `setLevel` nem escrita em perfil, avaliação, cards ou FSRS. Assim, para dois saves com a mesma evidência, avaliações e dados de estudo, variar saldo, reputação, relação, ofício, Base Lv exibido ou item mantém `Stat` e CEFR idênticos. Uma oportunidade pode levar mais tarde a uma avaliação real. Gastar, receber salário ou ganhar reputação não insere um atalho nessa avaliação.

### Quest e saída do diretor

```ts
type Gate =
  | { kind: 'flag'; id: Id }
  | { kind: 'item'; id: Id; min: number }
  | { kind: 'present'; npcId: Id }
  | { kind: 'skill'; id: Id }
  | { kind: 'invited'; groupId: Id }
type Aid = 'gloss' | 'translation' | 'subtitle' | 'slow_audio' | 'model'
  | 'guided' | 'edited_transcript' | 'target_lookup'
type SkillModality = Extract<Modality, 'read' | 'listen' | 'speak' | 'write'>
type Consequence =
  | { id: Id; kind: 'flag'; flagId: Id }
  | { id: Id; kind: 'relation'; npcId: Id; ruleId: Id }
  | { id: Id; kind: 'reputation'; groupId: Id; ruleId: Id }
  | { id: Id; kind: 'memory'; npcId: Id; ruleId: Id }
interface QuestTemplate extends Content {
  seed: string
  lang: Lang
  title: string
  objective: { text: string; successFlag: Id }
  homeRegionId: Id
  era: Region['era']
  regionIds: readonly Id[]
  langs: readonly Lang[]
  difficulty: { narrative: 'simple' | 'complex'; mechanics: 'simple' | 'complex' }
  prerequisites: readonly Gate[]
  roles: readonly { id: Id; npcId: Id; role: string }[]
  resources: { items: readonly Id[]; places: readonly Id[]; assets: readonly Id[]; dialogueRefs: readonly Ref[] }
  sources: readonly Source[]
  start: Id
  finals: readonly Id[]
  steps: readonly QuestStep[]
  challenges: readonly Challenge[]
  variants: readonly Variant[]
  alternatives: readonly { id: Id; edgeIds: readonly Id[]; fallback: boolean }[]
  failures: readonly { id: Id; stepId: Id; recoveryEdgeIds: readonly Id[] }[]
  rewards: readonly { id: Id; ruleId: Id }[]
  consequences: readonly Consequence[]
  validity: { offer?: Window; onExpiry: 'keep_active'; fallback: 'local' }
  idempotency: 'once_per_entitlement'
}
interface QuestStep {
  id: Id
  regionId: Id
  point: Point
  checkpoint?: boolean
  failureId?: Id
  hintIds: readonly Id[]
  edges: readonly {
    id: Id; to: Id; verb: string; requires?: readonly Gate[]
    challengeId?: Id; outcome?: 'ok' | 'fail' | 'partial'
    assisted?: boolean
    rewardId?: Id; consequenceIds?: readonly Id[]
    travel?: { from: Id; to: Id }
  }[]
}
interface Challenge {
  id: Id
  lang: Lang
  modality: SkillModality
  lexicalTargets: readonly string[]
  grammarTargets: readonly string[]
  unitId: Id
  evidence: { rubricId: Id; accepts: 'meaning' | 'choice' | 'literal' }
}
interface Variant {
  lang: Lang
  levels: readonly Level[]
  steps: Readonly<Record<Id, string>>
  edges: Readonly<Record<Id, string>>
  hints: Readonly<Record<Id, { level: HelpLevel; text: string; revealsTarget?: boolean }>>
  challenges: Readonly<Record<Id, {
    stimulus: string; task: string; supports: readonly Aid[]; materials: readonly Id[]
  }>>
}
interface DirectorQuest extends Versioned {
  id: Id
  seed: string
  dedupKey: string
  template: QuestTemplate
}
interface QuestInstance extends Versioned {
  id: Id
  actor: Actor
  template: Ref
  nodeId: Id
  checkpointId: Id
  status: 'active' | 'recovering' | 'completed' | 'abandoned'
  flags: readonly Id[]
  helpByNode: Readonly<Record<Id, HelpLevel>>
  acceptedAt: WorldMinute
  lastRev: number
}
```

Quests possui `QuestTemplate` e `QuestInstance`; conteúdo e diretor fornecem candidatos; somente o motor publica a transição após verificação. NPC, economia, diário, calendário, pedagogia e HUD consomem. A saída aceita é `DirectorQuest` com campos fechados, referências a papéis, recursos, fontes, alvos, modalidades, ajudas, evidência, alternativas, falhas, efeitos e validade. A entrada contém região/época, snapshot com entidades permitidas, preferências opt-in e temas, nível e lacunas/vencidos por idioma, tetos do provedor e seed. Proveniência (provedor/modelo e versão de prompt), consumo observado, estado de revisão e hash dos bytes ficam no registro de autoria controlado pela aplicação. A seed torna a resolução local determinística. Para o mesmo pedido, geração online usa cache do candidato persistido e revisado. Sem provedor disponível, o mesmo motor usa catálogo curado. A sessão não espera geração. Temas clínicos são apenas cenas linguísticas fictícias. [Ideias de residência](../../residencia-ideias.md)

A fila recebe JSON como rascunho, valida tamanho, schema, allowlists e referências antes de materializar. As tabelas do jogo dão valor às regras curadas de recompensa, reputação, memória e relações; o candidato pode referenciar uma regra permitida daquele padrão de quest. A aprovação editorial fixa a revisão e publica o pacote. A validade limita a oferta inicial; uma quest aceita conserva a revisão e uma rota de retorno. O motor reaproveita `QuestDef/Run/step/validate`. Adapte `steps` para `nos`, `edges` para `saidas`, e `travel` para `viagem`; o contrato complementa o núcleo com local tipado, rubrica, resultado da tentativa e gates. Uma aresta com verbo novo exige suporte explícito no motor. Projeções derivadas de estado de ajuda e de falha mantêm os dados necessários à simulação; a assinatura atual de `step` por si só não corrige a fala nem checa proximidade real.

No C1, o validador rejeita referência quimérica, final declarado inalcançável, regra impossível e volta sem saída. Amplie o `validate` da #201, que hoje verifica se há **algum** final e simula ausências/perdas isoladas. Verifique também cada final publicado, todo estado alcançável e cenários combinados, como NPC ausente + saldo zero + voz offline. Cada falha recuperável aponta para aresta executável; a prova de recuperação exige uma rota independente de IA/voz e saldo. Passagens assistidas e independentes compartilham o direito à recompensa essencial. Ajd: cinco degraus do núcleo continuam visíveis; o registro distingue seis, separando modelo/opções de resolução guiada. Decisões persistidas são IDs de fatos/efeitos, sem depender de texto ou posição de um botão. Comprar uma rota sem desafio dá o resultado narrativo. Uma conversa real para negociar pode ser avaliada separadamente, antes da compra, com rubrica, tentativa e identidade próprias.

### Evento de mundo e manifesto

```ts
interface WorldEvent extends Content {
  regionId: Id
  era: Region['era']
  kind: 'fair' | 'festival'
  trigger: { kind: 'calendar'; first: Window; repeatEvery?: number }
    | { kind: 'flag'; flagId: Id; duration: number }
  prerequisites: readonly Gate[]
  overlayId?: Id
  slots: readonly { npcId: Id; point: Point; activity: string }[]
  openEstablishmentIds: readonly Id[]
  onEnterRuleIds: readonly Id[]
  fallback: { point: Point; text: string; reentry: 'next_occurrence' | 'archive' }
  sourceIds: readonly Id[]
}
interface RegionPack extends Content {
  region: Ref
  lang: Lang
  status: 'fixture' | 'reviewed'
  kit?: Ref
  dependsOn: readonly Ref[]
  entries: Readonly<Record<
    'places' | 'establishments' | 'npcs' | 'schedules' | 'dialogues' | 'items'
    | 'jobs' | 'prices' | 'skills' | 'quests' | 'events', readonly Ref[]
  >>
  assets: readonly {
    id: Id; path: string; sha256: string; bytes: number; author: string; origin: string; license: string
  }[]
  sources: readonly Source[]
  fallback: Point
}
```

Calendário escreve a regra de feira ou festa e materializa ocorrências de acordo com o relógio. Cidade, NPCs, estabelecimentos, áudio e diário leem as projeções. A ocorrência é derivada do início lógico e do ID estável do evento, com estado `upcoming/active/closed` e efeitos aceitos por ocorrência. Overlay substitui só os campos autorizados da cena. Fim de janela oferece reprise, arquivo ou alternativa local. Fontes distinguem história/cultura de ficção. Eventos históricos, agência e avisos usam o complemento da rodada r6; avisos opt-in têm horário de silêncio e controles próprios. A exportação de eventos de mundo independe do mecanismo de avisos.

Cidade e Conteúdo possuem `RegionPack` (RPG-15); carregador, atlas, calendário, NPC, quests, voz e verificadores usam o manifesto. Toda ref deve resolver na revisão testada. Ativos externos precisam de caminho permitido, bytes, hash e origem/licença auditáveis, com lógica de fallback se ausentes. A planta artesanal e o kit modular atendem ao piloto descrito em #169; a porta de importação de mapas fica para RPG-15 se trouxer ganho medido com atribuição e licença verificadas. Um pacote novo pode ser instalado sem alterações no reducer, no log ou nos níveis W08.

### Evidência de aprendizagem

```ts
interface LearningEvidence extends Versioned {
  id: string // igual a LearningEvent.id
  actor: Actor
  actionId: Id
  instanceId?: Id
  quest?: Ref
  challengeId: Id
  occasionId: Id
  unitId: Id
  lang: Lang
  t: number // UTC em ms, fixado no recibo
  band: Level
  planned: SkillModality
  modality: SkillModality
  result: Extract<Result, 'ok' | 'partial' | 'fail'>
  mode: 'independent' | 'assisted'
  attempts: number
  help: { max: HelpLevel; revealsTarget: boolean; supports: readonly Aid[] }
  rubricId: Id
}
type EvidenceProjection = {
  input: EventInput
  saved?: LearningEvent
}
```

Pedagogia é a única porta que produz essa observação. Quests e diálogos enviam o resultado do corretor determinístico e a referência da ação, juntamente com a trilha de ajuda. O W01 grava a projeção. Caderno e diretor leem por idioma; W08 e W09 continuam consumindo o log compatível. CEFR usa a avaliação independente do W13 e continua separado do caderno. Uma etapa concluída por atalho, pagamento, resposta revelada ou simples repetição guiada que elimina a tarefa registra só a transição de mundo. Quando há produção/compreensão com ajuda, a ponte grava `assisted`. Contar como independente exige modalidade efetivamente exercida, primeira tentativa, rubrica verificada, sem modelo/glosa/legenda/tradução/toque que revela o alvo. Ajuda de navegação que não expõe o alvo preserva independência. Se o áudio caiu e o aluno leu o mesmo texto, gravar `read`, com `planned: 'listen'` e assistência onde houve pista. Material de revisão para FSRS é oferta; se virar card, o aluno usa as ações existentes e confirma a nota (D-18/D-32).

`LearningEvidence` nasce no recibo transacional como mensagem pendente de publicação. O `LearningEvent` é o registro de aprendizagem. A tabela da seção seguinte especifica a projeção em campos existentes. [Inventário de desafios e evidência](inventario-desafios-evidencia.md)
