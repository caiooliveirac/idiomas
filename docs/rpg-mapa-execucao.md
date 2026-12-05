# Mapa de execução das propostas do RPG (RPG-01 a RPG-31)

Situação em 04/12/2026, 21h50 (Brasília), depois do merge do #250 e da abertura das sete frentes. Status: **jogável** (o jogador usa e vê o efeito), **em código** (núcleo testado, sem tela), **em andamento**, **pendente**, **adiado** (com condição), **rejeitado** (com motivo). Fonte das propostas: [rpg-visao-backlog.md](rpg-visao-backlog.md), escrito com o ChatGPT em 11 commits de 04/12 (`c511079` a `e73db47`). Este mapa não substitui o backlog nem a spec W24: diz o que já existe no código, quem está com cada item e o que falta. Atualize a coluna "Quem" quando uma frente pegar um item.

Atenção: os commits `f10ae23` e `f8e6001` numeraram RPG-16 a RPG-21 duas vezes com conteúdos diferentes. A parte r4t1 da missão #168 (issue #176) fixa a numeração canônica. Abaixo, "16a" é a primeira lista (itens/coleções, resiliência, travessia, descoberta/fabricação, curadoria) e "16b" a segunda (inventário, coleções+fabricação, motor resiliente, aventura entre idiomas, curadoria, diretor).

## Onde cada coisa está

- **Missão #168 (Freiburg viva)**, orquestrador do magalu, política "revisão": 48 partes, só documentos e fixtures, para na revisão do Caio. Cobre pesquisa, contratos e conteúdo de RPG-01 a RPG-31.
- **Missão #122 (mundo conectado)**: motor de regiões com streaming, portais e clique para andar, salto visual da Alemanha, região da França e mapa-múndi atrás de "Mundo (beta)". Tudo na branch `mission/122`, ainda fora da main; revisão #188 rodando.
- **Threads do projeto**: "Criar mundos 3D por idioma com NPCs" (cenário, chão, NPCs Meshy, figurantes #187, cachorros e crianças), "Criar interface de MMORPG no mundo 3D" (HUD, diário, duelo, rádio; #194 mapeia o HUD aos RPG-xx), "Integrar vozes da ElevenLabs" (vozes por NPC, falas dirigidas #196).
- **Frentes do sandbox**: sete threads, divisão na seção seguinte.

## Item a item

| ID | Proposta | Status | Já existe no código | Quem | Falta |
|---|---|---|---|---|---|
| RPG-01 | Contratos versionados, fixtures, eventos | em código (src/lib/rpg é o contrato; contratos em markdown da #168 viram referência) | `src/contracts/index.ts`, `LearningEvent` (W01) | #168 r2t1/r2t3 | contratos de NPC, item, quest, economia |
| RPG-02 | Freiburg compacta, navmesh, orçamento mobile | em andamento (thread 3D: marcos de Freiburg) | Altstadt (W21), motor de regiões e salto visual em `mission/122` | #168 t1 (pesquisa Münsterplatz/OSM); thread 3D; #122 | decidir Freiburg real × Altstadt genérica; medir no celular |
| RPG-03 | NPC com profissão, rotina, memória | jogável (rotina por hora e lugar de 8 NPCs na aba Cidade, mais 6 residentes sem quest em `residentes.ts`; memória por NPC) | NPCs por papel (`placeNpcs`), `routines.ts` (`ondeEsta`, `proximaVez`, nunca some do mundo) | cidade viva (rotina); #168 r7r7 (identidade); thread 3D (corpo no lugar de `ondeEsta`) | residentes procedurais com rotina; 3D pôr o corpo onde a rotina diz |
| RPG-04 | Estabelecimentos com mecânica distinta | jogável (antiquário, oficina, banca, arquivo) | Interiores abrem abas (W23) | #168 t5/r2t6 (bíblia) | mercado, farmácia, restaurante jogáveis |
| RPG-05 | Conversa por voz push-to-talk | jogável no site (botão Conversar; agentes no magalu; avaliação editorial r2 média 95) | ElevenLabs no servidor com cache por NPC (D-90), frases reais; conversa bidirecional com agente por idioma, persona, memória, teto e avaliação editorial (D-93, `server/convai.mjs`, `src/data/personas.json`, `docs/evidencias/voz-conversa/`) | #168 t2 (pesquisa feita, PR #189); thread de vozes | latência medida em aparelho; NPCs âncora novos ganham persona |
| RPG-06 | Economia, ledger, inventário | jogável (ronda diária: caixa da calçada, banca, troca, venda com Avaliação, Finderlohn, mural "Gesucht" com comprador do dia, trem de 6 €; aba Bolsa) | euro como item do inventário, ledger por operação idempotente (D-91); `economia.ts` com ids de operação por dia | **Criar coleções, loot e economia** | salários e sinks maiores (aluguel, ferramentas) com a frente da casa |
| RPG-07 | Base/Job Lv, stats, skills úteis | jogável (skills com efeito na bancada: exames, detalhes, preços; equipamento) | `levels.ts`: Base Lv, Job Lv, 15 skills, stats 1–99 por evidência; `skills.ts` (`efetivos`, `EQUIP`, `praticarChave`) e `bancada.ts` | **Criar skills e classes** (thread); #168 r2t5 (matriz de utilidade) | classes com playtest (o HUD já mostra "Antiquário · nv N no ofício" em vez de "Sem classe ainda"; o "Job" do HUD segue sendo o das skills de idioma) |
| RPG-08 | Motor de quests, 3 quests jogáveis | jogável (3 histórias, 5 com capítulos) | missões do dia W08 (`quests.ts`), cenários W06 | **esta thread** (núcleo); #168 r3r3t3/r4t3 (contratos) | ligar à praça e ao HUD |
| RPG-09 | Aprendizagem transversal sem XP duplicado | jogável (evidência independente × assistida) | eventos W01, FSRS, recast, `xpFor` | #168 r5r5t2 | evidência assistida separada da independente |
| RPG-10 | Diretor criativo adaptativo | pendente (depois do slice) | `director.ts`, `scenario/director.ts` | #168 r2t2 (pesquisa, PR #193) | provedor e orçamento |
| RPG-11 | Eventos sociais, festival, dia/noite | jogável (Fasnet nas Beizen: reconhecer os Narren pela rotina; Wichteln no Advento: amigo secreto do prédio, presente certo pela pista; Nikolaus: a bota da Mia e o verso no Rathausplatz; calendário real, manhã/tarde/noite abrem rotas, Weihnachtsmarkt com reprise) | `calendar.ts` (`worldNow`: evento do dia, momento, `aberto:<id>`) | **cidade viva** | mais festivais jogáveis (Weinfest, Mess') |
| RPG-12 | Carreiras e patrimônio, casa | casa jogável (05/12); negócios: sublocar o quarto da WG (renda por dia jogado) e a banca da Münsterplatz (atender pedido em alemão, montar a sacola, dar o troco; comprar o ponto); primeiro imóvel: Kleingarten no Dietenbach (plantar, colher, vender na banca); loja na Konviktstraße pela Zwischennutzung (escolher o lojista, renda por dia jogado) | `casa.ts` (moradia pela chave, lugares, móveis com euro e Barganha, visitas), `packs/casa-wohnung.ts` ("Um apartamento só seu"), `banca.ts` (turno da Frau Yilmaz, fregueses fixos que viram "o de sempre"), `imoveis.ts` + `packs/casa-kleingarten.ts` (Ablöse paga, negociada ou trabalhada; saquinhos com época real), aba Casa | Criar casa, imóveis e patrimônio | `melhorias.ts` (Balkonkraftwerk com registro, telhado da Laube, metas), mais melhorias da casa, interior 3D da casa (thread 3D) |
| RPG-13 | Curadoria editorial de nomes e diálogos | pendente (revisão de nativo) | | #168 r4t2, r5r5t4 | revisão de falante nativo |
| RPG-14 | Playtest com o Caio e amigos | pendente (precisa do slice publicado) | | ninguém | precisa de algo jogável (C2) |
| RPG-15 | Motor de replicação por região | em andamento (#122) | motor de regiões em `mission/122` | #122 | pacote de região com missões e NPCs |
| RPG-16a/16b | Itens, inventário, loot sem combate, coleções | jogável (mosaicos → caderno e lugar escondido; postais da Greta → álbum; herbário de inverno com 5 plantas de Freiburg e 2 de Saint-Claire, guia em alemão e em francês, trem ou correio; repetidas trocáveis; procedência) | `items.ts`, `collections.ts`, `economia.ts`, `packs/loot.ts`, aba Bolsa (Rua, Feira e antiquário, Álbuns, Inventário) | **Criar coleções, loot e economia**; #168 r3r3t3 | objetos no cenário 3D (thread 3D); mais coleções regionais quando houver outras regiões |
| RPG-17a/17b/18b | Quest resiliente, anti-softlock, ajuda escalonada, checkpoints | jogável (diário, ajuda em 5 níveis, checkpoints, validador) | nada (diário W23 lê só W08/W06) | **esta thread** (validador); #168 r3r3t2 (pesquisa feita, PR #190), r4t3 | diário e ajuda no HUD |
| RPG-18a/19b | Travessia Freiburg ↔ segundo idioma | jogável (Alemanha → França → volta) | região França e mapa-múndi em `mission/122` | **esta thread** (viagem no núcleo); #122; #168 r3r3t4 | portal com quest de ida e volta |
| RPG-19a/17b | Descoberta e fabricação | jogável (restauração na oficina); prensa de plantas: insumo comprado ou tirado do livro velho, pronta no dia seguinte (frente de coleções) | nada | **esta thread** (receita atômica no núcleo) | |
| RPG-20 | Curadoria de aventura, enigmas, classes | jogável (aprendiz de um mestre, escolhido pelo Caio em 05/12 entre 3 protótipos; 4 ofícios: Antiquário, Investigador, Restaurador, Comerciante; o teste do Comerciante são 2 turnos na banca da Frau Yilmaz; técnica do ofício no Job 3 dá +1 a mais) | `classes.ts`, aba Ofício | **Criar skills e classes**; #168 r3r3t1 (Gemini), r4t2 | nomes finais dos ofícios depois do playtest; mais mestres por região |
| RPG-21b | Diretor com dificuldade narrativa ≠ linguística | jogável (mesma história, fala A0 ou B1 por língua) | CEFR por idioma (W13) | #168 r2t2 | |
| RPG-22 | Quest multirrota | jogável (6 rotas para o cuco, 3 destinos) | | **esta thread** (rotas no grafo); #168 r5r5t3 | |
| RPG-23 | Vínculos, animal, vizinho | jogável (Frau Keller e Luna; família Hoffmann; a família do jogador; o amigo Nico, 3 capítulos cada) | `bonds.ts` (dias jogados, convite/recusa, memória limitada, marcos, companhia, fofoca entre vizinhos); `luna.ts`; `packs/familia-hoffmann.ts` (o padeiro Jonas e a filha Mia: a bola no Bächle, a Mia na feira, uma noite de estrelas); `packs/familia-cartas.ts` (sua mãe manda as cartas da bisavó Helena; investigação em alemão e francês até Estrasburgo); aba Pessoas | **frente vínculos** ("Criar vínculos, família e vizinhos"); #168 r5r5t5; thread 3D (corpos da Luna, da Mia e do Jonas) | família do próprio jogador (mãe e cartas antigas), romance adulto, amigo que propõe um negócio, feira do bairro; corpos no mundo |
| RPG-24 | Biblioteca de desafios linguísticos | jogável (32 desafios A0/B1) | duelo de cards, rádio (W23); 11 desafios da missão-piloto com fala real em alemão e francês, A0 e B1 (`pilotLines.ts`) | **esta thread** (piloto); #168 r5r5t4 | revisão de nativo; produção livre por voz |
| RPG-25 | Arcos narrativos e variedade | jogável (mistério "O pão que encolheu", 3 capítulos com gancho em dias jogados; "Fios soltos" no Diário) | `arcos.ts` (capítulos, espera em dias jogados, fios soltos), `packs/misterio-pao.ts`, `views/rpg/Threads.tsx` | **Criar mistérios e histórias da cidade**; #168 r5r5t5 | episódio de 1120/1845; mais mistérios curtos |
| RPG-26 | Motor de eventos e calendário de jogo | jogável (8 eventos com regra de data, horário, feriados de BW; novidades desde a última visita) | `calendar.ts`, `acontecimentos.ts` | **cidade viva**; overlay na thread 3D | overlay 3D por evento |
| RPG-27 | Episódios históricos (1120, 1845) | jogável (1845: "O primeiro trem", inauguração da estação em 30/07/1845 com a locomotiva Zähringen; medidas de pão de 1270/1317/1320 no mistério do pão) | `packs/historia-trem.ts`, `packs/misterio-pao.ts` | **Criar mistérios e histórias da cidade**; #168 r6r6t1 (fontes, Gemini) | 1120 (fundação e direito de mercado), com fonte primária conferida |
| RPG-28 | Agência e relações entre NPCs | jogável (iniciativa, memória, relação entre NPCs, discordância e reparação) | NPC convida por iniciativa própria e lembra de recusa e reencontro (`bonds.ts`); `conhecidos`: a Frau Keller comenta o que você fez pela Mia, e a Mia comenta a Luna; o Jonas discorda do chocolate e a desculpa muda a fala dele; rota que só existe com a Luna junto (`Edge.com`) | **frente vínculos**; #168 r6r6t3/t6 | desejos próprios dos NPCs que geram capítulos sem roteiro fixo |
| RPG-29 | Identidade persistente de NPC | em andamento (âncoras com corpo na thread 3D) | NPC Meshy com voz `npc:<id>` | #168 r7r7t2/t4; thread de vozes | âncora × residente × visitante |
| RPG-30 | Pacotes de profissão e qualidade de conversa | pendente (pacote de profissão: astrônomo) | frases reais Tatoeba por NPC | #168 r7r7t3/t5 | |
| RPG-31 | Calendário cultural (Fasnet, Natal) | jogável (Fasnet em `packs/festival-fasnet.ts`; Wichteln em `packs/festival-wichteln.ts`; Nikolaus e Dambedei em `packs/festival-nikolaus.ts`; Weihnachtsmarkt, Nikolaus, Fasnet pela Páscoa, 11.11, Mess', Weinfest, Münstermarkt; fontes no código) | `calendar.ts` (fontes FWTM, Narrenzunft) | **cidade viva**; #168 r7r7t1 (pesquisa usada) | overlay 3D da Fasnet; Weinfest e Mess' jogáveis |

## Frentes do sandbox e divisão de arquivos (desde 04/12, 21h45)

Sete threads trabalham em paralelo, cada uma num aspecto do sandbox. Cada frente entrega fatias jogáveis em PRs próprios e atualiza aqui a linha do que pegou (coluna Status das tabelas abaixo). Nenhuma frente pega item de outra.

| Frente (thread) | Aspecto e itens | Arquivos que são dela |
|---|---|---|
| Executar propostas do GPT para o jogo | condução do programa, **profissões** (DC-6, astrônomo primeiro), núcleo compartilhado | `quest.ts`, `validate.ts`, `save.ts`, `stories.ts`, `pilotLines.ts`, `pilot.ts`, `views/rpg/Adventure.tsx`, `packs/astronomo.ts` (e próximas profissões) |
| Criar skills e classes que mudam o mundo | DC-3, DC-13 (skills), RPG de classes | `skills.ts`, `classes.ts` (novo), `views/rpg/tabs/Skills.tsx` |
| Criar vínculos, família e vizinhos | DC-14, RPG-23/28, reputação como memória | `bonds.ts`, `luna.ts`, `packs/familia*.ts`, `packs/vizinhos*.ts`, `views/rpg/tabs/Neighbors.tsx` |
| Criar casa, imóveis e patrimônio | DC-11 (estante), DC-12 | `provenance.ts`, `casa.ts`, `imoveis.ts` (novos), `views/rpg/tabs/Home.tsx` |
| Criar calendário, festivais e cidade viva | DC-15, DC-17, RPG-03 (rotina), RPG-11/26/31 | `calendar.ts`, `routines.ts`, `acontecimentos.ts`, `packs/cidade-*.ts`, `packs/festival-*.ts`, `views/rpg/tabs/City.tsx`; grava em `rpg/cidade/…` |
| Criar coleções, loot e economia | DC-8, D-91, RPG-16a/16b | `items.ts`, `collections.ts`, `economia.ts` (novo), `views/rpg/tabs/Bag.tsx` |
| Criar mistérios e histórias da cidade | DC-9, DC-16 (1120/1845), DC-18 depois | `relogio.ts`, `packs/misterio-*.ts`, `packs/historia-*.ts` |

Regras para não colidir:
- **História nova = um `StoryPack`** em `src/lib/rpg/packs/<nome>.ts` (itens, NPCs, vínculos, botões do diário, fatos, memórias, visitantes, `story()`), registrado com **uma linha** no fim de `PACKS` em `stories.ts`. A Aventura, o diário, Pessoas e o catálogo saem da soma dos pacotes; ninguém edita `Adventure.tsx` para isso. O teste `stories.test.ts` valida todo pacote (ids únicos entre frentes, anti-softlock, elenco).
- **Ids com prefixo da frente** quando forem novos (item, NPC, quest e flag), para não colidir; `euro` é o único item comum.
- **Gravação** nova no caminho `rpg/<frente>/…`, com load/save no módulo da própria frente (não em `save.ts`).
- **Currículo** (`curriculum.ts`): só acrescentar unidades e chunks no fim das listas, nunca reescrever as existentes.
- Mudança em arquivo de outra frente ou do núcleo (`quest.ts`, `validate.ts`, `Adventure.tsx`): peça à thread dona pelo coordenador, ou faça um PR pequeno só com isso e avise.
- Fronteiras externas seguem: corpos e overlays no mundo 3D (thread 3D), o que fica sobre o mundo (HUD, evento `idiomas:rpg-abrir`), mp3 e personas (thread de voz; ela acha o mp3 pelo texto exato da fala, então avise quando mudar uma fala). Nada paga XP (D-84).

## Frentes do sandbox e divisão de arquivos (desde 04/12, 21h45)

Sete threads trabalham em paralelo, cada uma num aspecto do sandbox. Cada frente entrega fatias jogáveis em PRs próprios e atualiza aqui a linha do que pegou (coluna Status das tabelas abaixo). Nenhuma frente pega item de outra.

| Frente (thread) | Aspecto e itens | Arquivos que são dela |
|---|---|---|
| Executar propostas do GPT para o jogo | condução do programa, **profissões** (DC-6, astrônomo primeiro), núcleo compartilhado | `quest.ts`, `validate.ts`, `save.ts`, `stories.ts`, `pilotLines.ts`, `pilot.ts`, `views/rpg/Adventure.tsx`, `packs/astronomo.ts` (e próximas profissões) |
| Criar skills e classes que mudam o mundo | DC-3, DC-13 (skills), RPG de classes | `skills.ts`, `classes.ts` (novo), `views/rpg/tabs/Skills.tsx` |
| Criar vínculos, família e vizinhos | DC-14, RPG-23/28, reputação como memória | `bonds.ts`, `luna.ts`, `packs/familia*.ts`, `packs/vizinhos*.ts`, `views/rpg/tabs/Neighbors.tsx` |
| Criar casa, imóveis e patrimônio | DC-11 (estante), DC-12 | `provenance.ts`, `casa.ts`, `imoveis.ts` (novos), `views/rpg/tabs/Home.tsx` |
| Criar calendário, festivais e cidade viva | DC-15, DC-17 | `calendar.ts`, `acontecimentos.ts` (novo), `packs/festival-*.ts` |
| Criar coleções, loot e economia | DC-8, D-91, RPG-16a/16b | `items.ts`, `collections.ts`, `economia.ts` (novo), `views/rpg/tabs/Bag.tsx` |
| Criar mistérios e histórias da cidade | DC-9, DC-16 (1120/1845), DC-18 depois | `relogio.ts`, `packs/misterio-*.ts`, `packs/historia-*.ts` |

Regras para não colidir:
- **História nova = um `StoryPack`** em `src/lib/rpg/packs/<nome>.ts` (itens, NPCs, vínculos, botões do diário, fatos, memórias, visitantes, `story()`), registrado com **uma linha** no fim de `PACKS` em `stories.ts`. A Aventura, o diário, Pessoas e o catálogo saem da soma dos pacotes; ninguém edita `Adventure.tsx` para isso. O teste `stories.test.ts` valida todo pacote (ids únicos entre frentes, anti-softlock, elenco).
- **Elenco único:** antes de criar um morador, procure o nome em `WORLD_NPCS` (soma dos pacotes) e nos NPCs do mundo 3D (`src/lib/world/worlds.ts`: Frau Yilmaz, Frau Lindner, Frau Kranz, Frau Albers, Dr. Weber, Dr. Ruiz). Pessoa que já existe é reaproveitada pelo mesmo id, com o mesmo papel (ex.: `frau-sommer` é a relojoeira da Konviktstraße). O `stories.test.ts` reprova o mesmo nome com ids diferentes.
- **Ids com prefixo da frente** quando forem novos (item, NPC, quest e flag), para não colidir; `euro` é o único item comum.
- **Gravação** nova no caminho `rpg/<frente>/…`, com load/save no módulo da própria frente (não em `save.ts`).
- **Currículo** (`curriculum.ts`): só acrescentar unidades e chunks no fim das listas, nunca reescrever as existentes.
- Mudança em arquivo de outra frente ou do núcleo (`quest.ts`, `validate.ts`, `Adventure.tsx`): peça à thread dona pelo coordenador, ou faça um PR pequeno só com isso e avise.
- Fronteiras externas seguem: corpos e overlays no mundo 3D (thread 3D), o que fica sobre o mundo (HUD, evento `idiomas:rpg-abrir`), mp3 e personas (thread de voz; ela acha o mp3 pelo texto exato da fala, então avise quando mudar uma fala). Nada paga XP (D-84).

## Direção criativa de 04/12, 21h25 (DC-1 a DC-26)

Texto do Caio de 04/12 (o pedido inteiro está na thread "Executar propostas do GPT para o jogo"). Cada item aponta para o que entrega; não há documento novo.

| Item | Status | Onde |
|---|---|---|
| DC-1 Jogo, não exercício com 3D | jogável | a Feira das Descobertas: investigar, escolher rota, restaurar, decidir o destino |
| DC-2 Referências e reuso | em andamento | pesquisas da #168 (vão em PR para revisão); motor próprio, porque o núcleo já existe e é pequeno |
| DC-3 Atividade primeiro, skill depois | jogável | `relogio.ts`, a bancada do Herr Brandt (`bancada.ts`: avaliar, comprar, revender) e a oficina da Frau Sommer (`oficina.ts`: diagnosticar pelo bilhete, consertar na ordem do manual), na aba Ofício → `skills.ts` (cada skill muda exames, detalhes, passos e preços) |
| DC-4 Freiburg compacta e reconhecível | em andamento | thread 3D: Münster, Kaufhaus, Bächle, Münstermarkt |
| DC-5 NPC âncora, residente, visitante | jogável | âncoras com memória (`MEMORIA_FALAS`); residentes com rotina e frases que mudam com a hora e o festival (`residentes.ts`, aba Cidade "O que se ouve pela cidade"); visitante por evento (`VISITANTES`); corpos na thread 3D (figurantes podem ler `paradeiroResidente`) |
| DC-6 Profissão como universo | jogável (4 profissões) | astrônomo (`packs/astronomo.ts`), padeira (`packs/padaria.ts`), pesquisadora solar (`packs/solar.ts`) e guia da cidade (`packs/guia.ts`: Münster, Bächle, Martinstor, gorjetas e crachá de substituto); historiador fica com o arquivo, que já aparece nas histórias de outras frentes |
| DC-7 Voz e qualidade editorial | em andamento | thread de voz; regras em rpg-arquiteto-falas.md; conversa guiada sem ElevenLabs (`speech/guided.ts`) com persona para todo NPC dos packs; falas dos packs dirigidas no roteiro com teste de texto e voz (`voices.test.ts`); falta gerar os mp3 quando houver crédito e a revisão de nativo |
| DC-8 Equivalente ao combate | jogável | investigar, obter, combinar, restaurar, colecionar; ronda diária com achados, álbuns e troca de repetidas (aba Bolsa, frente de coleções) |
| DC-9 Missões com várias soluções | jogável | relógio: comprar, pechinchar, descobrir o bisneto, achar o original, pedir à vizinha, gaveta da oficina; mistério do pão: 3 saídas por capítulo, escolhas viram memória dos NPCs e itens que abrem rotas no capítulo seguinte |
| DC-10 Integração entre línguas | jogável | missão do mapa (alemão → francês) |
| DC-11 Coleção e procedência | jogável | `provenance.ts`; na aba Casa cada objeto tem lugar (estante, parede, parapeito, vitrine) e as visitas perguntam de onde veio (`casa.ts`) |
| DC-12 Negócios e patrimônio | feito (1ª versão) | apartamento por história (Altbau, Neubau ou mansarda, com golpe), móveis comprados com euro, sublocação do quarto da WG (`packs/casa-untermiete.ts`: Paula paga pouco todo dia, Timo paga mais e falha um dia em três, golpe do pagamento a mais), banca no mercado (`banca.ts` + `tabs/Stand.tsx`: 3 fregueses por dia, pedidos A0/B1 com "Pfund" e correções, troco; após 4 turnos compra o ponto por 30 € e passa a ficar com metade da venda), Kleingarten no Dietenbach (`packs/casa-kleingarten.ts` + `imoveis.ts` + `tabs/Garden.tsx`: Ablöse de 25 €, 15 € apontando a viga podre com Investigação, 20 € com Barganha, ou trabalho sem dinheiro; 3 canteiros, semente fora de época não brota, colheita vendida na banca), loja na Konviktstraße (`packs/casa-laden.ts` + `tabs/Shop.tsx`: balcão comprado, montado com Fabricação ou nenhum; torrefação da Lea compra a colheita pelo preço cheio, encadernador paga pouco e nunca falha, conserto de celular paga mais e fecha um dia em quatro); melhorias e metas (`melhorias.ts` + `tabs/Melhorias.tsx`: módulo solar da profissão solar só no Neubau ou na mansarda, com o formulário do Marktstammdatenregister, 1 € por dia de sol; telhado da Laube abre o 4º canteiro; 9 metas de longo prazo com progresso) |
| DC-13 Níveis, skills, reputação | jogável (skills, equipamento, ofício com Job Lv, confiança do Brandt); pendente (reputação ampla) | `skills.ts` (efeito testado em `bancada.test.ts` e `oficina.test.ts`), lupa, carteirinha e caixa de ferramentas como equipamento; ofício de aprendiz (`classes.ts`); nas histórias vale a skill efetiva (ações + equipamento + ofício, +2 com a técnica do Job 3); Job do HUD lê o ofício (`useOficio.ts`) |
| DC-14 Relações e vida | jogável (4 vínculos) | `bonds.ts`, Frau Keller e Luna, família Hoffmann (a filha que gosta de astronomia, DC-14), fofoca entre vizinhos, reparação; a família do jogador: a mãe e as cartas antigas da bisavó viram investigação em outro país (`packs/familia-cartas.ts`, Claire Roux de Estrasburgo, interpretar entre alemão, francês e português, ou usar o tradutor do celular); o amigo que propõe um negócio: o Nico e o Kaffeerad (`packs/vizinhos-nico.ts`: aceitar, recusar sem magoar, ou apontar a falta de licença, brigar e fazer as pazes; consequência no primeiro dia com o fiscal); pendente: romance opcional |
| DC-15 Eventos e temporadas | jogável | "Narri – Narro na Beize" (`packs/festival-fasnet.ts`, Aufsagen alemânico); "Wichteln no Advento" (`packs/festival-wichteln.ts`: sorteio, Springerle no Weihnachtsmarkt ou assados com a Frau Keller, cartão anônimo, adivinhar o seu Wichtel); "A bota da Mia" (`packs/festival-nikolaus.ts`: encher a bota na noite de 5/12, verso tradicional, Nikolaus no Rathausplatz em 6/12 ou na escada, Dambedei); aba Cidade: hoje, quem está onde, o que vem aí; `calendar.ts` com 8 eventos reais e reprise; overlay na thread 3D |
| DC-16 História viva | jogável | "O primeiro trem (1845)": relógio de bolso de um espólio leva à inauguração real da estação; medidas de pão no Münster no mistério do pão; 1120 a seguir |
| DC-17 Cidade que gera acontecimentos | jogável | mural semanal determinístico e novidades desde a última visita (`acontecimentos.ts`); "A gata da Frau Sommer" (`packs/cidade-minka.ts`), em que conhecer a rotina da cidade abre atalho |
| DC-18 Diretor adaptativo | pendente | depois de 3 histórias escritas à mão (para ter o formato) |
| DC-19 Pedagogia sem interromper | jogável | todo desafio muda algo no mundo; ajuda conta como assistida |
| DC-20 Nunca preso | jogável | validador com NPC ausente, item perdido, sem dinheiro, sem skill, evento que acaba |
| DC-21 Frentes paralelas | em andamento | sete frentes do sandbox + 3D, interface e voz; divisão de arquivos acima |
| DC-22 Parar de planejar | feito | #168 pausada; trabalho novo só como fatia jogável |
| DC-23 Vertical slice | jogável | Feira das Descobertas + Luna (segunda interação no mesmo motor) |
| DC-24 Verificação de diversão | em andamento | teste "quem já fala alemão acharia graça?": investigação e escolha sim; precisa playtest |
| DC-25 Governança | em andamento | esta tabela e a de cima |
| DC-26 Auditoria e próximo passo | feito | auditoria na thread; próximo passo escolhido sozinho |

## Núcleo jogável desta thread (`src/lib/rpg/`)

Código puro, determinístico e testado, sem React, sem rede, sem gravar nada e sem pagar XP. Serve de demo isolada (C1) para a revisão do design e de base para os contratos da #168, que podem trocar nomes e formatos.

- `items.ts`: catálogo tipado (origem, usos, raridade por descoberta, item de missão protegido) e inventário com operações idempotentes por id de operação.
- `collections.ts`: conjuntos com peças, progresso, pistas das faltantes e receita de montagem atômica.
- `quest.ts`: quest como grafo de estados (passos, rotas alternativas, checkpoints, ajuda escalonada em 5 níveis, viagem com retorno garantido), aplicada por um motor que só aceita transições declaradas.
- `validate.ts`: validador anti-softlock que explora todos os estados alcançáveis e reprova a quest se algum estado não tiver caminho até o final, se uma pista pedir item inexistente ou se uma recompensa puder ser paga duas vezes.
- `curriculum.ts` e [rpg-arquiteto-falas.md](rpg-arquiteto-falas.md): currículo "eu consigo…" por língua, regras de escrita de fala, domínio por unidade e crescimento de A0 para B1.
- `pilotLines.ts`: fala, pergunta e opções de cada desafio da missão-piloto, no nível do perfil da língua do desafio.
- `save.ts`: inventário em `rpg/inv`, progresso em `rpg/quest-<id>`, vínculos em `rpg/bonds`, e `activeQuest(lang)` para o marcador do HUD.
- `bonds.ts` (RPG-23/28): vínculos com capítulos em dias **jogados** (um mês fora conta um dia), convite por iniciativa do NPC, recusa respeitada (ele não insiste, o jogador pode pedir depois), memória limitada com marcos permanentes, saudação pelo que o NPC lembra (reencontro sem culpa) e companhia opcional. Sem medidor de afeto.
- `luna.ts`: primeiro vínculo, a vizinha Frau Keller e a cachorra Luna. Capítulos: passear com comandos curtos (A0), a pata machucada (veterinária imediata e sem enigma; cuidados fictícios; cobertor por pedido, compra ou de casa) e o Schlossberg (a história da Luna; depois ela pode acompanhar o jogador). 12 falas A0/B1 e 8 unidades novas no currículo alemão.
- `packs/familia-hoffmann.ts` (frente vínculos): o padeiro Jonas e a filha Mia, do andar de cima. A bola no Bächle (seguir os gritos da Mia, ou molhar o pé, ou mandar a Luna buscar se ela estiver junto), a Mia na feira (favor do Jonas, "Warum?", "Ich sehe was", chocolate com discordância e desculpa) e uma noite de estrelas no Schlossberg (binóculo emprestado do Herr Brandt, comprado ou o embaçado, que só mostra a Lua). 14 falas A0/B1, 10 unidades novas. Rotina do Jonas e da Mia em `routines.ts`, e "onde encontrar agora" em Pessoas.
- `packs/familia-cartas.ts` (frente vínculos): a família do próprio jogador. A mãe (pt, por telefone) manda as cartas da bisavó Helena, que morou na Gerberau em 1953–54 com as costureiras Schill. Três capítulos: a caixa (carta de 1954, Frau Keller, catálogo de endereços de 1958 no arquivo do Dr. Lenz ou a foto da Weinstube; carta em francês ou o padre escreve), a resposta da Claire Roux, neta da Liesel (feira do Münsterplatz, lenço vermelho, ou cartaz) e duas famílias na cozinha da Frau Keller (você interpreta, ou usa o tradutor). `QNode.linguas` declara quando uma visita fala a própria língua num lugar de outra.
- `packs/vizinhos-nico.ts` (frente vínculos): o amigo Nico Brugger, entregador de bicicleta. Um pneu furado na Dreisam (oficina, instruções do kit, Fabricação 1 ou levar a entrega), a ideia do Kaffeerad (aceitar, recusar sem magoar, ou ler o guardanapo, apontar a falta de licença, brigar e fazer as pazes; preencher o formulário da prefeitura) e o primeiro dia (turistas em francês; o fiscal: com licença fica, sem licença muda para o terreno da universidade). O negócio é dele: sem renda diária (patrimônio é da frente casa).
- `relogio.ts`: a Feira das Descobertas (o relógio cuco do Herr Brandt), com 10 falas A0/B1, rotas por investigação, skill, evento e amizade, e três destinos com consequência.
- `skills.ts`: Avaliação, Investigação, Barganha e Fabricação, que sobem por ações distintas e abrem rotas (nunca a única).
- `calendar.ts`: eventos do mundo com janela de data verificada e reprise; `provenance.ts`: procedência de objetos e lembranças.
- `stories.ts`: registro de `StoryPack` (uma linha por pacote); catálogo, elenco, diário, saudações, fatos, memórias e visitantes saem da soma. O evento `idiomas:rpg-companheiros` avisa o mundo 3D quem acompanha o jogador.
- `src/views/rpg/tabs/` (Bolsa, Pessoas, Casa, Habilidades, Aprendi): uma aba por arquivo, cada uma de uma frente.
- `src/views/rpg/Adventure.tsx`: janela "Aventura" do modo Jogar (diário, desafio, ajuda, bolsa, carteira e coleção); a thread do HUD monta o botão, a opção no balão da Frau Yilmaz e o marcador.
- `packs/guia.ts`: quarta profissão (guia por uma tarde, a guia sem voz), 5 falas A0/B1 e a unidade `de.A1.guia`.
- `packs/solar.ts`: terceira profissão (laboratório solar da universidade), 6 falas A0/B1 e 2 unidades novas (energia, causa); o módulo de varanda (`sol-balkonmodul`) tem uso `casa` para a frente da casa.
- `packs/padaria.ts`: segunda profissão (madrugada na padaria da Frau Hug), 5 falas A0/B1 e 2 unidades novas (receita, encomenda por telefone).
- `packs/astronomo.ts`: primeira profissão jogável (DC-6), com 6 falas A0/B1 e 3 unidades novas (céu, pedir emprestado, explicar a criança).
- `pilot.ts`: a missão-piloto do backlog (feirante em Freiburg, fragmento do mapa na França, volta e exposição em casa) como fixture, com variantes A0 e B1.
