# Pesquisa de cidade-piloto: Münsterplatz (Freiburg im Breisgau), OSM/ODbL e desempenho no celular

**Missão:** #168 · **Parte:** `t1` (issue #169) · **Data de consulta das fontes:** 2026-12-04 · **Escopo:** pesquisa e design (nenhum código ou asset alterado).

---

## 1. Conclusão e recomendação

**Recomendação única: construção manual modular em escala de jogo** (caixa visual de **~200 × 170 m**, núcleo caminhável de **~130 × 105 m**, 12 pontos de interação), usando medidas e fotos públicas de Freiburg apenas como referência visual/proporcional — **sem importar, extrudar nem derivar polígonos do OpenStreetMap** no repositório ou no build.

Resumo dos motivos (evidência detalhada nas seções 4 a 6):

1. **OSM não entrega o visual nem economiza trabalho no recorte pequeno.** Numa consulta feita hoje (2026-12-04) à API oficial do OSM numa caixa de **268 × 233 m** ao redor do Freiburger Münster, o recorte tem **210 polígonos prediais** (`161 building` + `49 building:part`), pesando **733 KB** em JSON bruto, mas só **23,8%** (50/210) têm `height`, **38,6%** (81/210) têm `building:levels` e **19,0%** (40/210) têm `building:colour`. Ainda seria preciso modelar à mão a catedral, as arcadas do Historisches Kaufhaus, o telhado escalonado do Kornhaus e as fachadas.
2. **Escala real 1:1 atrapalha a diversão.** A Münsterplatz real mede ~173 × 139 m com uma catedral de 125 × 43 m no meio. No ritmo do motor atual (`2,0 m/s` andando, `5,2 m/s` correndo), reproduzir footprints 1:1 cria corredores longos e quarteirões cegos; a planta modular comprime o miolo para **8–15 s entre pontos de interação** preservando a topologia real (Norte = Kornhaus + Bauernmarkt; Centro = Münster; Sul = Kaufhaus + Wentzingerhaus + Alte Wache; Leste = Alte Münsterbauhütte + Schlossberg ao fundo).
3. **Zero passivo ODbL.** Passar de 100 feições OSM caracteriza extração *Substantial* pela diretriz da OSMF. Usar footprints OSM como base editável de `worlds.ts` gera *Derivative Database* (Share-Alike ODbL 1.0) e obriga atribuição visível tanto no site quanto dentro do Artifact (onde o link de créditos hoje fica oculto). O desenho modular independente elimina essa amarra.
4. **Cabe no orçamento do celular e do Artifact.** O motor atual (`src/views/world3d/`) não usa `InstancedMesh`, `mergeGeometries` nem `LOD`; hoje 1 barraca procedural gera 32 meshes (32 draw calls) e 1 prédio procedural gera 11 draw calls e 16 texturas. Com peças modulares CC0 em meshopt (padrão já validado em `stadtarchiv.glb`, 71,5 KB, 1 draw call), instancing nas barracas/mesas, panorama leve para o Schlossberg e figurantes instanciados, Freiburg cabe em **≤ 60 mil triângulos**, **≤ 70–80 draw calls** no modo Leve e **≤ 1,5 MB adicionais** no kit CC0 (mantendo `dist/artifact.html` bem abaixo do teto de 16 MB).

---

## 2. Inventário real: Münsterplatz e arredores imediatos

Todos os fatos abaixo foram consultados em **2026-12-04**. A praça fica a ~274–282 m de altitude ([Stadterlebnis Freiburg](https://visit.freiburg.de/en/stadterlebnis-freiburg)), ocupa cerca de **10.000 m²** ([de.wikipedia — Münsterplatz](https://de.wikipedia.org/wiki/M%C3%BCnsterplatz_%28Freiburg_im_Breisgau%29)) — com caixa externa aproximada de **173,5 m (L–O) × 139,3 m (N–S)** segundo medição do polígono `way/110404211` em [OpenStreetMap](https://www.openstreetmap.org/way/110404211) — e é a maior praça da Altstadt ([visit.freiburg.de — Münsterplatz](https://visit.freiburg.de/en/muensterplatz-freiburg)).

### 2.1 Edifícios e monumentos no entorno imediato

| Lugar | Posição real | Dados verificados (arquitetura, cor, uso) | Essencial para "parecer Freiburg"? | Fontes (2026-12-04) |
|---|---|---|---|---|
| **Freiburger Münster** (*Münster Unserer Lieben Frau*) | Centro da praça (eixo O–L) | Construída entre ~1200 e ~1513; comprimento ~125,8 m (125,1 × 42,8 m no polígono OSM); torre oeste única de **116 m** com a primeira agulha gótica completamente vazada/rendilhada (*Maßwerkhelm*), concluída ~1330. Material: arenito vermelho-ocre (*Buntsandstein*). **91 gárgulas** (*Wasserspeier*), incluindo o satírico *Hinternentblößer* no lado sul da nave. | **Sim (indispensável).** Torre única central em arenito vermelho + agulha vazada é a assinatura nº 1 da cidade. | [visit.freiburg.de — Münster](https://visit.freiburg.de/en/discover/sightseeing/freiburger-muenster), [visit.freiburg.de — Cathedral](https://visit.freiburg.de/en/freiburg-muenster-cathedral), [en.wikipedia — Freiburg Minster](https://en.wikipedia.org/wiki/Freiburg_Minster) |
| **Historisches Kaufhaus** | Lado sul (Münsterplatz 24) | Erguido entre 1520 e 1532 pelo mestre de obras da catedral Lienhart Müller, avançando ligeiramente à frente da linha das fachadas vizinhas. Fachada **vermelho-escuro** (*dunkelrot*), arcadas góticas no térreo, 4 estátuas de imperadores/arquiduques Habsburgos na sacada, torres de canto (*Ecktürmchen*) com telhas coloridas vidradas e salão *Kaisersaal* (270 m²). | **Sim (indispensável).** O contraste vermelho-escuro com arcadas e torres de canto identifica o lado sul na hora. | [visit.freiburg.de — Kaufhaus](https://visit.freiburg.de/en/historisches-kaufhaus-historical-merchants-hall), [de.wikipedia — Kaufhaus](https://de.wikipedia.org/wiki/Historisches_Kaufhaus_%28Freiburg_im_Breisgau%29) |
| **Kornhaus** | Lado norte (Münsterplatz 11) | Construído em 1498–1503 como casa de guildas/dança para a Dieta Imperial de Maximiliano I; depois teatro (1770–1824) e celeiro; reconstruído após 1944. Fachada clara/creme com **empena escalonada** (*Treppengiebel*) larga. Hoje abriga lojas, café/sorveteria (ex.: *SAMS Café*) e o *Centre Culturel Français*. | **Sim.** Fecha o lado norte atrás das barracas de produtores com silhueta escalonada inconfundível. | [de.wikipedia — Kornhaus](https://de.wikipedia.org/wiki/Kornhaus_%28Freiburg_im_Breisgau%29), [visit.freiburg.de — Münsterplatz](https://visit.freiburg.de/en/muensterplatz-freiburg) |
| **Alte Wache — Haus der badischen Weine** | Lado sudeste/sul (Münsterplatz 38) | Antiga casa da guarda austríaca construída em **1733**, sobreviveu quase intacta à Segunda Guerra. Dois pavimentos, reboco amarelo-ocre suave, telhado de quatro águas e terraço de frente para o Münster. Hoje vinoteca dos vinhos de Baden (Seg–Sáb, 10:00–21:00); também serve *Wier* (aperitivo de vinho com cerveja). | **Sim.** Dá identidade vinícola de Baden à praça sem inventar cenário genérico. | [visit.freiburg.de — Alte Wache](https://visit.freiburg.de/en/alte-wache-house-of-baden-wines), [visit.freiburg.de — Beer](https://visit.freiburg.de/en/discover/culinary/beer-gardens-and-beer) |
| **Wentzingerhaus** (*Zum Schönen Eck*) | Lado sul (Münsterplatz 30) | Construída em ~1761 pelo escultor e pintor Johann Christian Wentzinger; 3 andares, fachada tardo-barroca clara com máscaras esculpidas e busto sorridente na sacada. Nota atualizada: o *Museum für Stadtgeschichte* funcionou ali até **março de 2026**, quando o acervo foi transferido ao Augustinermuseum. | **Secundário (bom contraste).** Ajuda a compor a fileira histórica do lado sul ao lado do Kaufhaus. | [visit.freiburg.de — Wentzingerhaus](https://visit.freiburg.de/en/wentzingerhaus-museum-of-municipal-history) |
| **Alte Münsterbauhütte / Münsterladen** | Lado leste (Herrenstraße, atrás do coro) | Citada em 1565; andar superior em enxaimel acrescentado por volta de 1600. É a **única casa em enxaimel do final da Idade Média remanescente** nessa área. Foi oficina dos canteiros da catedral até 1956; hoje loja cuja receita ajuda a manter o Münster (10:00–18:00). | **Útil (detalhe autêntico).** Justifica manter **uma** fachada de enxaimel sem transformar a praça num clichê. | [visit.freiburg.de — Alte Münsterbauhütte](https://visit.freiburg.de/en/alte-muensterbauhuette-muensterladen) |
| **Ganter Brauereiausschank** (*Haus zum Roten Eber*) e **Oberkirchs Weinstuben** | Lado sudoeste (Münsterplatz 18–20 e 22) | Cervejaria/taverna histórica da tradicional Brauerei Ganter (fundada por Ludwig Ganter; ainda entrega barris no centro em carruagem puxada a cavalos segundo a FWTM) e estalagem/taberna de vinhos vizinha. A ~350 m ao sul, na Gerberau, fica também a microcervejaria **Hausbrauerei Feierling** (*Inselbier* e *Biergarten*). | **Sim (papel de taverna/cervejaria).** Evita importar cervejaria bávara de Munique: a cultura local é Ganter/Feierling + Weinstube. | [ganter-brauereiausschank.de](https://www.ganter-brauereiausschank.de/), [visit.freiburg.de — Beer](https://visit.freiburg.de/en/discover/culinary/beer-gardens-and-beer), [feierling.de](https://www.feierling.de/) |
| **Fischbrunnen** e **Georgsbrunnen** | Cantos noroeste (diante do Kornhaus) e sudoeste | *Fischbrunnen*: fonte mais antiga de Freiburg (1483, Hans von Basel), movida para a Münsterplatz em 1970; referência de encontro e ponto próximo ao *Stefan's Käsekuchen*. *Georgsbrunnen*: fonte de água potável no canto sudoeste, com estátua de São Jorge (padroeiro da cidade) sobre o dragão. | **Sim (1 fonte basta no piloto).** O *Fischbrunnen* ou *Georgsbrunnen* substitui o chafariz genérico atual com referência local. | [de.wikipedia — Fischbrunnen](https://de.wikipedia.org/wiki/Fischbrunnen_%28Freiburg_im_Breisgau%29), [de.wikipedia — Georgsbrunnen](https://de.wikipedia.org/wiki/Georgsbrunnen_%28Freiburg_im_Breisgau%29), [visit.freiburg.de — Münstermarkt](https://visit.freiburg.de/en/muenstermarkt-cathedral-market-1) |
| **Farmácia nos arredores imediatos** | Kaiser-Joseph-Straße 205 (sudoeste, ~140 m) / borda nordeste | Não há mais farmácia funcionando dentro da praça (a antiga *Münsterapotheke* é histórica); imediatamente ao lado ficam a tradicional **Löwen-Apotheke** (Kaiser-Joseph-Straße 205) e a **Engel-Apotheke** (borda nordeste). | **Sim (por função de jogo).** Posicionar uma *Apotheke* na boca da passagem para a Kaiser-Joseph-Straße é fiel ao bairro e atende o pedido. | [loewen-apotheke-freiburg.de](https://www.loewen-apotheke-freiburg.de/), [OpenStreetMap — nó Engel-Apotheke](https://www.openstreetmap.org/node/34486477) |
| **Haus zum Ritter / Erzbischöfliches Palais** e **Heiliggeist Stüble** | Sudoeste / Norte (Münsterplatz 15) | Casas históricas de reboco amarelo/claro, telhado vermelho e comércio no térreo (cafés, restaurantes, apartamentos acima). A oeste, a **Kaiser-Joseph-Straße ("Kajo")** liga a praça ao **Basler Hof** (1494–1496) e à **Rathausplatz**. | **Preenchimento de borda.** Boa referência para moradia simples (*Altbau-WG*) nos andares superiores. | [visit.freiburg.de — Stadterlebnis](https://visit.freiburg.de/en/stadterlebnis-freiburg), [visit.freiburg.de — Münsterplatz](https://visit.freiburg.de/en/muensterplatz-freiburg) |

### 2.2 Münstermarkt: lados, produtos e horários

Segundo o portal oficial [muenstermarkt.freiburg.de](https://muenstermarkt.freiburg.de/service/allgemeine-informationen) e [visit.freiburg.de](https://visit.freiburg.de/en/muenstermarkt-cathedral-market-1) (consultados em 2026-12-04):

- **Escala real:** até **~130 barracas** ao redor da catedral (no jogo, 10–14 barracas instanciadas já passam a sensação de feira cheia).
- **Horários oficiais:**
  - **Segunda a sexta:** **07:30–13:30** (desmontagem até 14:30).
  - **Sábado:** **07:30–14:00** (desmontagem até 15:00); muitos sábados têm **matinê curta de órgão às 11:30** na catedral.
  - **Fechado:** domingos, feriados públicos e **15 de agosto** (*Mariä Himmelfahrt*). Em 24/12 e 31/12 encerra às 14:00.
- **Divisão Norte × Sul:**
  - **Lado Norte (*Nordseite* — *Bauernmarkt*):** produtores regionais (Breisgau, Kaiserstuhl, Tuniberg, Floresta Negra) vendendo frutas, verduras, queijos, carnes e pães artesanais. Também concentra as filas de almoço da **Lange Rote** — salsicha grelhada sem pele de **35 cm** (três vezes o tamanho do pão *Wecken*), criada em 1949/1951 pelo padeiro Josef Föhrenbach e pedida no balcão com a pergunta clássica *"Mit oder ohne?"* (com ou sem cebola frita; [visit.freiburg.de — Lange Rote](https://visit.freiburg.de/en/discover/culinary/sausage-lange-rote)).
  - **Lado Sul (*Südseite* — *Händlermarkt*):** comerciantes e artesãos vendendo cerâmica, escovas, chapéus, cestaria, especiarias e utilidades.
  - **Transição no portal oeste e Fischbrunnen:** barracas de **flores e plantas** junto ao portal principal da catedral; junto ao *Fischbrunnen*, o tradicional bolo de queijo (*Stefan's Käsekuchen*).

### 2.3 Bächle, pavimento, cores de fachada e fundo natural

- **Freiburger Bächle:** rede artificial de canaletas abertas alimentadas pelo rio **Dreisam** desde o século XII (uso histórico para água de serviço e combate a incêndios). Extensão total de **15,9 km**, dos quais **6,4 km** correm no subsolo ([de.wikipedia — Freiburger Bächle](https://de.wikipedia.org/wiki/Freiburger_B%C3%A4chle)). Largura varia de ~15 cm nos becos a ~75 cm perto do Schwabentor (nas bordas da Münsterplatz, os trechos mapeados no OSM estimam ~30 cm de largura e poucos centímetros de profundidade). Tradição viva: barquinhos de madeira (*Bächleboot*) e o ditado de que quem pisar acidentalmente (*dappt*) num Bächle vai casar com alguém de Freiburg ([visit.freiburg.de — Bächle](https://visit.freiburg.de/en/freiburger-baechle)).
- **Pavimento (*Rheinkiesel*):** além das pedras de calçamento da praça, as calçadas e entradas de lojas da Altstadt exibem **mosaicos de seixos coloridos do Reno (*Rheinkiesel*)** com motivos geométricos e emblemas de ofícios/brasões ([visit.freiburg.de — Stadterlebnis](https://visit.freiburg.de/en/stadterlebnis-freiburg)).
- **Cores de fachada (o que NÃO copiar da Altstadt genérica):** ao contrário da `Altstadt am Markt` atual (`worlds.ts`), que enfileira casas de enxaimel, a Münsterplatz real tem **fachadas de alvenaria rebocada e pedra** em tons quentes — arenito vermelho (*Buntsandstein*) no Münster, vermelho-vinho no Kaufhaus, amarelo-ocre na Alte Wache e no Haus zum Ritter, creme/areia no Kornhaus e no Wentzingerhaus, telhados de telha cerâmica avermelhada. O enxaimel exposto só aparece como peça singular atrás do coro (*Alte Münsterbauhütte*).
- **Fundo — Schlossberg e Floresta Negra (*Schwarzwald*):** imediatamente a leste da Altstadt (~500–800 m da Münsterplatz) ergue-se o **Schlossberg**, colina arborizada de **456,1 m** de altitude (~180 m acima da praça), que marca a borda geológica da Floresta Negra sobre a planície do Alto Reno ([de.wikipedia — Schlossberg](https://de.wikipedia.org/wiki/Schlossberg_%28Freiburg_im_Breisgau%29), [visit.freiburg.de — Schlossberg](https://visit.freiburg.de/en/schlossberg), [visit.freiburg.de — Black Forest](https://visit.freiburg.de/en/discover/excursion-destinations-around-freiburg/black-forest)). Da praça, a silhueta verde-escura da encosta aparece por cima dos telhados a leste/sudeste.

### 2.4 Nota cultural: Baden não é Munique (como desenhar o festival)

O pedido prevê um evento festivo com mesas, música, barracas e conversas. **Freiburg fica em Baden (Baden-Württemberg), não na Baviera:** não usar bandeira losangular azul-e-branca, *Dirndl/Lederhosen* caricatos nem "Oktoberfest" como festa nativa da praça.

O equivalente autêntico na própria Münsterplatz é o **Freiburger Weinfest** ([weinfest.freiburg.de](https://weinfest.freiburg.de/), [visit.freiburg.de — Freiburg Wine](https://visit.freiburg.de/en/discover/culinary/freiburg-wine), consultados em 2026-12-04):

- Acontece durante **6 dias em julho** (ex.: 1 a 6 de julho de 2027, das 17:00 às 24:00, sex/sáb até 01:00) ao redor do Münster, reunindo produtores de Baden (3ª maior região vinícola da Alemanha, ~15.000 ha; sub-regiões Breisgau, Kaiserstuhl, Markgräflerland, Tuniberg) com **mais de 400 vinhos e espumantes** (*Spätburgunder*, *Grauburgunder*, *Weißburgunder*, *Gutedel*), entrada gratuita e taça comemorativa que ajuda a manutenção da catedral.
- Para o vertical slice, o evento funciona melhor como um **Freiburger Markt- & Weinfest** (ou *Sommerabend am Münster*, com variante de outono com *Neuer Süßer* + *Zwiebelkuchen*): reúne o clima coletivo e acessível de uma festa alemã ao ar livre (mesas compridas *Festbänke*, guirlandas de luz, música acústica/folk, barracas de comida e bebida), mas com repertório fiel a Baden — vinho local da Alte Wache, chope de Freiburg (Ganter/Feierling), *Lange Rote*, *Flammkuchen* e *Brezel*.

### 2.5 Mínimo essencial para "parecer Freiburg" com poucos elementos

Com apenas **6 assinaturas visuais**, o jogador reconhece Freiburg imediatamente sem precisar de mapa gigante:

1. **Torre única central do Münster** em arenito vermelho com agulha octogonal rendilhada (silhueta dominante no céu).
2. **Historisches Kaufhaus vermelho-escuro** no lado sul (arcadas + 2 torres de canto coloridas + 4 nichos/figuras).
3. **Kornhaus com empena escalonada** no lado norte + **Alte Wache amarelo-ocre** no sudeste.
4. **Münstermarkt dividido em dois lados** (tendas de produtos/grelha da *Lange Rote* ao norte, flores no portal oeste, artesanato ao sul).
5. **Bächle com água correndo** rente ao meio-fio da praça + faixa de **mosaico de *Rheinkiesel*** diante das portas.
6. **Silhueta verde do Schlossberg / Floresta Negra** subindo no horizonte leste atrás da catedral.

---

## 3. Recorte proposto em metros e 12 pontos de interação

### 3.1 Dimensões da caixa e escala de caminhada

A `Altstadt am Markt` atual (`src/lib/world/worlds.ts`) ocupa **56 × 46 m** (2.576 m²). A Münsterplatz real mede ~173 × 139 m com a catedral ocupando 125 × 43 m no miolo. Se copiarmos 1:1, dar a volta na catedral exige ~340 m de caminhada (~65 s correndo ou quase 3 min andando a `2,0 m/s` de `engine.ts:410`), criando muito espaço morto entre NPCs.

Proposta de recorte estilizado com compressão controlada (~1:1,6 na catedral e ~1:1,3 na praça):

- **Caixa visual total (com borda de fachadas e horizonte):** **200 m (L–O) × 170 m (N–S)** (centro em `0, 0`; norte em `-z`, leste em `+x`).
- **Área caminhável útil:** **~130 m (L–O) × 105 m (N–S)** (~13.650 m² brutos; descontando a pegada da catedral de **66 × 26 m**, sobram **~11.900 m²** de praça viva e calçadas).
- **Ritmo de jogo:** da entrada oeste (spawn em `(-42, 4)`) até qualquer barraca do mercado, café, farmácia ou taverna leva **4 a 12 s correndo** (`5,2 m/s`) ou **10 a 28 s andando** (`2,0 m/s`). Dar a volta completa ao redor do Münster leva ~38 s correndo, passando por 4 zonas visuais distintas (Norte/Feira, Leste/Oficina + vista do Schlossberg, Sul/Kaufhaus + Vinho, Oeste/Portal + Flores + Bächle).
- **Horizonte leste (fora da área caminhável):** faixa elevada/impostor do **Schlossberg** a `x = +95..+170 m` subindo até `y = 35–48 m` (escala de perspectiva), enquadrada pelo céu e pela névoa distante (`fog` em 95–210 m).

### 3.2 Lista de 12 lotes e pontos de interação

As coordenadas `(x, z)` usam o sistema do motor atual (`+x` leste, `-z` norte, `+z` sul). O texto no jogo fica em alemão (com glosas em português até o A2, conforme `CLAUDE.md`).

| # | Ponto / Lote (nome no mundo) | Posição `(x, z)` e tamanho `(w × d)` | Referência real em Freiburg | Papel no vertical slice social | Encaixe com a Campanha existente (`W08`/`W21`/`W23`) |
|---|---|---|---|---|---|
| 1 | **Freiburger Münster · Hauptportal** | `(4, 0)`, `66 × 26 m`, torre `~64 m` (escala heroica) | Freiburger Münster (portal oeste + 91 gárgulas) | Marco central, sinos de hora cheia, inspeção de gárgulas (*Wasserspeier*), matinê de órgão aos sábados, guia cultural. | Ponto central de referência / eventos de história local. |
| 2 | **Münstermarkt · Nordseite (Bauernmarkt)** | `(-6, -24)` a `(+22, -24)`, 6 barracas instanciadas | Lado norte do Münstermarkt (produtores de Baden/Schwarzwald) | Compras com orçamento (frutas, queijo, pão), rotina matinal (07:30–13:30), diálogos A1–B1 de feira. | Missão `mercado` (substitui barraca solta da Altstadt). |
| 3 | **Imbiss „Lange Rote“** | `(-18, -22)`, `4 × 3 m` | Barracas da *Lange Rote* na Nordseite | Pedido rápido sob fila (*„Mit oder ohne Zwiebeln?“*), conversa informal curta, gancho de emprego/ajuda no pico do almoço. | Microinteração diária de fala rápida. |
| 4 | **Blumen- & Handwerksmarkt (Portal & Südseite)** | `(-34, -6)` e `(-12, +22)`, 6 barracas instanciadas | Flores no portal oeste + artesanato na Südseite | Comprar presentes (flores, cerâmica, *Bächleboot*) para relações com NPCs; vocabulário de cores, materiais e tamanhos. | Recompensas úteis com moeda local (sem pagar XP por clique, D-03/D-35). |
| 5 | **Kornhaus · Café & Bäckerei** | `(-12, -44)`, `24 × 14 m`, 3 andares (`Treppengiebel`) | Kornhaus (Münsterplatz 11) + *SAMS Café* | Café da manhã, mesa com moradores/estudantes, leitura de jornal/textos curtos, trabalho de balcão. | Estação `biblioteca` (Ler) ou `praca` (Falar) no salão cultural do andar superior. |
| 6 | **Historisches Kaufhaus** | `(-4, +44)`, `24 × 14 m`, 3 andares (vermelho + arcadas) | Historisches Kaufhaus (Münsterplatz 24) | Quadro de avisos da cidade, eventos culturais no *Kaisersaal*, burocracia/inscrições e ponto de encontro cívico. | Estação `arquivo` (Stadtarchiv / Cards) ou acesso ao Diário da cidade. |
| 7 | **Alte Wache · Badischer Wein** | `(+32, +36)`, `14 × 12 m`, 2 andares (ocre/amarelo) | Alte Wache — Haus der badischen Weine (Münsterplatz 38) | Vinoteca aberta até a noite (10:00–21:00), terraço voltado para o Münster, coração do **Weinfest** (degustação/vocabulário regional). | Ponto âncora do festival (tarde/noite). |
| 8 | **Brauhaus zum Roten Eber** | `(-36, +38)`, `16 × 12 m`, 3 andares + pátio | Ganter Brauereiausschank (Münsterplatz 18–20) + espírito do Feierling | Taverna/cervejaria local, refeições (*Flammkuchen*, *Spätzle*), conversas em grupo, turno de garçom/atendimento, música à noite. | Estação `radio` (Rádio/Ouvir ou conversas de mesa) / missões sociais. |
| 9 | **Münster-Apotheke** | `(-56, -14)`, `10 × 10 m`, 3 andares (com "A" vermelho) | Löwen-Apotheke (Kajo 205) + histórica Münsterapotheke | Farmácia de bairro: pedir itens cotidianos (chá, curativo, protetor solar, receita simples — diálogo linguístico funcional, fora de estudo médico). | Mantém a *Apotheke* já presente na Altstadt em posição coerente com a saída para a Kajo. |
| 10 | **Wentzingerhaus · Kulturhaus** | `(+16, +44)`, `16 × 12 m`, 3 andares (barroco claro) | Wentzingerhaus (Münsterplatz 30) | Estúdio/casa cultural e rádio comunitária local (*Radio Breisgau*), exposições sobre a história de Freiburg. | Estação `radio` (Ouvir) ou `ginasio` (Treinar). |
| 11 | **Alte Münsterbauhütte** | `(+50, +6)`, `12 × 10 m`, 2 andares (único enxaimel) | Alte Münsterbauhütte (Herrenstraße, atrás do coro) | Oficina de restauro e loja do Münster; missões sobre ferramentas, pedra, história da torre e artesanato. | Reaproveita o vocabulário arquitetônico do `stadtarchiv.glb` em enxaimel. |
| 12 | **Altbau-WG & Bächle-Ecke (Fischbrunnen)** | Moradia `(-56, +14)`, `12 × 10 m` · Fonte `(-32, -28)` + canaleta contornando `x = -46` e `z = ±32` | Casas residenciais da borda oeste + *Fischbrunnen* + *Freiburger Bächle* | Quarto/república simples (*WG*) do jogador (descanso, troca de roupa, quadro de metas) + ponto de encontro junto à fonte, *Stefan's Käsekuchen* e brincadeira do *Bächleboot*. | Ponto de spawn/retorno e palco livre (`praca` / `arena` deslocável para evento semanal ou portal lateral). |

> **Nota de compatibilidade com a Campanha atual:** a `Altstadt am Markt` atual (`DE_WORLD`) tem 6 estações (`arquivo`, `biblioteca`, `radio`, `praca`, `ginasio`, `arena`) e 3 missões (`consulta`, `pitch`, `mercado`). Na integração (a ser detalhada em `t4`), o vertical slice Freiburg pode coexistir como nova região/modo ou mapear as 5 trilhas às portas da tabela acima sem remover os testes de `worlds.test.ts` nem misturar conteúdo médico (D-09).

---

## 4. Comparação técnica: OSM estilizado × Construção manual modular × Híbrido

### 4.1 Ferramentas existentes avaliadas (antes de propor código novo)

Todas as licenças e estados de repositório foram verificados diretamente no GitHub em **2026-12-04**.

| Ferramenta | URL (verificada 2026-12-04) | Licença exata | Roda offline no build? | Avaliação prática para este app |
|---|---|---|---|---|
| **Overpass API** | [github.com/drolbr/Overpass-API](https://github.com/drolbr/Overpass-API) | **AGPL-3.0** (servidor) | Só para extrair dados antes do build (não no cliente). | A instância pública `overpass-api.de` retornou **HTTP 502** durante esta pesquisa (instável para CI); jamais pode rodar em runtime (Artifact sem rede, D-01). |
| **osmium-tool** | [github.com/osmcode/osmium-tool](https://github.com/osmcode/osmium-tool) | **GPL-3.0** (CLI C++) | **Sim** (recorta `.osm.pbf` local, ex.: Geofabrik Baden-Württemberg). | Ótimo para extrair um recorte offline reproduzível sem depender de Overpass; não gera geometria 3D nem resolve falta de tags 3D. |
| **osmtogeojson** | [github.com/tyrasd/osmtogeojson](https://github.com/tyrasd/osmtogeojson) | **MIT** (JS/CLI) | **Sim** (100% offline sobre XML/JSON do OSM). | Leve e maduro para converter ways/multipolygons em GeoJSON, mas entrega apenas polígonos 2D; exige escrever toda a extrusão, telhados, portas, colisões e UVs. |
| **OSM2World** | [github.com/tordanik/OSM2World](https://github.com/tordanik/OSM2World) | **MIT** *(atualizado no repo; versões antigas citavam LGPL)* | **Sim** (CLI Java exporta `.glb`/`.obj`). | Gera geometria 3D completa a partir de tags Simple 3D Buildings, mas: (1) exige JVM no pipeline + estilo padrão separado ([OSM2World-default-style](https://github.com/tordanik/OSM2World-default-style)); (2) o resultado tem estética de mapa técnico genérico e polígonos mal otimizados para jogo mobile; (3) continua preso à incompletude das tags locais (só 23,8% com `height` na Münsterplatz). |
| **OSM Buildings** | [github.com/OSMBuildings/OSMBuildings](https://github.com/OSMBuildings/OSMBuildings) | **BSD-2-Clause** (viewer JS; serviço de tiles próprio é separado) | Parcial (viewer JS roda local sobre GeoJSON, mas **sem push desde 2021-04-29**). | É um renderizador WebGL próprio, não um gerador de `.glb` para three.js. Conflita com `src/views/world3d/engine.ts` e está inativo há anos. |
| **Blosm (blender-osm)** | [github.com/vvoovv/blosm](https://github.com/vvoovv/blosm) / [github.com/prochitecture/blosm](https://github.com/prochitecture/blosm) | **GPL-3.0** (versão base gratuita; há versão Pro paga) | **Sim** no Blender 4 (importa `.osm` local; saída `.glb` do usuário não herda GPL do addon). | Útil **apenas** como guia temporário de gabarito (*whitebox*) dentro do Blender, se o artista quiser conferir proporções. Os telhados/fachadas realistas exigem a versão Pro e continuam derivados de dados ODbL. |
| **three-geo** | [github.com/w3reality/three-geo](https://github.com/w3reality/three-geo) | **MIT** | **Não** sem pré-cache pago: consome DEM RGB e satélite da API do **Mapbox** (exige token e respeita termos Mapbox). | Focado em relevo macro (montanhas/terreno) com satélite, não em arquitetura urbana de praça nem compatível com Artifact offline. |

### 4.2 Tabela comparativa das três abordagens

| Critério | A) OSM estilizado (pipeline OSM2World / extrusão direta) | B) Construção manual modular (planta declarativa + kit Blender CC0) | C) Híbrido (footprints/alturas do OSM + fachadas feitas à mão) |
|---|---|---|---|
| **Esforço inicial (1 cidade-piloto)** | Médio-alto: montar pipeline (Overpass/osmium → OSM2World/extrusão → limpeza de malha, portas, colisores e correção de 76% de prédios sem `height`). | **Médio e previsível:** planta de 12 lotes em JSON/TS + 1 catedral simplificada + 4–5 arquétipos de fachada em Blender CC0 (modelo já provado em `stadtarchiv.py`). | Alto: soma o pipeline de extração/limpeza OSM **com** a modelagem manual de todas as fachadas e adaptação de polígonos irregulares a portas/colisores. |
| **Fidelidade a Freiburg** | Alta na planta 2D; **baixa na cara do lugar** (caixas extrudadas sem arcadas do Kaufhaus, sem gárgulas, sem *Treppengiebel* confiável, escala 1:1 vazia demais). | **Alta onde importa:** silhueta exata do Münster, Kaufhaus vermelho, Kornhaus escalonado, Alte Wache, Bächle e Schlossberg, em escala divertida de caminhar. | Alta na planta e boa nas fachadas, mas a escala 1:1 (Münster de 125 m) ainda gera caminhadas vazias se não for distorcida à mão. |
| **Peso em bytes (Artifact e site)** | **Alto:** 210 polígonos + malhas irregulares de telhado/fachada inflados; JSON bruto OSM já começa em 733 KB antes de texturas/malhas 3D (~2–4 MB extras no `.glb`). | **Baixo:** ~80–150 KB para o Münster estilizado + 4–5 módulos de fachada (~60–80 KB cada) + props instanciados = **~0,9–1,5 MB** brutos em meshopt `.glb` (cabe no Artifact). | Médio-alto: cada lote tem footprint único (quebra reaproveitamento/instancing de fachadas) → ~1,5–2,5 MB extras. |
| **Risco jurídico (ODbL)** | **Alto:** >100 feições OSM = *Substantial*; malha/dados derivados exigem atribuição em todo lugar e oferta de *Derivative Database* sob ODbL 1.0. | **Zero ODbL:** planta desenhada livremente a partir de fatos/referências visuais; 100% CC0 ou CC-BY com crédito simples. | **Alto:** editar alturas, cores e portas em cima dos polígonos OSM é a definição clássica de *Derivative Database* (Share-Alike ODbL 1.0). |
| **Controle de jogabilidade (colisão, câmera, NPCs)** | Fraco: becos estreitos, pátios internos inúteis e geometria irregular complicam `resolve()` e o braço da câmera (`tall` em `engine.ts:154`). | **Total:** caixas limpas, portas voltadas para a praça, linhas de visão livres para a catedral e o mercado, zero pátio morto. | Médio: exige simplificar/retangularizar os polígonos do OSM manualmente para não prender NPCs nem câmera. |
| **Manutenção (1 piloto → 25 idiomas)** | Ruim: qualidade do OSM 3D varia drasticamente entre Alemanha, Japão, mundo árabe e América Latina. | **Excelente:** mesmos arquétipos e pipeline Blender/meshopt reutilizados em todos os 25 idiomas (alinhado com W21 e W22/#122). | Médio-ruim: mantém dependência dupla (pipeline GIS + arte manual) para cada cidade nova. |

### 4.3 Justificativa da escolha única

Fica escolhida a **opção B (Construção manual modular)**. O objetivo do projeto é **diversão e densidade de interações numa praça compacta**, não cartografia 1:1. A medição empírica na Münsterplatz mostrou que o OSM não economiza arte 3D (76% dos polígonos sem `height`, 81% sem `building:colour`), quebra o instancing por gerar dezenas de footprints irregulares, impõe escala de caminhada lenta e adiciona obrigação ODbL permanente ao Artifact e ao site.

**Gatilho para rever no futuro:** só vale considerar o Híbrido (opção C, com `osmium-tool` + `osmtogeojson` offline) se o app algum dia virar um mapa urbano de grande escala (> 1 km²) com navegação por dezenas de ruas reais onde o desenho manual de quarteirões de fundo se torne gargalo.

---

## 5. ODbL na prática e licenças das referências visuais

Todas as diretrizes oficiais da OpenStreetMap Foundation (OSMF) e do `visit.freiburg.de` foram consultadas diretamente em **2026-12-04**.

### 5.1 ODbL 1.0: *Produced Work* × *Derivative Database*

A base do OpenStreetMap é licenciada sob **Open Database License (ODbL) 1.0** ([openstreetmap.org/copyright](https://www.openstreetmap.org/copyright)). Na prática de um jogo 3D:

- **Quando entra na ODbL (*Substantial*):** pela [OSMF Substantial Guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline) (endossada em 2014-06-06), uma extração pontual de **menos de 100 feições** (onde cada `way` de prédio ou nó POI conta como 1 feição) ou de área com menos de 1.000 habitantes sob critérios qualitativos não-sistemáticos é considerada *Insubstantial*. Extrair sistematicamente todos os prédios da Münsterplatz (210 ways na caixa de 268 × 233 m) **ultrapassa 100 feições e é sistemático**, logo é **Substantial**.
- ***Derivative Database* (dispara Share-Alike):** segundo a [OSMF Produced Work Guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Produced_Work_-_Guideline) (endossada em 2014-06-06) e a [Trivial Transformations Guideline](https://osmfoundation.org/wiki/Licence/Community_Guidelines/Trivial_Transformations_-_Guideline), qualquer arquivo de dados geográficos (ex.: GeoJSON ou `worlds.ts` com polígonos OSM) onde foram acrescentados ou corrigidos dados (alturas faltantes, cores, lojas, portas) **não** é transformação trivial: é um **Derivative Database**. Se usado publicamente (mesmo indiretamente para gerar o jogo), a Seção 4.6 da ODbL obriga a oferecer aos usuários uma cópia legível por máquina do banco derivado (ou das alterações/algoritmo) sob a própria ODbL 1.0.
- ***Produced Work* (render/arte final):** uma imagem estática, vídeo ou malha 3D compilada que **não** se destine à extração dos dados originais é *Produced Work* — o restante do app/arte não precisa ser ODbL. **Porém**, há duas pegadinhas reais:
  1. A OSMF avisa que empacotar dados substanciais em formato vetorial/3D de onde a base original possa ser reconstruída pode reclassificar o artefato como *Derivative Database*.
  2. Mesmo quando a malha final é *Produced Work*, a obrigação da Seção 4.6 sobre o *Derivative Database* usado no build **continua valendo**, e a **atribuição continua obrigatória**.

### 5.2 Texto exato de atribuição e onde apareceria no app (caso OSM fosse usado)

Pela [OSMF Attribution Guideline](https://osmfoundation.org/wiki/Licence/Attribution_Guidelines) (adotada em 2021-06-25) e por [openstreetmap.org/copyright](https://www.openstreetmap.org/copyright):

- **Texto exigido:** creditar explicitamente `"OpenStreetMap"` e deixar claro que os dados estão sob a ODbL. Formas aceitas pela OSMF:
  - `© OpenStreetMap contributors` (ou `Map data from OpenStreetMap` / `Dados de mapa de OpenStreetMap`), com `"OpenStreetMap"` linkado para `https://www.openstreetmap.org/copyright` (ou link direto para a ODbL 1.0 se distribuindo dados brutos).
- **Regra de visibilidade (*safe harbour*):** o aviso não pode ficar escondido atrás de menus sem nunca ter aparecido ao usuário. Para mapas/mundos interativos, deve aparecer no canto da tela ou na tela de abertura/splash; pode recolher automaticamente após **5 segundos** ou na primeira interação, desde que permaneça acessível por um botão `(i)` ou no menu "Créditos/Sobre".
- **Onde teria de aparecer neste repositório:**
  - **Site (`idiomas.mnrs.com.br`):** aviso discreto no canto inferior do canvas 3D (ou banner de entrada de 5 s em `World3D.tsx`) + botão `(i)` ligando para `public/world/CREDITS.md` com o link `https://www.openstreetmap.org/copyright` e a oferta do *Derivative Database*.
  - **Artifact (`dist/artifact.html`):** atenção a um detalhe real no código atual — em `src/views/World3D.tsx:315`, `const credits = !(globalThis as { __IDIOMAS_KIT?: unknown }).__IDIOMAS_KIT` **esconde** o link de créditos no Artifact porque `world/CREDITS.md` não existe lá. Se dados OSM (ou assets CC-BY) entrarem no Artifact, o texto e a URL completa `https://www.openstreetmap.org/copyright` precisam ser renderizados **embutidos no modal de Ajustes e no banner/canto do canvas**.

### 5.3 O que muda se os footprints forem redesenhados à mão

Se a equipe **não** importar nem decalcar (*trace*) os polígonos do OSM — criando a planta do zero em coordenadas locais de jogo (`worlds.ts`), guiada apenas por fatos públicos (ex.: "Kornhaus fica ao norte, Kaufhaus ao sul, catedral no meio com torre a oeste") e observação visual — **não existe extração nem adaptação da base OSM**. Nesse cenário, **a ODbL não se aplica**: nenhuma obrigação de Share-Alike nem aviso obrigatório da OSMF. *(Cuidado operacional: não usar Blosm nem GeoJSON do OSM como camada de decalque para exportar vértices no Blender se o objetivo for ficar livre de ODbL.)*

### 5.4 Licença de `visit.freiburg.de` (fotos e textos)

Segundo o aviso legal verificado em [visit.freiburg.de/en/legal-notice](https://visit.freiburg.de/en/legal-notice) (2026-12-04):

- **Operador:** Freiburg Wirtschaft Touristik und Messe GmbH & Co. KG (FWTM).
- **Textos:** produzidos por FWTM, plazy GmbH e Plan Bee — protegidos por direito autoral padrão (nenhuma licença Creative Commons declarada).
- **Imagens:** *"The copyrights and rights of use of the images used on this website are noted directly on the image. Unless otherwise stated, the rights are held by the sources named."* (ex.: créditos "FWTM Spiegelhalter", "FWTM Antal").
- **Regra prática:** usar `visit.freiburg.de` e `muenstermarkt.freiburg.de` **apenas como fonte factual e referência visual** (paleta de cores, proporções, horários, nomes). **Nunca** baixar fotos para recortar texturas de fachada, nem copiar descrições para o texto do jogo.

---

## 6. Orçamento de desempenho para celular e auditoria do motor atual

### 6.1 O que o motor atual já faz e onde trava (leitura de `engine.ts`, `build.ts`, `textures.ts`, `worlds.ts`)

Auditoria do código na branch atual (`three@0.187.0`, `src/views/world3d/`):

| Aspecto | Estado atual no código | Custo / gargalo identificado |
|---|---|---|
| **Qualidade e DPR** | `engine.ts:60-78`: celular (`pointer: coarse`) com ≤ 4 cores começa em `leve` (DPR 1, sem sombras, sem pós); celulares com > 4 cores começam em `alta` (DPR até 1,75, shadow map `2048×2048` `PCFSoftShadowMap`, sem `EffectComposer`). Downgrade automático após `>120` de `180` quadros com `dt > 34 ms` (~3 s < 30 fps). | Em celulares intermediários (8 cores, GPU modesta), começar em `alta` com DPR 1,75 + shadow 2048×2048 força 3 s de engasgo antes de cair para `leve`; além disso, `leve` perde toda sombra de contato. |
| **Pausa fora da tela** | `engine.ts:277,381`: pausa via `IntersectionObserver` e `document.hidden`; cancela RAF ao abrir interiores (`World3D.tsx:326`). | Bom — economiza bateria quando o jogador abre um card/diálogo de interior. |
| **Instancing / Merge / LOD** | **Zero** ocorrências de `InstancedMesh`, `mergeGeometries` e `LOD` em `engine.ts`, `build.ts` e `textures.ts`. | **Principal gargalo para Freiburg.** Em `build.ts:348-360`, 1 única barraca procedural (`stall`) cria **32 `THREE.Mesh` = 32 draw calls** (1 balcão + 4 postes + 1 toldo + 5 caixotes + 20 esferas de fruta + 1 placa). Colocar 14 barracas do Münstermarkt sem merge/instancing adicionaria **448 draw calls** sozinho. |
| **Prédios procedurais × GLB** | `build.ts:161-189` + `textures.ts:46-120`: cada prédio procedural gera 4 `CanvasTexture` de cor + 4 mapas de rugosidade + clones PBR (**11 draw calls e 16 texturas** por casa, medido em `docs/evidencias/issue-105/benchmark.json`). Já `stadtarchiv.glb` (vertex colors + `gltfpack -cc`) cai para **2 draw calls e 1 textura** (com placa), **5.684 triângulos** e **71,5 KB**. | Multiplicar fachadas procedurais com `CanvasTexture` explode objetos de textura e VRAM no celular. O padrão `stadtarchiv.glb` (malha única + vertex colors ou atlas compartilhado) é muito mais eficiente em draw calls e memória. |
| **Pacote HD do site** | `build.ts:505-554` + `engine.ts:293-348`: carrega modelos Poly Haven + casas Objaverse depois do 1º quadro; desliga árvores HD (~300k tris cada) no celular (`coarse`). | Árvores HD fora do celular são obrigatórias; mesmo casas fotoescaneadas de 10–30k tris sem LOD pesam se multiplicadas numa praça maior. |
| **NPCs e figurantes** | `build.ts:440-486` + `engine.ts:432-442`: todo NPC é um `SkinnedMesh` clonado com `frustumCulled = false` e `AnimationMixer` atualizado todo quadro. | Aceitável para ~10 NPCs; para **20–35 pessoas** na praça/feira/festa, usar `SkinnedMesh` completo (ou corpos MakeHuman de 42–55k tris da #138) derruba o FPS no celular. |
| **Peso atual do kit e Artifact** | `src/lib/world/kit.json`: **32 arquivos = 4.179.098 B (3,99 MiB)** brutos (16 GLBs = 3,16 MiB; 14 texturas PBR 512 px = 691 KiB; céu HDRI+JPG = 155 KiB). Embutido em base64 por `scripts/artifact.mjs`, o kit ocupa **5,31 MiB** dentro do `dist/artifact.html` (**7.615 KB / 7,44 MiB** medidos no `npm run build` em 2026-12-04; `dist/index.html` = **2.225,6 kB**; teto rígido **16 MB** em D-01/D-44). | Há ~8 MB de folga até o teto de 16 MB, mas `atob()` + `Uint8Array` + `Blob` no arranque cria pico de ~3–4× o peso em RAM no Safari iOS. O kit extra de Freiburg para o Artifact deve ficar enxuto (**≤ 1,5 MB brutos / ≤ 2,0 MB base64**). |

**Baseline medido no repositório (`docs/evidencias/issue-105/benchmark.json`):** na cena atual da Altstadt com `stadtarchiv.glb` (modo Leve, sem pacote HD, 390×640, DPR 1), o motor registra **47 draw calls**, **37.469 triângulos**, **50 texturas**, **41 geometrias** e **23,1 MiB** de heap JS. *(Nota: os 1,96 fps desse benchmark foram medidos em Chromium **WebGL por software via ANGLE/SwiftShader**, sem GPU; não representam o FPS em celular físico, que permanece **não verificado**.)*

### 6.2 Orçamento-alvo para Freiburg no celular (meta: ≥ 30 fps estáveis, D-85)

Os tetos abaixo são calibrados para Android intermediário (ex.: Snapdragon 6xx/7xx, Mali-G57/Adreno 619) e iPhone com ≥ 3 anos, com margem térmica para sessões de 10–15 min e compatíveis com os limites de projeto da frente paralela W22/#122 (`60k/150k tris` e `80/140 draw calls`):

| Métrica | Modo Leve (celular — alvo padrão) | Modo Alto (desktop / site) | Justificativa técnica |
|---|---|---|---|
| **FPS sustentado** | **≥ 30 fps** (tempo de quadro alvo **≤ 22–25 ms** para absorver *thermal throttling*) | **≥ 60 fps** (≤ 16,6 ms) | Gatilho D-85; trabalhar com teto de 25 ms evita cair abaixo de 30 fps quando o aparelho esquenta. |
| **Triângulos visíveis/quadro** | **≤ 55.000–60.000** | **≤ 140.000–150.000** | Catedral LOD0 (~8–10k) + ~10 fachadas (~22k) + mercado/festa instanciado (~8k) + 10 NPCs (~12k) + 20 figurantes leves (~6k) + chão/Bächle/Schlossberg (~3k) ≈ **~55–60k tris** totais (e menos no frustum!). |
| **Draw calls/quadro** | **≤ 65–80** (incluindo overlay/etiquetas) | **≤ 120–140** | Em WebGL mobile, driver CPU costuma saturar acima de ~80–100 draw calls/quadro antes da GPU saturar em triângulos. |
| **Texturas ativas / resolução** | **≤ 24 texturas**; máx. **512 px** (1 atlas principal de 1024 px opcional); **≤ 64 MiB VRAM** | **≤ 48 texturas**; 1024 px (2048 px só no chão/céu); **≤ 160 MiB VRAM** | Elimina a multiplicação de `CanvasTexture` por parede; reduz pressão de memória no iOS Safari. |
| **Download inicial (site)** | **≤ 3,5 MB** (região Freiburg leve: GLBs meshopt + texturas) | **≤ 5–6 MB** (com pacote HD/áudio carregado sob demanda) | Abre em ~2–4 s no 4G; áudio ambiente entra em streaming/lazy após o 1º quadro. |
| **Peso no Artifact (`dist/artifact.html`)** | Acréscimo **≤ 1,5 MB brutos** (~2,0 MB base64) → HTML total **≤ 10,5 MB** (teto 16 MB) | Mesmo HTML (pacote HD e áudio ficam só no site) | Garante margem para outros idiomas e evita travamento de memória na decodificação base64. |
| **Heap JS / RAM da aba** | Heap JS **≤ 50 MiB**; RAM total da aba **< 220 MiB** | Heap JS **≤ 90 MiB** | Acima de ~300–400 MiB o WebKit no iOS recarrega a aba abruptamente. |
| **Iluminação / Sombras / Pós** | DPR `1`; **sem `EffectComposer`**; sem sombra dinâmica pesada (ou sombra `1024×1024` seletiva + *blob shadow* de contato nos personagens se teste em Android confirmar ≥ 30 fps) | DPR até `1,75`; sombra `2048×2048`; pós leve opcional (evitar GTAO full-res) | O benchmark da #122 mostrou que `GTAOPass` + MSAA 4× multiplica em ~5,8× o custo de quadro. |

### 6.3 Técnicas específicas para a cena de Freiburg

1. **`THREE.InstancedMesh` para repetição densa:**
   - **Münstermarkt (12–16 barracas):** 2 arquétipos meshopt (barraca de alimentos + barraca de flores/artesanato, ~450–600 tris cada) com variação de cor do toldo via `instanceColor` → **2 draw calls** no lugar de 448.
   - **Weinfest / Festa (12–20 mesas *Festbänke*, barris, lanternas, postes, tílias):** agrupados em 4–5 `InstancedMesh` → **~5 draw calls** para toda a mobília da festa.
2. **`mergeGeometries` (estáticos por material):**
   - **Bächle:** toda a canaleta de pedra num único mesh mesclado + 1 plano/fita contínua de água com deslocamento de UV (shader ou `texture.offset.y += dt * 0.6`) = **2 draw calls** para todo o sistema de água da praça.
   - **Calçamento + faixas de mosaico *Rheinkiesel*:** textura repetida de paralelepípedo + 1 malha mesclada de decalques de mosaico nas entradas das lojas (sem criar dezenas de planos individuais).
3. **Atlas compartilhado + Vertex Colors (receita `stadtarchiv.glb`):**
   - Modelar o **Freiburger Münster**, o **Historisches Kaufhaus**, o **Kornhaus**, a **Alte Wache** e as casas de borda em Blender com **1 material fosco + vertex colors** (ou 1 único atlas trim-sheet de 1024×1024 para janelas/arcadas/telhas vidradas) + `gltfpack -cc`. Cada edifício vira **1–2 draw calls**, 40–150 KB em disco.
4. **LOD (`THREE.LOD` ou distância simples):**
   - **Freiburger Münster:** LOD0 (~8–10k tris: portal, contrafortes, agulha vazada e silhueta das gárgulas) até 55 m; LOD1 (~2,5–3k tris) além de 55 m.
   - **Fachadas secundárias de borda:** malha única de ~600–1.200 tris sem geometria interna.
5. **Impostor/panorama em camadas para Schlossberg e Floresta Negra:**
   - Em vez de instanciar centenas de pinheiros 3D ao fundo, usar **1 faixa de encosta low-poly** (~400 tris) sombreada com gradiente verde-floresta + **1 arco cilíndrico com textura de copa/abetos (512×256 WebP/PNG com alpha ou recorte)** fundindo na névoa do horizonte = **2 draw calls, < 600 tris, < 60 KB**.
6. **NPCs figurantes baratos (multidão viva sem derrubar FPS):**
   - **8–12 NPCs interativos (com nome/profissão):** `SkinnedMesh` do kit Quaternius (~2–3,5k tris no celular), `frustumCulled = true` (corrigindo bounding sphere) e atualização do `AnimationMixer` reduzida para **15 Hz** além de 18 m da câmera.
   - **15–25 figurantes de feira/festa (não-jogáveis ou diálogo mínimo):** 2–3 silhuetas low-poly (**≤ 700–1.000 tris**, sem esqueleto/bone skinning) renderizadas em **1 `InstancedMesh` por arquétipo** com `instanceColor` para variar casacos/camisas e leve balanço no vertex shader (ou troca entre 2 poses estáticas: em pé conversando / sentado na mesa do festival). Custo total para 25 figurantes: **~3 draw calls e ~20k tris máximos** (sem custo de `AnimationMixer` na CPU).

---

## 7. Fontes licenciadas (CC0 / CC-BY) de assets 3D e áudio

Todas as URLs e licenças abaixo foram conferidas em **2026-12-04**. Regra do projeto (D-85): só entra **CC0** ou **CC-BY** (ou **CC-BY-SA** com atenção ao compartilhamento, evitando **NC** para não bloquear uso futuro). Áudios ficam **apenas no site** (sob demanda, em MP3/Opus 64–96 kbps), nunca embutidos em base64 no Artifact.

### 7.1 Assets 3D (barracas, mesas de festa, fachadas, catedral, props)

| Categoria | Fonte / Asset específico | URL (verificada 2026-12-04) | Licença | Uso sugerido e observação |
|---|---|---|---|---|
| **Fachadas modulares e barracas** | **Quaternius — Medieval Village MegaKit** (paredes, telhados, portas, props modulares) | [quaternius.itch.io/medieval-village-megakit](https://quaternius.itch.io/medieval-village-megakit) | **CC0 1.0** | Base estilizada coerente com os humanos Quaternius já no `kit.json`; ajustar paleta para cores de Freiburg (não abusar de enxaimel). |
| **Props de mercado e taverna** | **Quaternius — Fantasy Props MegaKit** (barracas, caixotes, barris, mesas, canecas) | [quaternius.itch.io/fantasy-props-megakit](https://quaternius.itch.io/fantasy-props-megakit) | **CC0 1.0** | Excelente para barracas da feira, balcão da taverna e decoração do festival; recompactar com `gltfpack -cc`. |
| **Barracas, cidade e comida estilizados** | **Kenney — Fantasy Town Kit** e **Food Kit** | [kenney.nl/assets/fantasy-town-kit](https://kenney.nl/assets/fantasy-town-kit) · [kenney.nl/assets/food-kit](https://kenney.nl/assets/food-kit) | **CC0 1.0** | Comida leve para balcões (pães, frutas, salsichas, bolos); estilo *toy* do Fantasy Town exige ajuste de material para casar com o resto. |
| **Mesa de festa, restaurante e blocos urbanos** | **KayKit — Medieval Hexagon Pack**, **Restaurant Bits** e **City Builder Bits** | [kaylousberg.itch.io/kaykit-medieval-hexagon](https://kaylousberg.itch.io/kaykit-medieval-hexagon) · [kaylousberg.itch.io/restaurant-bits](https://kaylousberg.itch.io/restaurant-bits) · [kaylousberg.itch.io/city-builder-bits](https://kaylousberg.itch.io/city-builder-bits) | **CC0 1.0** | Atlas único compartilhado (ótimo para mobile); Restaurant Bits ajuda no café/taverna; Medieval Hexagon serve só para props/referência (malha é estilo miniatura). |
| **Mesas *Festbänke*, barris, vinho, frutas, postes (HD site)** | **Poly Haven — Models** (`wooden_picnic_table`, `outdoor_table_chair_set_01`, `wine_barrel_01`, `wine_bottles_01`, `wooden_crate_01`, `wicker_basket_01`, `painted_wooden_bench`, `street_lamp_01`, `food_apple_01`, `planter_box_01`) | [polyhaven.com/a/wooden_picnic_table](https://polyhaven.com/a/wooden_picnic_table) · [polyhaven.com/a/wine_bottles_01](https://polyhaven.com/a/wine_bottles_01) · [polyhaven.com/a/wine_barrel_01](https://polyhaven.com/a/wine_barrel_01) | **CC0 1.0** | Vários já estão no pacote HD do site (`worlds.ts`); `wooden_picnic_table` + `wine_bottles_01` atendem direto o *Weinfest* e a *Alte Wache* (decimar/compactar para mobile). |
| **Barracas de mercado (alternativa CC-BY)** | **Sketchfab — UgurYksk** (`Medieval Market Stall Asset 2/4`, 1.272 faces; `4/4`, 2.772 faces) | [sketchfab.com — Stall 2/4](https://sketchfab.com/3d-models/medieval-market-stall-asset-24-7b01f8c6175648c6b3d83b6d4058f971) · [sketchfab.com — Stall 4/4](https://sketchfab.com/3d-models/medieval-market-stall-asset-44-cb20f7fb78f84347a1bb3b72403c9944) | **CC BY 4.0** | Baixa contagem de polígonos; exige crédito ao autor. |
| **Catedral gótica simplificada** | **Sketchfab — alexferrart3D** (`Low Poly Medieval Gothic Church`, 9.548 faces) e **SenyorEtziba** (`Cathedral (low poly)`, 36.255 faces) | [sketchfab.com — Gothic Church](https://sketchfab.com/3d-models/low-poly-medieval-gothic-church-b5eaf6f238b1490a80c682ed238a7230) · [sketchfab.com — Cathedral](https://sketchfab.com/3d-models/cathedral-low-poly-9192b34b2136494aaf519b032a6ad1da) | **CC BY 4.0** | Úteis como placeholder rápido; **porém** não reproduzem a torre única central com agulha vazada do Freiburger Münster. **Melhor rota:** gerar o Münster simplificado (e Kaufhaus/Kornhaus/Alte Wache) em **Blender Python original (CC0)** no padrão `scripts/world/stadtarchiv.py` (~80–140 KB cada). |
| **Descartado (armadilha de licença)** | **Sketchfab — ladbw** (*Landesamt für Denkmalpflege BW* — `Freiburger Münster`, 749.924 faces) | [sketchfab.com — Freiburger Münster (ladbw)](https://sketchfab.com/3d-models/freiburger-munster-f0f4d479997f48659658fafebc14f90c) | **CC BY-NC 4.0** *(não comercial)* | **Não redistribuir:** licença NC restringe uso comercial futuro e o scan tem 750 mil faces. Serve no máximo para consulta visual de proporções no navegador. |

### 7.2 Áudio ambiente, multidão e música (licenciados)

| Uso na cena | Faixa / Som | URL (verificada 2026-12-04) | Licença | Notas de uso e peso |
|---|---|---|---|---|
| **Multidão / feira (*Münstermarkt*)** | `camdenavenue` — *market ambiance, walla, background talking* | [freesound.org/people/camdenavenue/sounds/853387/](https://freesound.org/people/camdenavenue/sounds/853387/) | **CC0 1.0** | Loop de 30–45 s em Opus/MP3 64 kbps mono (~240–360 KB); volume baixo (-22 dBFS) para não competir com diálogo em alemão. |
| **Feira aberta movimentada** | `Valerie-Vivegnis` — *Walking through bustling open market* | [freesound.org/people/Valerie-Vivegnis/sounds/865354/](https://freesound.org/people/Valerie-Vivegnis/sounds/865354/) | **CC0 1.0** | Alternativa externa com vento leve para a Nordseite pela manhã. |
| **Café / taverna / festa cheia** | `felix.blume` — *Restaurant Atmosphere (crowded)* | [freesound.org/people/felix.blume/sounds/422097/](https://freesound.org/people/felix.blume/sounds/422097/) | **CC0 1.0** | Ideal para a zona do *Brauhaus*, *Kornhaus Café* e noite do *Weinfest*. |
| **Água corrente (*Bächle* e fontes)** | `mycompasstv` — *Babbling Brook* (Freesound) · `Brook sound.ogg` (Wikimedia Commons) | [freesound.org/people/mycompasstv/sounds/474288/](https://freesound.org/people/mycompasstv/sounds/474288/) · [commons.wikimedia.org/wiki/File:Brook_sound.ogg](https://commons.wikimedia.org/wiki/File:Brook_sound.ogg) | **CC0 1.0** (Freesound) · **CC BY 3.0** (Commons) | Som posicional suave perto da canaleta do Bächle e do Fischbrunnen (~150 KB em loop de 20 s). |
| **Sinos reais do Freiburger Münster** | *Peal of bells of the Freiburg Minster* · *Neues Rathaus Freiburg (Wenn alle Brünnlein fließen)* | [commons.wikimedia.org/wiki/File:Peal_of_bells_of_the_Freiburg_Minster-01ASD.oga](https://commons.wikimedia.org/wiki/File:Peal_of_bells_of_the_Freiburg_Minster-01ASD.oga) · [commons.wikimedia.org/wiki/File:Neues_Rathaus_Freiburg,_Wenn_alle_Br%C3%BCnnlein_flie%C3%9Fen.mp3](https://commons.wikimedia.org/wiki/File:Neues_Rathaus_Freiburg,_Wenn_alle_Br%C3%BCnnlein_flie%C3%9Fen.mp3) | **CC BY-SA 4.0** | Gravação autêntica dos sinos de Freiburg; atenção ao *Share-Alike* (se recortar/editar o áudio, o arquivo derivado mantém CC BY-SA 4.0 + crédito). |
| **Festa popular / acordeão ambiente** | `Julien_Matthey` — *Village 01 - Folk event with accordion playing* (Freesound) · *Polka - SMV - SVA BB 1961* (Commons) | [freesound.org/people/Julien_Matthey/sounds/134023/](https://freesound.org/people/Julien_Matthey/sounds/134023/) · [commons.wikimedia.org/wiki/File:Polka_-_SMV_-_SVA_BB_1961_06.wav](https://commons.wikimedia.org/wiki/File:Polka_-_SMV_-_SVA_BB_1961_06.wav) | **CC0 1.0** | Livre de crédito obrigatório e compatível com corte/loop; bom para o *Weinfest/Marktfest*. |
| **Música acústica de taverna / festa** | OpenGameArt — *Tavern* (CC0) · Kevin MacLeod / Incompetech — *Four Beers' Polka* (`USUAN1100225`, CC BY 4.0; também no Commons CC BY 3.0) | [opengameart.org/content/tavern-0](https://opengameart.org/content/tavern-0) · [incompetech.com/music/royalty-free/index.html?isrc=USUAN1100225](https://incompetech.com/music/royalty-free/index.html?isrc=USUAN1100225) · [incompetech.com/music/royalty-free/licenses/](https://incompetech.com/music/royalty-free/licenses/) | **CC0 1.0** (OGA) · **CC BY 4.0** (Incompetech) | Faixas alegres prontas para loop de festa/taverna; Incompetech exige linha de crédito visível (autor + título + licença). |
| **Catálogos adicionais de música** | **Free Music Archive (FMA)** · **Musopen** | [freemusicarchive.org/genre/Folk/](https://freemusicarchive.org/genre/Folk/) · [musopen.org/music/](https://musopen.org/music/) *(HTTP 403 no container)* | Variável por faixa (FMA: filtrar CC0 / CC BY, evitar NC/ND; Musopen: domínio público/CC — **não verificado** diretamente aqui) | Úteis para ampliar o repertório (ex.: órgão clássico de domínio público para a matinê de sábado do Münster), mas cada faixa precisa ter sua licença conferida no momento do download. |

---

## 8. Dependências com frentes em andamento (#122, #137, #141)

Como `gh` não está instalado neste ambiente, o escopo foi inferido por `ROADMAP.md`, `docs/program-state.json`, `git log` e branches remotos (`git branch -r`), sem modificar nenhuma dessas frentes:

- **#122 (`origin/mission/122`, W22 / D-88 — Mundo conectado por regiões):** já criou um motor de regiões declarativas (`src/lib/world/region.ts`, `src/views/worldConnected/`), estilo pictórico PBR coerente, grade A* e tetos de orçamento (`3/5 MB` site, `60k/150k` triângulos, `80/140` draw calls) com a Altstadt + região da França (`agente/165`). **Dependência:** quando `t4` desenhar a arquitetura de integração da Freiburg Viva, deve alinhar o formato da planta de Freiburg com `region.ts` / `worlds.ts` para não criar um terceiro motor 3D nem conflitar com `src/views/world3d/`.
- **#137 (`origin/mission/137`):** **não verificado (hipótese).** O branch remoto `origin/mission/137` aponta para `716f397` (sem commits próprios posteriores a `#125`) e não há descrição de issue acessível sem `gh`. Em paralelo, existem os branches de W21 `origin/agente/138-w21-npcs-bonitos-com-corpo-base-e-pecas` (NPCs montáveis por peças, 42–55k tris antes de LOD) e `origin/agente/145-w21-chao-e-cenario-em-alta-definicao-zon` (piso em zonas e horizonte urbano HD, +12,67 MB no pacote HD). **Dependência:** confirmar o escopo real da #137 com o dono antes de qualquer implementação; qualquer trabalho de Freiburg em piso/horizonte ou NPCs não deve duplicar #138/#145.
- **#141 (`origin/mission/141` — Candidatos de avatar 3D a partir de 4 vistas):** testando geração de personagem estilizado/pictórico PBR via referências ortográficas (#153), Rodin Gen-2.5 (#162) e Tripo P2 (#166), mais proteção de créditos no `scripts/world/meshy_npc.mjs`. **Dependência:** os 8–12 NPCs nomeados de Freiburg podem adotar o pipeline vencedor da #141/#138 (no site), enquanto o Artifact e os 15–25 figurantes continuam no modelo leve instanciado.

---

## 9. Riscos e o que ficou sem verificar

### 9.1 Riscos principais (4 riscos concretos)

1. **Estouro de draw calls com a praça cheia (feira + festa + Bächle):** se Freiburg for montada sobre o `build.ts` atual sem introduzir `InstancedMesh` e `mergeGeometries`, 14 barracas + 15 mesas + fachadas procedurais passam facilmente de 500 draw calls e derrubam o celular abaixo de 15 fps. **Mitigação:** tornar `InstancedMesh` (barracas, mesas, árvores, figurantes) e malhas mescladas (Bächle, prédios em GLB estilo `stadtarchiv.glb`) pré-requisito P0 antes de popular a praça.
2. **Estouro de RAM / tamanho no Artifact (`dist/artifact.html`):** adicionar catedral + fachadas + props ao `kit.json` sem teto de bytes faz o HTML único se aproximar dos 16 MB e causa pico de RAM na decodificação `atob()` em iOS/Android. **Mitigação:** teto rígido de **≤ 1,5 MB brutos** de acréscimo no kit CC0 (vertex colors + `gltfpack -cc`); texturas 1K/HD, áudio ambiente e NPCs de alta contagem ficam estritamente no site (`/world/`).
3. **Efeito "Altstadt genérica" ou "Munique disfarçada":** reutilizar casas de enxaimel em fila (como na `DE_WORLD` atual) ou símbolos bávaros na festa quebra a promessa de "inspirada fielmente na Münsterplatz". **Mitigação:** paleta de Freiburg (arenito vermelho, Kaufhaus vermelho-escuro, ocre/creme, enxaimel só na *Alte Münsterbauhütte*), *Bächle* + *Rheinkiesel*, e festa ancorada no *Freiburger Weinfest* / *Lange Rote* / cerveja de Freiburg.
4. **Conflito de motor/arquitetura com #122 (W22) e #138/#145:** construir Freiburg direto sobre `worlds.ts` enquanto `mission/122` migra a Campanha para `region.ts` (`worldConnected/`) gera retrabalho de portabilidade. **Mitigação:** `t4` deve definir o contrato de integração contra o estado da `main` após decisão do dono sobre W21 × W22.

### 9.2 O que ficou sem verificar

- **FPS real em celular físico (Android intermediário e iPhone):** o container só dispõe de Chromium com WebGL em software (ANGLE/SwiftShader), e o próprio `W21-mundo-3d.md` (I-171) registra que a medição física ainda não aconteceu. Os alvos da seção 6.2 são tetos de engenharia que precisam de teste real no aparelho do Caio.
- **Escopo exato da issue #137:** `gh` não está instalado no ambiente e o branch `origin/mission/137` não tinha commits próprios além de `716f397`; tratado explicitamente como hipótese.
- **Catálogo de faixas individuais no Musopen e no Free Music Archive:** `https://musopen.org/music/` retornou HTTP 403 no acesso automatizado do container, e a busca do FMA renderiza licenças via cliente; o uso de faixas dessas duas plataformas depende de conferência manual da licença de cada arquivo antes do download.
- **Peso exato em bytes e triângulos de um Freiburger Münster estilizado em Blender:** estimado em 8–10k tris (LOD0) e 80–150 KB em meshopt `.glb` por analogia direta com `stadtarchiv.glb` (5.682 tris, 71,5 KB), mas **não verificado** em malha real porque esta frente é apenas pesquisa e design (nenhum asset foi gerado).
