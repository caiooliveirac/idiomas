# Parecer de revisão independente — missão #318 (issue #380 · parte r2t6)

- **Escopo revisado:** branch `mission/318` (base `335577b`, integrando #324, #325, #332, #357 e #368).
- **Correções desta rodada:** commits `b871230` e `0a945bc` na branch `agente/380-revisar-integridade-do-srs-pedagogia-e-o`.
- **Arquivos protegidos (D-43):** `src/lib/fsrs.ts`, `src/lib/schedule/**`, `src/lib/events.ts`, `src/contracts/**` e `src/lib/agentInbox.ts` foram auditados sem qualquer modificação.
- **Evidências da revisão:** [docs/evidencias/issue-380/README.md](../evidencias/issue-380/README.md) e script reproduzível [docs/evidencias/issue-380/qa-380.mjs](../evidencias/issue-380/qa-380.mjs).

---

## 1. Resumo executivo

A entrega consolidada da missão #318 cumpre a arquitetura central pedida: o FSRS existente permanece como fonte única de verdade, o inventário vivo evita sistemas paralelos de progresso e a história *A lanterna da segunda cadeira* (especialmente após o polimento da #368) mostra que um objeto com procedência pode sustentar um reencontro genuíno sem virar um quiz de pontuação.

Na revisão adversarial, porém, apareceram **cinco defeitos concretos** em pontos críticos de integridade, segurança e pedagogia — todos reproduzidos, corrigidos e cobertos por testes automatizados nesta rodada:

1. **Glosa em português gravada em `card.de` ao salvar termos do inventário** (`termos.ts` / `cenas.ts`), fazendo NPCs em `Pessoas` falarem português dentro de `<p lang="de">` e do TTS alemão, além de quebrar prompts em `Cards`.
2. **Sessão sincronizada `l-<lang>/rpg/revisao` decidindo nota FSRS** e **falta de validação de `lang`/`cardId`/`resultado`** (`registro.ts`, `runtime.ts`, `inventario/revisao.ts`), permitindo que uma entrada vinda do servidor decidisse a nota ou escrevesse fora de `l-<lang>/…`.
3. **Janela de corrida entre duas abas (`Cards` × `Pessoas`)** quando a gravação do card na store ainda estava em curso e **lacuna em `consultouFonte` para encontros genéricos** (inspecionar o objeto da Bolsa durante um encontro em `Pessoas` não rebaixava a tentativa para `Again`).
4. **Falha de sanitização em `cleanInventory`** para payloads corrompidos (`items: null`, array ou quantidade não finita) e **pronome/data crus** no texto de memória em `cenas.ts`.
5. **Cabeçalho contraditório `"Vamos corrigir"`** em `Encontro.tsx` quando o jogador digitava a palavra certa após consultar a ficha da Bolsa (agora exibe **`Fonte consultada`**).

Depois das correções, toda a verificação (`npm run check && npm run build`, os 9 cenários oficiais de `scripts/rpg/lanterna-e2e.mjs` com `PLAYTEST_368=1` e os 3 cenários adversariais em navegador de `qa-380.mjs`) ficou verde.

---

## 2. Matriz de verificação dos critérios de aceite

| Verificação exigida na issue #380 | Resultado | Detalhes e prova |
| --- | --- | --- |
| `npm run check` e build verde | **passou** | `tsc --noEmit`, `oxlint`, suíte Vitest completa e `npm run build` verdes após os commits `b871230` e `0a945bc`. |
| Testes ponta a ponta (`scripts/rpg/lanterna-e2e.mjs`) | **passou** | Todos os 9 cenários (`good`, `again`, `hard`, `recognition`, `passive`, `future`, `new`, `direct`, `quiet`) aprovados antes e depois das correções, com `due`/`S`/`reps` preservados. |
| Fluxo jogado no app e comparação com capturas | **passou** | Fluxo real executado em Chromium (`qa-380.mjs`, 5 capturas em `docs/evidencias/issue-380/`) e comparado com `docs/evidencias/issue-318/`, `324`, `325`, `357` e `368` (seção 4). |
| Nota do FSRS sai uma vez por recuperação (duplo clique, reload, **duas abas**) | **corrigido com commit** (`b871230`) | Duplo clique e reload já passavam via `travado`, `recibos` e revalidação de `card.last`/`due`. Corrigida a janela de corrida entre duas abas (`Cards` × `Pessoas`) verificando o log de eventos em `jaRevisadoNoLog` (`src/views/rpg/revisao/runtime.ts`). Provado em teste unitário (`revisao.test.ts`) e em duas abas reais no Playwright (`qa-380.mjs` C1 e C3). Ressalva de UI aberta (sem risco ao FSRS): contador `"N na revisão direta"` da aba inativa só atualiza ao recarregar/trocar de aba. |
| Exposição passiva não agenda | **passou** | Inspecionar ficha, ouvir pronúncia, ver tradução, jogar o Capítulo 1 e sair do reencontro sem responder (`Ver a anotação juntos`) emitem apenas eventos de exposição (`rpg_item_term_seen`, `rpg_npc_passive`), sem criar/alterar `due`, `S`, `D`, `reps` nem emitir `review`. Coberto em `inventario/revisao.test.ts`, `lanterna-e2e.test.ts`, `lanterna-e2e.mjs` (`passive`) e `qa-380.mjs`. |
| Resposta não vaza antes da tentativa (glosa, áudio, atributos do DOM e texto do TTS) | **corrigido com commit** (`b871230`, `0a945bc`) | Corrigido vazamento de glosa PT em `card.de` para termos do inventário (`termos.ts`, `cenas.ts`), ampliado `consultouFonte` para qualquer encontro aberto em `Pessoas` (`runtime.ts`) e ajustado o título `"Fonte consultada"` (`Encontro.tsx`). Auditoria de `innerText`, `outerHTML`, todos os atributos HTML, `speechSynthesis.speak` e `/api/tts` em `qa-380.mjs` (C1 e C2) confirma zero vazamento da forma-alvo antes da tentativa. |
| Reconhecimento não é gravado como produção | **passou** | Modo `reconhecimento` grava `modo: 'reconhecimento'`, limita nota a `Hard (2)` (`independente: false`) e `estagio()` nunca promove para `recuperado` ou `automatizado` (teto `compreendido`). Coberto em `revisao.test.ts`, `lanterna-e2e.test.ts` e `lanterna-e2e.mjs` (`recognition`). |
| Mesma palavra em dois idiomas não divide carta nem evidência | **passou** | Isolamento por `l-<lang>/cards`, `l-<lang>/events/<dia>`, `l-<lang>/rpg/revisao` e `cardId` contendo idioma e sentido. Provado em `inventario/revisao.test.ts`, `revisao.test.ts` e no cenário C3 de `qa-380.mjs` (card homógrafo em `fr` permanece intacto após revisão em `de`). |
| Item único ou protegido não duplica nem some | **corrigido com commit** (`b871230`) | Fluxos de compra, entrega, troca `destino-lanterna`, `ops` idempotentes e `reconcileCasa` já protegiam contra duplicação/perda. Corrigido `cleanInventory` em `src/lib/rpg/save.ts` para não quebrar com `items: null`/array nem aceitar quantidades não finitas (`Infinity`/`NaN`), com teste em `inventario.test.ts`. |
| Entradas vindas do servidor ou do LLM não decidem nota nem escrevem fora de `l-<lang>/…` | **corrigido com commit** (`b871230`) | Não existe LLM decidindo nota (`avaliar.ts` é determinístico). Porém, `finalizarEncontro` confiava em `alvo`/`formas`/`reconhecimentoAceita` vindos do documento sincronizado `l-<lang>/rpg/revisao`, e `exporTermos`/`adicionarTermos`/`caminho`/`runtime.ts` aceitavam `lang` inválido (travessia de caminho). Corrigido com validação estrita em `LANGS`, sanitização de `cardId`/`resultado` em `limpar()` e rederivação autoritativa das formas aceitas a partir do card local ou do momento curado em `finalizarEncontro`, com testes em `inventario/revisao.test.ts` e `revisao.test.ts`. |
| Sem voz e sem LLM o reencontro roda em texto | **passou** *(com ressalva UX aberta)* | Todo o reencontro e os encontros de `Pessoas` operam integralmente em texto sem `speechSynthesis`, `/api/tts`, microfone ou LLM (`lanterna-e2e.mjs` caso `quiet` e `qa-380.mjs`). **Aberto com motivo (UX):** `Encontro.tsx` dispara `speak()` sem checar disponibilidade de voz, empilhando toasts `"A voz do sistema falhou (synthesis-failed)."` em ambientes sem vozes instaladas (seção 6). |

---

## 3. Correções aplicadas nesta revisão

### Commit `b871230` — Integridade de cards do inventário, validação de sessão e corrida entre abas
- **`src/lib/rpg/inventario/termos.ts` (`novoCard`):** gravou `de: ''` e `pt: t.glosa` (mantendo a tradução da frase em `ctx.tr = t.traducao`), em vez de colocar a glosa portuguesa em `de` e a frase traduzida inteira em `pt`. Isso corrige tanto os encontros em `Pessoas` quanto os modos `type`/`bricks`/`cloze` em `Cards`.
- **`src/lib/rpg/revisao/cenas.ts` (`DICAS`, `criarCena`, `dataPt`):**
  - Adicionadas descrições curadas em alemão (A0 e B1, sem vazar o lema) para 11 termos do inventário de Freiburg (`pfand`, `gluehweintasse`, `kruste`, `kassenbon`, `rueckgeld`, `lupe`, `laterne`, `tuete`, `brotform`, `krater`, `schluesselbund`);
  - Adicionada guarda contra cards legados do inventário já salvos antes desta correção, impedindo que uma glosa em português em `c.de` seja exibida ou lida no TTS alemão;
  - Corrigido o texto de memória de `"Ele lembra... (YYYY-MM-DD)"` para `"${WORLD_NPCS[p.npc].nome} lembra... (dd/mm/aaaa)"`.
- **`src/lib/rpg/inventario/revisao.ts` (`exporTermos`, `adicionarTermos`):** validado `lang` contra `LANGS`, impedindo escrita de chaves fora de `l-<lang>/…`.
- **`src/lib/rpg/revisao/registro.ts` (`langValido`, `caminho`, `limpar`, `contextoMeta`):** validação de `lang`, rejeição de `cardId` com travessia de caminho, tipagem estrita de `formas`/`pistas`/`opcoes`, descarte de `resultado` adulterado (ex.: `grade: 4`) e proteção contra `dificuldade` não finita.
- **`src/views/rpg/revisao/runtime.ts` (`jaRevisadoNoLog`, `carregarRevisao`, `finalizarEncontro`):**
  - Validação de `lang` em todos os pontos de entrada;
  - Bloqueio de segunda nota quando o log de eventos já registra `review` para `cardId` com `ev.id === reviewId(e)` ou `ev.t > (e.last ?? 0)` (fecha corrida `Cards × Pessoas` em duas abas);
  - Detecção de `consultouFonte` estendida de encontros curados para **qualquer** encontro aberto sem resultado (consultar a ficha do objeto na Bolsa durante um pedido em `Pessoas` passa a rebaixar a tentativa para `Again`);
  - Rederivação autoritativa de `alvo`, `formas` e `reconhecimentoAceita` a partir do card real local (`formasAceitas(c, lang)`) ou do momento curado (`momentoCurado`) na hora de avaliar, impedindo que um documento sincronizado adulterado decida a nota.
- **`src/lib/rpg/save.ts` (`cleanInventory`):** proteção contra `items: null`, arrays e quantidades não finitas.
- **Testes adicionados (+8 testes unitários):** em `src/lib/rpg/inventario/revisao.test.ts`, `src/lib/rpg/inventario/inventario.test.ts` e `src/lib/rpg/revisao/revisao.test.ts`.

### Commit `0a945bc` — Título coerente ao consultar a fonte em `Encontro.tsx`
- **`src/views/rpg/revisao/Encontro.tsx`:** quando `r.grade === 1` e `s.consultouFonte === true`, o cabeçalho do retorno passa de `"Vamos corrigir"` para **`"Fonte consultada"`** (evitando dizer "Vamos corrigir" imediatamente acima de `Sua resposta: Pfand` / `Forma de referência: Pfand`). Validado em `docs/evidencias/issue-380/04-pfand-consultou-fonte-again.png`.

---

## 4. Comparação entre o app jogado e as capturas anteriores

Comparando o app executado nesta rodada com `docs/evidencias/issue-318/r2t5/`, `issue-318/t2/`, `issue-324/`, `issue-325/`, `issue-357/` e `issue-368/`:

- **Consistente com o entregue:** o polimento da #368 (`r2t5` / `issue-368/depois`) realmente elevou muito a qualidade do reencontro da Lanterna — a tela da `RespostaSommer` tira o peso escolar do recibo, o encadeamento com a escolha de guardar a lanterna ou a foto funciona com naturalidade e a procedência na Bolsa/Estante confere com as capturas de #324 e #357.
- **Lacunas reveladas ao jogar fora do caminho feliz gravado antes:**
  1. Nenhuma captura anterior havia levado um termo salvo da ficha de item (como `Pfand` da `die Glühweintasse`) até um encontro em `Pessoas`: ao jogar esse fluxo real, apareceu o vazamento de glosa PT dentro do `<p lang="de">` de Toni Wehrle (corrigido e comprovado em `03-toni-pfand-alemao-puro.png`).
  2. Ao consultar a ficha do item durante esse encontro, `consultouFonte` não disparava para pedidos genéricos, e depois de corrigi-lo o cabeçalho dizia `"Vamos corrigir"` mesmo com a grafia certa (`04-pfand-consultou-fonte-again.png` mostra o estado já corrigido).
  3. Ao abrir duas abas simultâneas (`02` e `05`), o FSRS permaneceu íntegro após a correção, mas ficou evidente o contador `"1 na revisão direta"` ainda visível na aba `Pessoas` até recarregar (`05-corrida-cards-npc-sem-duplicar.png`) e o empilhamento do toast preto `"A voz do sistema falhou (synthesis-failed)."` sobre o rodapé (`02-duas-abas-nota-unica.png`).

---

## 5. Leitura das cenas de reencontro como jogador (onde ainda parece cobrança de exercício)

### 5.1 Reencontro da Lanterna (`src/views/rpg/revisao/Encontro.tsx` e `src/lib/rpg/packs/lanterna.ts`)

O arco emocional de Frau Sommer, a volta que lembra a escolha anterior (`cenaDaVolta`) e o recibo falado (`RespostaSommer`) soam como diálogo de verdade. Ainda assim, **três momentos quebram a imersão com linguagem de prova escolar**:

1. **Rótulos e botões da pergunta (`Encontro.tsx:97, 103, 110, 121-122`):** enquanto Frau Sommer segura o cartão e o lápis, a interface imediatamente abaixo usa jargão de avaliação (`com nota`, `sem nota`, `pista`, `reconhecimento, sem produção em alemão`). A explicação das regras já existe em `Opções de estudo` (`Encontro.tsx:128-130`), então o texto principal pode ficar no universo da oficina:

| Elemento atual | Por que soa como exercício | Sugestão concreta de fala / rótulo |
| --- | --- | --- |
| `O que você diria a Sommer? (em alemão)` | Comando de questão discursiva | `O que você dita para o cartão dela? (em alemão)` |
| `Ouvir a pista` | Chama a lembrança da foto de "pista" | `Ouvir de novo o comentário sobre a foto` (ou `Ouvir a Frau Sommer`) |
| `Não lembrei (com nota)` | Parentético de prova (`com nota`) quebra o tom da cena | `Deu branco — vamos procurar a anotação` *(a regra de nota fica na linha auxiliar / `Opções de estudo`)* |
| `Ver a anotação juntos (sem nota)` | Mesmo problema (`sem nota`) no botão principal | `Prefiro só acompanhar — abra a anotação comigo` *(com subtítulo discreto `sem alterar sua revisão`)* |
| `O que a frase queria dizer? (reconhecimento, sem produção em alemão)` | Termo técnico de SLA no meio do diálogo | `O que você acha que a gravação queria dizer?` *(nota técnica discreta abaixo: `Conta como reconhecimento de sentido`)* |

2. **Eco em dois compassos ao continuar a conversa (`Encontro.tsx:144-165` → `lanterna.ts:173-182`):** `RespostaSommer` já encerra com a fala completa de Frau Sommer citando a gravação (`„Ja, genau! Ein Platz ist frei. Danke. So kommt es wieder ans Fenster.“` ou `„Moment, hier steht es: Ein Platz ist frei. Ich musste auch nachsehen.“`). Ao clicar em **`Continuar a conversa`**, o nó seguinte (`lembrou` ou `anotacao`) abre com Frau Sommer **repetindo a mesma frase e anunciando o envelope de novo** (`„Ein Platz ist frei. So. Jetzt lesen wir den Brief.“` / `„Da ist unser Zettel: Ein Platz ist frei. Jetzt der Brief.“`).
   - **Sugestão concreta:** quando o nó `lembrou` ou `anotacao` vier logo depois do recibo de `RespostaSommer`, cortar a repetição da inscrição e seguir direto para o gesto de abrir o envelope:
     - **A0 (`lembrou` pós-reencontro):** *„Gut, der Zettel liegt am Fenster. Jetzt öffnen wir endlich den Brief.“* („Pronto, o cartão já está na janela. Agora vamos finalmente abrir a carta.“)
     - **B1 (`lembrou` pós-reencontro):** *„So, das Kärtchen hat wieder seinen Platz am Fenster. Jetzt bin ich wirklich gespannt, was Emils Tochter schreibt.“* („Pronto, o cartão voltou para o lugar dele na janela. Agora estou mesmo curiosa para saber o que a filha de Emil escreve.“)
     - **A0/B1 (`anotacao` pós-reencontro):** *„Ich lege die Karte gleich ans Fenster. Kommen Sie, lesen wir erst den Brief.“* („Vou pôr o cartão na janela já já. Venha, vamos ler a carta primeiro.“)

3. **Salto inesperado para a foto ao escolher reconhecimento (`registro.ts:72` + `Encontro.tsx:124`):** clicar em `"Lembro do sentido, não das palavras"` quando `pistas === 0` eleva `pistas` para `1` automaticamente, fazendo surgir o bloco da fotografia sem que o jogador tenha clicado em `"Olhar a foto"`.
   - **Sugestão concreta:** manter o reconhecimento independente da exibição da foto, ou mudar a fala de transição da foto para *"Sommer vira a foto só para situar a conversa"* — assim o aparecimento da imagem faz sentido na cena.

### 5.2 Encontros genéricos em `Pessoas` (`src/lib/rpg/revisao/cenas.ts` e `Encontro.tsx`)

Enquanto `encomendaPao` (`cenas.ts:142-147`) já soa como uma situação de padaria, os seis `MODELOS` genéricos (`cenas.ts:16-46`) e a moldura de `Encontro.tsx:58-87, 113, 118` ainda deixam a impressão de **flashcard com avatar**:
- Cabeçalho técnico `IDENTIFICAÇÃO · A0/A1`;
- Falas abstratas como `„Guten Tag! Ich brauche Ihre Hilfe. Sagen Sie mir das Wort, bitte.“`, `„Hören Sie bitte zu. Welches Wort suche ich?“`, `„Schauen Sie mal. Wie heißt das?“`;
- Instrução de prova `Identifique pelo nome em alemão, sem alternativas.`, placeholder `Termo (artigo opcional)`, botão `Entregar resposta`, e selos em destaque `Você lembrou! [Bom · Good]` / `Vamos corrigir [De novo · Again]`.

**Sugestões concretas de falas situadas por NPC** (mantendo a descrição segura sem vazar o alvo):

- **Toni Wehrle (`identificar` / `pedido-escrito`, banca do Weihnachtsmarkt):**
  - *Antes:* `„Schauen Sie mal. Wie heißt das? Man zahlt es für eine Tasse oder Flasche und bekommt es zurück.“`
  - *Sugestão (A0):* `„Ich schreibe gerade die Schilder für den Stand. Wie schreibt man das nochmal? Man zahlt es für eine Tasse oder Flasche und bekommt es zurück.“` *(„Estou escrevendo as plaquinhas da banca agora. Como se escreve aquilo mesmo? A pessoa paga pela caneca ou garrafa e recebe de volta.“)*
- **Frau Hug (`pedido-falado` / `compra-entrega`, padaria):**
  - *Antes:* `„Guten Tag! Ich brauche Ihre Hilfe. Sagen Sie mir das Wort, bitte.“`
  - *Sugestão (A0):* `„Kurz bevor die nächsten Kunden kommen — ich lese den Zettel hier kaum. Was gehört noch in die Tüte? …“` *(„Rapidinho, antes que os próximos clientes cheguem — quase não entendo este bilhete. O que mais vai no pacote? …“)*
- **Herr Meier (`pedido-escrito`, caixa do mercado):**
  - *Antes:* `„Hier ist ein Zettel. Bitte schreiben Sie das Wort auf.“`
  - *Sugestão (A0):* `„Die Kundin möchte eine ordentliche Quittung. Welches Wort trage ich hier unten ein? …“` *(„A cliente quer um comprovante certinho. Qual palavra eu anoto aqui embaixo? …“)*
- **Dr. Albrecht (`escuta` / `descrever`, observatório):**
  - *Antes:* `„Hören Sie bitte zu. Welches Wort suche ich?“`
  - *Sugestão (B1):* `„Die Schulklasse fragt heute Abend bestimmt danach, und ich möchte das richtige Wort an die Tafel schreiben. Woran denken Sie bei dieser Beschreibung? …“` *(„A turma da escola certamente vai perguntar disso hoje à noite, e eu quero pôr a palavra certa no quadro. O que lhe vem à mente com esta descrição? …“)*
- **Moldura de `Encontro.tsx` nos pedidos genéricos:** trocar `Entregar resposta` por `Responder a ${npc.nome}`, remover a linha `Identifique pelo nome em alemão, sem alternativas.` (já basta o rótulo do campo `Como você diria em alemão?`), e mover o selo `[Bom · Good]` / `[De novo · Again]` e `Agenda de Cards atualizada` para dentro de `<details>Registro da revisão</details>`, no mesmo padrão já bem resolvido de `RespostaSommer`.

---

## 6. Achados menores abertos e limitações

### Achados abertos (não alterados nesta rodada para manter foco e escopo)
1. **Toast repetitivo de falha de TTS offline em `Encontro.tsx` (UX média):** ao abrir um encontro em `RevisaoPessoas` ou clicar em `Ouvir…`, `falar()` chama `speak()` sem pré-checagem, empilhando toasts `"A voz do sistema falhou (synthesis-failed)."` em ambientes sem vozes locais (visível em `02-duas-abas-nota-unica.png` e `04-pfand-consultou-fonte-again.png`). Em `Inventario.tsx` o aviso offline é discreto e não obstrui a tela.
2. **Contador `"N na revisão direta"` desatualizado em segunda aba aberta (UX baixa, sem impacto no FSRS):** se a Aba B revisa um card em `Cards` enquanto a Aba A está em `Pessoas`, a Aba A bloqueia corretamente a segunda nota (comprovado em `05-corrida-cards-npc-sem-duplicar.png`), mas `L(lang).cards` em memória na Aba A só reflete o novo total após recarregar ou reabrir a aba.
3. **Aviso de persona sem voz em `guided.test.ts` (baixo impacto):** a suíte registra `[voz] NPC sem persona: objetos-freiburg/freiburg-frau-vogt` durante a verificação de vozes guiadas.
4. **Cenas genéricas ainda escolarizadas e eco em `lembrou`/`anotacao`** (detalhados na seção 5).

### Limitações estruturais conhecidas
- **Curadoria somente em alemão (`de`):** o adaptador recusa gerar diálogos em alemão para outros idiomas (`if (lang !== 'de') return null`), caindo com segurança na revisão direta em `Cards`, mas os outros 24 idiomas ainda não possuem perfis nem fichas curadas.
- **Primeira revisão voluntária em `Cards`:** adicionar um termo da ficha da Bolsa cria o card sem `due` (justamente para respeitar "exposição passiva não agenda"). O reencontro por NPC só acontece depois que o jogador realiza uma primeira revisão em `Cards` e o card vence.
- **Avaliador puramente lexical:** garante auditabilidade e zero dependência de LLM, mas rejeita respostas conversacionais completas que contenham a expressão alvo (ex.: `"Ich glaube, da stand: Ein Platz ist frei"`).
- **Persistência remota multi-dispositivo:** `l-<lang>/rpg/inv` e `l-<lang>/rpg/inv-hist` continuam com sincronização *last-writer-wins* (sem transação distribuída entre aparelhos offline simultâneos).
- **Limites de teste no container:** não há microfone físico, serviço ElevenLabs ao vivo nem GPU (WebGL rodou por software em Chromium headless); ditado e áudio de rede foram verificados apenas em nível de fallback e contrato.

---

## 7. Backlog priorizado (4 itens)

1. **Integrar #318 com a missão #317 (fachadas, interiores e transições)**
   - Um dry-run de merge (`git merge-tree HEAD origin/mission/317`, ref `8055e6c`) mostrou integração limpa na maior parte do código, com **apenas 3 conflitos pontuais** a resolver no merge: `src/lib/rpg/stories.ts`, `src/lib/rpg/stories.test.ts` e `src/views/rpg/Adventure.tsx` (onde a #317 extraiu `Challenge` para `src/views/rpg/Challenge.tsx`).
   - **Alinhamento de lugares e IDs:** conectar `objetosDoLugar(lugarId)` e `fichaDoItem(itemId)` (`src/lib/rpg/inventario/index.ts`) aos interiores/atividades de #317 (`StoryStage.tsx` e `activities/registry.ts`). Hoje `places.ts` da #317 já mapeia `werkstatt`, `antiquariat` e `archiv`, mas `de-altstadt/lot/baeckerei` ainda está sem `rpgPlaceId` e nomeado *Bäckerei Schmidt* (enquanto #318 usa `baeckerei` / *Bäckerei Pfaff*); além disso, manter o balcão do *Antiquariat Brandt* distinto de `de-altstadt/lot/antiquariat-archiv` (*Leseraum*), evitando colidir cenas da Lanterna com o interior da sala de leitura.
   - Permitir iniciar ou continuar `ReencontroHistoria` diretamente ao entrar na oficina (`werkstatt`) na cena 3D/interior da #317, mantendo o Diário como atalho opcional.

2. **Lapidar o tom conversacional dos encontros e o fallback silencioso de voz**
   - Aplicar as sugestões da seção 5 em `Encontro.tsx`, `lanterna.ts` e `cenas.ts` (remover `com nota`/`sem nota`/`pista` dos botões principais da Lanterna, eliminar a repetição entre `RespostaSommer` e `lembrou`/`anotacao`, situar as falas de `MODELOS` por NPC e recolher a tag FSRS em `<details>` nos encontros genéricos).
   - Substituir a chamada crua a `speak()` em `Encontro.tsx` por checagem/fallback inline consistente com `voz.ts`/`Inventario.tsx`, eliminando o empilhamento de toasts `synthesis-failed` offline.

3. **Atualização reativa entre abas e cobertura de personas**
   - Escutar `window.addEventListener('storage', …)` (ou canal equivalente do store) em `RevisaoPessoas` para atualizar `L(lang).cards` e o contador `"N na revisão direta"` sem exigir reload quando o usuário revisar em `Cards` noutra aba.
   - Cadastrar a persona/voz ausente de `freiburg-frau-vogt` para eliminar o aviso em `guided.test.ts`.
   - Avaliar uma ação explícita e opt-in na ficha de item (ex.: *"Testar minha memória agora"*, claramente distinta da leitura passiva) para reduzir o atrito entre salvar um termo da Bolsa e tê-lo agendado para reencontro.

4. **Tolerância conversacional determinística e expansão controlada de idiomas**
   - Permitir no avaliador determinístico (`src/lib/rpg/revisao/avaliar.ts`) que respostas contendo uma moldura conversacional curta em volta da forma aceita (ex.: `"Ich glaube, Ein Platz ist frei"`) sejam aceitas com regra explícita e auditável (ainda sem delegar nota a LLM).
   - Estruturar um segundo pacote de perfis/dicas em outro idioma (ex.: `fr` ou `es`) usando o mesmo contrato isolado por `l-<lang>/…`, sem traduzir mecanicamente os NPCs de Freiburg.
