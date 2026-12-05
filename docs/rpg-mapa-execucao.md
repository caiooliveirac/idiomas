# Mapa de execução das propostas do RPG (RPG-01 a RPG-31)

Situação em 04/12/2026, 21h (Brasília). Fonte das propostas: [rpg-visao-backlog.md](rpg-visao-backlog.md), escrito com o ChatGPT em 11 commits de 04/12 (`c511079` a `e73db47`). Este mapa não substitui o backlog nem a spec W24: diz o que já existe no código, quem está com cada item e o que falta. Atualize a coluna "Quem" quando uma frente pegar um item.

Atenção: os commits `f10ae23` e `f8e6001` numeraram RPG-16 a RPG-21 duas vezes com conteúdos diferentes. A parte r4t1 da missão #168 (issue #176) fixa a numeração canônica. Abaixo, "16a" é a primeira lista (itens/coleções, resiliência, travessia, descoberta/fabricação, curadoria) e "16b" a segunda (inventário, coleções+fabricação, motor resiliente, aventura entre idiomas, curadoria, diretor).

## Onde cada coisa está

- **Missão #168 (Freiburg viva)**, orquestrador do magalu, política "revisão": 48 partes, só documentos e fixtures, para na revisão do Caio. Cobre pesquisa, contratos e conteúdo de RPG-01 a RPG-31.
- **Missão #122 (mundo conectado)**: motor de regiões com streaming, portais e clique para andar, salto visual da Alemanha, região da França e mapa-múndi atrás de "Mundo (beta)". Tudo na branch `mission/122`, ainda fora da main; revisão #188 rodando.
- **Threads do projeto**: "Criar mundos 3D por idioma com NPCs" (cenário, chão, NPCs Meshy, figurantes #187, cachorros e crianças), "Criar interface de MMORPG no mundo 3D" (HUD, diário, duelo, rádio; #194 mapeia o HUD aos RPG-xx), "Integrar vozes da ElevenLabs" (vozes por NPC, falas dirigidas #196).
- **Esta thread** ("Executar propostas do GPT para o jogo"): núcleo jogável do loop de exploração em código puro e testado, `src/lib/rpg/` (ver abaixo), sem UI e sem tocar em eventos/XP.

## Item a item

| ID | Proposta | Já existe no código | Quem | Falta |
|---|---|---|---|---|
| RPG-01 | Contratos versionados, fixtures, eventos | `src/contracts/index.ts`, `LearningEvent` (W01) | #168 r2t1/r2t3 | contratos de NPC, item, quest, economia |
| RPG-02 | Freiburg compacta, navmesh, orçamento mobile | Altstadt (W21), motor de regiões e salto visual em `mission/122` | #168 t1 (pesquisa Münsterplatz/OSM); thread 3D; #122 | decidir Freiburg real × Altstadt genérica; medir no celular |
| RPG-03 | NPC com profissão, rotina, memória | NPCs por papel (`placeNpcs`), relação −3…3 no W06 (`scenario/memory.ts`) | #168 r7r7 (identidade); thread 3D (corpo) | agenda por hora (I-169), ID estável morador ↔ personagem W06 |
| RPG-04 | Estabelecimentos com mecânica distinta | Interiores abrem abas (W23) | #168 t5/r2t6 (bíblia) | mercado, farmácia, restaurante jogáveis |
| RPG-05 | Conversa por voz push-to-talk | ElevenLabs no servidor com cache por NPC (D-90), frases reais; conversa bidirecional com agente por idioma, persona, memória, teto e avaliação editorial (D-93, `server/convai.mjs`, `src/data/personas.json`, botão Conversar) | #168 t2 (pesquisa feita, PR #189); thread de vozes | latência medida em aparelho; NPCs âncora novos ganham persona |
| RPG-06 | Economia, ledger, inventário | euro como item do inventário, ledger por operação idempotente (D-91, liberado pelo Caio em 04/12) | **esta thread** | salários, preços e sinks além do piloto |
| RPG-07 | Base/Job Lv, stats, skills úteis | `levels.ts`: Base Lv, Job Lv, 15 skills, stats 1–99 por evidência | #168 r2t5 (matriz de utilidade) | skills com efeito no mundo |
| RPG-08 | Motor de quests, 3 quests jogáveis | missões do dia W08 (`quests.ts`), cenários W06 | **esta thread** (núcleo); #168 r3r3t3/r4t3 (contratos) | ligar à praça e ao HUD |
| RPG-09 | Aprendizagem transversal sem XP duplicado | eventos W01, FSRS, recast, `xpFor` | #168 r5r5t2 | evidência assistida separada da independente |
| RPG-10 | Diretor criativo adaptativo | `director.ts`, `scenario/director.ts` | #168 r2t2 (pesquisa, PR #193) | provedor e orçamento |
| RPG-11 | Eventos sociais, festival, dia/noite | nada | #168 r6r6 | |
| RPG-12 | Carreiras e patrimônio, casa | nada | ninguém | depende de RPG-06/16 |
| RPG-13 | Curadoria editorial de nomes e diálogos | | #168 r4t2, r5r5t4 | revisão de falante nativo |
| RPG-14 | Playtest com o Caio e amigos | | ninguém | precisa de algo jogável (C2) |
| RPG-15 | Motor de replicação por região | motor de regiões em `mission/122` | #122 | pacote de região com missões e NPCs |
| RPG-16a/16b | Itens, inventário, loot sem combate, coleções | nada | **esta thread** (núcleo); #168 r3r3t3 | catálogo real, UI de inventário |
| RPG-17a/17b/18b | Quest resiliente, anti-softlock, ajuda escalonada, checkpoints | nada (diário W23 lê só W08/W06) | **esta thread** (validador); #168 r3r3t2 (pesquisa feita, PR #190), r4t3 | diário e ajuda no HUD |
| RPG-18a/19b | Travessia Freiburg ↔ segundo idioma | região França e mapa-múndi em `mission/122` | **esta thread** (viagem no núcleo); #122; #168 r3r3t4 | portal com quest de ida e volta |
| RPG-19a/17b | Descoberta e fabricação | nada | **esta thread** (receita atômica no núcleo) | |
| RPG-20 | Curadoria de aventura, enigmas, classes | | #168 r3r3t1 (Gemini), r4t2 | |
| RPG-21b | Diretor com dificuldade narrativa ≠ linguística | CEFR por idioma (W13) | #168 r2t2 | |
| RPG-22 | Quest multirrota | | **esta thread** (rotas no grafo); #168 r5r5t3 | |
| RPG-23 | Vínculos, animal, vizinho | `bonds.ts` (dias jogados, convite/recusa, memória limitada, marcos, companhia) e arco da vizinha Frau Keller e da cachorra Luna em 3 capítulos (`luna.ts`), aba Vizinhos na Aventura | **esta thread** (núcleo e 1º arco); #168 r5r5t5; thread 3D (corpo da Luna, seguir o jogador) | romance adulto, família, filhos, feira do bairro; corpo da Luna no mundo |
| RPG-24 | Biblioteca de desafios linguísticos | duelo de cards, rádio (W23); 11 desafios da missão-piloto com fala real em alemão e francês, A0 e B1 (`pilotLines.ts`) | **esta thread** (piloto); #168 r5r5t4 | revisão de nativo; produção livre por voz |
| RPG-25 | Arcos narrativos e variedade | | #168 r5r5t5 | |
| RPG-26 | Motor de eventos e calendário de jogo | `week.ts` (calendário de estudo, não de mundo) | #168 r6r6t2/t4 | |
| RPG-27 | Episódios históricos (1120, 1845) | | #168 r6r6t1 (fontes, Gemini) | |
| RPG-28 | Agência e relações entre NPCs | NPC de vínculo convida por iniciativa própria e lembra de recusa e reencontro (`bonds.ts`) | **esta thread** (iniciativa); #168 r6r6t3/t6 | relações entre NPCs, desejos e reparação |
| RPG-29 | Identidade persistente de NPC | NPC Meshy com voz `npc:<id>` | #168 r7r7t2/t4; thread de vozes | âncora × residente × visitante |
| RPG-30 | Pacotes de profissão e qualidade de conversa | frases reais Tatoeba por NPC | #168 r7r7t3/t5 | |
| RPG-31 | Calendário cultural (Fasnet, Natal) | | #168 r7r7t1/t6 | |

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
- `stories.ts`: catálogo e elenco únicos do mundo e as histórias jogáveis na janela Aventura. O evento `idiomas:rpg-companheiros` avisa o mundo 3D quem acompanha o jogador.
- `src/views/rpg/Adventure.tsx`: janela "Aventura" do modo Jogar (diário, desafio, ajuda, bolsa, carteira e coleção); a thread do HUD monta o botão, a opção no balão da Frau Yilmaz e o marcador.
- `pilot.ts`: a missão-piloto do backlog (feirante em Freiburg, fragmento do mapa na França, volta e exposição em casa) como fixture, com variantes A0 e B1.
