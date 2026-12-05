# W24 · Contratos do RPG de Freiburg (RPG-01)

> Referência; a fonte da verdade é src/lib/rpg. Este documento é uma proposta de 12/2026, não foi implementado como está e, onde divergir do código, vale o código.

Proposta para revisão do dono · #214 · parte r2t3 da #168 · 04/12/2026.

O núcleo de quests, itens e coleções da PR #201 é a base. Esta proposta define as fronteiras para as frentes trabalharem com os mesmos dados no C1. O recorte de Freiburg é uma cena de teste da Münsterplatz. A cadeia do mapa entre Alemanha e França continua sendo o piloto de viagem.

O [inventário C0](c0-inventario.md) descreve a Campanha e o núcleo inicial; a revisão local `origin/main@b471adf` já tem a Aventura jogável, o save em `src/lib/rpg/save.ts`, o currículo em `curriculum.ts` e a D-91. O [backlog obrigatório](../../rpg-visao-backlog.md) (RPG-01 a RPG-15 e C0–C4, com adendos) e o mapa `docs/rpg-mapa-execucao.md` estão nessa revisão local. Na base da missão, leia-os com `git show b471adf:docs/rpg-visao-backlog.md` e `git show b471adf:docs/rpg-mapa-execucao.md`. O parecer r2t3 (no histórico de mission/168, commit 7e2cbb9) registra as divergências e a decisão sobre cada uma.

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
  playback?: { source: 'pack' | 'cache' | 'host'; ref: Id }
}
```

Conteúdo escreve `Dialogue`. A frente Voz abre o turno, registra a modalidade executada e propõe intenção; o jogador confirma transcrição, item e quantidade quando houver consequência. A regra da ação valida a intenção contra o contexto e o catálogo. HUD, quests e evidência leem. Em texto ou voz a mesma ação confirmada conserva `actionId`. Uma análise que chega após cancelar ou trocar turno é descartada. A mesma transcrição reentregue é retry. Um texto editado pode salvar a ação narrativa, mas a produção validada passa a escrita assistida, quando houver avaliação. Selecionar uma frase pronta avalia compreensão ou reconhecimento sob rubrica apropriada. Falar requer produção oral efetiva; confiança do ASR mede reconhecimento, conforme D-12.

O site usa push-to-talk com autenticação no servidor, falas comuns em cache pela chave da D-90 (modelo, voz, idioma, revisão de ajustes e texto autorizado) e fallback para a árvore local em texto. Artifact usa texto e capacidades do host onde houver. Áudio bruto, chaves, transcrição privada e conversa aberta ficam fora de cache compartilhado e do ledger. Por padrão, o turno livre é transitório. Se houver histórico privado opt-in, ele vai para o namespace do idioma, com exclusão e retenção próprias. A evidência guarda identificadores e resultado, sem áudio ou fala privada. Custo, franquia, latência, retenção do provedor e precisão de ASR em alemão ficam **a medir** pelo protocolo de #170; acesso de chat e credenciais da API são distintos. [Pesquisa de voz](../../research/freiburg-viva/02-voz-elevenlabs.md)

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

Estabelecimentos e Progressão definem `Job`; o motor abre e conclui `Shift` no horário de mundo, a partir de tarefas autorizadas, uma vez por vaga recorrente. A mesma vaga do mesmo ofício, personagem e janela gera o mesmo ID. Cancelamento permite retomar/remarcar sem salário indevido. `Shift.completed` só se confirma na transação com o salário quando previsto. Progressão deriva marcos de ofício de ações concretas aceitas, em separado do Job Lv do W08. Um caminho de carreira válido declara a lista ordenada de marcos cursados; o nível de ofício é uma projeção dos marcos distintos concluídos. Refazer a mesma tarefa não preenche outro marco. Tarefas, ferramentas e balanço de carreira ficam para r2t5/RPG-12. Skills de mundo são oportunidades verificáveis: localizar um fornecedor abre um fornecedor real no catálogo, e a skill não responde pelo jogador. Reputação deriva de compromissos narrativos confirmados, sem decaimento por ausência. Progresso de ofício e reputação podem abrir responsabilidades e convites. `Stat` é projeção de leitura de `sheet()` do W08 com os eventos e dados de estudo daquele idioma. Os readers são ficha, diretor, diário e interações. As definições de W08 e suas escalas vêm de `game/levels.ts`; o RPG lê o resultado pelo adaptador.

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
type QuestVerb = 'perguntar' | 'ouvir' | 'ler' | 'examinar' | 'pegar' | 'trocar'
  | 'comprar' | 'entregar' | 'combinar' | 'viajar' | 'anotar' | 'trabalhar'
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
    id: Id; to: Id; verb: QuestVerb; requires?: readonly Gate[]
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

No C1, o validador rejeita referência quimérica, final declarado inalcançável, regra impossível e volta sem saída. Amplie o `validate` da #201, que hoje verifica se há **algum** final e simula ausências/perdas isoladas. Verifique também cada final publicado, todo estado alcançável e cenários combinados, como NPC ausente + saldo zero + voz offline. Cada falha recuperável aponta para aresta executável; a prova de recuperação exige uma rota independente de IA/voz e saldo. Passagens assistidas e independentes compartilham o direito à recompensa essencial. Os cinco degraus do núcleo continuam visíveis; o registro distingue seis, separando modelo/opções de resolução guiada. Decisões persistidas são IDs de fatos/efeitos, sem depender de texto ou posição de um botão. Comprar uma rota sem desafio dá o resultado narrativo. Uma conversa real para negociar pode ser avaliada separadamente, antes da compra, com rubrica, tentativa e identidade próprias.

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
  rendererBinding?: Id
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

Pedagogia é a única porta que produz essa observação. Quests e diálogos enviam o resultado do corretor determinístico e a referência da ação, juntamente com a trilha de ajuda. O W01 grava a projeção. Caderno e diretor leem por idioma; W08 e W09 continuam consumindo o log compatível. CEFR usa a avaliação independente do W13 e continua separado do caderno. Uma etapa concluída por atalho, pagamento, resposta revelada ou simples repetição guiada que elimina a tarefa registra só a transição de mundo. Uma resposta errada pode registrar a observação `fail` da ocasião; corrigir a mesma resposta depois do feedback permite avançar sem sobrescrever a primeira observação ou abrir outra ocasião de crédito. Quando há produção/compreensão com ajuda, a ponte grava `assisted`. Contar como independente exige modalidade efetivamente exercida, primeira tentativa, rubrica verificada, sem modelo/glosa/legenda/tradução/toque que revela o alvo. Ajuda de navegação que não expõe o alvo preserva independência. Se o áudio caiu e o aluno leu o mesmo texto, gravar `read`, com `planned: 'listen'` e assistência onde houve pista. Material de revisão para FSRS é oferta; se virar card, o aluno usa as ações existentes e confirma a nota (D-18/D-32).

`LearningEvidence` nasce no recibo transacional como mensagem pendente de publicação. O `LearningEvent` é o registro de aprendizagem. A tabela da seção seguinte especifica a projeção em campos existentes. [Inventário de desafios e evidência](inventario-desafios-evidencia.md)

## 3. Eventos e identidade de efeitos

O log de mundo fica em `rpg/*`. Uma transação contém os efeitos canônicos abaixo. Posições interpoladas e passagens de relógio sem consequência não geram evento por quadro. Eventos de domínio descrevem fatos confirmados; o catálogo e comandos do motor determinam seus dados.

```ts
type WorldEffect =
  | { kind: 'clock.changed'; clock: WorldClock }
  | { kind: 'world.event_changed'; occurrenceId: Id; phase: 'active' | 'closed' }
  | { kind: 'npc.present'; npcId: Id; point: Point }
  | { kind: 'npc.memory'; fact: MemoryFact }
  | { kind: 'npc.relation'; relation: Relation }
  | { kind: 'dialogue.accepted'; dialogueId: Id; turnId: Id; actionId: Id }
  | { kind: 'economy.posted'; entry: LedgerEntry }
  | { kind: 'job.shift_changed'; shift: Shift }
  | { kind: 'quest.transitioned'; instance: QuestInstance; edgeId: Id }
  | { kind: 'quest.rewarded'; questId: Id; entitlementId: Id; entry?: LedgerEntry }
  | { kind: 'progress.reputation'; reputation: Reputation }
  | { kind: 'learning.ready'; evidence: LearningEvidence }

interface WorldCommit extends Versioned {
  id: Id // commandId
  actor: Actor
  prevRev: number
  rev: number
  minute: WorldMinute
  effects: readonly { key: string; payload: WorldEffect }[]
}
```

`actor.saveId` e `actor.characterId` formam o escopo `S` no quadro abaixo, serializado como `saveId:characterId`. O comando persistido inclui `id`, versão, ator, revisão esperada, verbo e referência à intenção/ação original. O motor resolve o restante pelos dados validados. O índice do save consulta a chave antes da transição, inclusive em retries pós-reload e em comandos com revisão esperada antiga. A mesma chave com payload canônico compatível devolve o recibo existente. A mesma chave com payload diferente é conflito. Alternativas que convergem para o mesmo direito reutilizam a recompensa do recibo vencedor e preservam a conclusão narrativa. Uma instância concluída permanece concluída ao restaurar ou carregar o save. A intenção e os efeitos registrados são imutáveis. Uma compra repetida de propósito exige nova intenção de cliente, uma nova confirmação e saldo suficiente.

| Efeito | Chave canônica | Condição verificada no commit |
|---|---|---|
| Compra | `buy:S:purchaseId` | ID da confirmação é reservado antes do envio. Rev da oferta, preço vigente, saldo, quantidade, proteção e estoque. Débito, crédito e entrega são o mesmo lançamento. |
| Salário | `wage:S:shiftId` | Vaga canônica por ofício e janela. Tarefas aceitas e mudança para concluído na mesma transação. Recarregar ou reabrir o expediente não cria vaga nova. |
| Recompensa e lançamento associado | `reward:S:questId:entitlementId` | Direito estável nas duas rotas e nas revisões do template. Grava flags e efeitos da recompensa no mesmo commit; se houver lançamento, ele usa a mesma chave como ID, dentro do mesmo recibo. Conteúdo v1 concede uma vez por personagem; repetição futura exige uma política explícita de ocorrência legítima por quest. |
| Evidência | `e:rpg:S:lang:challengeId:occasionId` | Desafio estável de catálogo e oportunidade de avaliação emitida pelo motor. Oportunidade inicial da mesma etapa fixa, texto/voz, fallback, nova aba ou restauração usam a mesma chave. Ocasião posterior de recuperação exige novo contexto aprovado e nunca é gerada por reabrir tela, esperar virar o dia ou atualizar o catálogo. |
| Transição, condição, compromisso, fato ou reputação | `step:S:instanceId:commandId` para passagem e `effect:S:sourceId:ruleId` para consequências | Checar fase, ação e condições sobre revisão aceita. `sourceId` vem da ocorrência, direito ou ação autorizada no domínio. Condição é uma leitura pura do estado; desbloqueio, fato e ganho de relação são efeitos aceitos uma vez. |
| Calendário e presença materializada | `world:S:eventId:startMinute:phase`; efeito de presença por `npcId` e slot/ocorrência lógica | A mesma janela e fase conservam chave após recarga. Posição projetada é leitura; não afeta relação nem dá prêmio pela passagem de tempo. |

A ponte usa `logEvent(input, evidence.lang)` com `id`, `t` e `lang` explícitos e iguais aos do recibo. `events.ts` continua com `EVENT_V`, `EventKind`, `validateEvent`, lotes e exportações atuais. Nenhum tipo de evento de mundo entra em `EventKind`.

| Campo do W01 | Projeção RPG v1 |
|---|---|
| `kind`, `result`, `src` | `roleplay_turn`, `done`, `rpg` para observação avaliada independente ou assistida. O resultado da rubrica fica em `meta.outcome`. Passagem sem observação não emite. |
| `item`, `modality`, `hints` | `unitId`, modalidade realizada, contagem de pistas observadas (ao menos uma quando assistida). |
| `meta` | Escalares com `evidenceVersion`, `action`, `challenge`, `occasion`, `tipo` (`independente`/`assistida`), `outcome`, `tentativas`, `unidades` (ID de currículo), `band`, `planned`, `help`, `targetHelp`, `supports` serializado e `rubric`; refs de quest opcionais. `cefr` no evento continua sendo o nível declarado que o W01 fornece. |

Essa escolha conserva o runtime do piloto em `b471adf` e pede ao dono esclarecer a redação da D-91 (`encounter`). Pelo código de `xpFor`, `done` rende zero e não ocupa a primeira tentativa avaliada no `xpLedger`. No W09, `fromEvents` ignora `roleplay_turn`; `encounter` pode produzir acerto fraco para palavras cadastradas, mesmo quando houve assistência. O novo adaptador jamais fabrica `w06`, `score`, `comprehension` ou `asr` para acionar trilhas atuais. A projeção para o caderno reaproveita as unidades e a distinção atual, passa a contar somente `ok` independente em eventos novos e deduplica por ID antes de atualizar a UI. `roleplay_turn/done` do piloto sem `evidenceVersion` segue a leitura legada. `listen`, `review`, `encounter`, `drill` e W06 existentes continuam com os consumidores atuais. Se uma ação já pertence a W06, ao corretor W05 ou ao fluxo de card, a quest recebe uma referência ao efeito existente sem publicar uma segunda evidência. O piloto novo usa corretores puros sem seus emissores de eventos duplicados. Qualquer futura pontuação da evidência W24 em W08/W09 exige regra explícita e revisão D-32/D-43.

A unicidade tem duas verificações independentes. O repositório aceita um único efeito por oportunidade e entrega o mesmo payload, inclusive `t`, em todo retry. A fila do W01 e `readEvents(lang)` unem por `id` até entre lotes de aparelhos. O recibo mantém a publicação pendente até que o evento exista em gravação durável; falha antes de confirmar o recibo não publica nada, falha entre confirmação e envio republica o mesmo ID. Ao verificar no sync, use a revisão/ACK e o documento durável, pois `readEvents` sozinho inclui a fila em memória/localStorage. A mesma observação tem um único crédito no caderno e zero XP na versão proposta. Um sucessor legítimo de revisão conserva a unidade e ganha outra ocasião; o gesto mecânico de repetir a quest não a cria.

## 4. Relógio do mundo e determinismo

```ts
interface WorldClock extends Versioned {
  seed: string
  ruleRevision: number
  minute: WorldMinute
  paused: boolean
}
```

Use minutos inteiros desde o marco de jogo escolhido no save. As agendas diárias usam módulo do número de minutos do dia, com intervalos semiabertos e ordenação estável. O relógio avança por ações de jogo e pelo tempo acumulado em primeiro plano enquanto não estiver pausado. O adaptador injeta a diferença monotônica de sessão (`performance.now`), descarta períodos ocultos/suspensos ao pausar/reabrir e só grava os minutos aceitos. Um passo lida com o intervalo entre o último minuto aceito e o novo; ele processa as fronteiras necessárias em ordem. Durante ausência real, nada avança. `Date.now` fornece timestamp UTC para o W01 e auditoria, separado do calendário de jogo e da decisão de simulação.

Para `npcAt(seed, minute, persistedState)`, fixe revisão do pacote, dados de identidade, agenda, eventos e compromissos:

1. Projete as ocorrências ativas e as intervenções registradas. Prioridade de localização: compromisso ativo confirmado, override de evento aplicável, slot de agenda, ponto de fallback, que orienta o jogador quando o NPC está indisponível. Se houver empate, a política publicada fixa a prioridade e depois a ordem lexicográfica de IDs em ASCII.
2. Derive um índice com hash versionado de `seed + regionId + npcId + slotId + gameDay` codificados como tupla. Selecione na lista canônica de pontos permitidos daquele slot. Âncora com local único sempre resolve para o mesmo ponto. Avanço de render interpola a pose sem trocar a identidade simulada.
3. Grave escolhas que alteram o futuro (identidade, agenda fixada, encontro, mudança de compromisso e efeito de uma ocorrência) apenas ao receber comando ou cruzar fronteira em uma sessão ativa. Recarregar no mesmo minuto produz o mesmo resultado. Catálogos fixados até migração explícita evitam mudar rotina retroativamente.

Sem tarefas de LLM para simular moradores, gerar compromissos ou passar o tempo. Quando a feira fecha, o diário indica alternativa/reprise. A mesma regra responde em 2D e 3D, com localização de NPC opcional e segura para quest. Ficar ausente nunca encerra vínculo, perde item ou castiga streak. A pesquisa #171 considerou retomar pelo tempo decorrido da parede; adota-se apenas o transcurso em jogo para atender à direção posterior de relógio pausável e ausência sem punição. [Design social](../../research/freiburg-viva/03-design-rpg-social.md) · [Agência e mundo vivo](pesquisa-mundo-vivo-agencia.md)

## 5. Save, sincronização e migração

### Caminhos, limites e merge

| Caminho relativo ao usuário | Conteúdo e autoridade |
|---|---|
| `l-<lang>/events/<yyyy-mm>~<dev>~<parte>`, `l-<lang>/cards/<id>`, `l-<lang>/days/<data>` | W01/W02/W19 atuais. União de eventos por ID, lógica atual dos cards e dias. Nunca usar total de dia para calcular salário ou descobrir se uma operação foi paga. |
| `l-<lang>`, `global.langs[lang]`, `l-<lang>/cefr/assess/<id>`, `l-<lang>/game/*`, `l-<lang>/scn/*` | Perfil por idioma, avaliação, história da Campanha e personagens W06; os escritores atuais conservam a posse. |
| `l-<lang>/rpg-dialogues/<id>` | Histórico privado opcional por diálogo. Retenção e exclusão explícitas, revisão por documento e um único escritor local por sessão. Fora da sincronização do C1; o repositório pode registrá-lo futuramente com consentimento. |
| `rpg/<saveId>/meta`, `rpg/<saveId>/commits/<parte>` | Save de mundo da D-91. Metadados de versão, seed e cursor, lotes de recibos canônicos. Inventário, quest, vínculos, jobs, reputação e memória derivam de commits ordenados mais abertura/checkpoint. Fatos narrativos pertencem ao personagem; observação linguística em trânsito é uma referência de projeção para o idioma da interação. |
| `rpg/<saveId>/checkpoints/<rev>`, `rpg/inv`, `rpg/quest-<id>` | Checkpoints versionados reconstruíveis. Os dois últimos são as origens legadas da Aventura. Exportar/guardar a origem e sua revisão antes da primeira migração. |
| `local/rpg/<saveId>/…` | Intenções pendentes e preferências locais. `skipPath` já exclui `local/` do W19. Conteúdo público vai no pacote de região; semeia-se só dado privado. |

Hoje `kindOf` em `server/syncMerge.mjs` trata `rpg/*` como documento genérico; timestamp mais novo vence e `GLOBAL_COLS` não semeia o save legado. Unir snapshots de estoque perde a história; unir débitos válidos em ramos independentes pode deixar saldo negativo. O contrato escolhe **uma autoridade de escrita por save, revisão condicional e log imutável**.

- No C1 e no modo solo local, um repositório transacional local (adaptador em memória para os mocks, armazenamento transacional durável no cliente para o piloto) confirma o recibo, as chaves e a saída de aprendizado junto da transição. As abas usam a mesma transação/revisão; erro de armazenamento é retornado ao jogador, que pode repetir o mesmo comando. O modo local funciona sem IA, WebGL, voz ou rede. Evite usar vários `db.put` e supor atomicidade em razão da fila de escrita.
- Para um save conectado, a autoridade é a transação serial do W19 por identidade. A extensão proposta é uma porta de comandos nos transportes do W19, separada do `push` genérico. Compara revisão esperada em servidor, resolve as regras pelo mesmo núcleo puro e, na mesma transação, grava recibo único, sequência aceita e pendência de publicação. Reentrega de comando confirmado retorna o recibo anterior. Em revisão obsoleta, o cliente relê, explica o conflito e pede nova confirmação para uma ação alterada; rollback silencioso de entrega já confirmada fica excluído. Duas compras distintas com saldo para uma produzem uma compra e uma recusa, em qualquer ordem. Esse mecanismo não pressupõe conta ou identidade multiusuário no sync atual.
- O merge dos lotes confirmados une por ID e aplica em sequência contígua de `rev`. O mesmo ID com bytes canônicos diferentes, dois recibos diferentes para uma revisão ou revisão desconhecida param a promoção desse save e pedem recuperação. `syncMerge` genérico rejeita push e tombstone da área canônica de recibos; aceita somente replicação da autoridade. Cliente que recebe intervalo incompleto espera o preenchimento antes de promover projeções. `sync.ts` precisa de semeadura explícita/manifesto paginado para esses lotes, inclusive em aparelhos que já têm `seeded=true`, sem reenviar caches e sem resetar o cursor de W01. O leitor precisa cobrir mais de uma página de documentos.
- Sem conexão com a autoridade, o save conectado oferece leitura/cache, prática e rota textual, e guarda comandos como **pendentes**. Até a reconexão, nenhuma entrega dependente, salário ou crédito de um comando pendente aparece como confirmado. O piloto offline com consequências persistidas usa save local. Um save local só vira conectado por transferência explícita de abertura + log aceito, com a origem congelada depois da confirmação. Um aparelho nunca muda de autoridade sozinho. A forma de autenticar jogadores independentes e uma experiência conectada com commits totalmente offline ficam para depois da validação do piloto de um usuário; W19 e Integração retomam com isolamento de usuários e desenho de concorrência comprovado. [W19](../W19-sync-voz.md)

Teto de lote proposto igual ao W01, **180.000 bytes UTF-8** (`CHUNK_MAX_BYTES`, leitura em `fb17337`, 04/12/2026). O código do W19 compara comprimento do JSON a `260 * 1024`; o W01 documenta o limite de `256 KiB` do Artifact. O teto tem folga e evita contar caracteres como bytes em alemão, japonês e árabe. O `store.list` atual limita a 1.000 documentos por consulta. Mantenha lotes, manifesto e paginação antes de oferecer o caminho conectado; posição e falas efêmeras ficam fora do log. Pode gerar checkpoint de inventário/quest por revisão e conservar log e chaves antigas em lotes de arquivo, para reconstrução à demanda e proteção de recompensas. Compactação se habilita quando replay e volume medidos pedirem. `opIds` é projeção paginável do índice, não um array crescente em um único doc. Se um commit não couber, preserve o estado anterior e devolva erro; rachar commit entre lotes daria meia recompensa.

### Migração e rollback

1. Com a flag desligada, só leitura e exportação. Em modo de migração, garanta um escritor por save, suspenda gravações antigas da Aventura e espere as gravações agendadas terminarem. Leia `rpg/inv` e todas as quests legadas conhecidas via adaptador, do armazenamento que as possui. `db.get` com erro é falha de inventário, distinto da ausência confirmada. Se houver cópias divergentes (site, Artifact, servidor), preserve ambas e peça resolução do backup antes de ativar a escrita. As quantidades legadas não têm operações auditáveis suficientes para reconstruir o merge de dois saldos.
2. Sem save de mundo legado, crie abertura vazia e seed fixada para o novo save. Com o formato da Aventura, copie `items` em abertura validada e preserve todos os `ops` como recibos legados, sem inventar lançamentos históricos. Mapeie IDs conhecidos por tabela versionada, por exemplo `quest:piloto-mapa@1:trabalho-banca`, `quest:piloto-mapa@1:karte-sued` e `montar:mapa-breisgau` para direitos estáveis equivalentes. Colisões entre revisões viram um direito consumido, com as chaves antigas preservadas. Item ou direito desconhecido fica no backup e no registro de incompatibilidade. Se ele afeta o saldo ou recompensa em aberto, suspenda a escrita da parte afetada até existir mapeamento explícito. Não aplique de novo a origem importada.
3. Preserve nó, flags, ajuda, checkpoint e conclusão de `Run` com catálogo antigo fixado. Uma revisão nova migra por mapa explícito para o nó equivalente ou último checkpoint alcançável, com os mesmos direitos consumidos. Sem mapa, mantenha a revisão legada e ofereça retomada ou exportação. Uma etiqueta de interface "Freiburg" em `Adventure.tsx` não dá equivalência entre `de-altstadt` e o novo `de-freiburg`; lugar e portal precisam de mapeamento revisado. Preservar a cadeia existente permite comparar as duas demos.
4. Não exporte ou reimporte o W08/W09 como moedas, flags ou XP. O log `events/*`, RV, cards, datas, `texts/listen`, perfil CEFR, `scn/*` e os documentos de `game` (metas do dia, chefes, troféus, bestiário, foco, melhores marcas, avatar) continuam nos mesmos caminhos e IDs. W08 e W09 recalculam suas projeções com os insumos atuais. As evidências do `Run` são contexto de leitura; não gerar eventos ausentes a partir delas. Eventos da Aventura existentes permanecem no W01; para desafio fixo com mapeamento inequívoco, marcar a ocasião inicial já observada, de modo que retomar o mesmo ponto não ganhe um crédito novo. Sem identidade histórica suficiente, preservar e tratar a fonte como legada, com leitura conservadora para as novas ocasiões.
5. Grave a abertura e o marcador de origem (`fingerprint` canônico do snapshot + versão origem, por save) num commit de migração. Prove leitura e equivalência antes de ligar a flag. Rev nova ou payload inválido abre em leitura/exportação. Migração interrompida antes da promoção recomeça do mesmo fingerprint. Após promoção, o escritor antigo é desabilitado para esse personagem. Para rollback da UI, desligue a flag e o escritor novo, drene a fila já confirmada e mantenha origem, logs e cursor; volte à Campanha e, se o leitor antigo for exposto, deixe-o ler o backup sem fazer novas alterações no mundo migrado. Ao reativar, retome a versão/cursor novo onde parou. Uma volta que permita edição antiga exige exportador inverso versionado e testado; P0 oferece pausa de escrita e recuperação por export/restore, preservando commits posteriores como arquivo separado, sem truncar W01.

## 6. Fixtures e prova de coerência

Os blocos JSON são o conjunto de teste canônico desta proposta. Os nomes abaixo são os arquivos propostos para extrair no PR de contratos, sob `docs/specs/W24/fixtures/rpg01/` enquanto fixtures de revisão. Os nomes de pasta evitam colisão com as fixtures complementares da #176. Cada frente pode usar só as chaves de que precisa e as referências correspondentes.

| Arquivo proposto | Tipos e uso |
|---|---|
| `freiburg.catalog.json` | Region, Place, Establishment, Npc, Schedule, Dialogue, Price, Job, Skill, WorldEvent, RegionPack e itens de apoio; monte o catálogo em memória. |
| `freiburg.director.json` | Saída do diretor contendo o QuestTemplate; carregue via validação de rascunhos. |
| `freiburg.save.json` | WorldClock, Relation, MemoryFact, Turn de texto/voz, Shift, três LedgerEntry, Inventory, Stat, Reputation e QuestInstance; resultado após jogar. |
| `freiburg.evidence.json` | Uma LearningEvidence, seu LearningEvent e o recibo em que nasce; reenvie duas vezes e compare o log por idioma. |
| `legacy.campaign-and-adventure.json` | Recorte mínimo de W08/W09 e Aventura, com a expectativa da migração. |
| `freiburg.recovery.json` | Casos dirigidos por entrada, com oráculos. Inclui fixture com saldo zero, ausência do NPC, fala indisponível, ausência real e concorrência. |

O cenário é ficcional. Münsterplatz e Münstermarkt são nomes oficiais de Freiburg. O mercado real inclui produtores de frutas e alimentos no lado norte. A feirante, a banca e a tarefa são exemplos autorais. `der Marktstand`, `die Erdbeeren`, `die Kiste` e as falas usam alemão padrão; revisão de falante competente antes do conteúdo definitivo. Os minutos e quantidades são entradas sintéticas. Para a aritmética, os valores 8 e 6 são os de `trabalho-banca` e `compra-sued` de `src/lib/rpg/pilot.ts` em `b471adf`, lidos em 04/12/2026; aqui são números de teste, inclusive um preço de demonstração para outro item. Balanceamento e valores finais **a medir** em C3 por frequência de fontes/sinks, consequências e variedade de escolhas. [Münsterplatz](https://visit.freiburg.de/en/muensterplatz-freiburg) · [Münstermarkt](https://visit.freiburg.de/muenstermarkt) · [Marktstand](https://www.duden.de/rechtschreibung/Marktstand) · [Erdbeere](https://www.duden.de/rechtschreibung/Erdbeere) · [Kiste](https://www.duden.de/rechtschreibung/Kiste)
### `freiburg.catalog.json`

```json
{
  "region": {
    "version": 1,
    "id": "de-freiburg",
    "revision": 1,
    "lang": "de",
    "name": "Freiburg im Breisgau",
    "era": "contemporary",
    "seed": "freiburg-demo",
    "landmarks": [{"name": "Münsterplatz", "sourceId": "muenstermarkt"}],
    "fallbackPlaceId": "banca-frutas",
    "placeIds": ["banca-frutas"]
  },
  "place": {
    "version": 1,
    "id": "banca-frutas",
    "revision": 1,
    "regionId": "de-freiburg",
    "name": "Marktstand am Münsterplatz",
    "kind": "stall",
    "anchors": ["balcao", "painel"],
    "fallbackText": "A banca tem um painel com o desenho das caixas."
  },
  "establishment": {
    "version": 1,
    "id": "banca-yilmaz",
    "revision": 1,
    "placeId": "banca-frutas",
    "kind": "market",
    "npcIds": ["yilmaz-freiburg"],
    "actions": ["buy", "ask", "work"],
    "hours": [{"from": 480, "until": 780}],
    "priceIds": ["preco-morangos"],
    "jobIds": ["oficio-feira"],
    "whenClosed": {
      "point": {"placeId": "banca-frutas", "anchorId": "painel"},
      "text": "A banca fechou. Veja o desenho no painel."
    }
  },
  "npc": {
    "version": 1,
    "id": "yilmaz-freiburg",
    "revision": 1,
    "kind": "anchor",
    "lang": "de",
    "name": "Frau Yilmaz",
    "home": {"placeId": "banca-frutas", "anchorId": "balcao"},
    "occupation": "Marktverkäuferin",
    "personality": ["direta", "atenta"],
    "goals": ["deixar as caixas identificadas"],
    "preferences": ["etiquetas legíveis"],
    "schedule": {"id": "agenda-yilmaz", "revision": 1},
    "voiceKey": "npc:yilmaz-freiburg"
  },
  "schedule": {
    "version": 1,
    "id": "agenda-yilmaz",
    "revision": 1,
    "npcId": "yilmaz-freiburg",
    "slots": [
      {
        "id": "atender",
        "time": {"from": 480, "until": 780},
        "activity": "atender na banca",
        "points": [{"placeId": "banca-frutas", "anchorId": "balcao"}]
      }
    ],
    "fallback": {"placeId": "banca-frutas", "anchorId": "painel"}
  },
  "dialogue": {
    "version": 1,
    "id": "dialogo-banca",
    "revision": 1,
    "lang": "de",
    "npcId": "yilmaz-freiburg",
    "placeId": "banca-frutas",
    "opening": "Guten Morgen! Die Erdbeeren sind in der blauen Kiste.",
    "openingPt": "Bom dia! Os morangos estão na caixa azul.",
    "channels": ["text", "voice"],
    "intentIds": ["perguntar-local"]
  },
  "price": {
    "version": 1,
    "id": "preco-morangos",
    "revision": 1,
    "establishmentId": "banca-yilmaz",
    "itemId": "erdbeeren",
    "currency": "euro",
    "unitAmount": 6
  },
  "job": {
    "version": 1,
    "id": "oficio-feira",
    "revision": 1,
    "establishmentId": "banca-yilmaz",
    "role": "Ajudante de feira",
    "requiredMilestones": [],
    "tasks": ["organizar-caixas"],
    "wage": {"currency": "euro", "amount": 8}
  },
  "skill": {
    "version": 1,
    "id": "investigacao-feira",
    "revision": 1,
    "name": "Investigação",
    "requirements": [{"kind": "demonstrated_action", "id": "entregar-placa"}],
    "effect": {"action": "reveal_source", "targetId": "placa-ficticia"}
  },
  "event": {
    "version": 1,
    "id": "feira-da-praca",
    "revision": 1,
    "regionId": "de-freiburg",
    "era": "contemporary",
    "kind": "fair",
    "trigger": {"kind": "calendar", "first": {"from": 480, "until": 780}, "repeatEvery": 1440},
    "prerequisites": [],
    "slots": [
      {
        "npcId": "yilmaz-freiburg",
        "point": {"placeId": "banca-frutas", "anchorId": "balcao"},
        "activity": "atender na feira"
      }
    ],
    "openEstablishmentIds": ["banca-yilmaz"],
    "onEnterRuleIds": [],
    "fallback": {
      "point": {"placeId": "banca-frutas", "anchorId": "painel"},
      "text": "O desenho continua no painel. A feira abre no próximo dia de jogo.",
      "reentry": "next_occurrence"
    },
    "sourceIds": ["muenstermarkt", "placa-ficticia"]
  },
  "pack": {
    "version": 1,
    "id": "pack-de-freiburg",
    "revision": 1,
    "region": {"id": "de-freiburg", "revision": 1},
    "lang": "de",
    "status": "fixture",
    "dependsOn": [],
    "entries": {
      "places": [{"id": "banca-frutas", "revision": 1}],
      "establishments": [{"id": "banca-yilmaz", "revision": 1}],
      "npcs": [{"id": "yilmaz-freiburg", "revision": 1}],
      "schedules": [{"id": "agenda-yilmaz", "revision": 1}],
      "dialogues": [{"id": "dialogo-banca", "revision": 1}],
      "items": [
        {"id": "euro", "revision": 1},
        {"id": "erdbeeren", "revision": 1},
        {"id": "schild-markt", "revision": 1}
      ],
      "jobs": [{"id": "oficio-feira", "revision": 1}],
      "prices": [{"id": "preco-morangos", "revision": 1}],
      "skills": [{"id": "investigacao-feira", "revision": 1}],
      "quests": [{"id": "q-placa-feira", "revision": 1}],
      "events": [{"id": "feira-da-praca", "revision": 1}]
    },
    "assets": [],
    "sources": [
      {
        "id": "muenstermarkt",
        "kind": "fact",
        "title": "Münstermarkt",
        "url": "https://visit.freiburg.de/muenstermarkt",
        "checkedOn": "2026-12-04"
      },
      {"id": "placa-ficticia", "kind": "fiction", "title": "Aviso e desenho autorais da banca"}
    ],
    "fallback": {"placeId": "banca-frutas", "anchorId": "painel"}
  },
  "rules": {
    "rubrics": {"caixa-azul": {"choices": ["caixa-azul", "caixa-vermelha"], "answer": "caixa-azul"}},
    "rewards": {"dar-miniatura-feira": {"add": {"schild-markt": 1}}},
    "relations": {"confirma-placa": {"delta": 1}},
    "reputations": {"confia-banca": {"standing": "known"}},
    "memories": {
      "lembrar-placa": {
        "text": "Das Schild für die Erdbeeren ist wieder an seinem Platz.",
        "tags": ["feira", "placa"],
        "importance": 1
      }
    },
    "actions": {
      "organizar-caixas": {"placeId": "banca-frutas", "anchorId": "balcao"},
      "entregar-placa": {"questId": "q-placa-feira", "flagId": "placa-no-lugar"}
    }
  },
  "items": [
    {
      "version": 1,
      "revision": 1,
      "id": "euro",
      "kind": "materia",
      "nome": "Euro",
      "glosa": "euro",
      "origem": "banca-frutas",
      "usos": ["preco-morangos"],
      "raridade": "comum"
    },
    {
      "version": 1,
      "revision": 1,
      "id": "erdbeeren",
      "kind": "materia",
      "nome": "Erdbeeren",
      "glosa": "morangos",
      "origem": "banca-frutas",
      "usos": ["preco-morangos"],
      "raridade": "comum"
    },
    {
      "version": 1,
      "revision": 1,
      "id": "schild-markt",
      "kind": "lembranca",
      "nome": "Marktschild",
      "glosa": "miniatura da placa da feira",
      "origem": "banca-frutas",
      "usos": [],
      "raridade": "comum",
      "protegido": true,
      "unico": true
    }
  ]
}
```

### `freiburg.director.json`

```json
{
  "version": 1,
  "id": "proposta-placa",
  "seed": "placa-demo",
  "dedupKey": "avisodabanca:yilmaz-freiburg:schild-markt",
  "template": {
    "version": 1,
    "id": "q-placa-feira",
    "revision": 1,
    "seed": "placa-demo",
    "lang": "de",
    "title": "A placa da banca",
    "objective": {"text": "Recoloque a placa dos morangos na caixa certa.", "successFlag": "placa-no-lugar"},
    "homeRegionId": "de-freiburg",
    "era": "contemporary",
    "regionIds": ["de-freiburg"],
    "langs": ["de"],
    "difficulty": {"narrative": "simple", "mechanics": "simple"},
    "prerequisites": [],
    "roles": [{"id": "feirante", "npcId": "yilmaz-freiburg", "role": "apresenta o aviso"}],
    "resources": {
      "items": ["schild-markt"],
      "places": ["banca-frutas"],
      "assets": [],
      "dialogueRefs": [{"id": "dialogo-banca", "revision": 1}]
    },
    "sources": [
      {
        "id": "muenstermarkt",
        "kind": "fact",
        "title": "Münstermarkt",
        "url": "https://visit.freiburg.de/muenstermarkt",
        "checkedOn": "2026-12-04"
      },
      {"id": "placa-ficticia", "kind": "fiction", "title": "Aviso e desenho autorais da banca"}
    ],
    "start": "inicio",
    "finals": ["fim"],
    "steps": [
      {
        "id": "inicio",
        "regionId": "de-freiburg",
        "point": {"placeId": "banca-frutas", "anchorId": "balcao"},
        "checkpoint": true,
        "hintIds": ["ajuda-1", "ajuda-2", "ajuda-3", "ajuda-4", "ajuda-5", "ajuda-6"],
        "edges": [
          {
            "id": "ler-placa",
            "to": "fim",
            "verb": "ler",
            "requires": [{"kind": "present", "npcId": "yilmaz-freiburg"}],
            "challengeId": "q-placa-feira-ler-aviso",
            "outcome": "ok",
            "rewardId": "lembranca-feira",
            "consequenceIds": ["placa-pronta", "ligar-yilmaz", "lembrar-entrega", "reconhecer-banca"]
          },
          {
            "id": "caixa-errada",
            "to": "recuperar",
            "verb": "ler",
            "requires": [{"kind": "present", "npcId": "yilmaz-freiburg"}],
            "challengeId": "q-placa-feira-ler-aviso",
            "outcome": "fail"
          },
          {
            "id": "ver-desenho",
            "to": "fim",
            "verb": "examinar",
            "assisted": true,
            "rewardId": "lembranca-feira",
            "consequenceIds": ["placa-pronta", "anotar-desenho", "lembrar-entrega"]
          }
        ]
      },
      {
        "id": "recuperar",
        "regionId": "de-freiburg",
        "point": {"placeId": "banca-frutas", "anchorId": "painel"},
        "failureId": "caixa-errada",
        "hintIds": ["ajuda-1", "ajuda-2", "ajuda-3", "ajuda-4", "ajuda-5", "ajuda-6"],
        "edges": [
          {"id": "reler", "to": "inicio", "verb": "ler"},
          {
            "id": "seguir-desenho",
            "to": "fim",
            "verb": "examinar",
            "assisted": true,
            "rewardId": "lembranca-feira",
            "consequenceIds": ["placa-pronta", "anotar-desenho", "lembrar-entrega"]
          }
        ]
      },
      {
        "id": "fim",
        "regionId": "de-freiburg",
        "point": {"placeId": "banca-frutas", "anchorId": "painel"},
        "checkpoint": true,
        "hintIds": [],
        "edges": []
      }
    ],
    "challenges": [
      {
        "id": "q-placa-feira-ler-aviso",
        "lang": "de",
        "modality": "read",
        "lexicalTargets": ["Erdbeeren", "Kiste", "blau"],
        "grammarTargets": ["in + dativo para localização"],
        "unitId": "de.A1.onde",
        "evidence": {"rubricId": "caixa-azul", "accepts": "choice"}
      }
    ],
    "variants": [
      {
        "lang": "de",
        "levels": ["A0", "A1", "A2"],
        "steps": {
          "inicio": "Identifique a caixa e ponha a placa certa na banca.",
          "recuperar": "A placa está na caixa errada. Escolha outro caminho.",
          "fim": "A placa voltou ao lugar."
        },
        "edges": {
          "ler-placa": "Ler o aviso e escolher a caixa",
          "caixa-errada": "Verificar a placa na outra caixa",
          "ver-desenho": "Usar o desenho da banca",
          "reler": "Reler o aviso",
          "seguir-desenho": "Seguir o desenho passo a passo"
        },
        "hints": {
          "ajuda-1": {"level": 1, "text": "A placa deve ficar na caixa dos morangos."},
          "ajuda-2": {"level": 2, "text": "Procure a banca com o painel."},
          "ajuda-3": {"level": 3, "text": "Compare o aviso com as duas caixas."},
          "ajuda-4": {
            "level": 4,
            "text": "Kiste quer dizer caixa; blau quer dizer azul.",
            "revealsTarget": true
          },
          "ajuda-5": {"level": 5, "text": "Procure a cor depois de „in der“.", "revealsTarget": true},
          "ajuda-6": {
            "level": 6,
            "text": "Siga o desenho e ponha a placa na caixa azul.",
            "revealsTarget": true
          }
        },
        "challenges": {
          "q-placa-feira-ler-aviso": {
            "stimulus": "Die Erdbeeren sind in der blauen Kiste.",
            "task": "Em qual caixa fica a placa dos morangos?",
            "supports": [],
            "materials": ["placa-ficticia"]
          }
        }
      },
      {
        "lang": "de",
        "levels": ["B1", "B2", "B2.1", "B2.2", "C1", "C2"],
        "steps": {
          "inicio": "Identifique a caixa e ponha a placa certa na banca.",
          "recuperar": "A placa está na caixa errada. Escolha outro caminho.",
          "fim": "A placa voltou ao lugar."
        },
        "edges": {
          "ler-placa": "Ler o aviso e escolher a caixa",
          "caixa-errada": "Verificar a placa na outra caixa",
          "ver-desenho": "Usar o desenho da banca",
          "reler": "Reler o aviso",
          "seguir-desenho": "Seguir o desenho passo a passo"
        },
        "hints": {
          "ajuda-1": {"level": 1, "text": "Identifique a caixa que está em uso."},
          "ajuda-2": {"level": 2, "text": "O aviso está na banca."},
          "ajuda-3": {"level": 3, "text": "Compare as duas descrições."},
          "ajuda-4": {
            "level": 4,
            "text": "Leer quer dizer vazia; blau quer dizer azul.",
            "revealsTarget": true
          },
          "ajuda-5": {"level": 5, "text": "Procure qual caixa contém os morangos.", "revealsTarget": true},
          "ajuda-6": {
            "level": 6,
            "text": "Siga o desenho e ponha a placa na caixa azul.",
            "revealsTarget": true
          }
        },
        "challenges": {
          "q-placa-feira-ler-aviso": {
            "stimulus": "Die rote Kiste ist leer. Die Erdbeeren liegen in der blauen Kiste.",
            "task": "Qual caixa recebe a placa?",
            "supports": [],
            "materials": ["placa-ficticia"]
          }
        }
      }
    ],
    "alternatives": [
      {"id": "aviso", "edgeIds": ["ler-placa"], "fallback": false},
      {"id": "desenho", "edgeIds": ["ver-desenho", "seguir-desenho"], "fallback": true}
    ],
    "failures": [
      {
        "id": "caixa-errada",
        "stepId": "recuperar",
        "recoveryEdgeIds": ["reler", "seguir-desenho"]
      }
    ],
    "rewards": [{"id": "lembranca-feira", "ruleId": "dar-miniatura-feira"}],
    "consequences": [
      {"id": "placa-pronta", "kind": "flag", "flagId": "placa-no-lugar"},
      {"id": "anotar-desenho", "kind": "flag", "flagId": "usou-desenho"},
      {
        "id": "ligar-yilmaz",
        "kind": "relation",
        "npcId": "yilmaz-freiburg",
        "ruleId": "confirma-placa"
      },
      {
        "id": "lembrar-entrega",
        "kind": "memory",
        "npcId": "yilmaz-freiburg",
        "ruleId": "lembrar-placa"
      },
      {
        "id": "reconhecer-banca",
        "kind": "reputation",
        "groupId": "banca-yilmaz",
        "ruleId": "confia-banca"
      }
    ],
    "validity": {"onExpiry": "keep_active", "fallback": "local"},
    "idempotency": "once_per_entitlement"
  }
}
```

### `freiburg.save.json`

```json
{
  "clock": {"version": 1, "seed": "freiburg-demo", "ruleRevision": 1, "minute": 495, "paused": false},
  "relation": {
    "version": 1,
    "id": "vinculo-yilmaz",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "npcId": "yilmaz-freiburg",
    "counterpart": {"kind": "player"},
    "rapport": 1,
    "facts": ["fato-placa"]
  },
  "memoryFact": {
    "version": 1,
    "id": "fato-placa",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "npcId": "yilmaz-freiburg",
    "lang": "de",
    "minute": 495,
    "sourceEffectKey": "effect:save-demo:char-demo:run-placa-feira:lembrar-placa",
    "text": "Das Schild für die Erdbeeren ist wieder an seinem Platz.",
    "tags": ["feira", "placa"],
    "importance": 1
  },
  "turns": [
    {
      "version": 1,
      "id": "fala-yilmaz",
      "actionId": "acao-orientacao",
      "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
      "dialogue": {"id": "dialogo-banca", "revision": 1},
      "lang": "de",
      "speaker": "npc",
      "input": {"channel": "text", "text": "Guten Morgen! Die Erdbeeren sind in der blauen Kiste."}
    },
    {
      "version": 1,
      "id": "fala-jogador",
      "actionId": "acao-orientacao",
      "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
      "dialogue": {"id": "dialogo-banca", "revision": 1},
      "lang": "de",
      "speaker": "player",
      "replyTo": "fala-yilmaz",
      "input": {"channel": "voice", "transcript": "Wo sind die Erdbeeren?", "confirmed": true},
      "intentId": "perguntar-local"
    }
  ],
  "shift": {
    "version": 1,
    "id": "oficio-feira-480",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "job": {"id": "oficio-feira", "revision": 1},
    "window": {"from": 480, "until": 485},
    "tasksDone": ["organizar-caixas"],
    "status": "completed",
    "wageEntryId": "wage:save-demo:char-demo:oficio-feira-480"
  },
  "ledger": [
    {
      "version": 1,
      "id": "wage:save-demo:char-demo:oficio-feira-480",
      "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
      "commandId": "cmd-turno",
      "rev": 1,
      "minute": 485,
      "kind": "wage",
      "add": {"euro": 8},
      "remove": {},
      "cause": {"type": "shift", "shiftId": "oficio-feira-480"}
    },
    {
      "version": 1,
      "id": "buy:save-demo:char-demo:compra-morangos",
      "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
      "commandId": "cmd-compra",
      "rev": 2,
      "minute": 490,
      "kind": "purchase",
      "add": {"erdbeeren": 1},
      "remove": {"euro": 6},
      "cause": {
        "type": "price",
        "ref": {"id": "preco-morangos", "revision": 1},
        "purchaseId": "compra-morangos"
      }
    },
    {
      "version": 1,
      "id": "reward:save-demo:char-demo:q-placa-feira:lembranca-feira",
      "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
      "commandId": "cmd-placa",
      "rev": 3,
      "minute": 495,
      "kind": "quest_reward",
      "add": {"schild-markt": 1},
      "remove": {},
      "cause": {
        "type": "quest",
        "questId": "q-placa-feira",
        "instanceId": "run-placa-feira",
        "entitlementId": "lembranca-feira"
      }
    }
  ],
  "inventory": {
    "version": 1,
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "asOfRev": 3,
    "items": {"euro": 2, "erdbeeren": 1, "schild-markt": 1},
    "opIds": [
      "wage:save-demo:char-demo:oficio-feira-480",
      "buy:save-demo:char-demo:compra-morangos",
      "reward:save-demo:char-demo:q-placa-feira:lembranca-feira"
    ]
  },
  "stat": {
    "version": 1,
    "lang": "de",
    "id": "LEI",
    "source": "w08-sheet",
    "points": 0,
    "level": 1,
    "next": 40,
    "frac": 0
  },
  "reputation": {
    "version": 1,
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "groupId": "banca-yilmaz",
    "standing": "known",
    "sourceEffectKeys": ["effect:save-demo:char-demo:acao-placa:confia-banca"]
  },
  "instance": {
    "version": 1,
    "id": "run-placa-feira",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "template": {"id": "q-placa-feira", "revision": 1},
    "nodeId": "fim",
    "checkpointId": "fim",
    "status": "completed",
    "flags": ["placa-no-lugar"],
    "helpByNode": {},
    "acceptedAt": 490,
    "lastRev": 3
  }
}
```

### `freiburg.evidence.json`

```json
{
  "evidence": {
    "version": 1,
    "id": "e:rpg:save-demo:char-demo:de:q-placa-feira-ler-aviso:initial",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "actionId": "acao-placa",
    "instanceId": "run-placa-feira",
    "quest": {"id": "q-placa-feira", "revision": 1},
    "challengeId": "q-placa-feira-ler-aviso",
    "occasionId": "initial",
    "unitId": "de.A1.onde",
    "lang": "de",
    "t": 1796371200000,
    "band": "A1",
    "planned": "read",
    "modality": "read",
    "result": "ok",
    "mode": "independent",
    "attempts": 1,
    "help": {"max": 0, "revealsTarget": false, "supports": []},
    "rubricId": "caixa-azul"
  },
  "event": {
    "id": "e:rpg:save-demo:char-demo:de:q-placa-feira-ler-aviso:initial",
    "t": 1796371200000,
    "lang": "de",
    "kind": "roleplay_turn",
    "item": "de.A1.onde",
    "modality": "read",
    "result": "done",
    "hints": 0,
    "cefr": "A1",
    "src": "rpg",
    "v": 1,
    "meta": {
      "evidenceVersion": 1,
      "action": "acao-placa",
      "challenge": "q-placa-feira-ler-aviso",
      "occasion": "initial",
      "tipo": "independente",
      "outcome": "ok",
      "tentativas": 1,
      "unidades": "de.A1.onde",
      "band": "A1",
      "planned": "read",
      "help": 0,
      "targetHelp": false,
      "supports": "",
      "rubric": "caixa-azul",
      "quest": "q-placa-feira",
      "questRevision": 1
    }
  },
  "commit": {
    "version": 1,
    "id": "cmd-placa",
    "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
    "prevRev": 2,
    "rev": 3,
    "minute": 495,
    "effects": [
      {
        "key": "step:save-demo:char-demo:run-placa-feira:cmd-placa",
        "payload": {
          "kind": "quest.transitioned",
          "instance": {
            "version": 1,
            "id": "run-placa-feira",
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "template": {"id": "q-placa-feira", "revision": 1},
            "nodeId": "fim",
            "checkpointId": "fim",
            "status": "completed",
            "flags": ["placa-no-lugar"],
            "helpByNode": {},
            "acceptedAt": 490,
            "lastRev": 3
          },
          "edgeId": "ler-placa"
        }
      },
      {
        "key": "reward:save-demo:char-demo:q-placa-feira:lembranca-feira",
        "payload": {
          "kind": "quest.rewarded",
          "questId": "q-placa-feira",
          "entitlementId": "lembranca-feira",
          "entry": {
            "version": 1,
            "id": "reward:save-demo:char-demo:q-placa-feira:lembranca-feira",
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "commandId": "cmd-placa",
            "rev": 3,
            "minute": 495,
            "kind": "quest_reward",
            "add": {"schild-markt": 1},
            "remove": {},
            "cause": {
              "type": "quest",
              "questId": "q-placa-feira",
              "instanceId": "run-placa-feira",
              "entitlementId": "lembranca-feira"
            }
          }
        }
      },
      {
        "key": "effect:save-demo:char-demo:acao-placa:confirma-placa",
        "payload": {
          "kind": "npc.relation",
          "relation": {
            "version": 1,
            "id": "vinculo-yilmaz",
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "npcId": "yilmaz-freiburg",
            "counterpart": {"kind": "player"},
            "rapport": 1,
            "facts": ["fato-placa"]
          }
        }
      },
      {
        "key": "effect:save-demo:char-demo:run-placa-feira:lembrar-placa",
        "payload": {
          "kind": "npc.memory",
          "fact": {
            "version": 1,
            "id": "fato-placa",
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "npcId": "yilmaz-freiburg",
            "lang": "de",
            "minute": 495,
            "sourceEffectKey": "effect:save-demo:char-demo:run-placa-feira:lembrar-placa",
            "text": "Das Schild für die Erdbeeren ist wieder an seinem Platz.",
            "tags": ["feira", "placa"],
            "importance": 1
          }
        }
      },
      {
        "key": "effect:save-demo:char-demo:acao-placa:confia-banca",
        "payload": {
          "kind": "progress.reputation",
          "reputation": {
            "version": 1,
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "groupId": "banca-yilmaz",
            "standing": "known",
            "sourceEffectKeys": ["effect:save-demo:char-demo:acao-placa:confia-banca"]
          }
        }
      },
      {
        "key": "e:rpg:save-demo:char-demo:de:q-placa-feira-ler-aviso:initial",
        "payload": {
          "kind": "learning.ready",
          "evidence": {
            "version": 1,
            "id": "e:rpg:save-demo:char-demo:de:q-placa-feira-ler-aviso:initial",
            "actor": {"saveId": "save-demo", "playerId": "player-demo", "characterId": "char-demo"},
            "actionId": "acao-placa",
            "instanceId": "run-placa-feira",
            "quest": {"id": "q-placa-feira", "revision": 1},
            "challengeId": "q-placa-feira-ler-aviso",
            "occasionId": "initial",
            "unitId": "de.A1.onde",
            "lang": "de",
            "t": 1796371200000,
            "band": "A1",
            "planned": "read",
            "modality": "read",
            "result": "ok",
            "mode": "independent",
            "attempts": 1,
            "help": {"max": 0, "revealsTarget": false, "supports": []},
            "rubricId": "caixa-azul"
          }
        }
      }
    ]
  }
}
```

### `legacy.campaign-and-adventure.json`

```json
{
  "l-de/game/trophies": {"trilha-ler": 1796371199000},
  "l-de": {"level": "A1"},
  "l-de/events/2026-12~legado~0": {
    "v": 1,
    "lang": "de",
    "dev": "legado",
    "month": "2026-12",
    "part": 0,
    "events": [
      {
        "id": "e-legado-de",
        "t": 1796371199000,
        "lang": "de",
        "kind": "roleplay_turn",
        "item": "piloto-mapa/banca",
        "modality": "listen",
        "result": "done",
        "hints": 0,
        "cefr": "A1",
        "src": "rpg",
        "v": 1,
        "meta": {
          "rpg": "piloto-mapa",
          "tipo": "independente",
          "tentativas": 1,
          "unidades": "de.A1.instrucoes"
        }
      }
    ]
  },
  "rpg/inv": {"items": {"euro": 8}, "ops": ["quest:piloto-mapa@1:trabalho-banca"]},
  "rpg/quest-piloto-mapa": {
    "quest": "piloto-mapa",
    "version": 1,
    "no": "pedido",
    "flags": [],
    "checkpoint": "pedido",
    "ajuda": {},
    "evidencias": [
      {
        "edge": "banca",
        "lingua": "de",
        "modalidade": "ouvir",
        "alvo": "seguir as instruções na banca",
        "tipo": "independente"
      }
    ],
    "terminada": false
  }
}
```

### `freiburg.recovery.json`

```json
{
  "cases": [
    {
      "id": "caixa-errada",
      "start": "inicio",
      "absentNpcs": [],
      "euro": 0,
      "voice": false,
      "edgeIds": ["caixa-errada", "seguir-desenho"],
      "expected": {
        "nodeId": "fim",
        "flags": ["placa-no-lugar", "usou-desenho"],
        "rewardCount": 1,
        "outcomes": ["fail"],
        "independentCredits": 0
      }
    },
    {
      "id": "sem-npc-sem-voz",
      "start": "inicio",
      "absentNpcs": ["yilmaz-freiburg"],
      "euro": 0,
      "voice": false,
      "edgeIds": ["ver-desenho"],
      "expected": {
        "nodeId": "fim",
        "flags": ["placa-no-lugar", "usou-desenho"],
        "rewardCount": 1,
        "outcomes": [],
        "independentCredits": 0
      }
    },
    {
      "id": "reenvio-e-dia-seguinte",
      "replay": ["cmd-placa", "cmd-placa"],
      "reopening": ["text", "voice"],
      "expected": {
        "ledgerIds": [
          "wage:save-demo:char-demo:oficio-feira-480",
          "buy:save-demo:char-demo:compra-morangos",
          "reward:save-demo:char-demo:q-placa-feira:lembranca-feira"
        ],
        "evidenceIds": ["e:rpg:save-demo:char-demo:de:q-placa-feira-ler-aviso:initial"],
        "independentCredits": 1,
        "xpDelta": 0
      }
    },
    {
      "id": "dois-debitos",
      "startEuro": 8,
      "purchaseIds": ["compra-a", "compra-b"],
      "priceId": "preco-morangos",
      "expected": {"confirmed": 1, "rejected": 1, "finalEuro": 2}
    },
    {
      "id": "ausencia-real",
      "clock": {
        "version": 1,
        "seed": "freiburg-demo",
        "ruleRevision": 1,
        "minute": 495,
        "paused": false
      },
      "reopenWithNoActiveElapsed": true,
      "expected": {
        "minute": 495,
        "phase": "active",
        "point": {"placeId": "banca-frutas", "anchorId": "balcao"}
      }
    },
    {
      "id": "apos-fechamento",
      "minute": 780,
      "expected": {
        "phase": "closed",
        "fallback": {"placeId": "banca-frutas", "anchorId": "painel"},
        "route": "ver-desenho"
      }
    },
    {
      "id": "migra-legado",
      "source": "legacy.campaign-and-adventure.json",
      "expected": {
        "euro": 8,
        "nodeId": "pedido",
        "checkpointId": "pedido",
        "newEvents": 0,
        "grantedOnReplay": 0
      }
    }
  ]
}
```

### O que o conjunto permite verificar

A montante, a banca oferece orientação por voz ou texto. A ação de referência da evidência é a escolha da caixa a partir do aviso **lido**, distinta da pergunta oral `acao-orientacao` no mock de turno. O diálogo de demonstração não roda antes da tentativa independente do fixture, pois anteciparia o alvo. Se o jogador obtiver a localização por esse diálogo ou outra pista, a tentativa de leitura usa a marca assistida, sem crédito independente. Uma caixa errada abre `recuperar`, de onde é possível reler ou seguir o desenho. A rota do desenho funciona sem o NPC, saldo ou áudio, registra `usou-desenho` e entrega a mesma miniatura da feira; a rota do aviso com a feirante registra reconhecimento e relação. A ação avaliada e o efeito social têm chaves e donos distintos.

No caminho registrado, o personagem termina o turno, recebe 8 unidades de `euro`, compra morangos por 6 e completa a tarefa. A redução dos três lançamentos dá 2 euros, 1 porção de morangos e 1 miniatura. A miniatura é uma recompensa da ação de recolocar a placa. Nenhum débito ou crédito consulta `LearningEvidence`. O salário vem de `organizar-caixas` e a compra vem de `compra-morangos`; ambos ocorrem antes da única tentativa avaliada. O W01 aceita essa tentativa como `roleplay_turn/done` e `xpFor` devolve zero. Repetir a entrega, a recompensa e a tentativa, inclusive via texto e voz ou após mudar o dia, conserva os lançamentos e um único evento com o mesmo timestamp. A aritmética acima é a dos dados ficcionais da fixture.

Estimativa de tamanho em bytes UTF-8 de JSON compacto. A auditoria de 04/12/2026 mediu 3.657 bytes para o save de exemplo, 2.907 bytes para o recibo de conclusão e 537 bytes para o evento W01. O método é `Buffer.byteLength(JSON.stringify(fixture), 'utf8')`. Para estimar uma sessão, some abertura, recibos e eventos. Se todos os recibos tiverem o peso do exemplo de conclusão, use 2.907 bytes por recibo, mais os cabeçalhos dos lotes e as projeções. São medidas do exemplo, sem modelos, mídia ou índices de persistência. Volume de playtest, velocidade de replay e FPS **a medir** em C3 com contagem de comandos aceitos, `jsonBytes`, tempo de recarga/replay em aparelho real e export antes/depois da sessão. Auditoria da #214 (no histórico de mission/168, commit 7e2cbb9).

## 7. C1 e dependências entre frentes

Os contratos publicados após revisão dão a cada frente um parser e uma porta substituível. Em C1, cada frente roda sua lógica pura com relógio fixo, catálogo de fixture e repositório transacional em memória. Enumere ao menos o caso válido, versão desconhecida, referência inexistente e reenvio; nenhum stub escreve diretamente partes de outro domínio. A demo isolada pode ser um teste. C2 usa os adaptadores reais do fluxo praça → NPC → diálogo → evidência → recompensa → compra/desbloqueio → persistência em reload. C3 mede e faz playtest. C4 repete a carga do pacote em outra região, com perfil próprio e volta garantida.

| Frente | Verificação de contrato obrigatória para C1 | Colaborador substituído |
|---|---|---|
| Cidade e pacote | As refs e âncoras existem, licença/hash no ativo real, navegação e ferramental de inspeção funcionam com fallback se kit ou portal ausente. Provar carga sem mudar o motor; a segunda cidade jogável é C4. | Pontos da planta em memória, atlas sem portal e visualização textual; nenhum asset 3D na fixture. |
| NPC e estabelecimentos | Com seed e minuto iguais, preservar nome, voz, agenda e relação após reload. Transição de janela e NPC ausente levando ao painel. Ação de loja falha fora de horário, interior indisponível usa fallback. Memória deduplica e respeita teto sem eliminar fato indispensável. | Relógio fixo, catálogo, estado de compromisso/ocorrência e compra injetados. |
| Voz e diálogo | Um push-to-talk interrompido ou ASR/LLM indisponível termina em texto. Texto, repetição da transcrição e duas abas mantêm identidade. Turno tardio ou intenção desconhecida têm zero efeitos. A escolha de frase pronta jamais avalia fala. | Cache hit/miss, ASR fake, corretor puro, presença de NPC e porta da loja que captura intenções. |
| Economia e jobs | Compra válida, preço stale, dois débitos com saldo para um, reentrega de salário, rollback atômico na falta de saldo/insumo e recuperação de item protegido. Comparar projeção reduzida com os três lançamentos. Uma vaga concluída outra vez retorna o mesmo recibo. | Catálogo, relógio, gate de vaga e repositório com revisão; simulador de crash antes/depois do commit. |
| Progressão | A skill abre uma ação testada. A relação e reputação têm efeito no acesso, e o teste varia moeda e reputação com os mesmos eventos/perfil e compara `sheet` e CEFR. Ganho de ofício e Base Lv de estudo têm entradas próprias. | `sheet` e perfil fixados pelo W08/W13; transição de mundo falsa sem propriedades pedagógicas. |
| Quests e diretor | Candidato válido e inválido (refs, tamanho/schema, idioma, campos de efeito livre); idênticas regras em faixas distintas. Todos os finais atingíveis; simular ausência + saldo zero + voz offline, resposta errada, checkpoint, abandono, update e recompensa convergente. O piloto local se soma às outras quests distintas do RPG-08 no C2. | Grafo, idioma e perfil fake, presença errática, inventário de fixture; corretor injetado. |
| Pedagogia | Aceitar o W01 existente, modalidade realmente executada no fallback, `assisted` com auxílio real e zero evidência no atalho sem atividade. Repetir o mesmo recibo depois de virar o dia e em outro lote; ver um único evento e zero XP. Comparar W08/W09 antes e depois da migração. Um relatório de recuperação posterior usa outra ocasião válida. | EventStore em memória com falha/reenvio, portas de avaliação do W05/W11 sem emitir log direto, perfis distintos de de/fr e pelo menos uma escrita não latina para caminhos e UTF-8. |
| Calendário e conteúdo | Início incl. e fim excl. da janela, pausa e ausência real, uma ocorrência aceita/repetida, overlay indisponível com rota de fallback e revisão de fontes/termos do fixture. | Clock fake, NPC e estabelecimentos em memória; notificações recebem prospecto de opt-in em vez de enviar. |
| Integração e W19 | Origem sem save e save legado, erro de leitura, revisão nova, migração duas vezes, restauração e rollback. Dois clientes recebem os mesmos recibos com ordem/rede diferentes. Ack perdido, versões em conflito e importação paginada após semeadura. Nenhum mutador nativo monta o motor ou grava W01 diretamente. | `memStore` de sync como base para uma simulação serial de commits e EventStore injetável. |

## 8. Posse e entrada depois da aprovação

A tabela estende a proposta de fronteiras do C0. Cada frente possui seu módulo/fixtures próprios. As interfaces compartilhadas entram por um PR de Integração após revisão do dono. A D-43 vale quando o futuro PR toca `src/contracts/**`, `src/lib/events.ts`, `src/lib/fsrs.ts`, `src/lib/schedule/**` ou `src/lib/agentInbox.ts`: check verde, revisão do Codex e achados corrigidos ou respondidos, com revisão independente de contingência conforme a decisão. As demais superfícies compartilhadas exigem coordenação com seus donos. Mudança de semântica requer a decisão e a revisão previstas na D-32. [ROADMAP](../../../ROADMAP.md) · [D-32 e D-43](../../../DECISIONS.md)

| Contrato | Frente dona | Frentes consumidoras | Arquivos comuns para Integração |
|---|---|---|---|
| Region, Place | Cidade (02) | NPC, Estabelecimentos, Quest, Calendário | `src/lib/world/worlds.ts`, `src/views/World3D.tsx`, `world3d/{engine,build}.ts` com W21/#122/#141 |
| Establishment, Price | Estabelecimentos (04), com revisão de Economia para preço | Cidade, Job, Quest, HUD | `src/views/world3d/hud/Interior.tsx`, `src/lib/rpg/items.ts` |
| Npc, Schedule, Relation, MemoryFact | NPC (03) | Voz, Quest, Calendário, Progressão | `src/lib/scenario/{types,memory}.ts`, `src/lib/voices.ts`, W21/W23 |
| Dialogue, Turn | Voz (05); falas autoradas por Conteúdo (13) | NPC, Quest, Pedagogia, Estabelecimentos | `src/lib/claude.ts`, `src/lib/speech/**`, `server/{tts,static}.mjs`, W06 |
| LedgerEntry, Inventory | Economia (06) | Estabelecimentos, Job, Quest, Viagens, HUD | `src/lib/rpg/{items,collections,save}.ts`, `src/lib/store.ts`, `src/lib/sync.ts`, `server/syncMerge.mjs` |
| Job, Shift, Skill, Stat, Reputation | Progressão (07), agenda e tarefa por Estabelecimentos | Quest, NPC, Calendário, Diretor, HUD | `src/lib/game/{levels,economy}.ts` (leitura), `src/views/CampaignRpg.tsx`, `src/state.tsx`, `world3d/hud/*` |
| QuestTemplate, QuestInstance | Quests (08), com Diretor (10) no schema de saída | Cidade, NPC, Pedagogia, Economia, Conteúdo | `src/lib/rpg/{quest,validate,pilot,save}.ts`, `src/views/rpg/Adventure.tsx`, W06/W23 |
| DirectorQuest | Diretor (10/21) | Conteúdo, Quests, Pedagogia | `src/lib/prompts.ts`, `src/lib/agentInbox.ts` (D-43, se precisar de inbox nova), `src/lib/director.ts` (entrada em leitura) |
| WorldEvent, WorldClock | Calendário (11) | Cidade, NPC, Estabelecimentos, Quests, Conteúdo | `src/lib/rpg/save.ts`, W21/W23 e avisos da PWA |
| LearningEvidence e projeção | Pedagogia (09) | Quests, Voz, Diretor, W01/W08/W09/W13 | `src/lib/events.ts` (D-43 se houver mudança), W08/W09 (leitura), `src/state.tsx` via adaptador de perfil |
| RegionPack | Cidade/Replicação (15), com Conteúdo (13) | NPC, mapas, voz, quests, calendário, carregador | `src/lib/world/**`, `server/static.mjs`, pipeline de assets com #122 |
| WorldCommit e versões compartilhadas | Integração W24, com W19 no transporte | Todas as frentes | `src/contracts/index.ts` e `src/contracts/rpg/**` (D-43), `src/lib/rpg/save.ts`, `src/lib/store.ts`, `src/lib/sync.ts`, `server/sync{,Merge}.mjs`, `src/state.tsx` |

Ordem proposta. Flags fechadas por padrão e ativadas em cenários de teste. Cada PR traz cenário de rollback e o check do repo.

1. **Contratos e parsers.** Validar fixtures completas e erros de versão/referência. Reexport aditivo no ponto canônico de D-32, sem ativar tela ou gravar. Fixar adaptação `version/revision` ao núcleo da #201, incluindo a coordenação dos contratos complementares da #176/#213.
2. **Save local e chaves de efeito.** Introduzir transação/recibo, migração e rollback da Aventura atual, com `rpgW24Save`. Rodar jobs, inventário e replay em memória e depois no adaptador durável de um save local. Concluir revisão do adendo da D-91 sobre a projeção W01 antes de ativar o emissor.
3. **Frentes C1 em PRs independentes.** Cidade/NPC/locais com calendário, economia/jobs, quests, progressão, conteúdo e ponte pedagógica usam fixtures comuns e portas próprias. `rpgW24Text` habilita a cena local para C2, em modo 2D/sem rede. A ponte usa eventos/XP legados como verificação de compatibilidade. `rpgW24Voice` opcional depois do fluxo textual e das verificações de conta/falha.
4. **Sync canônico em integração W19.** `rpgW24Sync` habilita após testes de dois clientes e migração de origem. Transportes atuais continuam servindo a Campanha. A versão local de C2 não depende dessa flag.
5. **Gancho 3D e validação.** Integrar HUD e mundo por PR coordenado com #122/#141; manter a referência da frente no ROADMAP com #137. Testar C2/C3 e revisar antes da publicação. O primeiro teste de portabilidade C4 importa outro pacote e mantém mesmo personagem, perfil por idioma e retorno. A expansão dos 25 idiomas depende do resultado de C4.

Jobs de carreira e patrimônio (RPG-12) são retomados por Progressão quando o turno e a consequência persistente passarem em C2. Diretor online e festival completo (RPG-10/11) são retomados por Diretor/Calendário após validadores e fallback da praça, com autorização e orçamento de API verificados para a geração. Replicação de cidades e importação opcional de OSM/uploader (RPG-15) ficam com Cidade após o piloto e teste de portabilidade, por custo de produção/peso e condições de atribuição. O festejo inspirado em Oktoberfest fica em curadoria de Conteúdo junto das referências locais, com retomada após testar feira e overlay em C2. RPG-13/14 conservam curadoria e avaliação C3. Expansões dos adendos seguem as rodadas próprias; a cadeia piloto complementar (no histórico de mission/168, commit 7e2cbb9) e os perfis pesquisados da #175 alimentam o teste de viagem. `ROADMAP.md` e backlog oficial são mantidos pela integração da missão.

**Handoff.** O próximo passo de r2t4 é rastrear RPG-01 a RPG-15 usando tipos, donos, C1 e flags acima. O próximo passo de r8t1/r8t2 é revalidar as mudanças contra a revisão de integração do núcleo e executar a cadeia inteira com os cenários de falha, usando a fixture da praça como ensaio unitário. Os riscos de concorrência, sessão de voz, auxílio indevido, perda de referência e relógio divergente têm casos explícitos no C1. Os pontos que dependem de validação posterior são rodar em aparelho real, comprovar migração concorrente com a porta W19 e revisar texto alemão com falante competente.
