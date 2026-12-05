# W24 · Quests multirrota, vínculos, desafios e arcos

> Referência; a fonte da verdade é src/lib/rpg. Este documento é uma proposta de 12/2026, não foi implementado como está e, onde divergir do código, vale o código.

**Proposta para curadoria do Caio · #213 · r5r5t3 da #168.** RPG-22 é P0. RPG-23 a RPG-25 são P1. Identificadores, falas, preços e tempos dos exemplos são dados de teste. A implementação espera a revisão de design.

## Base e encaixe

O desenho segue as seções “Candidatos de mecânicas reutilizáveis” e “Vínculos, histórias pessoais e quests com múltiplas soluções” do backlog. A r4t1 fixa a numeração: RPG-16 inventário, itens e loot não-combate, RPG-17 coleções e fabricação, RPG-18 motor de missões resiliente, RPG-19 aventura entre idiomas, RPG-20 curadoria de enigmas, coleções e comércio e RPG-21 diretor e verificação transversal. [Backlog em origin/main](https://github.com/caiooliveirac/idiomas/blob/b471adf/docs/rpg-visao-backlog.md) · [Contratos e tabela canônica da #176](https://github.com/caiooliveirac/idiomas/blob/53ece70/docs/specs/W24/contratos-exploracao-complemento.md)

A #176 está disponível na ref local da issue. As entregas de contratos de r2t3 e r3r3t3 ainda não estão nas refs consultadas. Para esses encaixes, valem as referências da própria #176 ao núcleo da #201. O parecer registra a fronteira que precisa ser conferida na integração. Decisão da parte (no histórico de mission/168, commit 7e2cbb9).

| Contrato anterior | Encaixe da proposta |
|---|---|
| `Item`, `Inventory`, `Recipe`, `Collection` | IDs de catálogo. Item debitado ou obtido passa pelo mesmo razão de inventário. Rota de fabricação referencia `Recipe` e sua versão. Montagem continua passando por `montar` de `Collection`. |
| `QuestGraph`, `Hint`, `Travel` | O grafo conserva seus nós e passagens. A extensão referencia seus IDs. As pistas usam a escada da #176. Viajar continua ação do grafo, com o retorno garantido do RPG-19. |
| `LearningEvidenceV1`, `LanguageProfileV1` | `ActionEvidence` usa o registro da #176 quando houve tentativa avaliada. Perfil resolvido separadamente para cada idioma e habilidade da interação. |
| `DirectorQuestV1` | Envelope, seed, fonte, curadoria, entidades e variantes continuam sendo do diretor. Uma versão aditiva pode apontar para o catálogo de `Challenge` e servir a extensão do grafo. Leitor antigo recebe conteúdo compatível com a versão que entende. |

`v` versiona o formato, `version` revisa o conteúdo de um mesmo ID e `rev` controla a revisão de uma instância gravada. Referências de conteúdo fixam ID e versão. Uma sessão retoma a revisão em que começou. Se ela estiver indisponível, migração pura e testada ou modo leitura com diagnóstico. Versão desconhecida fica preservada. O `v: 1` de cada adição pertence só àquele contrato.

## 1. QuestRoute dentro do QuestGraph · RPG-22 P0

A rota descreve o caminho que o diário apresenta ao jogador. Uma rota pode começar em um nó intermediário se o jogador já tiver feito o que ela exige. Toda transição continua sendo uma passagem do grafo. No envelope da #176, `multirrota` fica em `DirectorQuest.graph`; o mesmo dado acompanha o grafo materializado, resolvendo as mesmas referências.

```ts
type Ref = { id: string; version: number }
type Id = string

type Gate =
  | { kind: 'access'; id: Id }
  | { kind: 'fact'; id: Id }
  | { kind: 'commitment'; bondId: Id; requestId: Id; state: 'accepted' }

type RouteCost =
  | { kind: 'coin'; currency: Id; amount: number }
  | { kind: 'item'; item: Id; amount: number }
  | { kind: 'gameTime'; ticks: number }
  | { kind: 'commitment'; bondId: Id; requestId: Id }

type RouteEffect =
  | { kind: 'accessGranted'; id: Id }
  | { kind: 'memory'; bondId: Id; factId: Id }

type RouteFallback = {
  from: Id                         // nó encontrado no momento da falha
  on: ('saldo' | 'item' | 'npc' | 'tempo' | 'recusa' | 'idioma' | 'capacidade')[]
  via: Id[]                        // passagens contíguas, na ordem; termina na convergência
}

interface QuestRoute {
  id: Id
  kind: 'comprar' | 'trocar' | 'favor' | 'investigar' | 'fabricar'
  summary: string
  edges: Id[]
  hints: { node: Id; levels: HelpLevel[] }[]
  fallback: RouteFallback[]
}

interface QuestRoutesV1 {
  v: 1
  objective: { text: string; final: { node: Id; facts: Id[] } }
  restrictions: Gate[]             // condições para iniciar a quest
  routes: QuestRoute[]
  byEdge: Record<Id, {
    guards?: Gate[]                // em adição a Edge.flags, requer e npc
    costs?: Exclude<RouteCost, { kind: 'coin' | 'item' }>[]
    effects?: RouteEffect[]        // adição a: dar, marca, montar, viagem
    recipe?: Ref                   // usa a transação de Recipe; exclui tomar/dar equivalentes
    challengeVersion?: number      // fixa a versão do ID em DirectorEdge.challenge
  }>
  convergence: { node: Id; completionKey: Id }
  combinations: { from: Id; to: Id; at: Id; via: Id[] }[] // rotas e sequência autorizada
}

type QuestGraphMultirrota = DirectorQuestV1['graph'] & { multirrota: QuestRoutesV1 }
```

O custo exibido de moeda e item é derivado de `Edge.tomar` e dos consumíveis da receita. O euro é item do inventário pela D-91. A mesma operação debita e entrega, sem carteira paralela. A moeda só vem de ações no mundo. [D-91 na main](https://github.com/caiooliveirac/idiomas/blob/b471adf/DECISIONS.md#d-91--moeda-e-loja-no-rpg-do-mundo-separadas-da-maestria-2026-12-04-rpg-061622-revê-parte-da-d-84)

- **Q-1. Objetivo verificável.** Chegar à convergência libera a resolução. A quest termina no nó final declarado, com todos os fatos de conclusão verificados. O teste revê também o efeito visível, como o quadro instalado. O texto da história e a pontuação de língua não entram no predicado.
- **Q-2. Escolha com consequência.** O diário mostra restrições, custo total conhecido (moeda, tempo, item e combinado) e consequência previsível antes de confirmar. Para o piloto, cada par de rotas deve diferir em pelo menos dois campos persistentes observáveis após o objetivo comum, por exemplo saldo e procedência ou tempo e acesso. Botões com outro texto e o mesmo resultado não cumprem o critério. Custo relacional é cumprir ou usar um combinado aceito de forma explícita. Recusar não debita afeto.
- **Q-3. Combinação.** Troca de rota só no nó indicado e pelas passagens autorizadas. Fatos, custos e consequências de ações anteriores confirmadas acompanham o jogador. Prévia e transição rejeitada não cobram. Voltar ao checkpoint ou abandonar não apaga fatos ou compras confirmados. O próximo caminho pode usar fatos já aprendidos.
- **Q-4. Transação e recompensa.** O mesmo comando confirma precondições, custos, efeitos, checkpoint, recibo e evento. Falha cancela a transição inteira. A aquisição comum compartilha `Edge.op` e guarda a procedência do caminho efetivo. A conclusão tem a sua própria `completionKey` por instância lógica, gravada junto do efeito e do fato final. Restaurar, abandonar ou migrar versão preserva a identidade da instância e suas chaves. Uma instância nova só pode repetir recompensas se o conteúdo declarar repetição. Se a aquisição já consta no razão, subir até a convergência reusa o item ou sua recuperação por exemplar. O adaptador não aplica novos custos, procedência, efeitos ou crédito da aquisição ao reencontrar uma chave já consumida. Replay de um recibo devolve o resultado anterior.
- **Q-5. Recuperação.** Cada rota declara alternativas a partir de seus pontos de falha. Um fallback pode usar outra rota do mesmo grafo, com confirmação. Uma passagem avaliável tem alternativa assistida para o mesmo nó, com o mesmo item e chave de entrega (V-08). Pelo menos um caminho até o final tem de sobreviver à combinação saldo zero, perda de item dispensável, NPC principal ausente e voz, mídia ou IA desligadas. Itens críticos seguem proteção e recuperação de `Inventory` por exemplar, inclusive após a convergência. Retomar, restaurar e tentar de novo são operações de sessão. O avanço entre início e convergência pode ser validado como DAG no piloto.
- **Q-6. Pistas.** As rotas referenciam os níveis dos nós, no molde de `Hint`. O diário preserva a informação necessária à decisão. Marque o desafio e alvo atingidos pela pista no momento em que ela aparece, inclusive se foi vista no nó anterior. Lembrar onde fica o diário ou oferecer uma saída é possível a qualquer hora. Pista que resolve parte da tarefa só após tentativa. Exemplo que entrega a resposta ou solução guiada após duas tentativas ou pedido explícito (D-35).

No [fixture do quadro](fixtures/quest-multirrota.exemplo.json), pagar libera a peça e baixa saldo. Trocar entrega um pino sobressalente e abre uma conversa sobre reaproveitamento. Ajudar a arrumar a barraca gasta tempo de jogo e cumpre o combinado aceito. Investigar revela a reserva sob o banco, com ou sem a leitura avaliada. Examinar a bancada permite usar uma troca já combinada sem esperar o atendimento, conservando a pista e poupando tempo de jogo. Todos chegam a `com-presilha` antes de instalar a peça. Fabricação é o mesmo ponto de encaixe: uma passagem invoca `Recipe` para obter a peça pela oficina e o razão guarda a procedência.

## 2. ActionEvidence · RPG-22 e RPG-24

O qualificador descreve o que aconteceu naquela ação. A forma avaliada abaixo é uma visão composta em memória. O log W01 continua sendo a fonte de evidência. Usamos os campos da #176 e mantemos a política de zero XP da D-91 na proposta inicial. No estado do mundo ficam o recibo, a referência da tentativa e, se necessário, a fila transitória de publicação. A fila sai quando o evento do idioma é confirmado.

```ts
type ActionEvidence =
  | {
      v: 1
      actionId: Id                 // identidade da ação, gerada antes do envio
      qualification: 'independente' | 'assistida'
      learning: LearningEvidenceV1 // inclui lang, band, modality real e modalityPlanned
    }
  | {
      v: 1
      actionId: Id
      qualification: 'não produzida'
      reason: 'mecanica' | 'desvio' | 'solucao_entregue' | 'sem_tentativa'
      modality: null
      planned: Pick<LearningEvidenceV1, 'lang' | 'band' | 'modalityPlanned'> | null
    }
```

| Ação confirmada | Qualificador | Registro e efeito |
|---|---|---|
| Compra direta, gesto, instalação ou escolha com a resposta já entregue | Não produzida | Recibo no mundo, zero `LearningEvent` avaliado. Se havia desafio previsto, mantém apenas o contexto planejado no resultado da ação. |
| Leu, escutou, falou ou escreveu e respondeu após apoio pedagógico, mesmo por uma rota assistida | Assistida | `LearningEvidence.mode = 'assisted'`, `mastery: false`. Projeta `result: 'done'`, `hints ≥ 1` e desfecho em `meta.outcome`. Pode motivar prática futura. |
| Respondeu a tarefa validada sem ajuda que altere a medição | Independente | `LearningEvidence.mode = 'independent'`. `mastery` é elegível apenas com `result: 'ok'`. Guarda o resultado real em `meta.outcome` e projeta `done` enquanto valer a D-91. |
| A voz falhou e a pessoa escreveu uma resposta de diálogo na variante local | Depende da ajuda realmente recebida | `modality: 'write'`, `modalityPlanned: 'speak'`. Nunca pontua produção oral. |

- **AE-1. Atribuição.** Derivar o ID de evidência de `attempt` com escopo estável do jogador e da ação. Uma tentativa produz no máximo um registro. Reenviar, recarregar ou passar pela convergência não produz outro. `lang` vem da interação, `band` da variante servida e a modalidade da habilidade demonstrada. Emite em `l-<lang>/events/…` com `validateEvent(event, lang)`.
- **AE-2. Ajuda.** Independente exige `max ≤ 3`, `touchedTarget: false`, `supports: []` e `assistedEdge: false` conforme LE-2. Exibição de glosa, legenda, instrução em português de apoio, modelo, opções de frase ou solução é computada conforme o perfil e o conteúdo. Alternativas de resposta que compõem um corretor de escolha são parte do enunciado, desde que não forneçam a forma ou o sentido do alvo. Um gabarito já visto impede reivindicar independência no mesmo estímulo mesmo com novo ID. Oferecer outra situação em revisão posterior.
- **AE-3. Crédito.** Compra e solução entregue têm zero evidência avaliada e XP. Para uma ação assistida avaliada, `mastery` é falso e `result: 'done'`, pois `ok` com `hints` ainda paga XP. Na política atual do piloto, a tentativa independente também fica sem XP. A D-91 cita `encounter`, e a Aventura na `main` grava `roleplay_turn` com `done`. Esse é o formato adotado na proposta, com `meta.mode` e `meta.outcome`. Regularizar o tipo na D-91 antes da integração. `encounter` fica para exposição verdadeira, pois `fromEvents` já extrai evidência fraca de seus lemas. A projeção avaliativa da #176 fica condicionada à revisão da D-91. Nela, rotas que avaliam o mesmo alvo no mesmo idioma compartilham `unit` e materializam o mesmo `kind` de crédito. O W08 deduplica por dia, `kind` e `item`, com `item = unit`. O adaptador omite `w06`, `score`, `comprehension` e `asr` para impedir atalhos de pontuação. [Aventura na main](https://github.com/caiooliveirac/idiomas/blob/b471adf/src/views/rpg/Adventure.tsx)
Na projeção sem nota, os campos escalares de `meta` preservam tentativa, nó, alvo, modalidade planejada, degrau de ajuda, apoios, revelação do alvo, passagem assistida e desfecho real. O evento carrega ID, data, idioma, faixa e unidade. Reconstituir `LearningEvidenceV1` pelo evento e a referência ao conteúdo da versão em que ocorreu, sem outro log de aprendizagem.

- **AE-4. Correção.** A passagem reage à decisão verificada, como indicar o banco certo. Erro de forma que preserve o sentido pode concluir a ação e ainda receber feedback ou resultado parcial na evidência. Sem identificar uma decisão válida, a pessoa pode tentar de novo ou seguir a passagem assistida. `LearningEvidence.result` nunca é precondição do grafo. Envio vazio, provedor indisponível ou cancelamento antes da avaliação não viram erro linguístico.

| Habilidade da evidência | Núcleo RPG | Ciclo W11 | W01 / `LearningEvidence` |
|---|---|---|---|
| Leitura | `ler` | — | `read` |
| Escuta | `ouvir` | `ouvir` | `listen` |
| Fala | `falar` | `falar` | `speak` |
| Escrita | `escrever` | `digitar` | `write` |

`recall` do W01 fica para os usos atuais de revisão. Vídeo, dedução e planejamento são formatos de desafio; a evidência usa uma das habilidades acima. Na projeção avaliativa proposta na #176, `roleplay_turn` representa falar ou escrever com NPC e `drill` cobre os demais casos. O W09 hoje ignora ambos em `fromEvents`. O `mastery` de `LearningEvidence` indica elegibilidade da medida, sem conceder nível ou escrever domínio.

## 3. Challenge · RPG-24 P1

Um desafio entrega informação para agir na cena. O corretor devolve uma decisão identificável. Só a passagem do grafo que aceita essa decisão aplica o efeito. Uma IA pode sugerir intenção e recast com referência ao trecho do aluno; a regra determinística decide o resultado (D-02 e D-34).

```ts
type ChallengeKind = 'leitura' | 'audio' | 'video_curto' | 'dialogo_voz'
  | 'reconstrucao_frase' | 'deducao' | 'escolha_item' | 'planejamento'

type Capability = 'audio' | 'video' | 'microfone' | 'stt' | 'ia'
type Modality = LearningEvidenceV1['modality']
type Line = { text: string; glossPt?: string }

type Check =
  | { kind: 'choice'; options: Id[]; accept: Id[] }
  | { kind: 'phrase'; accept: string[] }
  | { kind: 'facts'; require: Id[] }
  | { kind: 'plan'; constraintIds: Id[] }

type ChallengeForm = {
  id: Id
  modality: Modality
  requires: Capability[]
  material: Line                 // roteiro de voz/áudio é oculto até texto ou legenda
  media?: Ref
  supports: Support[]
  check: Check
}

interface Challenge {
  v: 1
  id: Id
  version: number
  kind: ChallengeKind
  unit: LearningEvidenceV1['unit']
  context: { scene: Id; decision: Id; worldEffect: Id }
  variants: {
    id: Id; lang: string; bands: Band[]
    forms: ChallengeForm[]       // preferência em ordem; última é local e sem IA
    hints: { level: Exclude<HelpLevel, 0>; line: Line; touchesTarget: boolean }[]
    feedback: { ok: Line; retry: Line }
  }[]
  review?: { target: Id; card?: Id; rule: 'oferecer_quando_due' }
}

interface ChallengeMedia {
  v: 1
  id: Id
  version: number
  kind: 'audio' | 'video' | 'legenda'
  origin: { sourceId: Id; itemId: Id; url?: string; authors: string[]; title: string }
  rights: {
    status: 'pendente' | 'aprovada' | 'rejeitada'
    license?: string; licenseUrl?: string; checkedAt?: string
    commercial?: boolean; redistribute?: boolean
    adaptations: ('recorte' | 'recompressao' | 'legenda' | 'sincronizacao')[]
  }
  delivery: { mode: 'local' | 'embed-site'; resource?: string; sha256?: string; rangeMs?: [number, number] }
  credit?: string
  tracks?: Ref[]                  // direitos conferidos também por faixa de legenda/áudio
}
```

- **CH-1. O que varia.** Escolha `LanguageProfileV1` por `lang`, depois a faixa de `byModality` da forma realmente disponível. A forma resultante pode vir de outra variante do mesmo desafio no mesmo idioma quando a habilidade muda. Se a faixa exata não estiver disponível, usar uma forma compatível abaixo dela ou a alternativa assistida. Fixe em checkpoint idioma, faixa, versão, variante, forma, apoios ligados e informação já mostrada. Trocar forma atualiza o contexto da tentativa, sem esquecer pistas vistas. Língua do caderno, prestígio, dinheiro e nível de jogo não entram. A0 permanece A0. Até A2, glosa em português disponível e uso computado conforme AE-2. Mesma decisão e consequência por variante, com forma e vocabulário curados para a habilidade.
- **CH-2. Falhas e ajuda.** Lista ordenada por capacidade, como vídeo → áudio licenciado → texto, ou diálogo falado → diálogo escrito. O último formato tem texto local, corretor puro e alcance equivalente da decisão. A rota assistida do grafo cobre também dificuldade com o idioma. Se a troca de forma entregar o alvo da prova anterior, é assistência. Se mudar só o canal e a nova tarefa continuar avaliável, registra a habilidade exercida. Rejeição de IA, falta de rede, microfone negado e mídia inacessível acionam saída para a mesma decisão. Feedback distingue indisponibilidade, erro e resposta aceita.
- **CH-3. Direitos.** Aprovação por peça e por faixa. Reusar fonte e proveniência do Corpus Engine (D-78) e mostrar crédito com título, autor, origem, licença e alterações. Para cópia, exigir permissão da fonte e da licença para redistribuição e adaptações realizadas, data da revisão e hash dos bytes. Aplicar restrição de uso comercial e de compartilhamento pela mesma licença quando cabível. ND só em uso compatível com a política de arquivo intacto D-77, sem recortar, recomprimir ou sincronizar. Licença vazia, restrita ou não revisada para o uso proposto aciona fallback. Embed oficial, quando aprovado, fica no site online, sem cópia/cache local ou tentativa de extrair trilhas. O Artifact e o offline sempre têm forma local. [Pesquisa de mídia da #178](pesquisa-vinculos-multirrota.md#6-direitos-de-mídia-para-desafios-com-vídeo-e-áudio-curto)
- **CH-4. Revisão espaçada.** O alvo estável pode indicar card já existente e vencido no mesmo idioma, conforme `dueInText` e `inTextPrompts`. Um contexto futuro pede recuperação e pode oferecer o fluxo normal de revisão com confirmação do aluno. O jogo não agenda sozinho, não duplica card nem converte nota narrativa em `Rating`. Sem card, fica a oportunidade de prática contextual.
- **CH-5. Evidência objetiva.** Corretores recebem a frase, ação ou hipóteses e regras autorizadas do conteúdo. Aceitam equivalentes curados por sentido. Sem crédito por tocar vídeo, dizer “entendi”, clicar num botão de compra ou obter confiança alta do ASR. Reconhecimento transcrito não mede pronúncia (D-12).

| Formato | Decisão na cena | Base da #179 |
|---|---|---|
| Leitura | Escolher a caixa pela etiqueta | `judge`, `gradeCloze` |
| Áudio | Ir ao banco indicado num recado | `instructionRounds`, `gradeDictation` |
| Vídeo curto | Escolher a ordem mostrada num trecho curado | `Cue`, `parseSubs` e corretor de escolha, com adaptação |
| Diálogo por voz | Pedir que guardem uma peça específica | W11 para captura e comparação, W06 para interpretação opcional, intenções curadas para fallback |
| Reconstrução de frase | Reconstituir um bilhete que indica a próxima parada | `bricks`, `bricksCorrect`, alternativas como em `checkLine` |
| Dedução | Testar hipótese a partir de dois fatos | `flags` e `marca` do grafo; regra de fatos |
| Escolha de item | Selecionar peça que combina com o encaixe descrito | `choices`, `checkName` |
| Planejamento | Escolher fornecedores e ordem de visita sob restrições | `Cond.vars` do W06 como molde; regra pura por plano |

[Desafio do recado](fixtures/challenge-recado.exemplo.json) demonstra A0 e B1 em alemão na mesma decisão. O material de áudio é um roteiro com direitos pendentes, e os exemplos de execução usam o texto local. As duas variantes são recortes do fixture, com cobertura de faixas para publicação regida por V-13 da #176. [Inventário de corretores e fallbacks](inventario-desafios-evidencia.md)

## 4. Bond, Companion e MemoryEvent · RPG-23 P1

`Bond` guarda acordos e escolhas duráveis entre participantes. `Companion` referencia esse vínculo e cuida da presença e da ajuda no mundo. A memória serve para lembrar experiências específicas e curtas. Fatos essenciais e combinados ativos ficam no respectivo estado, mesmo se a lembrança sair da lista.

```ts
type Owner = { worldId: Id; playerId: Id; characterId: Id }
type Participant = { kind: 'player' | 'npc' | 'companion'; id: Id }
type BondKind = 'amizade' | 'vizinhanca' | 'animal' | 'romance_adulto' | 'familia' | 'filhos'
type Consent = 'off' | 'offered' | 'accepted' | 'declined' | 'revoked'
type Clock = { tick: number; paused: boolean }

interface Bond {
  v: 1
  id: Id
  rev: number
  owner: Owner
  other: Participant
  kind: BondKind
  consent: { player: Consent; other: Consent }
  preferences: {
    player: { invites: boolean; accompaniment: boolean; topics: Id[] }
    other: { topics: Id[]; boundaries: Id[] }
  }
  memoryPolicy: { maxEntries: number }
  memory: MemoryEvent[]
  requests: BondRequest[]
}

interface Companion {
  v: 1
  id: Id
  bondId: Id
  guardianNpcId?: Id
  home: Id
  state: 'at_home' | 'accompanying' | 'resting' | 'in_care'
  helps: { action: Id; alternativeEdge: Id }[]
}

interface BondRequest {
  id: Id
  proposedBy: Participant
  topic: Id
  reasonFact: Id
  state: 'offered' | 'accepted' | 'declined' | 'fulfilled' | 'rescheduled' | 'cancelled'
  offeredTick: number
  preferredTick?: number
  whenLate?: { action: 'reschedule' | 'assisted'; ref: Id }
  decline: { reasonFact: Id; alternativeRef: Id; boundary: 'situational' | 'definitive' }
}

interface MemoryEvent {
  v: 1
  id: Id
  bondId: Id
  causeEventId: Id
  tick: number
  kind: 'shared_experience' | 'agreement' | 'refusal' | 'repair' | 'milestone'
  actors: Participant[]
  factId: Id                       // fato curado do mundo, com falas localizadas
}
```

- **B-1. Opt-in de cada lado.** Vínculos pessoais começam desligados. Aceitar, recusar e revogar são escolhas explícitas. O jogador pode desligar convites e acompanhamento nas preferências. Para o cão, consentimento do outro representa o acordo com o responsável e a regra de disponibilidade do animal, incluindo descanso. `romance_adulto`, `familia` e `filhos` são valores reservados, rejeitados como vínculo ativável no slice. Aceitar amizade ou entregar presente não habilita outra trilha. Revogar encerra acompanhamento e combinados dependentes de consentimento, com alternativa para objetivo essencial.
- **B-2. Recusa e agência.** Um pedido do NPC tem razão e resposta contextualizada. Jogador e NPC podem recusar. Uma recusa circunstancial pode abrir outro horário, rota ou reparação opcional. Limite definitivo encerra a proposta e impede sua reapresentação automática. O efeito durável é o combinado, a mudança de plano ou a lembrança daquele fato. Presente repetido ou dinheiro não acumulam afeto. Nenhuma missão essencial exige ativar um vínculo.
- **B-3. Tempo e urgência.** `tick` evolui com avanço de tempo de jogo explícito e aceito, durante sessão ativa e com relógio rodando. Pausa, fechamento e recarga nunca somam tempo ausente. A janela preferida de um pedido é sugestão. Se passar com o jogo rodando, o pedido tem retomada, remarcação ou resolução assistida atingível sem depender da janela original. Morte, abandono, dano permanente de dependentes, perda de vínculo e cobrança por ausência são inválidos. A ação que ficaria indisponível com relógio pausado precisa ter alternativa recuperável.
- **B-4. Memória.** Entrada curta e deduplicada pelo efeito narrativo e evento que a originou. Política de tamanho e projeção determinística, com descarte por capacidade de entradas não essenciais. Ajudantes de seleção de `src/lib/scenario/memory.ts` são referência, sem transportar a métrica de `rapport` nem o decaimento de recência real para vínculos. Texto a mostrar é localizado em tempo de leitura a partir de `factId`. Conversa bruta, gravação, dados íntimos reais e evidência linguística ficam fora da memória relacional.
- **B-5. Emergência fictícia.** Entrada na cena crítica e ação de atendimento são imediatas no mundo e independem de `Challenge`, saldo, item, habilidade, vínculo, consentimento social ou presença de NPC específico. O conteúdo marca a transição de atendimento para o validador percorrer suas dependências transitivas e impedir barreira indireta. Uma cena posterior pode oferecer atividade opcional de conforto. Fórmula, se algum conteúdo futuro a usar, tem marca visível de ficção e só referencia ingredientes inventados no catálogo. Atendimento, efeito clínico real e instruções médicas ficam fora da atividade (D-09).

Nos fixtures, [o cão](fixtures/bond-cao.exemplo.json) pode apontar uma pista no passeio. O quadro de avisos oferece a mesma pista a quem preferir ir só. A cena de atendimento é uma asserção de segurança, seguida de convite opcional para levar uma manta. [O vizinho](fixtures/bond-vizinho.exemplo.json) recusa emprestar sua ferramenta. Indica onde achar uma peça sobressalente e pode ajudar a testar o quadro no próximo capítulo. A recusa tem este tom no A2: “Heute brauche ich die Zange selbst.” (*Hoje eu mesmo preciso do alicate.*)

## 5. StoryArc · RPG-25 P1

Um arco conserva o motivo, as decisões e os efeitos entre sessões. O diretor escolhe experiências curadas pelo estado atual do mundo. O jogador pode deixar um arco em espera, jogar outra coisa e voltar pelo diário.

```ts
type Theme = 'exploracao' | 'vinculos' | 'misterio' | 'criacao' | 'cotidiano' | 'cultura' | 'projetos'

interface StoryArc {
  v: 1
  id: Id
  version: number
  theme: Theme
  tags: Id[]
  mechanic: Id
  templateId: Id
  objectiveKey: Id
  chapters: {
    id: Id
    quest: Ref
    requiresFacts: Id[]
    endsWithFacts: Id[]
    next: Id[]
    recap: { factId: Id; nextAction: Id }
  }[]
  entryChapter: Id
  sources: DirectorQuestV1['sources'] // fato com fonte e data, ficção marcada
}

interface StoryArcRun {
  v: 1
  id: Id
  arc: Ref
  owner: Owner
  rev: number
  chapter: Id
  checkpoint: { questRunId: Id; node: Id } | null
  completedChapters: Id[]
  status: 'active' | 'paused' | 'closed'
}
```

- **S-1. Retomada.** A instância fixa versão, capítulo, checkpoint e capítulos concluídos. O grafo da quest conserva as escolhas, os fatos e o que mudou no mundo. Ao retomar, o diário resolve `recap` para uma frase e um próximo passo. O próximo capítulo abre pelas condições declaradas. Um capítulo iniciado pode atravessar sessões sem expirar. Histórico de versões preserva o desfecho.
- **S-2. Variedade.** Antes de oferecer arco novo, filtre pré-condições, consentimento, interesses e limites temáticos. Consulte as últimas ofertas aceitas e os arcos abertos do personagem. Recusar repetição recente de `templateId` ou `objectiveKey` e evitar repetir par tema/mecânica. Quando houver alternativas, variar cada eixo em relação à última oferta aceita. Critério de preferência e desempate determinístico por seed, com janela de histórico em curadoria. Se não houver opção inédita e elegível, mantenha retomadas e deixe a oferta nova vazia. Continuar capítulo de arco aberto não é repetição.
- **S-3. Curadoria.** Fato tem fonte, data de referência e verificação editorial. Identificar ficção na cena e no diário. O diretor pode propor variações de texto e roteiro em schema validado. Só fatos autorizados e os comandos do grafo mudam o mundo.

| Arco de exemplo | Motivação e mecânica | Retomada e desfecho verificável |
|---|---|---|
| Marca no quadro | Mistério · cruzar duas pistas, testar a hipótese no lugar | Diário guarda a marca encontrada e o lugar ainda a conferir. Em sessão posterior, a etiqueta verificada aparece na exposição. |
| Passeio combinado | Vínculos · escolher trajeto e decidir fazer pausa | A segunda sessão abre convite opcional com lembrança da pista. O passeio pode fechar por remarcação ou reencontro, com o cão em cuidado seguro quando necessário. |
| Painel de recados | Projetos · conseguir peça, montar e conferir encaixe | Retomar com a peça e a procedência no diário. O quadro volta a funcionar, e o vizinho oferece testar a montagem ou deixa o jogador seguir só. |

## 6. Portabilidade multiplayer

Single-player primeiro, sem netcode. Contratos de identidade e operações servem ao motor local. A plataforma de sessão fornece atores, relógio, catálogo, semente, capacidades e disponibilidade como entradas explícitas. Nenhuma regra lê jogador atual, idioma aberto ou tempo de parede de um global implícito.

```ts
interface WorldCommand<T> {
  v: 1
  key: Id
  scope: Owner
  aggregateId: Id
  expectedRev: number
  content: Ref
  actor: Participant
  body: T
}
interface WorldEvent<T> {
  v: 1
  id: Id
  scope: Owner
  aggregateId: Id
  rev: number
  commandKey: Id
  content: Ref
  actor: Participant
  tick: number
  kind: Id
  data: T
}
```

- **P-1. Escopo.** IDs opacos e estáveis de mundo, jogador, personagem, NPC, companheiro e instância. Catálogo compartilhável por ID de conteúdo. Vínculo tem identidade dos participantes e do tipo de vínculo, independente do idioma. Evidência, diálogo e glosas usam o idioma da interação. Dois jogadores podem tomar decisões diferentes diante do mesmo NPC, cada qual com seus recibos e lembranças.
- **P-2. Replay.** A chave é criada antes da execução e escopada por `scope` e `aggregateId`. Checar recibo antes de rejeitar revisão antiga. Chave repetida com o mesmo comando devolve o recibo, com corpo ou cabeçalho diferente dá conflito. Chave nova com revisão divergente é recusada com estado atual para reavaliar a escolha. Entrada inválida não recebe recibo de sucesso. Efeitos, débitos e read models são confirmados uma vez; eventos têm ID determinístico por comando e posição no lote.
- **P-3. Persistência.** O agregado proposto na #176 reúne projeções de mundo, recibos e fila em `rpg/save`. A `main` grava `rpg/inv` e `rpg/quest-<id>` separadamente. Para adotar a confirmação atômica, a integração precisa ler o legado, migrar uma vez e validar saldo, inventário, recibos e progresso antes da troca. Preservar IDs antigos, sem reconstruir tentativas independentes a partir de flags ou recompensas. Recibo e fila entram na mesma confirmação do mundo. Após recarga, reentregar o mesmo evento até a confirmação do log por idioma, que une por ID. A política mínima proposta é um escritor ativo por agregado, com verificação de revisão no commit. Se o armazenamento não oferece essa garantia, tratar como sessão local e preservar os conflitos para reconciliação explícita antes de sincronizar. O merge genérico do W19 é último a gravar e não é apropriado para saldo, inventário e vínculos concorrentes. União de IDs deduplica reenvios e sozinha não resolve duas compras que disputam o mesmo saldo.
- **P-4. Versões.** Fixar schema de comando/evento e versão do conteúdo. Consumidores validam tipo, escopo e versão; evento de mundo é imutável e lido em ordem de revisão. Recarregar a mesma versão e as mesmas entradas reproduz estado. Migração conhecida preserva IDs e recibos. Estado ilegível permanece disponível para recuperação. Hora de parede pode datar `LearningEvent` para estudo, sem alimentar o relógio relacional.

## 7. Rastreio e testes de aceite

Cada expectativa abaixo descreve o que a próxima simulação ou integração precisa verificar. O parse dos quatro arquivos é a verificação de formato desta parte.

| Contrato e regra | Requisito | Teste e resultado esperado |
|---|---|---|
| `QuestRoute` Q-1/Q-2 | RPG-22 objetivo, alternativas, custos e consequências | No fixture do quadro, executar compra, troca, favor e descoberta. Confirmar o mesmo fato final e diferenças em dois campos persistentes por par. Recarregar depois do conserto e conferir quadro e procedência. |
| `QuestRoute` Q-3 a Q-6 | RPG-22 convergência, combinação, ajuda e recuperação · RPG-18 resiliência | Examinar e combinar com troca. Simular saldo zero, pino perdido, NPC ausente e relógio pausado, inclusive combinados. Caminho assistido continua disponível. Restaurar checkpoint após adquirir, repetir entrega e recuperar exemplar protegido. Receber no máximo uma peça e aplicar a conclusão uma vez. |
| `ActionEvidence` AE-1 a AE-4 | RPG-22 compra/assistência sem XP falso · RPG-24 evidência | Projetar o acerto B1 independente, a leitura A0 com glosa, o pagamento e a solução entregue. Verificar `xpFor`, `xpLedger`, trilhas e `fromEvents`: ambas são `done` sem crédito pela política do piloto, desvio não emite evento, e o W09 mantém a leitura atual. Sob a projeção avaliativa da #176, ainda em revisão, a assistida não consome a primeira chance do dia de uma tentativa independente. Reenviar a tentativa, testar falha técnica e impedir duplicação por rota. |
| `Challenge` CH-1/CH-2/CH-5 | RPG-24 formatos, dois níveis e dois idiomas, feedback e indisponibilidade | Com A0 e B1 do fixture, chegar à mesma decisão. Na simulação, servir também tarefa de leitura equivalente em francês, com o perfil francês da #176, mantendo o caderno de alemão aberto. Checar `lang`, `band` e a modalidade real após desativar vídeo, voz e IA. Provar que duas respostas por sentido chegam à mesma ação. |
| `ChallengeMedia` e revisão CH-3/CH-4 | RPG-24 direitos e revisão espaçada | Recusar roteiro pendente, fonte sem licença, alteração ND e embed offline. Completar pelo texto. Oferecer card vencido no mesmo idioma; duas ofertas mantêm um card e só gravam revisão após confirmação. |
| `Bond`, `Companion`, `MemoryEvent` B-1 a B-4 | RPG-23 vínculo opcional, dois exemplos, recusa e ausência | Recarregar cada caso, avançar só data real e comparar relógio, pedidos e memórias. Recusar dos dois lados, revogar e remanejar. Verificar rota alternativa, descarte pelo teto de memória e bloqueio dos três tipos reservados. |
| Emergência B-5 | RPG-23 e RPG-24 atendimento imediato | Percorrer todas as dependências da ação de cuidado do cão com moeda, vínculo, voz e IA indisponíveis. Atendimento segue imediato. Reprovar fixture mutado com prova como pré-condição indireta, fórmula com ingrediente real ou marca de ficção ausente. |
| `StoryArc` S-1 a S-3 | RPG-25 continuidade e variedade | Rodar os três motivos da tabela em sessões distintas. Retomar a mesma decisão, mostrar resumo verificável e preservar desfechos. Mudar só os nomes de um template recente e confirmar que o diretor não o oferece. |
| `WorldCommand`, `WorldEvent` P-1 a P-4 | RPG-25 portabilidade · RPG-01 versão e persistência | Duplicar o mesmo comando e tentar chave igual com outro corpo, versão desconhecida, dois atores com a mesma revisão, dois perfis em línguas diferentes e queda entre escrita de mundo e evidência. Verificar recibo estável, conflito explícito, reentrega única e isolamento de cada jogador. |

## 8. Decisões em aberto para o Caio

1. Aprovar o quadro comunitário como exemplo de contrato ou trocar o objeto mantendo o mesmo grafo. Curar a história do cão, o papel do vizinho e a naturalidade das falas.
2. Decidir se a economia já autorizada pela D-91 inclui uso de oficina nesta missão e quais custos fazem sentido para cada caminho. Valores e tempos do fixture servem para distinguir caminhos em teste.
3. Validar a distinção entre combinado relacional, troca de item e compra. Decidir quais convites o jogador pode ligar, os limites de memória e quais fatos merecem retomada.
4. Revisar a passagem de `Hint` para `LearningEvidence`, a projeção `done`, o formato da D-91 e a fronteira W08/W09 (D-32, D-85 e D-89). Confirmar a experiência A0 e escolher material licenciado e critérios de feedback antes de distribuir áudio ou vídeo.
5. Confirmar janela de variedade e cadência dos capítulos após playtest. Fixar a política de gravação local e recuperação de conflitos antes de habilitar sync de mundo.

## Handoff

A decisão, alternativas descartadas, divergências, plano e registro de verificação estão no parecer r5r5t3 (no histórico de mission/168, commit 7e2cbb9). A próxima ação é usar `QuestRoute` e `ActionEvidence` na autoria da r5r5t4, Bond e StoryArc na r5r5t5 e os casos da seção 7 na simulação da r5r5t6.
