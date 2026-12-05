# W24 · Identidade, profissões e calendário cultural (RPG-29 a RPG-31)

Proposta aditiva v1 para revisão do dono · #224 · r7r7t4 da missão #168 · 04/12/2026.

A praça tem pessoas que o jogador pode reencontrar, ofícios que rendem ações úteis e uma época festiva que pode ser jogada depois. O recorte usa uma padeira e um marceneiro, com o Mercado de Natal como exemplo de integração. Nomes, quantidade de personagens, datas de jogo, frequência de eventos e classes ficam **em curadoria do dono**. Lea ou Anna e Emil ou Jonas são opções de nomes. Padaria (*Bäckerei*), Oficina (*Werkstatt*) e Álbum (*Album*) são rótulos provisórios.

A proposta complementa o [RPG-01](contratos.md), o [complemento de exploração](contratos-exploracao-complemento.md), as [rotas, vínculos, desafios e arcos](contratos-multirrota-vinculos.md) e o [encaixe com o núcleo](contratos-nucleo-rpg.md). O requisito canônico foi lido em `git show a0f5e6c:docs/rpg-visao-backlog.md`. O dossiê prevê a spec W24 Freiburg viva, a bíblia de conteúdo, o plano de issues, o rastreio até RPG-28 e os “contratos de evento de mundo, episódio histórico, agência de NPC e avisos” (r6r6t4, #223). Essas entregas ainda não constavam na base desta parte. O contrato de RPG-26 aqui usa a forma disponível no RPG-01. Na integração com #223, conferir referências de ocorrência, reentrada e política de avisos antes de promover as fixtures. [Parecer da parte](../../missoes/issue-168/r7r7t4.md)

## 1. Convenções

`version` indica formato e `revision` indica revisão de conteúdo, conforme RPG-01. `rev` continua sendo a revisão confirmada do save. `Ref`, `Point`, `Window`, `Source`, `WorldClock` e `Actor` têm a semântica do RPG-01. Uma janela inclui a abertura e exclui o fim. As fixtures usam `.exemplo.json`, com `version: 1` na raiz e `status: "fixture"`. Campos de teste e registros de apoio nas raízes servem para resolver referências em conjunto. Os nomes em alemão vêm com glosa em português até A2. Minutos, nomes, vozes e adereços de demonstração são dados de teste. A curadoria pode mudar os rótulos sem adotar os valores da fixture no jogo.

O carregador valida versão, referências e coerência antes de aceitar um pacote. Falta de campo aditivo em conteúdo antigo conserva o comportamento antigo. Para NPC conhecido sem extensão, ler o NPC base e habilitar a extensão apenas após migração explícita do perfil. Catálogo desconhecido ou inválido preserva a última revisão válida para leitura. A regra de efeitos e recibos permanece no escritor de mundo (D-02, D-32 e D-91).

## 2. `NpcIdentity` v1 · extensão aditiva de `Npc` (RPG-29)

```ts
type NpcIdentity = Npc & {
  identity: {
    catalogRevisionAtCreation: number
    work?: Point
    professionPackId?: Id
    appearanceId: Id
    delivery: { address: 'du' | 'Sie'; manner: Id }
    whenUnavailable: { text: string; glossPt: string }
  }
} & (
  | { kind: 'anchor'; spawnSeed?: never }
  | { kind: 'resident'; spawnSeed: string; identity: { slotId: Id; generatorVersion: number } }
  | {
      kind: 'visitor'
      identity: {
        visit: {
          eventId: Id
          window: Window // deslocamento em minutos desde o início da ocorrência
          reason: { text: string; glossPt: string }
          questAlternatives: readonly { questId: Id; edgeId: Id }[]
        }
      }
    }
)

interface VoiceBinding extends Versioned {
  voiceId: Id // ID resolvido da voz; nas fixtures, marcador sem provedor
  lang: Lang
}
```

O mesmo `Npc.id` identifica a pessoa no catálogo, em diálogo, diário, agenda, efeitos e quests. `home` é o endereço ou a hospedagem. `identity.work` é o ponto habitual de trabalho, obrigatório para quem exerce ofício fixo. `schedule` referencia a agenda diária. O ponto alternativo no diário vem de `Schedule.fallback`. O diário mostra horário e ponto da próxima presença calculável ou o caminho alternativo vigente, usando `whenUnavailable` quando a pessoa está fora. O ponto de fallback é consultável mesmo com o NPC ausente. Estabelecimento, porta, placa e nó continuam referenciados por IDs do catálogo. A projeção de presença usa compromisso aceito, override do evento e agenda, nessa ordem, com desempate do RPG-01. Para visitante, filtrar primeiro pela janela válida e pelo escopo da ocorrência exibida. Recusa e limites vêm da agência de NPC e do vínculo.

**Âncora.** O catálogo autoral fixa nome, endereço, ponto de trabalho, profissão, aparência, preferências, personalidade, tratamento e chave de voz. O save registra a referência à revisão válida no primeiro vínculo com o catálogo. As revisões referenciadas precisam continuar resolvíveis. Uma âncora tem pelo menos um slot previsível em seu lugar habitual.

**Residente.** O manifesto reserva um `npcId` estável por `slotId` de nascimento. A reserva é permanente, mesmo se o NPC mudar de endereço. Na v1, `spawnSeed` é o SHA-256 em hexadecimal minúsculo do JSON compacto, em UTF-8, da tupla `[worldSeed, regionId, slotId, generatorVersion]`. A autoridade resolve o perfil uma vez com a revisão de catálogo aceita para criação. Confirma perfil e ocupação do slot no mesmo commit. Guarda valores resolvidos de nome, aparência, casa, trabalho, profissão, agenda, preferências, traços, tratamento e voz. Seed e versão do gerador servem a diagnóstico. A posição em cada dia pode variar pela agenda. A criação independe de data real, idioma da interface, perfil CEFR, ordem das listas e aparelho. Relações iniciais entram na camada de agência/vínculo como efeitos validados, depois de os participantes existirem. Adicionar um vizinho só acrescenta os laços expressamente previstos.

**Visitante.** O catálogo ou a ocorrência resolve a identidade uma vez pelo mesmo caminho. Quem volta em outra edição conserva o ID e a voz. O motivo e a janela da visita pertencem a essa participação. A janela deve caber na ocorrência e respeitar a agenda em cada edição. Ao sair, a identidade e os laços seguem consultáveis. Para cada quest em que a visita é necessária, o grafo declara uma aresta alternativa acessível do estado afetado, inclusive com evento fechado, voz offline e saldo zero. O diário indica essa saída com um ponto estável, recado, substituto ou reprise garantida. O carregador verifica as bordas da janela e as ausências combinadas.

**Voz.** O registro fixado do elenco resolve `Npc.voiceKey → VoiceBinding.voiceId` para o idioma. A voz efetiva é gravada nessa associação na criação do residente e fixada na revisão de catálogo da âncora ou visitante. O ID resolvido é o escolhido na criação, mesmo que saiam vozes do elenco ou que as listas mudem de ordem. Se faltar a voz licenciada, usar primeiro um clipe autorizado desse mesmo ID para o idioma da ação, depois texto. A leitura neutra do host é um apoio do jogador, com indicação de leitura. O adaptador pode importar o mapa de aliases do W21 na migração após confirmar a equivalência editorial. A seleção pelo elenco fica restrita à criação.

**Relações e memória resumida.** A consulta de identidade carrega as relações do NPC, inclusive NPC–NPC, e uma seleção curta de `MemoryFact` ou `MemoryEvent` via os contratos de RPG-01/23/28, pelo mesmo `npcId`. O histórico relacional pertence ao mundo e aos participantes. A fala resolve a localização do texto pelo idioma. A seleção é determinística por relevância, importância, minuto de jogo e ID, dentro do teto de memória da W24. Pedidos em aberto, consentimento, limites e fatos necessários à quest vêm de seus estados de origem, fora da evicção. A consulta respeita privacidade e esquecimento. Falas e transcrições brutas ficam fora desses fatos.

### Migração do catálogo e sync

| Mudança | Regra v1 |
|---|---|
| Remover NPC ou slot | Registrar aposentadoria no manifesto, preservar ID, revisão, perfil e referências. Suprimir presença. Quest em aberto mantém checkpoint e direito, com aresta de recuperação validada antes de aceitar a revisão nova. O diário pode resolver o registro arquivado. |
| Alterar NPC ou agenda | Fixar a revisão antiga para o save existente. Correção editorial, mudança de agenda ou de endereço pode entrar por migração explícita com mapa de ponto/fallback e teste de retomada. Preservar ID, voz, seed, relações e histórico. Mudança para outra pessoa ganha ID próprio. Alias legado mapeia para um ID canônico só após confirmar que é a mesma pessoa. |
| Adicionar NPC e mudar gerador | Reservar novo ID e, para residente, novo slot. Aplicar o gerador e as listas novas só na criação ainda ausente. Importar identidade antiga se houver valor por campo. Para valores legados ainda sem vínculo fixo, resolver a primeira associação uma vez e anotá-la no recibo de migração. |
| Retirar voz ou modelo | Preservar a voz e aparência registradas. Usar clipe autorizado ou texto e o substituto visual declarado pelo kit (ou representação textual). O diário continua apontando para o mesmo ID e lugar. |

Usar `WorldCommit` e a autoridade do `rpg/<saveId>/…` do RPG-01. A criação tem uma chave de efeito por save, região e NPC reservado. Mesmo comando repetido devolve o recibo. Em corrida, a autoridade confirma uma criação. O outro aparelho relê o perfil confirmado, resolve os IDs pelo recibo e reapresenta qualquer ação cujo contexto mudou. O cliente conectado sem autoridade disponível oferece leitura/prática e pode enfileirar intenções pendentes. Um save local tem um escritor transacional próprio. Datas de aparelho, ordem de chegada dos lotes e `syncMerge` genérico ficam fora da escolha. Réplicas aplicam a sequência confirmada. A chave de diálogo, os perfis e a evidência continuam no idioma da ação. O save de mundo guarda a pessoa e os laços ao atravessar idiomas. [RPG-01 §5](contratos.md#5-save-sincronização-e-migração)

## 3. `ProfessionPack` v1 · conteúdo aditivo (RPG-30)

```ts
type LocalizedLine = { text: string; glossPt?: string } // glosa obrigatória se servida até A2
type ActionKind = 'teach' | 'show' | 'order' | 'repair' | 'investigate'
interface ProfessionPack extends Content {
  lang: Lang
  label: LocalizedLine
  facts: readonly {
    id: Id; sourceIds: readonly Id[]; asOf: string; confidence: 'high' | 'medium' | 'unverified'
    validThrough?: string
    reviewedForUse: boolean
    lines: Partial<Record<Band, LocalizedLine>>
  }[]
  lexicon: Partial<Record<Band, readonly { term: string; glossPt?: string }[]>>
  difficulty: {
    profile: 'LanguageProfileV1'
    bands: Partial<Record<Band, { maxNewTerms: number; supports: readonly Support[] }>>
    fallback: Partial<Record<Band, Band>>
  }
  topics: readonly { id: Id; factIds: readonly Id[]; nextIds: readonly Id[] }[]
  actions: readonly {
    id: Id; kind: ActionKind; topicId: Id; target: { questId: Id; edgeId: Id }
  }[]
  delivery: { defaultAddress: 'du' | 'Sie'; manner: Id; voice: 'npc-binding' }
  limits: Partial<Record<Band, Record<'unknown' | 'partial' | 'outOfScope', LocalizedLine>>>
}
```

Catálogo público por idioma. As fontes resolvem em `RegionPack.sources`, compartilhado com o evento. `Source.checkedOn` informa a conferência e `asOf` informa a data à qual o enunciado se aplica, ou a data de referência da ficha quando o fato é atemporal. `validThrough` indica até quando um dado variável pode ser servido após a última conferência. Usar somente fatos revisados, com fonte resolvida e confiança alta ou média. Confiança média requer que a própria fala preserve a ressalva. `unverified`, prazo de validade vencido e conflito de fontes sem resolução ficam em revisão. O conteúdo fictício da cena aparece em `Dialogue`, separado dos fatos pesquisados. Os pacotes de exemplo têm um fato cada para provar a forma. A autoria amplia quantidade, variantes e pauta. Marceneiro (*Schreiner*) e escultor de máscaras (*Holzbildhauer*) seguem como ofícios distintos. Ações de profissão dão acesso a conversas e serviços. Classes, XP de ofício e desbloqueios jogáveis ficam com RPG-07/12/20.

O perfil `LanguageProfileV1.byModality` do idioma da ação resolve a faixa para ler, escutar ou produzir. A0 tem apoio explícito, incluindo pistas visuais e modelo de frase. A faixa servida usa variante curada ou faixa **mais simples** prevista no fallback. Toda cadeia termina em variante disponível com apoio e glosa até A2. Sem isso, a ação usa a rota textual guiada do grafo. Vocabulário novo de profissão passa pela lista por faixa, com teto por visita. Revisar comprimento, construções e densidade lexical depois da geração. Dificuldade mecânica, consequência e recompensa narrativa são as mesmas nas variantes. O registro usa `ActionEvidence/LearningEvidence` no idioma da tentativa, com modalidade e ajuda efetivas. Rota guiada conserva a saída narrativa e a qualificação assistida. Os contratos de projeção para W01 seguem a W24 e a D-91.

O pacote propõe tratamento e tom para autoria. O vínculo de voz e os traços fixados no NPC determinam a interpretação. Os tópicos do pacote são públicos. Os IDs de tópicos/fatos já tratados e as últimas aberturas são uma projeção privada por jogador, NPC e idioma sobre turnos aceitos. A projeção conserva até 40 entradas recentes por chave, por minuto de jogo e ID, sem texto livre. A abertura prioriza combinado em aberto, lembrança relevante, situação do evento, tópico novo ou fala neutra, nessa ordem. Reabrir tela conserva a mesma abertura da visita. Nova visita usa outro assunto quando houver, e pode retomar um fato se o jogador pedir ou se a ação precisar dele. Reformular discretamente um erro que impede a ação e deixar o retorno detalhado para o debrief.

A modalidade com IA recebe só o contexto mínimo autorizado e declara `factIds` e `memoryIds` usados. Conferir referências, faixa, privacidade e lastro factual. Atribuir versão nova a uma correção factual. Se a pergunta está parcialmente coberta, responder a parte comprovada e explicitar o limite. Se está fora da área ou do material, usar a fala curada correspondente. Indicação de outro lugar ou NPC precisa existir e resolver no contexto atual. Se falhar validação, voz, orçamento ou conexão, abrir o mesmo serviço pela árvore escrita com texto. O modelo oferece fala e intenção. Preço, elemento de quest, decisão, ajuste de relação e consequência passam pelo comando aceito do motor. [Profissões #184](pesquisa-calendario-profissoes.md#3-fichas-de-fatos-das-quatro-profissões-candidatas-rpg-30) · [Conversa #186](pesquisa-conversa-e-sazonal.md#3-conversa-ancorada-em-conhecimento-práticas-e-limites)

| Cache | Chave e limite |
|---|---|
| Conhecimento público | Revisão do pacote, fato/tópico, idioma e faixa. Vale para entradas e falas fixas curadas. |
| Áudio compartilhado | Fala fixa autorizada, modelo, `voiceId`, idioma, versão dos ajustes e texto final conforme D-76/D-90. Um clipe tem ID estável. Entrada livre do jogador nunca passa pela rota de cache compartilhado de TTS. |
| Sessão privada | Histórico de tópicos, recasts, falas personalizadas, dados de perfil, transcrição e áudio bruto. Só IDs mínimos ficam na projeção do save. Turno livre é transitório por padrão. Histórico de conversa, se houver opt-in, usa a retenção e exclusão do RPG-01 por idioma. |

C1 compara as duas profissões em A1 e B1, nas três visitas do protocolo #186, com árvore escrita e, quando autorizado, com IA. Revisão por falante competente mede exatidão, naturalidade, faixa, consistência, repetição, propósito e recast. Os vetos factual e linguístico da rubrica valem sobre a pontuação. Em C3 medir retorno voluntário, caracteres pagos, acerto de cache, p50/p95 da soltura do botão ao primeiro áudio e frequência de fallback. A meta de #170 para falas em cache é de até 1,2 s no p50 e 2,5 s no p95. Turno acima de 4 s segue em texto no piloto. Custos, limites de conta e latência ficam a medir no ambiente autorizado. [Rubrica e três visitas](pesquisa-conversa-e-sazonal.md#4-rubrica-de-conversa-com-npc-de-profissão) · [Protocolo de voz #170](../../research/freiburg-viva/02-voz-elevenlabs.md)

## 4. `CulturalCalendar` e `SeasonalOverlay` v1 · extensão aditiva de `WorldEvent` (RPG-31)

```ts
type CulturalCalendar = WorldEvent & {
  trigger: Extract<WorldEvent['trigger'], { kind: 'calendar' }>
  culturalCalendar: {
    editions: readonly {
      id: Id; fromDate: string; lastDate: string // data civil ISO, fim inclusivo
      timeZone: string; closedDates: readonly string[]; sourceIds: readonly Id[]
    }[]
    recurrence: 'annual-by-edition'
    mapping: { clock: 'world'; seasonId: Id; editionId: Id }
    access: { replay: 'next-occurrence'; archivePoint: Point }
    notice: { kind: 'opening'; preferenceId: Id; textPt: string }
  }
}

interface SeasonalOverlay extends Content {
  props: readonly { id: Id; point: Point; propId: Id }[]
  offerRefs: readonly Ref[] // Price, dos estabelecimentos do evento
  questRefs: readonly Ref[] // QuestGraph, com retomada e alternativas
}
```

O calendário cultural é o próprio evento RPG-26 com metadados editoriais. `WorldEvent` continua dono de região, época, gatilho, fontes (`sourceIds`), slots de rotina/visitantes, estabelecimentos, efeitos, fallback e referência do overlay. `SeasonalOverlay` fornece só as diferenças de cenário, ofertas e quests. A projeção resolve visitantes pelos slots e pela janela de visita. O kit resolve `propId` pela revisão do manifesto. A interface e a cena 3D leem a mesma ocorrência do motor. `onEnterRuleIds` e as fases do evento usam os efeitos de RPG-26.

**Calendário civil e simulado.** A FWTM informa a edição de 19/11 a 23/12/2026, fechada em 22/11. O Natal de Freiburg é anual, com abertura confirmada por edição. Agenda cívica é informativa. `mapping` associa a edição editorial à estação de jogo, e o gatilho já existente (`first/repeatEvery`) fornece a janela lógica. A fixture usa uma edição de referência para todas as reprises do cenário. Os dias fechados do calendário civil são informações da edição real. A exibição distingue a edição que inspirou o cenário do dia atual de jogo. Nova edição civil exige fonte datada e revisão de conteúdo. Alterar fuso, hora do aparelho ou ficar fora do app jamais avança o relógio. A praça compacta é cenário ficcional inspirado na Altstadt. O Mercado de Natal da edição consultada ocupa diferentes pontos do centro. [Programa oficial da FWTM](https://weihnachtsmarkt.freiburg.de/en) · [Pesquisa #184](pesquisa-calendario-profissoes.md#11-tabela-consolidada-do-calendário-fatos-verificados-vs-não-confirmados)

**Abrir e fechar.** A ocorrência tem uma identidade estável conforme RPG-26, derivada de evento e início lógico no save. Fixa a revisão e a edição de referência ao ser criada. Os commits de abertura e fechamento reaproveitam a chave por ocorrência/fase do RPG-01. Em reload, recompor a vista a partir do mapa base e das ocorrências aceitas, sem reaplicar efeitos. Cada instância do overlay usa escopo de ocorrência/cena e ID do prop. Ligar duas vezes resulta no mesmo conjunto. Desligar remove só esse escopo e libera seus recursos. O adaptador recompõe o que ainda estiver ativo, com a precedência do RPG-26. Para colisão de slots, vale a precedência de presença de §2. Em props, ofertas e quests, cada entrada pertence ao seu escopo. Overrides sobre o mesmo serviço usam a prioridade do evento, quando definida, e o menor ID em ordem ASCII no empate. A planta, colisões, saídas, spawn base e inventário permanecem fora da projeção. Ao fechar um contexto temporário, devolver o jogador a um ponto seguro cadastrado. Prop ou voz ausente usa o fallback textual. Música e arte exigem origem e licença no manifesto antes de uso. A fixture usa adereços conceituais.

**Época, reprise e arquivo.** O ciclo normal reabre pela janela lógica seguinte. Fora de época, o jogador abre o mesmo evento no ponto de arquivo, mesmo se perdeu todas as janelas anteriores. Reusar a reentrada/instância do RPG-26 e o isolamento de cena do RPG-27, com uma escolha explícita de entrar/sair, apresentação como retrospectiva e retorno à praça. O arquivo usa a ocorrência fixada na quest em aberto ou a ocorrência do calendário consultada, derivável mesmo sem visita prévia. A instância lê essa revisão e ativa o overlay dentro da cena. A fase da ocorrência principal fica em leitura. Quest e aquisição confirmadas entram no mesmo save de mundo. Reter o pacote e a revisão para quests em aberto e para manter uma rota funcional de obtenção da lembrança. Uma quest iniciada continua no checkpoint com os mesmos direitos, via reprise, arquivo ou aresta local. Aceitar uma edição posterior preserva os direitos já obtidos. Presença ou ausência real fica fora das condições de recompensa e vínculo.

**Aviso.** Encaminhar ao mecanismo de avisos de RPG-26 uma novidade de abertura no máximo por ocorrência e preferências do usuário. Aplicar opt-in, horário silencioso, digest se ativado, orçamento compartilhado e desligamento. Deduplicar pelo usuário, evento e ocorrência entre aparelhos. Se a janela acabar enquanto a mensagem está retida, descartar o aviso. Arquivo e reentrada ficam disponíveis por consulta no diário e não emitem aviso externo. Texto do sistema em português, sem prazo de perda ou contagem regressiva. [Pesquisa #182](pesquisa-mundo-vivo-agencia.md) · [Pesquisa #186](pesquisa-conversa-e-sazonal.md#65-avisos-de-evento)

## 5. `Keepsake` v1 · especialização aditiva de `Item` (RPG-31)

```ts
type KeepsakeItem = ItemDef & Content & { kind: 'lembranca'; unico: true }
type KeepsakeLocation = { kind: 'inventory' }
  | { kind: 'display'; point: Point } // estante de casa ou álbum

interface Keepsake extends Versioned {
  iid: Id // chave do exemplar em InventoryV1.uniques
  occurrenceId: Id
  acquisition: 'season' | 'replay' | 'archive'
  story: LocalizedLine
  editionMark?: string
  location: KeepsakeLocation
}
```

A ficha do item mantém nome, glosa, raridade, uso e origem de catálogo do `ItemDef`. `Keepsake` anota o exemplar existente. A procedência resolve por `iid → UniqueHeld.op → LedgerEntry.origem` e pelo evento/edição da ocorrência. A data de obtenção em minutos de jogo está no recibo de mundo. O inventário fornece o timestamp da operação. As datas civis da edição vêm do calendário consultável. A história fixa uma linha da ação realizada na obtenção, com texto curado e glosa. A marca de edição é exibida só na aquisição original na época. Ela não é chave de item, slot de coleção, condição de quest, ingrediente, fonte de poder ou vantagem de troca. A coleção tem uma entrada por lembrança, sem lacunas por ano.

A entrega de item único, o recibo de direito e a anotação entram no mesmo commit aceito. Usar a mesma chave de direito por personagem e lembrança nas rotas de época, reprise e arquivo, inclusive após revisar conteúdo. Se o jogador já a tem, mostrar a história sem reatribuir marca ou procedência. Exibir em estante ou álbum usa uma operação de localização do exemplar no mesmo save. O inventário mantém a posse e a UI indica onde o jogador guardou o objeto. Se faltar casa ou kit, o diário/álbum permite leitura e o item volta à apresentação de inventário quando recolhido. A fixture usa itens protegidos, únicos e com `usos: []`. Entre ausência, travessia, desativação e atualização de catálogo, a posse e a história permanecem consultáveis. A recuperação de exemplar segue INV-7 e preserva o mesmo `iid`. [Item e inventário](contratos-exploracao-complemento.md#22-inventory-v1-proposta)

## 6. Decisões confrontadas

| Ponto | O que as pesquisas indicam | Escolha e motivo |
|---|---|---|
| Revisão de identidade | #185 relê a âncora pelo catálogo atual e admite uma segunda voz se a primeira sair. #186 quer persona e voz constantes nas três visitas, inclusive após atualizar catálogo. | Fixar base e voz por revisão e fazer mudanças editoriais por migração explícita. Texto preserva o acesso quando o áudio some. |
| Sync e posse | #185 propõe documentos por idioma, criação mais antiga e união de fatos. O RPG-01 tem autoridade por save, revisões aceitas e identidade compartilhada entre regiões. #186 precisa de memória da conversa por idioma. | Gravar pessoa e laços no save de mundo. Isolar a projeção conversacional pelo idioma da interação. A mesma autoridade ordena criação e efeitos, inclusive quando dois aparelhos partem de catálogos diferentes. |
| Ofícios | #184 documenta marcenaria e escultura como profissões distintas e oferece solar e mecânica como alternativas. #186 quer dois ofícios com falas e ações diferentes. | Demonstrar panificação e marcenaria. Um pedido de fornada e a investigação do encaixe de um enfeite exigem decisões distintas e cabem na praça. Escultura de máscara segue candidata da Fasnet. |
| Fatos e cache | #184 lista fatos com níveis de confiança e pendências. #185 aponta cache do TTS por texto e estima custo de geração. #186 limita o cache às falas fixas e pede verificação após gerar. | Curar o lote factual e autorizar cada fala compartilhável. Conversa personalizada segue transitória/privada. A revisão factual cobre enunciados que o teste de datas e nomes não alcança. |
| Primeiro evento | #184 compara Natal e Fasnet, favorece Natal por reuso de barracas, vocabulário e custo de arte. A Fasnet tem identidade regional forte e exercita data móvel. #185 mostra a falta de overlay declarativo atual. | Natal para provar o contrato pequeno, com referência real à oficina de biscoitos e ao artesanato. Fasnet é candidata seguinte para validar datas móveis e ampliar o kit. |
| Época e ausência | #184 sugere ciclo curto ou gatilho voluntário. #186 combina época, reprise e arquivo e aponta a espera de uma reprise anual isolada. | Janela pelo relógio do RPG-26, reprise lógica e arquivo jogável. Mesma recompensa funcional e retorno seguro em todas as portas. |

[Calendário e ofícios #184](pesquisa-calendario-profissoes.md) · [Inventário de identidade, voz e overlay #185](inventario-identidade-voz-overlay.md) · [Conversa e sazonalidade #186](pesquisa-conversa-e-sazonal.md)

## 7. Invariantes para C1

1. **Reentrada (RPG-29, RPG-03).** Criar NPC, confirmar o save, interromper e abrir no mesmo minuto. A identidade, os IDs de relações, o turno em aberto e o ponto resolvido coincidem. Desativar WebGL e verificar que o diário oferece a mesma ação.
2. **Dia de jogo (RPG-29, RPG-03, RPG-28).** Cruzar a meia-noite e passar pelo trabalho, slot alternativo e ausência na agenda. Mudam presença e orientação do diário. Os campos congelados, relações e compromissos aceitos continuam. Pausar e reler no mesmo minuto conserva a projeção.
3. **Atualização de catálogo (RPG-29, RPG-01, RPG-18).** Reordenar listas, subir versão do gerador, aposentar um NPC, alterar agenda e liberar um slot novo. Somente o slot novo é gerado. A pessoa aposentada continua resolvível pelo ID e a quest aberta tem saída. Reaplicar a migração devolve a mesma revisão de identidade e os mesmos direitos.
4. **Dois aparelhos (RPG-29, RPG-01, RPG-31).** Enviar criações concorrentes e o mesmo direito de lembrança por duas rotas. Confirmar um perfil e uma aquisição com procedência. Inverter a ordem de réplica e forçar retry de revisão obsoleta. Após preencher a sequência, ambos leem a mesma voz, perfil, posse e histórico. Offline conectado mostra apenas intenção pendente.
5. **Identidade e voz fixas (RPG-29, RPG-05, RPG-30).** Retirar uma voz e um modelo do catálogo, trocar idioma de UI e emular falha de provedor. O ID resolvido e os traços persistem. A conversa continua por clipe autorizado ou texto. Nenhum seletor procedural roda após a criação.
6. **Diálogo e evidência (RPG-30, RPG-09, RPG-21, RPG-24).** Percorrer as duas profissões em A1 e B1 com revisão da língua. Repetir visita, recarregar e introduzir pergunta fora do pacote e falha de voz. O assunto continua, o limite factual aparece e a mesma ação resolve via texto. Uma tentativa assistida segue assistida, sem segundo crédito no idioma. Cache comum contém só falas curadas.
7. **Montagem e desmontagem (RPG-31, RPG-11, RPG-26, RPG-27).** Ligar e desligar duas vezes, recarregar entre as fases e forçar sobreposição de contextos. Comparar planta, saídas, colisões, snapshot de inventário, quest e vínculos antes/depois. Somente a ocorrência/recibo aceito pode mudar o save. Fechar durante uma visita ou quest devolve ao ponto seguro, com acesso à continuação.
8. **Ausência real e retorno (RPG-31, RPG-26, RPG-28).** Simular meses fora e mudança de fuso. Minutos, vínculos, itens, marca e checkpoint persistem. Avançar o jogo para depois da janela e obter a mesma lembrança funcional pelo arquivo, inclusive sem voz, pagamento ou presença do visitante.
9. **Procedência e avisos (RPG-31, RPG-16, RPG-17, RPG-26).** Comparar conquista de época e arquivo, manter história e propriedade ao guardar/retirar na estante ou álbum e ao repetir o direito. Marca visual não entra em guarda mecânica. Com opt-in desligado, zero avisos. Com opt-in ligado, testar silêncio, orçamento, duplicata e expiração da janela.

**Fatia RPG-03 — #385/#413 (Freiburg, código e fluxo testados):** 24 moradores de elenco fixo com o mesmo relógio/agenda/memória na Cidade e no Mundo beta. Os aceites específicos de RPG-03 foram demonstrados por [quatro horários e recarga](../../../src/lib/rpg/npc/npc.test.ts), [meia-noite, semana, calendário e gravação interrompida](../../../src/lib/rpg/npc/integracao.test.ts), [presença no 3D](../../../src/lib/world/presence.test.ts) e [capturas/medição manhã/noite](../../evidencias/issue-385/mundo/medicao.json). [Fluxo da Cidade e reconhecimento após reload](../../evidencias/issue-385/aventura/verificacao.json). Não fecha geração de identidade/revisões de catálogo (RPG-29), sincronização multi-aparelho nem teste físico.

## 8. Dependências e próximas frentes

| Frente | Consome | Entrega e trabalho em paralelo |
|---|---|---|
| Identidade · RPG-29 | RPG-01 `Npc/Schedule/RegionPack/WorldCommit`, RPG-03, relações/agência RPG-23/28, voz RPG-05 | Registros e agenda testáveis para r7r7t5/r7r7t7. Cidade e voz leem os mesmos IDs. |
| Catálogo de profissões · RPG-30 | `NpcIdentity`, `Dialogue`, `LanguageProfile` e `DirectorQuest` da #176, `QuestGraph/QuestRoute`, `Hint`, `Challenge` | r7r7t5 pode curar fatos, léxico e ações usando fixtures, em paralelo à avaliação de diálogo. `Travel` resolve perfil do destino se a profissão exigir outra região. |
| Qualidade de conversas · RPG-30 | `ProfessionPack`, `Turn/ActionEvidence/LearningEvidence`, RPG-05/09/21/24 | Rubrica, árvore textual, amostras e comparação por visita em paralelo ao catálogo. Integrar com W01 apenas pelo escritor da aprendizagem. |
| Calendário · RPG-31 | `WorldClock/WorldEvent` e avisos RPG-26, reentrada RPG-27, ponto e agenda RPG-01, identidade RPG-29 | r7r7t6 pode fechar edições, rotas e reprise usando o mesmo motor projetado. |
| Kits temáticos · RPG-31 | `SeasonalOverlay`, `RegionPack`, `Point`, RPG-11, W21/W23 | Em paralelo ao calendário, curar props autorizados, cena textual e orçamento de kit. Integrar por pontos já cadastrados. |
| Lembranças · RPG-31 | `Item/Inventory/Collection/Recipe` RPG-16/17, `QuestGraph`, recibo e ocorrência | Autorar histórias, posição de exibição e procedência em r7r7t6. O direito permanece no escritor de mundo. |

A simulação e reconciliação do rastreio cabem a r7r7t7. A revisão de coerência e curadoria cabe a r7r7t8. Cidade e identidade visual seguem a coordenação existente com #122/#141, e o rastreio segue a frente RPG de #137. [Plano de implementação da parte](../../missoes/issue-168/r7r7t4.md)

## 9. Fixtures

| Arquivo | Caso |
|---|---|
| [npc-identidade.exemplo.json](fixtures/npc-identidade.exemplo.json) | Duas âncoras, dois residentes e uma visitante. Agenda, pontos estáveis, elencos fictícios, relação e fato referenciáveis e exemplo de mudança de catálogo. |
| [profissao-padaria.exemplo.json](fixtures/profissao-padaria.exemplo.json) · [profissao-marcenaria.exemplo.json](fixtures/profissao-marcenaria.exemplo.json) | Dois esqueletos com fontes, faixas, ações e falas de limite. |
| [calendario-natal.exemplo.json](fixtures/calendario-natal.exemplo.json) | Uma especialização de evento com overlay, duas ações úteis por quests e saídas de recuperação. |
| [lembranca-lata.exemplo.json](fixtures/lembranca-lata.exemplo.json) · [lembranca-enfeite.exemplo.json](fixtures/lembranca-enfeite.exemplo.json) | Duas aquisições de exemplo, época e arquivo, com procedência e destinos de guarda distintos. |
