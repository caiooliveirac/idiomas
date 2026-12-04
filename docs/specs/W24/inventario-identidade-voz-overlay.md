# W24 · Inventário: identidade persistente de NPC, voz estável e overlays (RPG-29, RPG-30, RPG-31)

Parte r7r7t2 da missão #168 (issue #185). Só documento: nenhum arquivo fora de `docs/` foi alterado.

**Revisão lida.** As linhas citadas são de `origin/main` em `320cdef` (04/12/2026), que é o código no ar e já tem o núcleo `src/lib/rpg/` (PR #201, #205) e as falas dirigidas (PR #196). A branch `mission/168` partiu de uma base anterior. Nela, `src/lib/world/worlds.ts`, `src/lib/world/kit.json`, `src/views/world3d/build.ts`, `src/views/world3d/engine.ts`, `src/lib/game/city.ts`, `src/lib/scenario/*` e `server/syncMerge.mjs` são idênticos aos da main, então as linhas batem. Os arquivos abaixo só existem ou só têm estas linhas na main: `src/lib/rpg/*`, `src/lib/world/scenes.ts`, `src/lib/voices.ts`, `src/lib/speech/eleven.ts`, `server/tts.mjs`, `src/lib/sync.ts`, `src/lib/store.ts`, `src/views/World3D.tsx`, `src/views/Missions.tsx`, `src/data/voices.json`, `audio/de/npc/*`, `src/sw/*`, `scripts/audio/direct.mjs`. Para conferir: `python3 docs/evidencias/issue-185/confere-citacoes.py <checkout da main>`.

**Legenda.** **Existe**: está no código e funciona para o que o requisito pede. **Existe em parte**: há uma peça reaproveitável, mas falta algo que o requisito exige. **Não existe**: não há código.

**O que não se repete aqui.** Campanha, XP e fronteiras de módulo estão no inventário `r2t1` (#172). Formatos de desafio e evidência por ação, no `r5r5t2` (#179). Motor de eventos e avisos, no `r6r6t2` (#181). Os três ainda não estavam na branch quando este documento foi escrito e são citados pelo nome do dossiê. Custos e latência de voz vêm de [`02-voz-elevenlabs.md`](../../research/freiburg-viva/02-voz-elevenlabs.md) (t2, #170). Datas do calendário e fatos das profissões vêm de [`pesquisa-calendario-profissoes.md`](pesquisa-calendario-profissoes.md) (r7r7t1, #184). Reaproveitamento do cenário para 1845 está em [`pesquisa-episodios-historicos.md`](pesquisa-episodios-historicos.md) (r6r6t1, #180).

## 1. Resumo

1. **Não há identidade de NPC no save.** Nome, lugar, aparência e voz são constantes no código, indexadas por papel ou por missão. O que parece estável hoje é estável porque nada é sorteado e nada é gravado. Um residente procedural não tem onde morar.
2. **A mesma pessoa tem até seis chaves.** A feirante é `mercado` na planta, `frau-yilmaz` no núcleo RPG, `feirante` no W06, `baker` na aparência, `yilmaz-*` nos mp3 e "Frau Yilmaz · Marktstand" na placa. Só a voz tem uma ponte entre duas delas. A memória do W06 e o progresso da quest do núcleo não sabem que falam da mesma pessoa.
3. **A voz já é fixa por NPC no site, com três furos.** O mapa `npcs` do `voices.json` fixa a voz. Quem não está no mapa recebe uma voz por `hash % tamanho do elenco`, que muda quando o elenco muda. O Artifact ignora a voz do NPC. A fala pronta é achada pelo texto exato, então corrigir uma vírgula troca a gravação.
4. **O motor 3D monta a cena uma vez.** Só os moradores podem ser refeitos com a cena aberta. Trocar a planta recria o motor e devolve o jogador ao ponto inicial. Não há luz pontual, dia e noite, som ambiente nem troca de material em tempo de execução.
5. **O que já serve.** O cache de TTS por hash, as 37 falas commitadas, o elenco de 11 vozes alemãs, o carregamento tardio do pacote HD (prova de que objetos entram depois do primeiro quadro), o inventário idempotente do núcleo RPG, o campo `ausentes` do motor de quest com o teste de "sem este NPC" do validador, e a memória narrativa do W06.

## 2. Como os NPCs são definidos, posicionados e persistidos hoje

Há quatro famílias de NPC no código. Nenhuma tem documento próprio no save.

| Família | Onde nasce | ID usado | Nome | Lugar | Aparência | Voz | Persistência |
|---|---|---|---|---|---|---|---|
| Morador da Campanha (até 6) | `npcs()` deriva do estado do dia: uma entrada por missão do dia, uma pelo primeiro combo aberto, a domadora, o guarda (`src/lib/game/city.ts:62-93`) | `q-<tipo>`, `c-<combo>`, `leech`, `guarda` (`src/lib/game/city.ts:73`, `:78`, `:83`, `:89`) | por papel, tabela fixa em alemão (`src/lib/world/worlds.ts:140-143`) e em espanhol (`src/lib/world/worlds.ts:240-243`) | por papel, perto da porta do prédio (`src/lib/world/worlds.ts:437-440`, `:445-462`) | por papel (`src/lib/world/worlds.ts:145-155`) | por papel, via `npcAlias` e `npcs` (`src/data/voices.json:121-136`, `:153-167`) | nenhuma |
| Morador de missão W06 (3 por cidade) | lista fixa na planta (`src/lib/world/worlds.ts:190-194`) | o id da missão: `consulta`, `pitch`, `mercado` (`src/lib/world/worlds.ts:41`) | fixo na planta | coordenada fixa | `Look` fixo; a feirante usa o modelo `baker` | chave = id da missão (`src/data/voices.json:122-124`) | nenhuma no mundo; ver "personagem W06" |
| Personagem W06 | elenco da missão (`src/lib/scenario/types.ts:19`; ex. `feirante` em `src/data/missions/mercado.ts:15`) | `char` da missão | **gerado pelo LLM** na primeira sessão e gravado (`src/views/Missions.tsx:107-111`) | não tem | não tem | não tem | `l-<lang>/scn/chars/<char>` (`src/lib/scenario/store.ts:4`, `:48`) |
| NPC do núcleo RPG | arestas da quest-piloto (`src/lib/rpg/quest.ts:17`) | `frau-yilmaz`, `herr-meier`, `herr-brandt`, `mme-laurent`, `theo-laurent` (`src/lib/rpg/pilot.ts:94-118`, `:137-150`) | só no texto da aresta | não tem lugar no mundo: nenhum deles aparece em `worlds.ts` | não tem | `herr-meier` e `herr-brandt` no mapa (`src/data/voices.json:134-135`); `frau-yilmaz` por alias para `mercado` (`src/data/voices.json:166`); os dois franceses em `src/data/voices.json:243-246` | nenhuma do NPC; o progresso da quest fica em `rpg/quest-<id>` (`src/lib/rpg/save.ts:10-11`) |

### 2.1 IDs e seeds

- **Existe em parte.** O ID do morador da Campanha é o ID do desafio. `q-ler` é "a missão de leitura de hoje", e a bibliotecária só existe no mundo no dia em que há missão de leitura (`src/lib/game/city.ts:70-74`). É um papel com pendência, e some quando a pendência some.
- **Existe em parte.** O ID do morador de missão é o da missão (`src/lib/world/worlds.ts:41`). Um NPC com duas missões, ou uma missão com dois NPCs, não cabe no tipo.
- **Não existe.** Seed de NPC. Não há `Math.random` em `src/lib/world/` nem em `src/lib/game/city.ts`. Há três funções de hash de texto sem ligação entre si: FNV-1a em `src/lib/voices.ts:57-61`, outro FNV-1a que alimenta um gerador `mulberry32` a partir de uma semente de texto em `src/lib/schedule/agenda.ts:58-63` (arquivo protegido pela D-43: reusar a ideia, não importar de lá) e um hash ×31 em `src/views/world3d/hud/realLines.ts:19-21`. Há outro `mulberry32`, com semente numérica gravada no save, em `src/lib/experiments.ts:27`: é o precedente certo para "sorteio reprodutível a partir do que está gravado".
- **Não existe.** Tabela que ligue `mercado` ↔ `frau-yilmaz` ↔ `feirante`. O único elo é o alias de voz (`src/data/voices.json:166`).

### 2.2 Posição

- **Existe.** Moradores de missão têm coordenada fixa, testada contra obstáculos (`src/lib/world/worlds.ts:190-194`; `src/lib/world/worlds.test.ts:59`).
- **Existe em parte.** Moradores da Campanha ficam a 1,6 m da porta do prédio do papel (`src/lib/world/worlds.ts:447-454`). Quando dois papéis dividem a porta, o segundo é empurrado de 2,2 em 2,2 m na ordem da lista (`src/lib/world/worlds.ts:455-459`). A posição depende de quem mais está na lista naquele dia: a Dompteurin fica num lugar com a Arquivistin presente e em outro sem ela.
- **Não existe.** Agenda por hora, endereço de moradia, lugar alternativo. O motor de quest já aceita uma lista `ausentes` e recusa a aresta com o motivo (`src/lib/rpg/quest.ts:75`, `:94`), mas ninguém preenche essa lista.
- **Não existe.** Posição do jogador entre sessões. O motor sempre começa no `spawn` da planta (`src/views/world3d/engine.ts:160`).

### 2.3 Aparência

- **Existe.** `Look` é modelo do kit mais cores por nome de material (`src/lib/world/worlds.ts:45`). O conjunto de modelos é uma união fechada de dez nomes, mapeada para arquivos em `src/views/world3d/build.ts:404-411`.
- **Existe em parte.** No site, com o pacote HD, sete modelos trocam para corpos realistas (`src/views/world3d/build.ts:423`, `:429-437`). Nesses a textura é assada e as cores do `Look` são ignoradas (`src/views/world3d/build.ts:461-466`). Consequência: a Arquivistin, a Schreiberin e a Reisende usam o mesmo modelo `woman` (`src/lib/world/worlds.ts:146`, `:150`, `:154`) e, no site com HD, ficam com o mesmo corpo e a mesma roupa. A diferença visual entre elas só existe no kit leve.
- **Existe em parte.** A feirante tem corpo próprio gerado (`baker` em `src/lib/world/meshy-npcs.json:3`), só no pacote HD. Sem ele cai no vestido do kit (`src/views/world3d/build.ts:410`). O mesmo arquivo já descreve três corpos-base de figurante (`src/lib/world/meshy-npcs.json:25`, `:47`, `:69`), ainda sem uso na planta.
- **Não existe.** Aparência gravada por NPC. Sem arquivo, o boneco vira uma cápsula (`src/views/world3d/build.ts:444-453`), sem aviso.

### 2.4 Voz

Detalhe na seção 5. Em resumo: **existe** voz fixa por chave de NPC no site; **não existe** `voiceId` gravado por NPC no save.

### 2.5 Caminhos de save que tocam em NPC

| Caminho | Conteúdo | Fusão no sync | Situação para RPG-29 |
|---|---|---|---|
| `l-<lang>/scn/chars/<char>` | nome, traços, relação −3…3, encontros, até 40 lembranças (`src/lib/scenario/types.ts:148-153`; `src/lib/scenario/memory.ts:7`, `:37-43`) | documento inteiro, o mais recente vence (`server/syncMerge.mjs:20-25`, `:91-93`) | **existe em parte**: é a única memória por personagem; a chave é o papel na missão, não a pessoa |
| `l-<lang>/game/avatar` | modelo do jogador (`src/views/World3D.tsx:145-148`) | o mais recente vence | **existe** |
| `l-<lang>/voice` | narração e segunda voz do idioma (`src/lib/voices.ts:18-23`, `:35-37`) | o mais recente vence, com `t` do aparelho (`src/lib/sync.ts:49`) | **existe**, mas é voz do idioma, não de NPC |
| `rpg/inv` | inventário único e lista de operações aplicadas (`src/lib/rpg/save.ts:10`, `:13-19`) | o mais recente vence | **existe em parte**: ver 3.3 |
| `rpg/quest-<id>` | nó atual, flags, checkpoint, evidências (`src/lib/rpg/save.ts:11`, `:21-32`) | o mais recente vence | **existe em parte**: a quest cita o NPC só por texto de id |
| `l-<lang>/game/*` | missões do dia, fera, troféus (`src/views/CampaignDepth.tsx:20`, `:43`, `:138`) | o mais recente vence | não guarda nada de NPC |

Não há `l-<lang>/…/npc/…`. O cabeçalho de `src/lib/store.ts:2-11` lista os caminhos conhecidos e nenhum é de NPC. A regra do repositório pede `l-<lang>/…` para tudo que é do idioma; a D-91 abriu uma exceção consciente para o inventário do personagem, que é um só para todas as regiões (`src/lib/rpg/save.ts:1-4`).

## 3. O que quebraria a identidade hoje

### 3.1 Recarga

| O que acontece | Evidência | Situação | O contrato precisa garantir |
|---|---|---|---|
| Nomes, lugares fixos e vozes mapeadas voltam iguais, porque são constantes | `src/lib/world/worlds.ts:140-143`, `:190-194`; `src/data/voices.json:121-136` | existe | para âncoras, o catálogo continua sendo a fonte; o save guarda só o estado |
| O jogador volta ao ponto inicial | `src/views/world3d/engine.ts:160` | não existe | última posição e região no save, com retorno seguro ao `spawn` se o ponto deixou de ser válido |
| O aceno "já cumprimentei" zera | `src/views/world3d/engine.ts:164`, `:437-438` | não existe | "já nos conhecemos" vem do save, não da memória do motor |
| A fala pronta de acerto, erro e despedida é sorteada a cada vez | `src/lib/speech/eleven.ts:108` | existe (variação desejada) | variação de fala pode ser aleatória; identidade não |
| Um residente procedural seria regerado a cada abertura | não há onde gravá-lo (2.5) | não existe | perfil gravado na primeira criação e nunca recalculado |

### 3.2 Mudança de dia

| O que acontece | Evidência | Situação | O contrato precisa garantir |
|---|---|---|---|
| O conjunto de moradores muda com as missões do dia: sem missão de leitura, não há bibliotecária na praça | `src/lib/game/city.ts:70-74` | quebra | âncora existe todos os dias; a pendência é uma marca sobre ela |
| A posição de um morador muda conforme a lista do dia | `src/lib/world/worlds.ts:455-459` | quebra | endereço por NPC; desvio só por agenda declarada |
| A frase humana do morador muda por dia, com semente `tipo:id|data` | `src/views/World3D.tsx:232`; `src/views/world3d/hud/realLines.ts:14-22` | existe (desejado) | conteúdo do dia pode girar por data; a data entra na semente do conteúdo, nunca na da identidade |
| "Hoje" é a data local do aparelho | `src/lib/text.ts:29-30` | existe em parte | dia de jogo definido uma vez (relógio do jogo, a cargo do contrato de eventos do r6r6t4), para dois aparelhos em fusos diferentes não verem dias diferentes |
| A relação do W06 não decai com o tempo; a recência só ordena lembranças | `src/lib/scenario/memory.ts:16-21`, `:37-43` | existe | manter: nenhuma perda por ausência (RPG-23, RPG-31) |

### 3.3 Sync entre aparelhos

| O que acontece | Evidência | Situação | O contrato precisa garantir |
|---|---|---|---|
| Personagem W06 criado em dois aparelhos antes do primeiro sync recebe dois nomes diferentes do LLM; o gravado por último vence e o outro aparelho vê o personagem "trocar de nome" | `src/views/Missions.tsx:107-111`; `server/syncMerge.mjs:91-93` | quebra | identidade gravada uma vez: na fusão, vence a criação mais antiga, e campos de identidade nunca são sobrescritos |
| Lembranças e relação do mesmo personagem gravadas em dois aparelhos: um lado se perde inteiro | `src/lib/scenario/store.ts:48`; `server/syncMerge.mjs:20-25` (só card, dia e eventos se fundem) | quebra | estado relacional como log de fatos com id (união, como os eventos) ou fusão por campo |
| `rpg/inv` é um documento só, com a lista de operações dentro; dois aparelhos jogando perdem as operações de um deles, e uma operação "já aplicada" pode ser aplicada de novo | `src/lib/rpg/save.ts:13-19`, `:39-42`; `server/syncMerge.mjs:91-93` | quebra | operações unidas por id e saldo recalculado da união |
| `rpg/*` não está na semeadura: o que existia antes de ligar o sync só sobe quando for gravado de novo | `src/lib/sync.ts:52-55`, `:117-130`, `:327` | existe em parte | os caminhos novos de NPC entram em `LANG_COLS` ou `GLOBAL_COLS` no mesmo PR que os cria |
| No Artifact a voz do NPC é a voz do Claude, que ignora o campo `voice`; no site é a voz fixa do elenco | `src/lib/claude.ts:97`; `src/views/World3D.tsx:246-247`; `src/lib/speech/eleven.ts:30-31` | existe em parte | a voz é parte da identidade só onde o áudio do NPC toca; no Artifact o contrato declara "texto ou voz do host", e a tela não promete a mesma voz |
| A aparência muda entre site com HD, site sem HD e Artifact | `src/views/world3d/build.ts:429-453`, `:505-517` | existe em parte | um NPC declara aparência canônica e uma cadeia de fallback; todas contam como a mesma pessoa, com nome e marca iguais |
| O avatar e a voz do idioma sincronizam | `src/views/World3D.tsx:148`; `src/lib/sync.ts:49` | existe | sem mudança |

### 3.4 Atualização de catálogo

| Caso | O que acontece hoje | Evidência | O contrato precisa garantir |
|---|---|---|---|
| NPC removido da planta | o documento `scn/chars` fica órfão. Para quests, o validador já reprova a que trava quando um NPC citado está ausente, um de cada vez; o que ele não faz é conferir o id contra um catálogo, porque não há catálogo | `src/lib/scenario/store.ts:23`, `:30`; `src/lib/rpg/quest.ts:17`; `src/lib/rpg/validate.ts:145-149` | NPC nunca é apagado do catálogo: é aposentado (`retired`), com destino para quests abertas e relação preservada |
| NPC removido do mapa de vozes | cai, sem erro, na voz por hash | `src/lib/voices.ts:69-73` | voz gravada no perfil; catálogo sem a voz gera aviso em teste, não troca silenciosa |
| Voz acrescentada ou retirada do elenco | todo NPC sem voz mapeada pode trocar de voz, porque o índice é `hash % tamanho` | `src/lib/voices.ts:71-73` | `voiceId` resolvido na criação e gravado; o hash só escolhe na primeira vez |
| Papel renomeado em `city.ts` | a chave de voz, de humor, de palavras de cena, de nome e de aparência é o texto do papel em português; renomear solta as cinco, e o morador vira "Reisende" com voz por hash | `src/lib/world/worlds.ts:134-138`, `:460`; `src/data/voices.json:125-133`; `src/lib/world/scenes.ts:9-17` | id opaco e estável, separado do rótulo; tabela de alias para ids antigos |
| Texto da fala corrigido | a fala pronta é achada por igualdade do texto normalizado; uma vírgula a menos e o clipe deixa de casar. No site a frase passa a ser gerada de novo, com outra tomada; no Artifact nada muda | `src/lib/speech/eleven.ts:14-19`, `:93-97` | clipe referenciado por id de fala, não pelo texto; o texto pode ser revisado sem perder a gravação |
| Modelo ou ajuste de TTS trocado | a chave do cache inclui modelo e versão dos ajustes; toda fala montada na hora é paga e gerada de novo, enquanto as falas commitadas ficam com o som antigo | `server/tts.mjs:19`, `:67-69` | trocar modelo é decisão registrada, com regeneração planejada das falas do mesmo NPC |
| Kit novo ou modelo trocado | `Look.model` é união fechada; arquivo ausente vira cápsula; cores dependem do nome do material do arquivo; o teste confere sha256 e teto de 6 MiB | `src/lib/world/worlds.ts:45`; `src/views/world3d/build.ts:404-411`, `:444-453`, `:461-466`; `src/lib/world/worlds.test.ts:270-280` | perfil guarda um id de aparência do catálogo, e o catálogo mapeia id → arquivo por versão de kit; trocar o arquivo não muda o id |
| Versão nova de quest | o progresso recomeça, o inventário fica e as recompensas pagas continuam pagas | `src/lib/rpg/save.ts:23`; `src/lib/rpg/quest.ts:90` | mesma regra para NPC: versão nova de catálogo nunca recria o perfil |
| NPC novo | basta acrescentar à planta | `src/lib/world/worlds.ts:190-194` | catálogo só cresce; ids novos nunca reusam um id aposentado |

## 4. Proposta de geração determinística para residentes procedurais

Nomes, quantidade de personagens, datas de jogo e frequência ficam **em curadoria do dono**. O que segue é mecânica.

### 4.1 Três categorias (do backlog), com a fonte da verdade de cada uma

| Categoria | Fonte da identidade | O que vai para o save |
|---|---|---|
| Âncora autoral | catálogo no repositório (id, nome, endereço, profissão, voz, aparência, agenda) | só estado: relação, lembranças, flags. A identidade é relida do catálogo pelo id |
| Residente procedural | gerador + semente, **uma vez** | o perfil inteiro, já resolvido, mais a semente e a versão do gerador |
| Visitante temporário | evento ou quest que o traz | perfil resolvido enquanto durar, mais motivo, validade e o que acontece com a quest se ele sair. Ao sair vira registro de arquivo, sem apagar a relação |

### 4.2 O que entra na semente

`seed = hash(worldSeed, regionId, slotId, genV)`

- `worldSeed`: número sorteado uma vez por save e gravado. É o que faz a praça de um jogador diferir da de outro e ser igual nos aparelhos do mesmo jogador. Tem de vir do save sincronizado, nunca do aparelho.
- `regionId`: ex. `de-freiburg`. O idioma já está no id da região, como no núcleo (`src/lib/rpg/save.ts:71`).
- `slotId`: o endereço que o residente ocupa (casa ou banca do catálogo da região), não um contador. Assim, acrescentar um endereço não desloca os outros.
- `genV`: versão do gerador no momento da criação.

**Não entra na semente:** data, hora, nível do jogador, idioma da interface, aparelho, tamanho das listas de nomes ou vozes, ordem de carregamento.

O gerador pode ser o `mulberry32` que já existe (`src/lib/experiments.ts:27`), com um único hash de texto para todo o RPG (hoje há três: 2.1).

### 4.3 O que é gravado na primeira criação e nunca recalculado

Um documento por NPC, escrito uma vez:

```
l-de/rpg/npc/<npcId>            (identidade, só escrita na criação)
{
  v: 1, id: "r-de-freiburg-014", kind: "residente",
  seed: 2890113377, genV: 1, catalogV: 3, born: "<dia de jogo>",
  name: { given: "…", family: "…" },        // texto resolvido, não índice de lista
  voice: { id: "<voiceId de 20 caracteres>", g: "f", from: "cast@3" },
  look: { appearanceId: "…", colors: {…}, scale: 1.0 },
  home: { region: "de-freiburg", slot: "haus-07" },
  job: { pack: "…", place: "…" },            // id do pacote de profissão (RPG-30)
  ties: [{ to: "<npcId>", kind: "vizinho" }] // relações de nascença
}
```

O estado que muda fica em outro documento (`l-de/rpg/npc-state/<npcId>`: relação com o jogador, lembranças, flags, última vez visto). Separar os dois deixa a regra de fusão simples: identidade é "a primeira escrita vence" e estado é união de fatos.

Regras:

1. **Gravar valor, não índice.** Nome e `voiceId` vão resolvidos. A lista de nomes pode ser reordenada, corrigida ou encurtada sem mexer em quem já existe.
2. **Relações são geradas depois que todos os residentes do lote existem**, a partir dos ids já gravados, e gravadas nos dois lados. Um residente criado mais tarde só ganha relações novas dele para os outros; as antigas ficam.
3. **A criação é idempotente.** Se o documento do `npcId` já existe, o gerador não roda. A mesma operação repetida depois de uma falha não cria um segundo perfil.
4. **A semente fica no documento só para diagnóstico e teste.** O jogo nunca relê a semente para "consertar" um campo.
5. **O caminho é por idioma** (`l-<lang>/rpg/npc/…`), porque o residente pertence a uma região de um idioma. O inventário do jogador continua em `rpg/*` (D-91). O estado relacional fica por jogador, NPC e idioma, como pediu a r5r5t1.
6. **Âncora não usa esse caminho para identidade.** Só `npc-state`. Se o catálogo corrigir o nome de uma âncora, a correção chega a todos.

Ponte para o que já existe: o personagem do W06 (`l-<lang>/scn/chars/<char>`) ganha, no catálogo da âncora, um campo `w06Char` (ex.: a feirante aponta para `feirante`), e a planta passa a citar o `npcId` em vez do id da missão. Nenhum dado gravado precisa migrar: o documento `scn/chars` continua onde está e passa a ser lido pelo id do NPC.

### 4.4 Como versionar o catálogo sem rerrolar

- `catalogV` inteiro, só cresce. Entradas nunca são renumeradas nem removidas: `retired: true` com a data e, se houver, `replacedBy`.
- Renomear id: tabela `aliases: { "<id antigo>": "<id novo>" }` no catálogo, aplicada na leitura. É o que o `npcAlias` do `voices.json` já faz para a voz (`src/lib/voices.ts:49-52`), estendido a tudo.
- Mudar o gerador: sobe `genV`. Perfis antigos guardam o `genV` com que nasceram e não são tocados. Só residentes novos usam o gerador novo.
- Voz que sai do catálogo da ElevenLabs ou do elenco: o perfil mantém o `voiceId` (as falas já commitadas continuam tocando, D-76). Uma substituta é escolhida uma vez, gravada como `voice.id2` com a data, e a troca aparece no diário de mudanças do catálogo. Nunca por hash silencioso.
- Aparência: o perfil guarda `appearanceId`. O catálogo mapeia `appearanceId` → arquivo por versão de kit, com a cadeia de fallback (HD → kit → cápsula) declarada.

### 4.5 Testes que o contrato deve exigir (RPG-29)

1. **Reentrada.** Gerar, gravar, descartar a memória, carregar: perfil idêntico byte a byte.
2. **Mudança de dia.** Avançar o dia de jogo N vezes: identidade idêntica; só agenda e conteúdo do dia mudam.
3. **Catálogo novo.** Fixture gravada com `catalogV: 1`; carregar com um catálogo que acrescenta nomes, reordena o elenco, aposenta uma voz e remove um modelo do kit: nome, `voiceId`, endereço e relações iguais; aparência cai no fallback declarado.
4. **Dois aparelhos.** Criar o mesmo `npcId` nos dois antes do sync: depois da fusão existe um perfil só, o de `born` mais antigo.
5. **NPC aposentado.** Quest aberta que o cita continua terminável. O validador já prova isso para um NPC ausente por vez (`src/lib/rpg/validate.ts:145-149`, com o `ausentes` de `src/lib/rpg/quest.ts:75`); falta tratar "aposentado" como "ausente para sempre" e conferir todo id de NPC contra o catálogo.
6. **Semente não vaza.** Mudar o tamanho da lista de nomes ou do elenco não muda nenhum perfil já gravado.

### 4.6 Opções de nome (em curadoria do dono, nada fixado)

Só para dar a medida do tom: curtos, comuns na região, sem trocadilho.

- Prenomes: Anna, Lea, Marta, Jonas, Emil, Felix, Ida, Karl.
- Sobrenomes: Huber, Maier, Kern, Vogt, Schmid, Wehrle.
- Forma de tratamento na placa segue o que a planta já faz: "Frau Albers · Archiv" (`src/lib/world/worlds.ts:141`).

## 5. Voz

### 5.1 Como a escolha é feita hoje

| Peça | Evidência | Situação |
|---|---|---|
| Uma narração e uma segunda voz por idioma, escolhidas pelo dono e gravadas em `l-<lang>/voice` | `src/lib/voices.ts:18-37` | existe |
| Elenco de vozes para NPC por idioma (`cast`): alemão tem 11 (5 femininas, 6 masculinas), francês e os outros 23 não têm | `src/data/voices.json:42`; `src/lib/voices.ts:43` | existe em parte |
| Mapa fixo NPC → voz: 14 chaves no alemão, 2 no francês | `src/data/voices.json:121-136`, `:243-246` | existe |
| Alias de id do morador → papel com voz | `src/data/voices.json:153-167`; `src/lib/voices.ts:49-52` | existe |
| Voz por hash para quem não está no mapa, com filtro de gênero | `src/lib/voices.ts:67-74` | existe em parte (instável quando o elenco muda: 3.4) |
| "Humor" por NPC como tag de direção do modelo | `src/data/voices.json:137-152`; `src/lib/voices.ts:55`; `src/lib/speech/eleven.ts:94-97` | existe |
| A conversa do mundo pede a voz como `npc:<id>` | `src/views/World3D.tsx:247`, `:255`; `src/lib/speech/eleven.ts:48-49` | existe |
| Servidor só aceita voz do catálogo do idioma, frase até 450 caracteres (400 de fala mais a tag) | `server/tts.mjs:17`, `:45-55`, `:57-65` | existe |
| Cache por `sha256(modelo, voz, idioma, versão dos ajustes, texto)`; acerto não gasta | `server/tts.mjs:67-71`, `:117-121` | existe |
| Tetos do app: 20.000 caracteres pagos por dia, 200.000 por mês, 20 frases novas por minuto. São do app, não do plano | `server/tts.mjs:38-39`, `:94-99` | existe |
| 37 falas dirigidas commitadas, cada uma com `npc`, situação, `voice` e sha256 | `audio/de/npc/script.json:7`, `:16`; `src/lib/speech/eleven.ts:12-23` | existe |
| No Artifact, nada disso toca: a página usa a voz do host | `src/lib/claude.ts:97`; `src/lib/speech/eleven.ts:30-31` | não existe (limite da plataforma) |

### 5.2 Como fixar `voiceId` por NPC

1. **Âncora:** o `voiceId` fica no catálogo do NPC. O mapa `npcs` do `voices.json` já é isso; falta a chave ser o `npcId` em vez do papel ou da missão.
2. **Residente:** na criação, `npcVoice()` escolhe do elenco pelo gênero (`src/lib/voices.ts:67-74`) e o resultado é **gravado** no perfil. Depois disso `npcVoice()` não é mais chamado para ele: a fala pede o `voiceId` explícito, caminho que `pickVoices` já aceita (`src/lib/speech/eleven.ts:46-47`).
3. **Humor e estilo** ficam no perfil junto da voz. Hoje o humor entra no texto enviado e, por isso, na chave do cache (`src/lib/speech/eleven.ts:96-97`; `server/tts.mjs:67-69`). Mudar o humor de um NPC regenera todas as falas dinâmicas dele.
4. **Fala pronta por id, não por texto** (3.4). O `script.json` já tem `id` por clipe (`src/lib/speech/eleven.ts:12`), e o núcleo RPG já prevê esse id como chave (`src/lib/rpg/pilotLines.ts:6`).
5. **Uma voz não deve servir a dois NPCs que conversam na mesma cena.** Com 11 vozes no elenco alemão e 14 chaves mapeadas, já há repetição entre papéis. Para residentes, o gerador deve evitar repetir a voz dentro do mesmo endereço ou banca.
6. **Vagas de voz na conta.** O último retrato numérico no repositório dizia `voice_limit` 3 (`docs/audio-elevenlabs.md:11`). O elenco atual tem 11 vozes de biblioteca. Se voz de biblioteca usada pela API ocupa vaga é um dos pontos que o t2 mandou medir na conta (`docs/research/freiburg-viva/02-voz-elevenlabs.md:112`). Não assumido aqui.

### 5.3 O que pode ser pré-gerado e commitado (D-76) e o que exige geração ao vivo

| Tipo de fala | Exemplo no código | Pré-gerável? |
|---|---|---|
| Saudação, despedida, acerto, erro, "feito" de âncora | as 37 do `script.json`; situações em `src/lib/speech/eleven.ts:20-22` | sim, já é assim |
| Falas de quest com texto fechado | 11 desafios do piloto (`src/lib/rpg/pilotLines.ts:28-98`) | sim |
| Fatos do pacote de profissão (RPG-30) | 12 fatos por profissão no r7r7t1 | sim, e convém: o texto passa por revisão factual antes de virar áudio |
| Falas de evento sazonal (RPG-31) | não há | sim; ficam no repositório o ano todo e voltam na reprise sem custo |
| Preço, quantidade, hora | não há | sim, se o conjunto for fechado (cardinais e preços do catálogo); cada combinação é um arquivo |
| Fala com variável aberta: palavra do aluno, título do texto, nome e pontos da fera | `src/lib/world/worlds.ts:109`, `:117`, `:124`, `:127` | não; hoje vai ao `/api/tts` e fica no cache do servidor, fora do git |
| Resposta de conversa livre (W06 gera o turno com o LLM) | `src/views/Missions.tsx:170` | não |
| Recast do que o jogador disse | desenho do t2 | não, salvo os recasts previstos no roteiro |
| Qualquer fala de residente procedural | não há | só as genéricas, por voz do elenco: cada par (voz, frase) é um arquivo |

Duas restrições práticas do D-76 para o que é commitado: o arquivo é o cache (correção vira id novo, `scripts/audio/direct.mjs:3`), e o service worker do site só guarda offline mp3 de até 2 MiB num balde de 60 MiB (`src/sw/policy.ts:11`, `:42`).

### 5.4 Estimativa de caracteres e de latência por tipo de fala

Base: os números do t2 e o que as 37 falas commitadas mediram. Nenhuma franquia de plano é descontada. Preço de tabela citado pelo t2: US$ 0,04 por 1.000 caracteres em Flash/Turbo e US$ 0,08 em v4/v3/Multilingual v2 (`docs/research/freiburg-viva/02-voz-elevenlabs.md:80`). No lote medido de v4, 1 caractere custou 1 crédito (`docs/audio-elevenlabs.md:13`).

Medido nas 37 falas (`audio/de/npc/script.json`; contagem feita nesta parte):

| Situação | Falas | Texto na tela (média) | Texto enviado com tags (média) | mp3 (média) |
|---|---|---|---|---|
| saudação (`greet`) | 12 | 94 | 124 | 102 KiB |
| feito (`done`) | 6 | 52 | 71 | 61 KiB |
| acerto (`richtig`) | 6 | 48 | 68 | 66 KiB |
| erro (`falsch`) | 6 | 55 | 77 | 75 KiB |
| despedida (`tschuess`) | 3 | 38 | 61 | 52 KiB |
| **todas** | 37 | **65** | **89** | 79 KiB |

Total: 2.392 caracteres na tela, 3.311 enviados, 2,84 MiB de mp3. A média de 65 caracteres por fala coincide com o `K = 65` que o t2 usou (`docs/research/freiburg-viva/02-voz-elevenlabs.md:83`). O ponto novo: **as tags de direção acrescentam cerca de 38 % aos caracteres pagos** (3.311 ÷ 2.392). A planilha do t2 não as conta.

Estimativa por tipo (caracteres pagos uma vez por par voz+texto; US$ = tabela, sem franquia):

| Tipo | Caracteres | US$ Flash · v4 | Latência esperada | De onde vem a latência |
|---|---|---|---|---|
| Kit de âncora: 24 falas (lote do t2) | 24 × 65 = 1.560; com tags ≈ 2.150 | 0,06 · 0,12 (0,09 · 0,17 com tags) | arquivo estático: só rede e decodificação, **não medido** | servido de `/audio/` (`src/lib/speech/eleven.ts:23`) |
| Pacote de profissão: 12 fatos + 8 falas de atividade, ~110 caracteres por fato | ≈ 1.840; com tags ≈ 2.500 | 0,07 · 0,15 (0,10 · 0,20) | idem | idem |
| Evento sazonal: 2 NPCs × 12 falas | ≈ 1.560; com tags ≈ 2.150 | 0,06 · 0,12 (0,09 · 0,17) | idem | idem |
| Falas genéricas de residente: 12 falas × 45 caracteres × 11 vozes do elenco | ≈ 5.940 | 0,24 · 0,48 | idem | cresce com o número de vozes, não de residentes |
| Fala montada com variável (falha de cache) | 40 a 130 por fala | 0,002 a 0,010 por fala | t2, caminho fora do roteiro: p50 1,3–2,5 s, p95 3–6 s | o servidor espera o mp3 inteiro, grava e só então entrega (`server/tts.mjs:138-147`, `:164-170`), com limite de 30 s (`server/tts.mjs:131`) |
| Turno de conversa com fala em cache (push-to-talk) | 0 novos | só STT | t2: p50 0,6–1,2 s, p95 1,5–2,5 s | transcrição + árvore + arquivo |
| Turno de conversa livre | 65 por resposta; 2 turnos/min → 1.950 em 15 min | t2: US$ 0,020 por 15 min no híbrido, com 85 % em cache | t2: p50 1,3–2,5 s, p95 3–6 s; depois de 4 s segue por texto | STT + LLM + TTS |

Latências são as faixas estimadas do t2 (`docs/research/freiburg-viva/02-voz-elevenlabs.md:5`, `:23-24`). Nada foi medido em aparelho nem na conta, nesta parte nem naquela.

Leitura para o contrato: o custo de voz estável cresce com **frases distintas × vozes**, não com toques nem com jogadores. Dez âncoras com kit de 24 falas ficam na ordem de 21.500 caracteres com tags, acima do teto diário padrão do app (`server/tts.mjs:38`) se geradas pelo servidor num dia só; o lote por script (`scripts/audio/direct.mjs:5`, com `--max`) é o caminho.

## 6. Overlays

### 6.1 O que o motor permite ligar e desligar sem recarregar a cena

| Elemento | O que existe | Evidência | Situação |
|---|---|---|---|
| Moradores | `setNpcs` remove e recria todos os bonecos e marcas com a cena aberta | `src/views/world3d/engine.ts:168-198`, `:498`; `src/views/World3D.tsx:172-173` | **existe**. Serve para visitante de evento. Recria todos, não só os novos |
| Objetos (barraca, enfeite, guirlanda) | a planta é lida uma vez na criação do motor; não há chamada para acrescentar ou tirar objeto depois | `src/views/world3d/engine.ts:59`, `:136-150` | **não existe** como API |
| | o pacote HD entra depois do primeiro quadro: acrescenta objetos, esconde os que substitui e soma obstáculos, tudo com a cena rodando | `src/views/world3d/engine.ts:293-348`, `:490` | **existe em parte**: é o molde de um `applyOverlay()`; falta o caminho de volta (tirar objeto e obstáculo) |
| | esconder por `visible` já é usado a cada quadro para árvore e poste na frente da câmera | `src/views/world3d/engine.ts:465-471` | **existe em parte** |
| Trocar a planta inteira | o React recria o motor quando o objeto `world` muda; a cena é descartada e o jogador volta ao `spawn` | `src/views/World3D.tsx:153-169`; `src/views/world3d/engine.ts:160`, `:509-523` | **não serve** para overlay: é recarga |
| Obstáculos | a lista é mutável e o HD já acrescenta nela; não há remoção | `src/views/world3d/engine.ts:152`, `:342` | existe em parte |
| Pontos de interação | "perto de quê" lê a planta e a lista de moradores; barraca nova com interação precisa estar numa das duas | `src/views/world3d/engine.ts:448`; `src/lib/world/worlds.ts:470-479` | existe em parte: visitante com interação já funciona por `setNpcs`; objeto com interação, não |
| Mapa e minimapa | as marcas são calculadas da planta e dos moradores | `src/views/World3D.tsx:103` | existe em parte |
| Luzes | uma luz hemisférica e um sol, constantes; nenhuma luz pontual; o poste é malha emissiva sem luz | `src/views/world3d/engine.ts:107-118`; `src/views/world3d/build.ts:333` | **não existe** dia/noite, luz de barraca, pisca-pisca |
| Céu e névoa | fundo e ambiente carregados uma vez do kit; névoa fixa | `src/views/world3d/engine.ts:82`, `:88-105` | não existe troca |
| Materiais (neve no telhado, chão molhado) | texturas PBR carregadas uma vez; o material de cada prédio nasce em `building()` | `src/views/world3d/build.ts:66`, `:216`; `src/views/world3d/engine.ts:128-131` | não existe troca; `applyQ` já percorre a cena marcando materiais para recompilar, o que mostra o custo de mexer em todos |
| Qualidade | `setQuality` liga e desliga sombra, resolução e pós-processamento com a cena aberta | `src/views/world3d/engine.ts:71-78`, `:499` | existe |
| Som ambiente e música | o mundo não tem canal de som; só fala, por `HTMLAudioElement` | `src/lib/speech/eleven.ts:62-73`; `src/views/world3d/hud/realLines.ts:65-73` | **não existe** |
| Cartazes e placas | texto em canvas por objeto (`litfass`, placas) | `src/lib/world/worlds.ts:15`, `:38`, `:177` | existe em parte: é o jeito mais barato de marcar um evento, mas só na criação da cena |
| Objetos desenhados por código (barraca, palco) | `stall` e `stage` são geometria do próprio motor, sem arquivo | `src/lib/world/worlds.ts:36`, `:178-179` | existe: barracas de evento podem nascer daí, com zero byte de kit |

**O que o contrato de overlay precisa do motor (RPG-31), em ordem de custo:**

1. `applyOverlay(id)` e `removeOverlay(id)`: um grupo por overlay, acrescentado à cena e removido inteiro, com os obstáculos e pontos de interação registrados sob o mesmo id para sair junto. O molde é `applyHd`.
2. Visitantes por `setNpcs`, já possível, de preferência acrescentando e tirando só os que mudaram.
3. Posição do jogador preservada ao ligar e desligar (hoje nem a recarga preserva).
4. Luz e clima como parâmetros (cor e intensidade do sol e da hemisférica, cor da névoa), sem luzes novas.
5. Um canal de som ambiente separado da fala, que pare quando a fala toca e respeite o ajuste de voz que já existe (`src/views/World3D.tsx:240`).

O teste que o RPG-31 pede ("ativação e desativação sem corromper mapa e save") fica simples se o overlay **nunca escrever na planta nem no save do mapa**: o save guarda só "overlay X visto, lembranças ganhas", e a cena é sempre planta + overlays ativos.

### 6.2 Custo no celular

O que o código já decide:

- Modo leve automático para toque com até 4 núcleos: sem sombra, resolução 1×, sem pós-processamento (`src/views/world3d/engine.ts:60-61`, `:71-78`).
- Queda automática depois de 3 s abaixo de ~30 fps (`src/views/world3d/engine.ts:384-386`).
- Árvores HD ficam fora do celular (`src/views/world3d/engine.ts:315`).
- Laço parado fora da tela e com a aba oculta (`src/views/world3d/engine.ts:277`, `:381`).

O que pesa num overlay, pelo que o código mostra:

- **Cada pessoa é um esqueleto clonado com mixer próprio e sem descarte por campo de visão** (`src/views/world3d/build.ts:454-459`, `:477`; `src/views/world3d/engine.ts:441`). Uma festa com muitos figurantes animados custa por pessoa, visível ou não. Não há instância, nível de detalhe nem teto de população.
- **Luz pontual não existe e é a peça mais cara de acrescentar.** Luz de barraca e pisca-pisca devem ser malha emissiva (como o poste, `src/views/world3d/build.ts:333`) ou sprite na cena de sobreposição (`src/views/world3d/engine.ts:85`, `:481`), não luz de verdade.
- **Neve e estação**: tingir cor de material e névoa é barato; trocar textura exige arquivo novo e recompilar material.
- **O brilho (bloom) só existe no modo alto de desktop** (`src/views/world3d/engine.ts:69`, `:365`): enfeite que depende dele não aparece no celular.

**Não há medida em aparelho real.** O teste em Android médio (meta de 30 fps no modo leve) está aberto na spec (`docs/specs/W21-mundo-3d.md:126`). Qualquer orçamento de overlay em quadros por segundo é hipótese até esse teste rodar com o overlay ligado.

### 6.3 O limite do kit embutido (D-85) e o que fica só no site

- O kit tem 32 arquivos e 4.179.098 bytes (3,99 MiB), todos CC0 (`src/lib/world/kit.json`; soma feita nesta parte). O teste trava o kit em 6 MiB (`src/lib/world/worlds.test.ts:278-280`). **Folga: cerca de 2,0 MiB.**
- O kit inteiro é embutido em base64 na página do Artifact, para qualquer idioma (`scripts/artifact.mjs:13-15`). Um kit de Natal embutido pesa o ano inteiro e para os 25 idiomas.
- A página do Artifact está em 7,6 MB, com limite de 16 MB (D-85, adendo 2; build desta parte). Em base64 cada MiB de arquivo vira 1,33 MiB de página.
- O Artifact não lê o pacote HD (`src/views/world3d/build.ts:505-517`) nem áudio de fora da página (D-79).

| Peça de overlay | Artifact | Site |
|---|---|---|
| Barracas, palco, guirlandas, cartazes desenhados por código | sim | sim |
| Tingimento de luz, névoa e material | sim | sim |
| Visitantes com os modelos que já estão no kit (nove corpos) | sim | sim |
| Modelos novos pequenos (máscara, estrela, pinheiro enfeitado), dentro da folga de ~2 MiB somada | sim, se couber; cada um entra no `kit.json` com autor, origem e sha256 | sim |
| Trajes e corpos próprios de evento | não | sim, pelo pacote HD (`/world/hd`, fora do git) |
| Música e som ambiente licenciados | não (a página não alcança áudio externo; embutir música em base64 gasta a folga do kit) | sim, por `/audio/`; faixa acima de 2 MiB não fica offline (`src/sw/policy.ts:11`) |
| Falas de evento pré-geradas | texto, com a voz do host | sim (`/audio/<lang>/npc/`) |
| Objetos fotoescaneados e fachadas decoradas | não | sim |

Regra para o contrato: **todo overlay tem uma forma que cabe no Artifact sem arquivo novo** (geometria por código, cor, texto, visitantes do kit). O que depende de arquivo é melhoria do site e some sem quebrar nada, como o pacote HD já faz (`src/views/world3d/engine.ts:294-295`).

## 7. Lacunas e riscos

| # | Lacuna ou risco | Situação | Requisito |
|---|---|---|---|
| L1 | Não há id de NPC único; a mesma pessoa tem até seis chaves (missão, papel, `char` do W06, id do núcleo, modelo, prefixo do clipe) | não existe | RPG-29, RPG-03 |
| L2 | Não há documento de NPC no save nem caminho `l-<lang>/…/npc/…`; residente procedural não tem onde ser gravado | não existe | RPG-29 |
| L3 | O conjunto e a posição dos moradores da Campanha mudam com as missões do dia | existe em parte | RPG-29, RPG-03 |
| L4 | O nome do personagem W06 é gerado pelo LLM na primeira sessão; dois aparelhos podem gerar nomes diferentes, e o nome não é o da placa no mundo | existe em parte | RPG-29, RPG-13 |
| L5 | Tudo fora de card, dia e evento funde por "o mais recente vence": relação, lembranças e inventário perdem um lado quando dois aparelhos jogam | existe em parte | RPG-29, RPG-23, RPG-06 |
| L6 | `rpg/*` fora da semeadura do sync | existe em parte | RPG-06, RPG-29 |
| L7 | Voz por hash depende do tamanho do elenco; mudar o elenco troca vozes sem aviso | existe em parte | RPG-29, RPG-30 |
| L8 | Fala pronta casada por texto exato; revisão linguística (RPG-13) desfaz o vínculo com o mp3 | existe em parte | RPG-30, RPG-13 |
| L9 | Tags de direção somam ~38 % aos caracteres pagos e entram na chave do cache; não estão na planilha do t2 | risco de custo | RPG-05, RPG-30 |
| L10 | Trocar modelo ou ajustes de TTS regenera as falas dinâmicas e deixa as commitadas com o som antigo: o mesmo NPC com dois timbres | risco | RPG-29, RPG-30 |
| L11 | Voz de biblioteca pode sair do catálogo do fornecedor ou esbarrar em vagas da conta (`voice_limit` 3 no último retrato) | risco, a medir na conta | RPG-29, RPG-05 |
| L12 | No Artifact o NPC não tem voz própria; a identidade sonora só existe no site | limite da plataforma | RPG-29, RPG-05 |
| L13 | Elenco de vozes só no alemão; francês tem 2 NPCs mapeados em candidatas; os outros 23 idiomas caem em candidatas por hash | existe em parte | RPG-15, RPG-29 |
| L14 | Com o pacote HD, três papéis usam o mesmo corpo e a mesma roupa; as cores do `Look` não se aplicam | existe em parte | RPG-29 |
| L15 | Agenda, endereço e lugar alternativo de NPC não existem; `ausentes` do motor de quest não tem quem o preencha | não existe | RPG-29, RPG-03, RPG-28 |
| L16 | Posição do jogador não é gravada | não existe | RPG-29 (reentrada), RPG-17 |
| L17 | O motor não acrescenta nem remove objeto depois de criado; trocar a planta recarrega a cena | não existe | RPG-31, RPG-11 |
| L18 | Sem dia/noite, luz pontual, troca de céu ou de material | não existe | RPG-31, RPG-11 |
| L19 | Sem canal de som ambiente ou música no mundo | não existe | RPG-31, RPG-11 |
| L20 | Cada figurante custa um esqueleto e um mixer, sem teto de população nem medida em celular | risco de desempenho | RPG-31, RPG-02 |
| L21 | Folga de ~2 MiB no kit embutido; kit sazonal embutido pesa o ano inteiro em todos os idiomas | limite | RPG-31, RPG-02 |
| L22 | "Dia" é a data local do aparelho; não há dia de jogo | existe em parte | RPG-26, RPG-31, RPG-29 |
| L23 | O validador de quest já testa cada NPC ausente, mas não confere o id contra um catálogo nem conhece "aposentado" | existe em parte | RPG-17, RPG-29 |
| L24 | Itens de lembrança com procedência e data: o inventário guarda só quantidade por id; não há campo para "de quem, quando, em que evento" | não existe | RPG-31, RPG-16 |
| L25 | As vozes gravam o que o servidor recebe; uma conversa privada com texto livre vira arquivo no cache compartilhado do servidor, com chave pelo texto | risco de privacidade no multiplayer | RPG-30 ("sem reutilizar conversa privada entre usuários") |

Evidência de L24: `src/lib/rpg/save.ts:13-19` (itens como `Record<string, number>`). Evidência de L25: `server/tts.mjs:67-71` (a chave não leva jogador; hoje há um jogador só, então é risco futuro).

## 8. O que isto entrega para as próximas partes

- **r7r7t4 (contratos):** os campos do perfil (4.3), as regras de fusão (3.3), a tabela de alias (4.4), os seis testes (4.5) e a interface mínima de overlay (6.1).
- **r7r7t5 (elenco âncora e profissões):** o tamanho de um kit de falas por âncora e por pacote de profissão, com o acréscimo das tags (5.4), e a regra de fala por id (5.2).
- **r7r7t6 (calendário e evento de demonstração):** a tabela "Artifact × site" (6.3) e a regra de que todo overlay tem forma sem arquivo novo.
- **r7r7t7 (simulação):** as fixtures de catálogo v1 → v2 e de dois aparelhos descritas em 4.5.

Nada aqui muda `src/`, `server/`, `scripts/`, o mundo 3D ativo ou o Artifact. As mudanças de código sugeridas (caminhos novos em `LANG_COLS`, tipo novo em `kindOf`, `applyOverlay` no motor) tocam arquivos do W19 e do W21 e ficam para depois da revisão do dono.
