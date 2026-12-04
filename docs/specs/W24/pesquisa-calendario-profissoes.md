# Pesquisa W24 — Calendário cultural de Freiburg e fichas de profissões-piloto

**Missão:** #168 (*Freiburg viva*, frente RPG W24) · **Parte:** `r7r7t1` (issue #184)
**Escopo:** RPG-30 (pacotes de profissão e qualidade de conversa) e RPG-31 (calendário cultural, overlays e lembranças), em articulação com RPG-29 (identidade persistente de NPC).
**Data de consulta das fontes externas:** `04/12/2026` (todas as URLs citadas foram acessadas e verificadas diretamente nessa data; exceções com acesso bloqueado ou dados ausentes estão marcadas explicitamente como **não confirmado**).
**Referências internas do repositório e do dossiê:**
- Requisitos e visão de produto: `docs/rpg-visao-backlog.md` (seção *Identidade dos lugares, profissões e calendário cultural*, RPG-29 a RPG-31) e `ROADMAP.md` (seção *Frente RPG — Freiburg viva*), lidos em `origin/main` (não presentes ainda na branch de integração `mission/168`).
- Decisões e políticas de áudio/licença: [`DECISIONS.md`](../../../DECISIONS.md) (D-02, D-03, D-35, D-76, D-77, D-78, D-85, D-90), [`CLAUDE.md`](../../../CLAUDE.md), [`FINDINGS.md`](../../../FINDINGS.md).
- Entregas anteriores presentes na branch: [`docs/research/freiburg-viva/02-voz-elevenlabs.md`](../../research/freiburg-viva/02-voz-elevenlabs.md) (`t2`, issue #170), [`docs/missoes/issue-168/pesquisa-anti-softlock-e-perfil.md`](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md) e [`docs/missoes/issue-168/r3r3t2.md`](../../missoes/issue-168/r3r3t2.md) (`r3r3t2`, issue #175).
- Cruzamento sem repetição: `r6r6t1` (issue #180, verificação histórica de 1120 e 1845 — ainda não integrada nesta branch; citada apenas nos pontos em que o calendário atual toca o privilégio de mercado de 1120 e a conexão regional ferroviária de 1845).

---

## Como ler este documento (separação entre fato, interpretação e ficção)

Para evitar que conteúdo inventado vire "tradição local" e para respeitar a curadoria do dono, cada bloco separa explicitamente quatro camadas:

1. **Fato verificado:** afirmação conferida em fonte pública em `04/12/2026`, com URL e nível de confiança:
   - **Alto:** fonte primária oficial (município, entidade organizadora, legislação federal alemã, instituto de pesquisa ou museu acadêmico).
   - **Médio:** fonte secundária confiável ou dado oficial com variação entre páginas da mesma instituição (divergência anotada).
2. **Não confirmado:** detalhe frequente em guias gerais que não pôde ser verificado em fonte primária na consulta de `04/12/2026`. Fica explícito para revisão editorial antes de entrar em texto de jogo.
3. **Interpretação:** implicação prática para o motor do jogo, licenciamento ou pedagogia linguística.
4. **Sugestão de ficção (em curadoria do dono):** opções curtas e naturais de NPCs, nomes em português/alemão, horários de jogo, frequência de eventos e ganchos de quest. **Nada aqui está fixado** — nomes de NPCs, quantidade de personagens, datas de jogo, frequência de eventos e classes seguem **em curadoria do dono**.

---

## 1. Calendário cultural de Freiburg im Breisgau

### 1.1 Tabela consolidada do calendário (fatos verificados vs. não confirmados)

Data de consulta de todas as URLs da tabela: **04/12/2026**.

| Evento | Recorrência / regra de data | Fatos verificados | O que não foi possível confirmar | Fontes (URL) |
|---|---|---|---|---|
| **Freiburger Fasnet** (carnaval alemânico) | **Data móvel** ligada à Páscoa (Concílio de Niceia, 325: 1º domingo após a lua cheia da primavera; janela de 35 dias, 22/03–25/04). *Aschermittwoch* = 46º dia antes da Páscoa (04/02–10/03 em ano comum; +1 dia antes de 29/02 em bissexto); *Fasnetmendig* = 48º dia antes (02/02–08/03). Abertura cívica em **11/11** (*Narrenbier*, sem trajes); *Uffmugge* em janeiro (2027: **09/01**); fase principal de quinta a segunda (**04/02 a 08/02/2027**). | - Organizada em Freiburg pela *Breisgauer Narrenzunft Freiburg e.V.* (BNZ), fundada em **1934**, com **34 guildas** (*Zünfte*) + *Herrenelferrat*, quase **2.000 membros** (incluindo **247 *Narrensome***, crianças até 15 anos).<br>- Marcos: *Brunnentragen* (1539), 1º desfile registrado pelo estalajadeiro Rehfuß (1844; pausa após 1846), *Narrenrat* (1882), BNZ (1934); *Ranzengarde* como paródia da guarda cívica banida em 1848.<br>- Dias principais em 2027 (BNZ): *Uffmugge* (09/01, 11h11 na Turmstraße), *Schmutziger Dunschdig* (04/02: *Narrenbaum* 13h30, marchas e *Hemdglunkerumzug* 15h, tomada da prefeitura *Rathaussturm* 16h), *Straßenfasnet* (06–07/02, 12h–20h), *Beizefasnet* (06–08/02), *Hästrägermesse* (07/02, 11h, St. Martinskirche), *Kinder-Narrendorf* (07/02, Kartoffelmarkt), *Großer Fasnetmendigumzug* (08/02, 14h).<br>- Etimologia: *schmotzig* vem do alemânico *Schmotz* ("gordura/banha"), referência a fritar doces antes da Quaresma (não "sujo").<br>- Traje permanente (*Häs*) + máscara de madeira esculpida (*Larve* / *Holzlarve*); saudação *"Narri – Narro!"*; doces *Fasnetsküchli* e *Scherben*; *Guggenmusik* (bandas de metais e percussão deliberadamente ásperas, originárias de Basileia/Suíça como paródia a marchas militares).<br>- *Freiburger Fasnetmuseum* no *Haus zum Grünen Jaspis* (Turmstraße 14, edifício do séc. XVI), aberto desde 1979 aos sábados o ano inteiro (10h–14h).<br>- *Schwäbisch-Alemannische Fastnacht* integra o Cadastro Nacional do Patrimônio Cultural Imaterial da Alemanha (UNESCO Alemanha, 2014). | - Programação oficial de terça-feira (*Fasnetdienstag*, 09/02/2027) e Quarta-feira de Cinzas (*Aschermittwoch*, 10/02/2027) em Freiburg (como a *Geldbeutelwäsche* nos Bächle pela guilda *Fuhrleute*): citada em relatos secundários e documentada como costume alemânico geral pelo *Virtuelles Fastnachtsmuseum*, mas ausente do calendário oficial 2027 da BNZ.<br>- Número oficial de grupos/espectadores do desfile de 2027 (ainda não publicado na página da BNZ).<br>- Estatutos individuais de propriedade intelectual de cada uma das 34 guildas da BNZ. | https://visit.freiburg.de/en/freiburg-fasnet <br>https://www.breisgauer-narrenzunft.de/ <br>https://www.breisgauer-narrenzunft.de/friburger-fasnet-2027/ <br>https://www.breisgauer-narrenzunft.de/unsere-zuenfte/ <br>https://virtuelles-fastnachtsmuseum.de/themenbereiche/datum-und-termine/ <br>https://virtuelles-fastnachtsmuseum.de/tanz-und-musik/ <br>https://virtuelles-fastnachtsmuseum.de/themenbereiche/organisation-der-fastnacht/ |
| **Freiburger Weihnachtsmarkt** (Mercado de Natal) | **Anual, pré-Natal**, de meados/fim de novembro até **23 de dezembro**. Edição **2026: 19/11 a 23/12/2026** (fechado no *Totensonntag*, 22/11/2026). | - Horários oficiais 2026: dias úteis **10h00–20h30**, domingos **11h30–19h30**; abertura em 19/11 (**14h00–20h30**); **22/11 fechado** (*Totensonntag*); **23/12 fecha às 19h30**.<br>- **Mais de 140 barracas** em **9 locais** da Altstadt: *Rathausplatz*, *Kartoffelmarkt*, *Unterlindenplatz*, *Franziskanerstraße*, *Turmstraße*, *Predigertor*, *Rotteckring*, *Colombipark* (desde 2021, com iluminação e ponto de foto no *Colombischlössle*) e, nos 4 domingos do Advento, **15 barracas extras na *Kaiser-Joseph-Straße***.<br>- Formato moderno contínuo desde **1973** (1º mercado: 01–20/12/1973, 20 barracas; 50 anos em 2023). Registro fotográfico encontrado em 1989 comprova um *Christkindlesmarkt* na Münsterplatz já no século XIX.<br>- Atrações oficiais: *Kinderbackstube* (oficina de biscoitos *Plätzchen* no Kartoffelmarkt, 4 €, seg–sex 14h–18h, sáb–dom 11h–18h), visita de *Nikolaus* em **06/12 às 17h** na Rathausplatz, meditação diária *Lichtworte – Abends im Advent* em St. Martin (a partir de 01/12, 17h30).<br>- Oferta típica: artesanato (*Holzschnitzereien*, têxteis, brinquedos), *Glühwein*, amêndoas caramelizadas (*gebrannte Mandeln*), crêpes, *Lange Rote*, *Weckmänner*, *Lebkuchen*. | - Regra fixa única para o dia de abertura anual: `visit.freiburg.de/en/events/top-10-events` cita "segunda-feira antes do 1º Advento" (e texto antigo com ">120 barracas em 7 locais"), mas em 2026 o site oficial do evento abriu na **quinta-feira 19/11**, antes do *Totensonntag* (22/11). Não foi confirmada norma municipal fixa que determine a abertura em quinta vs. segunda.<br>- Licenciamento musical específico das trilhas tocadas ao vivo no mercado. | https://weihnachtsmarkt.freiburg.de/en <br>https://weihnachtsmarkt.freiburg.de/ <br>https://weihnachtsmarkt.freiburg.de/geschichte <br>https://weihnachtsmarkt.freiburg.de/highlights <br>https://visit.freiburg.de/en/events/top-10-events |
| **Münstermarkt** (Feira da Catedral) | **Recorrente, segunda a sábado** o ano inteiro. Fechado aos domingos, feriados legais e em **15 de agosto** (*Mariä Himmelfahrt*). Em **24/12 e 31/12** fecha às **14h00**. | - Horários oficiais: seg–sex **07h30–13h30** (desmontagem até 14h30); sábado **07h30–14h00** (desmontagem até 15h00). Primeira barraca monta às 4h30 (sábado) / 6h00 (dias úteis); pico aos sábados 11h–13h.<br>- **Cerca de 130 barracas/empresas** em ~8.000 m² (400 m / 650 passos ao redor da catedral): 52 *Bauernstände*, 10 produtores orgânicos, 12 floricultores/jardineiros, 8 *Imbissstände*. Organizado pela FWTM desde 1996.<br>- **Lado norte (*Nordseite* / *Bauernseite*):** produtores próprios regionais (hortifrúti, queijo, carne, pão). De jan a abr há exceção regulada para revenda europeia de 12 hortaliças básicas que o próprio produtor cultive na estação, com rotulagem obrigatória (*Eigenproduktion* vs. *Regionaler Zukauf*).<br>- **Lado sul (*Südseite* / *Händlerseite*):** comerciantes com frutas/produtos suprarregionais, cerâmica, escovas, chapéus, brinquedos de madeira, cestas.<br>- **Portal principal (*Münsterhauptportal*):** floricultores e plantas (transição entre os dois lados).<br>- **Lange Rote:** salsicha grelhada típica vendida nas barracas de lanche da *Nordseite*, servida no pão (*Brötchen*), com ou sem cebola (*mit oder ohne Zwiebeln*), mostarda ou ketchup.<br>- **Música aos sábados:** *Orgelmusik zur Marktzeit* na catedral às **11h30** (30 min; em 2026, de 18/04 até o Natal; ingresso 5 €).<br>- **Cruzamento histórico (ver `r6r6t1` para 1120):** raízes no direito de mercado de 1120; o mercado original ficava na atual *Kaiser-Joseph-Straße* e só ocupou toda a Münsterplatz após a transferência do cemitério (séc. XVI) e remoção do muro em 1785; em 1841 desmembrou *Holzmarkt* e *Kartoffelmarkt*; pavimentado com seixos do Reno em 1853/54. | - Origem exata da *Lange Rote* (1949/1951, atribuída a Josef Föhrenbach), medida padrão de 35 cm e preparo universal sem tripa (*ohne Darm*): amplamente divulgados em imprensa/portais gastronômicos secundários, mas **não confirmados** nas páginas oficiais da FWTM (`visit.freiburg.de` e `muenstermarkt.freiburg.de`) consultadas em 04/12/2026 (o perfil oficial de Dirk Licht menciona defumação em madeira de faia e embutimento em tripa natural para suas linguiças). | https://visit.freiburg.de/muenstermarkt <br>https://muenstermarkt.freiburg.de/ <br>https://muenstermarkt.freiburg.de/service/allgemeine-informationen <br>https://muenstermarkt.freiburg.de/service/ueber-uns <br>https://muenstermarkt.freiburg.de/marktgenuss/marktprodukte <br>https://muenstermarkt.freiburg.de/marktgenuss/marktgeschichten/detail/es-geht-um-die-wurst-lichts-wurststand <br>https://www.freiburgermuenster.info/ |
| **Freiburger Weinfest** *(evento tranquilo 1)* | **Anual, 6 dias em julho** (quinta a terça). Edição **2027: 01/07 a 06/07/2027**. | - Acontece na própria **Münsterplatz**, ao redor da catedral, com **entrada gratuita**.<br>- Horários 2027: qui **17h–24h**, sex e sáb **17h–01h** (fim do serviço 0h30), dom–ter **17h–24h**.<br>- Reúne vinicultores das sub-regiões de Baden (*Markgräflerland*, *Breisgau*, *Kaiserstuhl*, *Tuniberg*, *Batzenberg/Schönberg* etc.), com mais de 400 vinhos e espumantes, além de pratos regionais (*Käsespätzle*, *Flammkuchen*, *Schwarzwälder Kirschtorte*).<br>- **Todas** as áreas oferecem alternativas **sem álcool** (vinhos e espumantes 0,0%).<br>- Parte da renda da taça oficial vendida vai para o *Münsterbauverein* (manutenção da catedral); é permitido levar taça própria.<br>- Desde **01/01/2026** vigora em Freiburg a taxa municipal sobre embalagens descartáveis (*Verpackungssteuer*), levando barracas a usar sistema reutilizável (*Mehrweg*).<br>- Terça-feira (06/07/2027) é o *Studi-Tag* (desconto de 3 € para estudantes e aprendizes/*Azubis* em ~50 vinícolas). | - Data exata da primeira edição histórica do *Freiburger Weinfest* (não consta nas páginas consultadas).<br>- Lista definitiva de shows/música do *Rahmenprogramm* 2027. | https://weinfest.freiburg.de/ <br>https://visit.freiburg.de/en/events/top-10-events |
| **Zelt-Musik-Festival (ZMF)** *(evento tranquilo 2)* | **Anual, 19 dias entre julho e agosto**. Edição **2027: 14/07 a 01/08/2027**. | - Realizado no terreno do **Mundenhof** (fora da Altstadt), montado como "cidade de tendas" (*Zeltstadt*) com grandes lonas de concerto e palcos ao ar livre.<br>- Combina atrações musicais internacionais, cabaré, comédia, programação familiar (*Actionprogramm*) e arte de rua.<br>- Grande parte da programação no *ZMF-Garten* e palcos externos tem **entrada gratuita**. | - Ano exato de fundação (não verificado na página principal em inglês; exige leitura da subpágina `/info/historie/`).<br>- Capacidade máxima diária de público do recinto. | https://zmf.de/en/ <br>https://visit.freiburg.de/en/events/top-10-events |
| **Mundologia Festival** *(evento tranquilo 3)* | **Anual, 4 dias em janeiro** (com série de palestras complementares de novembro a março). Próximas sessões confirmadas em jan/fev **2027**. | - Criado em **2004** pelos fotógrafos de Freiburg Tobias Hauser e David Hettich; realizado no **Konzerthaus Freiburg** (e em salas regionais como o *Bürgerhaus am Seepark*).<br>- Apresentado por `visit.freiburg.de` e pela organização como o maior festival de palestras (*Vortragsfestival*) do mundo, com **~20.000 visitantes** no festival principal.<br>- Foca fotografia, reportagem, viagens, natureza e culturas do mundo, acompanhado de feira de viagem/fotografia em três andares do Konzerthaus. | - Datas fechadas de abertura/encerramento do bloco de 4 dias no Konzerthaus em 2027 (a página inicial lista palestras individuais como 28/01 e 31/01/2027, sem tabela fechada dos 4 dias). | https://www.mundologia.de/ <br>https://visit.freiburg.de/en/events/top-10-events |

*Nota de eventos adicionais verificados úteis para contexto de calendário (não substituem os 6 acima):*
- **Bächlepicknick** (maio a setembro): prática/campanha de verão nos *Bächle* citada em `visit.freiburg.de/en/events/top-10-events` (consulta `04/12/2026`).
- **Freiburger Mess'** (*Frühjahrsmess'* em maio e *Herbstmess'* em outubro; edições confirmadas: **16–26/10/2026** e **14–24/05/2027** no recinto da Messe, com >100 expositores, barracas e brinquedos; fonte: https://freiburgermess.freiburg.de/, consulta `04/12/2026`). Serve como contraponto factual importante à confusão com a Oktoberfest de Munique.

### 1.2 Interpretação para o RPG-31 e sugestões de ficção

- **[INTERPRETAÇÃO]** A própria **Münsterplatz** real já muda de função conforme o calendário: feira de alimentos/artesanato de segunda a sábado de manhã (*Münstermarkt*), palco do *Freiburger Weinfest* à noite em julho, cenário de passagem da *Fasnet* em fevereiro e vizinha imediata do circuito do *Weihnachtsmarkt* em novembro/dezembro (que ocupa Rathausplatz, Kartoffelmarkt, Franziskanerstraße e arredores). Isso legitima o desenho de **overlays sazonais sobre a mesma praça compacta** (RPG-31) sem precisar duplicar mapas.
- **[INTERPRETAÇÃO]** O *Freiburger Fasnetmuseum* (aberto aos sábados o ano inteiro) e a *Orgelmusik zur Marktzeit* (sábados, abril–dezembro) oferecem âncoras permanentes que evitam dependência de datas reais e justificam o **modo arquivo/reprise sem FOMO**.
- **[SUGESTÃO DE FICÇÃO — em curadoria do dono]**
  - *Calendário de jogo:* desconectar a ativação de eventos da data do relógio real do celular (RPG-31: não exigir presença real), usando ciclos curtos de estações do jogo (ex.: 4 estações de 7–14 dias de jogo, ou gatilho voluntário via mural da praça / "álbum de estação"). **Frequência e duração exata ficam em curadoria do dono.**
  - *Uso dos eventos tranquilos:* *Freiburger Weinfest* (com destaque explícito para opções *alkoholfrei* / sucos regionais e taça colecionável que ajuda na conservação da catedral) funciona como overlay noturno de verão na própria Münsterplatz; *Mundologia* serve de gancho narrativo natural para viagens a outras cidades e idiomas (RPG-18/19), com um viajante visitante dando palestra curta e deixando pistas de outro destino.

---

## 2. O que NÃO pertence a Freiburg (e como o jogo deve tratar)

Muitos materiais genéricos sobre "cultura alemã" misturam símbolos de regiões distantes. Atribuí-los a Freiburg quebra a identidade real da cidade.

| Elemento frequentemente confundido | Onde realmente pertence (fatos verificados em 04/12/2026) | Por que NÃO pertence a Freiburg | Como o jogo deve tratar **[INTERPRETAÇÃO / DIRETRIZ]** |
|---|---|---|---|
| **Oktoberfest** (*Wiesn*, *Dirndl*/*Lederhosen* bávaros, *"O'zapft is!"*) | **Munique (Baviera)**, na *Theresienwiese*, de meados de setembro ao início de outubro (2026: 19/09–04/10; 2027: abertura 18/09, sangria oficial do barril ao meio-dia no pavilhão Schottenhamel). Fonte: https://www.muenchen.de/en/events/oktoberfest/visitor-service/oktoberfest-munich-opening-hours | Freiburg fica em **Baden-Württemberg** (região histórica de **Baden / Breisgau**), no sudoeste vinícola da Alemanha, não na Baviera. Em outubro, a feira popular de Freiburg é a **Freiburger Herbstmess'** (16–26/10/2026; https://freiburgermess.freiburg.de/), e sua grande festa na praça da catedral é o **Freiburger Weinfest** em julho (https://weinfest.freiburg.de/). | O pedido original da #168 cita *"Festival inspirado em Oktoberfest (não confundir Freiburg com Munique)"*. **Diretriz:** aproveitar o espírito social (barracas, música licenciada, conversas em mesa, movimento na praça), mas **jamais** chamar a festa de Freiburg de "Oktoberfest" nem vestir moradores locais de *Lederhosen*/*Dirndl* bávaros. Ancorar a festa de praça nas tradições reais de Freiburg (*Weinfest*, *Herbstmess'*, *Weihnachtsmarkt* ou *Fasnet*). Se um turista NPC perguntar pela Oktoberfest, o morador corrige com bom humor: isso é em Munique, na Baviera. |
| **Carnaval Renano** (*Rheinischer Karneval*: Colônia, Düsseldorf, Mainz) | **Renânia** (oeste/noroeste da Alemanha). Chamado *Karneval* ou *Fastelovend*; marcado por *Dreigestirn* (príncipe, camponês, donzela), grito *"Kölle Alaaf!"* (Colônia) ou *"Helau!"*, carros alegóricos satíricos no *Rosenmontagszug*, fantasias livres trocadas todo ano sem máscara facial rígida, abertura festiva fantasiada em 11/11 às 11h11. Fontes: https://koelnerkarneval.de/ ; https://virtuelles-fastnachtsmuseum.de/themenbereiche/fastnacht-und-karneval/ ; https://www.atlas-alltagssprache.de/runde-2/f03/ | Freiburg pratica a **Schwäbisch-Alemannische Fasnet**: usa o termo *Fasnet* (não *Karneval* nem *Fasching*), grita ***"Narri – Narro!"***, mantém o mesmo *Häs* e a *Holzlarve* (máscara de madeira) por décadas/gerações, e em 11/11 abre o barril de *Narrenbier* **em roupas comuns** (sem traje). O desfile principal é o *Fasnetmendigumzug* com guildas a pé e *Guggenmusik*, não carros satíricos renanos. | **Diretriz:** usar o contraste como conteúdo ensinável real (A2–B2): se o jogador usar *"Alaaf"* ou *"Helau"*, um morador explica a diferença entre *Karneval* (Colônia), *Fasching* (Baviera/Áustria) e *Fasnet* (Freiburg/Baden), citando o mapa dialetal real. Nunca misturar estética renana ou fantasias genéricas de festa à fantasia na *Fasnet* de Freiburg. |
| **Indústria automotiva de Stuttgart** (montadoras, museus Mercedes-Benz e Porsche, fábricas de motores) | **Stuttgart e região metropolitana** (capital de Baden-Württemberg; e Mannheim no caso do 1º automóvel de Carl Benz, 1886). Gottlieb Daimler e Wilhelm Maybach desenvolveram seu motor na oficina de Bad Cannstatt (Stuttgart); sedes e museus da Mercedes-Benz e da Porsche (Zuffenhausen), *Motorworld Region Stuttgart* (Böblingen) e *Retro Classics* (Messe Stuttgart). Fontes: https://www.stuttgart.de/en/kultur/kulturelle-vielfalt/museen ; https://www.stuttgart-tourist.de/en/automobile ; https://group.mercedes-benz.com/company/tradition/company-history/1886-1920.html ; https://www.retro-classics.de/en/ | Embora ambas fiquem em Baden-Württemberg, **Freiburg não tem polo industrial automotivo**. Sua economia e identidade científica real giram em torno da universidade (Albert-Ludwigs-Universität), pesquisa solar e transição energética (Fraunhofer ISE, bairro Vauban), viticultura, comércio/mercado e Floresta Negra. | **Diretriz (alinhada a `docs/rpg-visao-backlog.md` e RPG-18/19):** **não** colocar fábrica ou oficina de marca de Stuttgart em Freiburg. Tratar o mecânico de carros clássicos como personagem de **Stuttgart (futuro destino regional)** alcançável por viagem/encomenda (gancho natural com o tema ferroviário de 1845 de `r6r6t1` ou com um visitante temporário de passagem em Freiburg trazendo uma peça/manual). |
| **Bollenhut como "traje típico de Freiburg"** *(confusão regional adicional)* | **Três vilas da Floresta Negra central** (tradicionalmente Gutach — onde fica o museu ao ar livre *Vogtsbauernhof* —, Kirnbach e Reichenbach). O *Virtuelles Fastnachtsmuseum* confirma o *Bollenhut* como parte da *Gutacher Tracht* e alerta contra confundi-lo até com os pompons dos *Schuttige* de Elzach (https://virtuelles-fastnachtsmuseum.de/themenbereiche/figurentypen-und-spielrollen/ ; museu em Gutach: https://www.vogtsbauernhof.de/en). *Nota:* o site `schwarzwald-tourismus.info` bloqueou acesso direto (HTTP 403) em `04/12/2026`, portanto a lista fechada das três vilas fica com confiança **Média** (aguardando conferência direta no site regional). | Freiburg é a porta urbana da Floresta Negra, não uma vila rural do vale do Gutach; o *Bollenhut* virou símbolo turístico guarda-chuva da região inteira, mas não é traje histórico dos habitantes da cidade de Freiburg. | **Diretriz:** não vestir NPCs residentes de Freiburg com *Bollenhut*. Se o chapéu aparecer em cartão-postal turístico ou numa conversa sobre passeios pela Floresta Negra, aproveitar para desfazer o mito com precisão cultural. |

---

## 3. Fichas de fatos das quatro profissões candidatas (RPG-30)

Cada ficha contém **12 fatos curtos e ensináveis** (com nível de confiança, URL e data de consulta `04/12/2026`), lista do que **não foi confirmado**, **24 termos centrais de vocabulário alemão** (com gênero/classe, plural ou forma base e glosa em português adequada até o A2), interpretação pedagógica e sugestões de ficção **em curadoria do dono**.

---

### 3.1 Profissão 1 — Padeiro / Padeira (*der Bäcker / die Bäckerin*)

#### A. Fatos curtos e ensináveis (12 fatos)

| # | Fato curto e ensinável | Confiança | Fonte (URL) · consulta `04/12/2026` |
|---|---|---|---|
| 1 | A cultura do pão alemã (*Deutsche Brotkultur*) foi inscrita em **2014** no **Cadastro Nacional do Patrimônio Cultural Imaterial da Alemanha** (*Bundesweites Verzeichnis des Immateriellen Kulturerbes*) pela Comissão Alemã da UNESCO — trata-se do inventário nacional (adesão alemã à Convenção em 10/07/2013), distinto das listas representativas mundiais. | Alto | https://www.brotinstitut.de/brotkultur <br>https://www.unesco.de/orte/immaterielles-kulturerbe/immaterielles-kulturerbe-in-deutschland/ |
| 2 | O **Deutsches Brotregister**, mantido pelo *Deutsches Brotinstitut* junto às padarias filiadas a guildas (*Innungsbäcker*), registrava **3.232 especialidades de pão** reconhecidas em `04/12/2026`. | Alto | https://www.brotinstitut.de/brotkultur |
| 3 | Mais de **8.900 padarias artesanais** (*Handwerksbäcker*) mantêm essa variedade diariamente na Alemanha; o *Deutsches Brotinstitut* realiza cerca de **15.000 avaliações sensoriais de qualidade** por ano. | Alto | https://www.brotinstitut.de/ |
| 4 | A diversidade regional de pães reflete solo, clima e história local, usando sobretudo **trigo (*Weizen*), centeio (*Roggen*) e espelta (*Dinkel*)** — com especialidades regionais como o pão rústico da Floresta Negra (*Schwarzwälder Bauernbrot*). | Alto | https://www.germany.travel/en/experience-enjoy/german-bread-and-baked-goods.html |
| 5 | Para se chamar **pão de centeio (*Roggenbrot*)** segundo as diretrizes alemãs (*Leitsätze*), o pão precisa ter **pelo menos 90% de farinha de centeio**; o *Roggenbrot* foi escolhido o **"Pão do Ano" (*Brot des Jahres*) 2026** (em 2025 foi o pão de nozes, *Nussbrot*). | Alto | https://www.brotinstitut.de/ |
| 6 | O centeio exige **fermentação com massa azeda (*Sauerteig*)** para regular as enzimas e permitir a panificação; o *Sauerteig* também melhora o aroma, a conservação (*Frischhaltung*) e a digestibilidade. | Alto | https://www.brotinstitut.de/ |
| 7 | A formação profissional dual de *Bäcker / Bäckerin* na Alemanha dura **3 anos** (regulamentada pela *BäAusbV 2004*) e inclui panificação de trigo e outros cereais, confeitaria de massas finas, higiene, controle de qualidade e atendimento ao cliente. | Alto | https://www.gesetze-im-internet.de/b_ausbv_2004/__2.html <br>https://www.gesetze-im-internet.de/b_ausbv_2004/__5.html |
| 8 | Na Alemanha existe o hábito cotidiano do **Abendbrot** (jantar simples à base de pão fatiado, queijos, frios e acompanhamentos); o Dia Mundial do Pão é celebrado em **16 de outubro**. | Alto | https://www.brotinstitut.de/ |
| 9 | No **Münstermarkt de Freiburg**, as barracas de panificação vendem *Bauernbrot*, *Laugenbrezeln* (pretzels de lixívia), baguetes, doces e o famoso *Stefans Käsekuchen* (junto ao *Fischbrunnen*). | Alto | https://muenstermarkt.freiburg.de/marktgenuss/marktprodukte <br>https://visit.freiburg.de/muenstermarkt |
| 10 | Na época de **Fasnet** em Freiburg, são tradicionais os doces fritos **Fasnetsküchli** e **Scherben** (tiras finas de massa fritas em gordura quente e polvilhadas com açúcar de confeiteiro). | Alto | https://visit.freiburg.de/en/freiburg-fasnet |
| 11 | No **Weihnachtsmarkt de Freiburg**, pães doces e biscoitos são marco desde 1973 (*Weckmänner*, *Lebkuchen*, *Springerle* — com concurso em 1980 vencido pelo *Münster-Springerle*); hoje há a oficina *Kinderbackstube* de *Plätzchen* no Kartoffelmarkt. | Alto | https://weihnachtsmarkt.freiburg.de/geschichte <br>https://weihnachtsmarkt.freiburg.de/highlights |
| 12 | Em 2026, padarias artesanais de Freiburg enfrentam discussões práticas reais sobre a **taxa municipal de embalagens descartáveis (*Verpackungssteuer*)** (em vigor desde 01/01/2026) e a legislação de trabalho aos domingos (*Sonntagsbacken*). | Alto | https://www.baeckerhandwerk.de/ <br>https://weinfest.freiburg.de/ |

#### B. O que não foi confirmado em fonte primária (`04/12/2026`)
- Texto integral atualizado das *Leitsätze für Brot und Kleingebäck* (ex.: percentual exato de >50% de trigo e concentração máxima de 4% de *Natronlauge* / E 524 no *Laugengebäck*): as páginas diretas do BMEL e do BZfE testadas retornaram HTTP 404; o processo com *Natronlauge* aparece apenas em fontes secundárias de busca. Confirmar o PDF oficial vigente na *Deutsche Lebensmittelbuch-Kommission* (`deutsche-lebensmittelbuch-kommission.de`) antes de ensinar porcentagens químicas exatas.
- Horário típico exato de início de turno noturno em padarias específicas de Freiburg (não há estatística oficial única; varia por estabelecimento).

#### C. Vocabulário alemão central — Padeiro (24 termos)

| Termo (DE) | Artigo / Classe | Plural / Forma | Glosa (PT, até A2) | Nível sugerido |
|---|---|---|---|---|
| Bäcker / Bäckerin | der / die | die Bäcker / die Bäckerinnen | padeiro / padeira | A1 |
| Bäckerei | die | die Bäckereien | padaria | A1 |
| Backstube | die | die Backstuben | sala de preparo/forno (nos fundos da padaria) | A2 |
| Brot | das | die Brote | pão | A1 |
| Brötchen | das | die Brötchen | pãozinho (no sul também *Weckle*) | A1 |
| Roggenbrot | das | die Roggenbrote | pão de centeio | A2 |
| Vollkornbrot | das | die Vollkornbrote | pão integral | A2 |
| Bauernbrot | das | die Bauernbrote | pão rústico / pão colonial | A2 |
| Laugenbrezel | die | die Laugenbrezeln | pretzel tradicional de casca marrom | A1 |
| Mehl | das | (incontável; tipos: die Mehle) | farinha | A1 |
| Roggen | der | (sg.) | centeio | B1 |
| Weizen | der | (sg.) | trigo | A2 |
| Dinkel | der | (sg.) | espelta (cereal antigo comum no sul) | B1 |
| Teig | der | die Teige | massa (de pão ou bolo) | A2 |
| Sauerteig | der | die Sauerteige | fermento natural ácido (massa azeda) | B1 |
| Hefe | die | (sg.) | fermento biológico (levedura) | A2 |
| Kruste | die | die Krusten | casca (do pão) | A2 |
| Krume | die | die Krumen | miolo (do pão) | B2 |
| Backofen | der | die Backöfen | forno (de assar) | A2 |
| Plätzchen | das | die Plätzchen | biscoito pequeno (típico de Natal) | A2 |
| Abendbrot | das | (sg.) | jantar frio com pão, queijo e frios | A1 |
| backen | Verb | bäckt/backt, backte, hat gebacken | assar, fazer pão/bolo | A1 |
| kneten | Verb | knetet, knetete, hat geknetet | sovar / amassar a massa | B1 |
| knusprig | Adj. | knuspriger, am knusprigsten | crocante | A2 |

#### D. Interpretação pedagógica
- Excelente profissão de entrada (A0–A2) porque combina compras reais da praça (*"Ich hätte gern ein halbes Bauernbrot und zwei Brezeln."*), medidas, ingredientes, alergênicos e contraste cultural real (*Abendbrot*, *Weckle* vs. *Brötchen*, *Mehrweg*/sacola de pano por causa da *Verpackungssteuer*). Em B1–C1, sustenta conversas sobre fermentação (*Sauerteig*), patrimônio imaterial e rotina de ofício (*Ausbildung* / *Meister*).

#### E. Sugestão de ficção *(em curadoria do dono)*
- **Opções de nome do NPC (em curadoria do dono):** *Frau Brenner* / *Hanna Brenner* (padeira-mestre), *Lukas Vogt* ou *Martin Kiefer*.
- **Local sugerido:** padaria fixa na esquina da praça + barraca na *Nordseite* do Münstermarkt pela manhã (reencontrável no endereço fixo após as 13h30, alinhado ao princípio do "ferreiro de Prontera" de RPG-29).
- **Gancho de atividade:** escolher farinhas/ingredientes para uma fornada temática (ex.: *Plätzchen* no Natal ou *Fasnetsküchli* na Fasnet), interpretar pedido com restrição alimentar ou testar o vocabulário de encomenda no balcão.

---

### 3.2 Profissão 2 — Artesão de máscaras / Marceneiro (*der Holzbildhauer / Larvenschnitzer* e *der Schreiner*)

*Nota de escopo:* Em Freiburg/Baden-Württemberg, a marcenaria cotidiana (*Schreiner*) e a escultura tradicional em madeira (*Holzbildhauer*, que inclui os *Larvenschnitzer* da Fasnet) são ofícios distintos na legislação federal, mas compartilham matéria-prima, oficina e vocabulário de madeira — por isso a ficha documenta ambos com precisão para a etapa de design (RPG-30) decidir se viram um único artesão versátil na praça ou dois perfis.

#### A. Fatos curtos e ensináveis (12 fatos)

| # | Fato curto e ensinável | Confiança | Fonte (URL) · consulta `04/12/2026` |
|---|---|---|---|
| 1 | Na língua cotidiana alemã, o marceneiro é chamado **Schreiner** no sul e oeste da Alemanha (incluindo **Baden-Württemberg / Freiburg**) e na Suíça, enquanto **Tischler** predomina no norte/leste da Alemanha e na Áustria. | Alto | https://www.atlas-alltagssprache.de/r10-f5f/ |
| 2 | A etimologia explica os dois nomes: *Schreiner* vem de *Schrein* (baú/arca de madeira, do alto-alemão médio *schrîn*) e *Tischler* vem de *Tisch* (mesa). Já *Zimmermann* / *Zimmerer* refere-se hoje sobretudo ao carpinteiro estrutural (telhados). | Alto | https://www.atlas-alltagssprache.de/r10-f5f/ |
| 3 | Na legislação federal alemã (desde a *Handwerksordnung* de 1953/1965), o título oficial do curso dual é **Tischler / Tischlerin**, com duração de **3 anos** (*TischlAusbV 2006*), abrangendo projeto, processamento de madeira, acabamento de superfície, proteção da madeira e montagem. | Alto | https://www.atlas-alltagssprache.de/r10-f5f/ <br>https://www.gesetze-im-internet.de/tischlausbv_2006/__2.html <br>https://www.gesetze-im-internet.de/tischlausbv_2006/__4.html |
| 4 | A formação oficial de escultor em madeira (**Holzbildhauer / Holzbildhauerin**) também dura **3 anos** (*HolzbhAusbV*) e inclui desenho/esboços, modelagem, entalhe manual com ferramentas de corte, tratamento de superfícies e **restauração de peças esculpidas**. | Alto | https://www.gesetze-im-internet.de/holzbhausbv/__3.html <br>https://www.gesetze-im-internet.de/holzbhausbv/__4.html |
| 5 | Na *Schwäbisch-Alemannische Fasnet*, a máscara facial tradicional esculpida à mão em madeira chama-se **Larve** (ou *Holzlarve*; em cidades como Villingen também *Scheme*). | Alto | https://visit.freiburg.de/en/freiburg-fasnet <br>https://virtuelles-fastnachtsmuseum.de/themenbereiche/figurentypen-und-spielrollen/ |
| 6 | Diferentemente das fantasias descartáveis, o conjunto de **Larve + Häs** (traje da guilda) é pensado para durar décadas ou atravessar gerações; durante o ano fica guardado e, em muitas localidades do sudoeste, é simbolicamente "espanado" (*Abstauben*) em **6 de janeiro** (*Dreikönig*). | Alto | https://virtuelles-fastnachtsmuseum.de/themenbereiche/datum-und-termine/ <br>https://virtuelles-fastnachtsmuseum.de/themenbereiche/organisation-der-fastnacht/ |
| 7 | O princípio histórico central da *Fasnet* alemânica com máscara facial completa é a **ocultação da identidade (*Vollmaskierung / Unkenntlichkeit*)**: o humor nasce do encontro entre o mascarado anônimo e o espectador. | Alto | https://virtuelles-fastnachtsmuseum.de/themenbereiche/fastnacht-und-karneval/ |
| 8 | As figuras tradicionais da *Fasnet* alemânica dividem-se em grandes famílias históricas: **diabos/demônios** (os mais antigos, vindos de procissões do séc. XV), **Weißnarren** (com *Glattlarven* lisas e trajes de linho pintado), **figuras de retalhos** (*Fleckle-/Blätzlehäs*), **animais** (ex.: *Butzesel*, *Rössle*) e **bruxas (*Hexen*)**, surgidas no sudoeste alemão apenas na década de 1930 (inspiradas em ilustrações de contos do séc. XIX, sem ligação histórica com a perseguição real às bruxas). | Alto | https://virtuelles-fastnachtsmuseum.de/themenbereiche/figurentypen-und-spielrollen/ |
| 9 | Uma máscara esculpida com originalidade criativa é protegida na Alemanha como **obra de arte aplicada/escultura** pelo § 2 da Lei de Direitos Autorais (*UrhG*), além de poder envolver proteção de design (*DesignG*) ou marca (*MarkenG*) ligada à guilda. | Alto | https://www.gesetze-im-internet.de/urhg/__2.html <br>https://www.gesetze-im-internet.de/geschmmg_2004/__2.html <br>https://www.gesetze-im-internet.de/markeng/__14.html |
| 10 | No **Freiburger Fasnetmuseum** (Turmstraße 14), o visitante pode ver o ano todo as máscaras esculpidas à mão e os trajes das 34 guildas de Freiburg, ao lado de adereços típicos como sinos (*Schellen*), tesouras de madeira e bexigas de porco (*Schweinsblasen*). | Alto | https://visit.freiburg.de/en/freiburg-fasnet <br>https://www.breisgauer-narrenzunft.de/ |
| 11 | O trabalho artesanal em madeira da região também aparece fora da Fasnet: tanto no **Münstermarkt** (lado sul, com brinquedos de madeira) quanto no **Freiburger Weihnachtsmarkt** (*traditionelle Holzschnitzereien* e brinquedos nostálgicos). | Alto | https://muenstermarkt.freiburg.de/marktgenuss/marktprodukte <br>https://weihnachtsmarkt.freiburg.de/ |
| 12 | No Museu ao Ar Livre da Floresta Negra (*Vogtsbauernhof*, em Gutach), preservam-se técnicas históricas de habitação e marcenaria rural da Floresta Negra de até **600 anos**. | Alto | https://www.vogtsbauernhof.de/en |

#### B. O que não foi confirmado em fonte primária (`04/12/2026`)
- Uso específico e exclusivo de **madeira de tília (*Lindenholz*)** — e alternativas como *Weymouthskiefer* ou *Zirbelkiefer* — ou o número exato de horas de entalhe por máscara: citados amplamente em artigos turísticos e oficinas privadas, mas não detalhados nas páginas oficiais da BNZ nem nos textos acessados do *Virtuelles Fastnachtsmuseum* em `04/12/2026` (e `tischler-schreiner.de` retornou HTTP 403). Tratar *Lindenholz* como **confiança Média** (comum na tradição escultórica alemã, sem declarar como única madeira possível).
- Regras escritas internas (*Häsordnung*) de cada guilda específica da BNZ sobre encomenda, empréstimo e guarda de máscaras.

#### C. Vocabulário alemão central — Artesão de máscaras / Marceneiro (24 termos)

| Termo (DE) | Artigo / Classe | Plural / Forma | Glosa (PT, até A2) | Nível sugerido |
|---|---|---|---|---|
| Schreiner / Schreinerin | der / die | die Schreiner / die Schreinerinnen | marceneiro / marceneira (sul da Alemanha) | A2 |
| Tischler / Tischlerin | der / die | die Tischler / die Tischlerinnen | marceneiro / marceneira (norte/oficial) | A2 |
| Holzbildhauer / -in | der / die | die Holzbildhauer / -innen | escultor / escultora em madeira | B1 |
| Werkstatt | die | die Werkstätten | oficina | A1 |
| Holz | das | die Hölzer (tipos de madeira) | madeira | A1 |
| Lindenholz | das | (sg.) | madeira de tília | B1 |
| Maserung | die | die Maserungen | veio / fibra aparente da madeira | B2 |
| Larve (Holzlarve) | die | die Larven | máscara tradicional de madeira (Fasnet) | B1 |
| Häs | das | die Häser | traje tradicional completo da Fasnet | B1 |
| Werkzeug | das | die Werkzeuge | ferramenta | A2 |
| Schnitzeisen | das | die Schnitzeisen | goiva / formão de entalhe | B2 |
| Hobel | der | die Hobel | plaina | B1 |
| Säge | die | die Sägen | serra / serrote | A2 |
| Hammer | der | die Hämmer | martelo | A2 |
| Schleifpapier | das | (sg.) | lixa | B1 |
| Leim | der | die Leime | cola (de madeira) | B1 |
| Lack | der | die Lacke | verniz / laca | B1 |
| Farbe | die | die Farben | tinta / cor | A1 |
| Skizze | die | die Skizzen | esboço / rascunho | A2 |
| Einzelstück | das | die Einzelstücke | peça única (feita à mão) | B1 |
| Handwerk | das | (sg.) | ofício manual / artesanato qualificado | A2 |
| schnitzen | Verb | schnitzt, schnitzte, hat geschnitzt | entalhar / esculpir madeira | B1 |
| schleifen | Verb | schleift, schliff, hat geschliffen | lixar / polir | B1 |
| bemalen | Verb | bemalt, bemalte, hat bemalt | pintar (uma peça/superfície) | A2 |

#### D. Interpretação pedagógica
- Liga diretamente o loop de **descoberta + fabricação + coleção** (RPG-16/17/19) ao vocabulário concreto de materiais, ferramentas, cores, formas e instruções passo a passo (imperativo e sequência temporal: *zuerst, dann, danach*). Além disso, sustenta tanto o **Mercado de Natal** (peças e enfeites de madeira) quanto a **Fasnet** (máscara ficcional inspirada nas técnicas tradicionais, sem copiar guildas reais).

#### E. Sugestão de ficção *(em curadoria do dono)*
- **Opções de nome do NPC (em curadoria do dono):** *Meister Dieter* / *Dieter Ruf*, *Katrin Bär* ou *Tobias Faller*.
- **Local sugerido:** oficina de marcenaria e entalhe (*Holzwerkstatt*) próxima à praça, com vitrine visível o ano todo e barraca sazonal no Mercado de Natal / oficina aberta na Fasnet.
- **Gancho de atividade:** escolher madeira, acabamento e motivo para uma lembrança de madeira (enfeite natalino ou máscara ficcional de oficina), interpretar um esboço com peças faltando e restaurar um pequeno objeto danificado.

---

### 3.3 Profissão 3 — Pesquisador de energia solar (*der Solarforscher / die Solarforscherin*)

#### A. Fatos curtos e ensináveis (12 fatos)

| # | Fato curto e ensinável | Confiança | Fonte (URL) · consulta `04/12/2026` |
|---|---|---|---|
| 1 | Freiburg sedia o **Fraunhofer-Institut für Solare Energiesysteme ISE** (*Heidenhofstraße 2*), fundado em **1º de julho de 1981** pelo Prof. **Adolf Goetzberger** com uma equipe inicial de **24 pioneiros**. | Alto | https://www.ise.fraunhofer.de/de/ueber-uns/geschichte.html <br>https://www.freiburg.fraunhofer.de/en/fraunhofer_ise.html |
| 2 | O Fraunhofer ISE é um dos maiores institutos de pesquisa em energia solar do mundo (e o maior da Europa): contava com **1.366 funcionários** em **31 de dezembro de 2025** *(páginas de resumo da própria instituição arredondam para ~1.300, ~1.360 ou ~1.400)*. | Alto | https://www.ise.fraunhofer.de/en/about-us/data-and-facts.html <br>https://www.ise.fraunhofer.de/en/about-us.html <br>https://www.freiburg.fraunhofer.de/en/fraunhofer_ise.html |
| 3 | O instituto atua em **oito áreas de negócio**: materiais/células/módulos fotovoltaicos; tecnologia de produção; usinas solares e PV integrada; eletrônica de potência e redes; armazenamento elétrico; calor e edifícios neutros em clima; tecnologias de hidrogênio; integração de sistemas. | Alto | https://www.freiburg.fraunhofer.de/en/fraunhofer_ise.html |
| 4 | O Instituto de Física da **Universidade de Freiburg** mantém cooperação direta com institutos externos na cidade, entre eles o **Fraunhofer ISE** (incluindo seu diretor, Prof. Dr. Andreas Bett), os institutos Fraunhofer IWM, IPM e IAF, e o **Institute of Solar Physics (KIS)**. | Alto | https://uni-freiburg.de/phys-en/research/extern/ <br>https://www.ise.fraunhofer.de/en/about-us.html |
| 5 | Segundo o *Photovoltaics Report* do Fraunhofer ISE (versão **01/12/2026**), a energia fotovoltaica já cobre quase **17% da geração líquida de eletricidade na Alemanha**, e as energias renováveis somadas representam cerca de **62%**. | Alto | https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html |
| 6 | No mesmo relatório de `01/12/2026`, a eficiência de **módulos comerciais de silício** subiu nos últimos 10 anos de ~17% para quase **25%**; em laboratório, células alcançam até **28,1%** (silício monocristalino), **26,9%** (perovskita), **35,2%** (tandem perovskita sobre silício) e **47,6%** (células concentradoras). | Alto | https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html |
| 7 | O **tempo de retorno energético** (*energy payback time*) de sistemas fotovoltaicos caiu para cerca de **1 ano** (conforme a localização), frente a uma vida útil típica em torno de **20 anos**. | Alto | https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html |
| 8 | A cada duplicação da produção acumulada global, o preço dos módulos fotovoltaicos caiu em média cerca de **26,7%**; o custo nivelado típico (*LCOE*) de grandes usinas PV no mundo gira em torno de **4 centavos de euro por kWh**. | Alto | https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html |
| 9 | Na Alemanha, o autoconsumo residencial combina cada vez mais painéis solares com **baterias (*Batteriespeicher*), bombas de calor (*Wärmepumpen*), carros elétricos e sistemas fotovoltaicos de varanda (*Balkon-PV*)**. | Alto | https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html |
| 10 | O Fraunhofer ISE pesquisa **Agri-Photovoltaik (Agrivoltaics)**: uso simultâneo da mesma terra para agricultura e geração elétrica PV (seguindo a norma **DIN SPEC 91434**), com cinco instalações-piloto na região-modelo de Baden-Württemberg (incluindo fruticultura e viticultura). | Alto | https://www.ise.fraunhofer.de/en/business-areas/solar-power-plants-and-integrated-photovoltaics/integrated-photovoltaics/agrivoltaics.html |
| 11 | O bairro **Vauban**, em Freiburg (41 ha, antiga área militar francesa devolvida em 1992, ~5.300–5.500 moradores), impôs nos contratos de loteamento a construção em **padrão de baixo consumo (*Niedrigenergiebauweise*)**, além de casas passivas (*Passivbauweise*) e **casas de energia positiva (*Plusenergiebauweise*)** — que geram mais energia do que consomem. | Alto | https://www.freiburg.de/pb/208732.html |
| 12 | Ao contrário do mito de bairro "totalmente sem carros", a própria Prefeitura de Freiburg define Vauban como um bairro **de carros reduzidos (*autoreduziert*)**: ruas residenciais sem estacionamento público em velocidade de passo, com **215 carros particulares por 1.000 habitantes** (~1 em cada 5 moradores). | Alto | https://www.freiburg.de/pb/208732.html |

#### B. O que não foi confirmado em fonte primária (`04/12/2026`)
- Média oficial exata de **horas de sol anuais em Freiburg** (~1.700–1.800 h/ano, frequentemente citada em turismo): não foi verificada diretamente nas séries climáticas do *Deutscher Wetterdienst* (DWD) nesta consulta.
- Ano de conclusão (**1994**) e detalhes técnicos internos do edifício giratório *Heliotrop* (do arquiteto Rolf Disch) e o artigo fundador de 1981 (*"Kartoffeln unter dem Kollektor"*): surgiram em resultados secundários de busca, mas não nas páginas primárias de `freiburg.de` ou `ise.fraunhofer.de` acessadas diretamente em `04/12/2026`.
- A plataforma `energy-charts.info` (ligada ao Fraunhofer ISE) respondeu HTTP 200 como aplicação client-side (SPA) sem texto estático legível no HTML inicial.

#### C. Vocabulário alemão central — Pesquisador de energia solar (24 termos)

| Termo (DE) | Artigo / Classe | Plural / Forma | Glosa (PT, até A2) | Nível sugerido |
|---|---|---|---|---|
| Forscher / Forscherin | der / die | die Forscher / die Forscherinnen | pesquisador / pesquisadora | A2 |
| Forschung | die | die Forschungen | pesquisa (científica) | B1 |
| Solarenergie | die | (sg.) | energia solar | A2 |
| Photovoltaik | die | (sg.) | fotovoltaica (luz → eletricidade) | B1 |
| Solarzelle | die | die Solarzellen | célula solar | B1 |
| Solarmodul | das | die Solarmodule | painel / módulo solar | B1 |
| Strom | der | (sg., eletricidade) | eletricidade / corrente elétrica | A1 |
| Energie | die | die Energien | energia | A1 |
| erneuerbare Energie | die | die erneuerbaren Energien | energia renovável | B1 |
| Energiewende | die | (sg.) | transição energética | B1 |
| Wirkungsgrad | der | die Wirkungsgrade | eficiência / rendimento energético | B2 |
| Speicher (Batteriespeicher) | der | die Speicher | bateria / acumulador de energia | B1 |
| Stromnetz | das | die Stromnetze | rede elétrica | B1 |
| Dach | das | die Dächer | telhado | A1 |
| Fassade | die | die Fassaden | fachada (de prédio) | B1 |
| Sonnenlicht | das | (sg.) | luz do sol | A2 |
| Wasserstoff | der | (sg.) | hidrogênio | B2 |
| Wärmepumpe | die | die Wärmepumpen | bomba de calor | B2 |
| Labor | das | die Labore / die Labors | laboratório | A2 |
| Versuch | der | die Versuche | experimento / teste | B1 |
| Messung | die | die Messungen | medição | B1 |
| erzeugen | Verb | erzeugt, erzeugte, hat erzeugt | gerar / produzir (energia) | B1 |
| speichern | Verb | speichert, speicherte, hat gespeichert | armazenar (energia ou dados) | A2 |
| nachhaltig | Adj. | nachhaltiger, am nachhaltigsten | sustentável | B1 |

#### D. Interpretação pedagógica
- Contrasta de forma notável com o clichê medieval/turístico da Alemanha: traz alemão contemporâneo de ciência, clima, moradia e cotidiano (como explicar um painel de varanda *Balkon-PV*, ler um gráfico simples de geração por clima/hora do dia ou conversar sobre o bairro Vauban). Ideal para jogadores B1–C1 e adaptável para A1–A2 usando clima, sol, telhado e números de medição.

#### E. Sugestão de ficção *(em curadoria do dono)*
- **Opções de nome do NPC (em curadoria do dono):** *Dr. Lena Hartmann* (atenção: verificar se colide com a *Lena* já existente no elenco de vozes D-90; alternativas sem colisão: *Dr. Nina Berger*, *Jonas Falk* ou *Dr. Miriam Seidel*).
- **Local sugerido:** ponto de encontro fixo num café da praça ou pequeno centro de demonstração/exposição solar (*Solar-Infopunkt*) próximo à universidade; fora do expediente, aparece na feira ou no *Weinfest*.
- **Gancho de atividade:** ajudar a conferir leituras de um painel experimental conforme o clima do dia, comparar duas soluções de energia para uma casa (telhado vs. varanda vs. *Agri-PV* num vinhedo vizinho) ou entrevistar o pesquisador para um folheto bilíngue.

---

### 3.4 Profissão 4 — Mecânico de carros clássicos (*der Oldtimer-Mechaniker / Kfz-Mechatroniker für Oldtimer*, futuro destino Stuttgart)

*Nota geográfica obrigatória:* Esta profissão pertence ao **futuro destino regional de Stuttgart** (RPG-18/19), **não** a uma fábrica em Freiburg. Em Freiburg, só pode aparecer como referência de viagem, manual/encomenda ou visitante de passagem.

#### A. Fatos curtos e ensináveis (12 fatos)

| # | Fato curto e ensinável | Confiança | Fonte (URL) · consulta `04/12/2026` |
|---|---|---|---|
| 1 | Em **29 de janeiro de 1886**, **Carl Benz** registrou a patente **DRP 37435** (*"Fahrzeug mit Gasmotorenbetrieb"*) para seu veículo de três rodas (0,75 cv / 0,55 kW) construído em Mannheim — considerada a certidão de nascimento do automóvel. | Alto | https://group.mercedes-benz.com/company/tradition/company-history/1885-1886.html |
| 2 | No mesmo ano (**1886**), **Gottlieb Daimler** e **Wilhelm Maybach** — sem conhecer Benz pessoalmente — desenvolveram seus primeiros veículos motorizados em **Stuttgart** (a partir da oficina adaptada no pavilhão de jardim em Bad Cannstatt, após o *Reitwagen* de duas rodas em novembro de 1885). As empresas se fundiram na Daimler-Benz AG em **1926**. | Alto | https://group.mercedes-benz.com/company/tradition/company-history/1886-1920.html <br>https://www.stuttgart-tourist.de/en/automobile |
| 3 | Em agosto de **1888**, **Bertha Benz** e seus filhos Eugen (15) e Richard (14) realizaram a primeira viagem de longa distância da história do automóvel (~180 km ida e volta entre Mannheim e Pforzheim), provando sua viabilidade prática. | Alto | https://group.mercedes-benz.com/company/tradition/company-history/1885-1886.html |
| 4 | Stuttgart abriga dois grandes museus automotivos de marca: o **Mercedes-Benz Museum** (>800.000 visitantes/ano, ~1.500 peças e 160 veículos em edifício em dupla hélice) e o **Porsche Museum** em Zuffenhausen (desde 2009, >80 veículos, ~200 peças menores e uma **oficina envidraçada de clássicos** visível ao público). | Alto | https://www.stuttgart.de/en/kultur/kulturelle-vielfalt/museen <br>https://www.stuttgart-tourist.de/en/automobile |
| 5 | A região de Stuttgart conta ainda com a **Motorworld Region Stuttgart** (em Böblingen, nos hangares tombados do antigo aeroporto estadual de Württemberg, 50.000 m² com oficinas de restauração e caixas de vidro de colecionadores) e a feira anual **RETRO CLASSICS** na Messe Stuttgart (~80.000 m², ~1.600 expositores, ~90.000 visitantes; edição **29/04–02/05/2027**). | Alto | https://motorworld.de/en/region-stuttgart/ <br>https://www.retro-classics.de/en/ |
| 6 | Na lei alemã (**§ 2 Nr. 22 FZV**), **Oldtimer** é o veículo colocado em circulação pela primeira vez há **pelo menos 30 anos**, que corresponde majoritariamente ao estado original, está em bom estado de conservação e serve à preservação do **patrimônio cultural técnico automotivo** (*kraftfahrzeugtechnisches Kulturgut*). | Alto | https://www.gesetze-im-internet.de/fzv_2023/__2.html |
| 7 | Para receber a **placa histórica com a letra "H" (*H-Kennzeichen*, § 10 Abs. 1 FZV)**, o carro precisa passar por um **laudo técnico oficial (*Oldtimer-Gutachten*, § 23 StVZO)** emitido por perito/engenheiro credenciado, junto da inspeção regular (*Hauptuntersuchung*, § 29 StVZO). | Alto | https://www.gesetze-im-internet.de/stvzo_2012/__23.html <br>https://www.gesetze-im-internet.de/fzv_2023/__10.html |
| 8 | Muitos proprietários de clássicos também usam a **placa sazonal (*Saisonkennzeichen*, § 10 Abs. 3 FZV)**, válida por um período fixo de **2 a 11 meses completos** por ano (ex.: primavera–outono, poupando o carro do sal de inverno). | Alto | https://www.gesetze-im-internet.de/fzv_2023/__10.html |
| 9 | A formação oficial alemã de **Kraftfahrzeugmechatroniker / -in** dura **3,5 anos** (42 meses, *KfzMechaAusbV 2013*), com cinco ênfases possíveis (carros de passeio, comerciais, motos, sistemas/alta tensão ou carroceria). | Alto | https://www.gesetze-im-internet.de/kfzmechaausbv_2013/__2.html <br>https://www.gesetze-im-internet.de/kfzmechaausbv_2013/__3.html |
| 10 | Segundo o *Zentralverband Deutsches Kraftfahrzeuggewerbe* (ZDK), a formação regular atual de *Kfz-Mechatroniker* **já não ensina manutenção e restauração de *Oldtimer***; cerca de **800 oficinas** na Alemanha possuem o selo certificado **„Fachbetrieb für historische Fahrzeuge“**, e mestres podem fazer a especialização *Restaurator im Handwerk*. | Alto | https://www.kfzgewerbe-oldtimer.de/ |
| 11 | Segundo estudo setorial divulgado pelo ZDK (com VDA, VDIK e BBE), circulam cerca de **1 milhão de *Oldtimer*** na Alemanha (40% avaliados abaixo de 10.000 € — nem todo clássico é carro de luxo), com ~10.000 profissionais dedicados a reparo e manutenção. | Alto | https://www.kfzgewerbe-oldtimer.de/ |
| 12 | A restauração profissional segue uma **ética de restauração (*Restaurierungsethik*)**: equilibrar fidelidade original e preservação da substância histórica (*Werterhaltung*, *Originaltreue*) com segurança e normas ambientais, documentando intervenções em um caderno próprio (*Oldtimer-Serviceheft*) que acompanha freios, elétrica, ignição e peças trocadas. | Alto | https://www.kfzgewerbe-oldtimer.de/ |

#### B. O que não foi confirmado em fonte primária (`04/12/2026`)
- Página oficial do Porsche Museum em `porsche.com` (retornou HTTP 403 no acesso automatizado; os fatos citados vieram das páginas oficiais da prefeitura e turismo de Stuttgart).
- Inscrição da patente DRP 37435 no registro *Memory of the World* da UNESCO em 2011 (`unesco.org` encerrou a conexão sem resposta em `04/12/2026`).
- Tempo atual exato de trem (DB) entre Freiburg e Stuttgart (não consultado na tabela de horários de 2026/2027).

#### C. Vocabulário alemão central — Mecânico de carros clássicos (24 termos)

| Termo (DE) | Artigo / Classe | Plural / Forma | Glosa (PT, até A2) | Nível sugerido |
|---|---|---|---|---|
| Mechaniker / -in | der / die | die Mechaniker / -innen | mecânico / mecânica | A1 |
| Kfz-Mechatroniker / -in | der / die | die Kfz-Mechatroniker / -innen | técnico(a) mecatrônico(a) automotivo(a) | B1 |
| Werkstatt | die | die Werkstätten | oficina mecânica | A1 |
| Oldtimer | der | die Oldtimer | carro antigo / clássico (≥ 30 anos) | A2 |
| H-Kennzeichen | das | die H-Kennzeichen | placa histórica ("H") na Alemanha | B1 |
| Motor | der | die Motoren | motor | A2 |
| Karosserie | die | die Karosserien | carroceria | B1 |
| Bremse | die | die Bremsen | freio | A2 |
| Zündung | die | die Zündungen | ignição | B1 |
| Zündkerze | die | die Zündkerzen | vela de ignição | B2 |
| Vergaser | der | die Vergaser | carburador | B2 |
| Getriebe | das | die Getriebe | câmbio / transmissão | B1 |
| Ersatzteil | das | die Ersatzteile | peça de reposição | B1 |
| Originalzustand | der | (sg.) | estado original | B1 |
| Rost | der | (sg.) | ferrugem | A2 |
| Handbuch | das | die Handbücher | manual (técnico) | A2 |
| Serviceheft | das | die Servicehefte | caderno de revisões/manutenção | B1 |
| Gutachten | das | die Gutachten | laudo técnico / vistoria oficial | B2 |
| Hauptuntersuchung (HU) | die | die Hauptuntersuchungen | inspeção técnica obrigatória | B1 |
| Schraubenschlüssel | der | die Schraubenschlüssel | chave de boca / chave inglesa | B1 |
| Restaurierung | die | die Restaurierungen | restauração | B1 |
| reparieren | Verb | repariert, reparierte, hat repariert | consertar / reparar | A1 |
| prüfen | Verb | prüft, prüfte, hat geprüft | testar / inspecionar / conferir | A2 |
| austauschen | Verb | tauscht aus, tauschte aus, hat ausgetauscht | substituir / trocar (uma peça) | B1 |

#### D. Interpretação pedagógica
- Excelente para mecânicas de **leitura de manual técnico simplificado, diagnóstico por pistas e comparação de peças** (alinhado ao exemplo de RPG-30/31 em `docs/rpg-visao-backlog.md`): em A1–A2 o jogador identifica partes do carro, lê uma ficha de revisão (*Serviceheft*) e encontra uma peça correta; em B1–C1 discute *Restaurierungsethik* (conservar a pátina original vs. trocar a peça) e requisitos do *H-Kennzeichen*.

#### E. Sugestão de ficção *(em curadoria do dono)*
- **Opções de nome do NPC (em curadoria do dono):** *Karlheinz Eberle* (*"Meister Karl"*), *Sabine Krauß* ou *Jürgen Binder*.
- **Local sugerido:** pequena oficina especializada em clássicos num **futuro destino compacto de Stuttgart** (ex.: pátio de oficinas inspirado no ambiente de *Motorworld* ou bairro histórico, nunca dentro de Freiburg). **Marca fictícia** para os carros restauráveis no jogo, evitando usar marcas comerciais registradas da Mercedes-Benz ou Porsche sem licença (§ 14 MarkenG).
- **Gancho de atividade:** um colecionador em Freiburg mostra um manual rasgado ou peça sem referência e indica o contato em Stuttgart; o jogador viaja, interpreta o diagrama com o mecânico, escolhe entre preservar a peça original ou encomendar reposição compatível e traz o certificado/miniatura de volta para a coleção.

---

## 4. Riscos de licença, propriedade intelectual e sensibilidade cultural

| Área de risco | Fatos legais / culturais verificados (`04/12/2026`) | O que pode dar errado no jogo | Mitigação obrigatória no design e produção |
|---|---|---|---|
| **1. Música de Fasnet e de Natal** | - **§ 64 UrhG:** direitos autorais de composição e letra expiram **70 anos após a morte do autor** (https://www.gesetze-im-internet.de/urhg/__64.html).<br>- **§ 3 UrhG:** arranjos e adaptações criativas são protegidos como obras independentes, mesmo sobre melodia tradicional (https://www.gesetze-im-internet.de/urhg/__3.html).<br>- **§ 82 e § 85 UrhG:** gravações de intérpretes e produtores de fonogramas têm proteção conexa de até **70 anos após a publicação** (ou 50 anos se não publicadas) (https://www.gesetze-im-internet.de/urhg/__82.html ; https://www.gesetze-im-internet.de/urhg/__85.html).<br>- **GEMA:** gere direitos de >108.000 membros e >35,7 milhões de obras na Alemanha (https://www.gema.de/de). *Guggenmusik* costuma arranjar hits pop modernos (quase sempre protegidos). | - Embutir gravação comercial de *"Stille Nacht"* ou *"O Tannenbaum"* achando que "canção antiga é livre" (a gravação e o arranjo modernos ainda são protegidos).<br>- Usar gravação de rua ou faixa de *Guggenmusik* tocando pop protegido.<br>- Quebrar a política do repositório (D-77, D-78, D-85), que proíbe mídia sem licença de redistribuição explícita. | - Só usar faixas com **dupla checagem de licença** (composição + arranjo + gravação) em **CC0**, **CC BY** ou domínio público comprovado — ou compor/encomendar trilha original livre de royalties.<br>- Registrar autor, origem, URL, licença e SHA-256 num manifesto antes de incluir no app (mesmo rigor de `kit.json` em D-85 e `human.json` em D-77).<br>- Nunca usar áudio captado de YouTube, gravações de desfiles reais ou playlists comerciais. |
| **2. Trajes (*Häs*) e máscaras (*Holzlarven*) de guildas reais** | - **§ 2 Abs. 1 Nr. 4 UrhG:** obras de escultura e arte aplicada (incluindo entalhes de máscaras e desenhos autorais) são protegidas (https://www.gesetze-im-internet.de/urhg/__2.html).<br>- **§ 14 MarkenG** e **§ 2 DesignG:** nomes, brasões e desenhos registrados têm proteção exclusiva contra uso e confusão (https://www.gesetze-im-internet.de/markeng/__14.html ; https://www.gesetze-im-internet.de/geschmmg_2004/__2.html).<br>- A BNZ reúne **34 guildas reais** com figuras e identidades próprias (https://www.breisgauer-narrenzunft.de/unsere-zuenfte/). Na tradição alemânica, o *Häs* é um "traje de honra" regulado pela guilda (https://virtuelles-fastnachtsmuseum.de/themenbereiche/figurentypen-und-spielrollen/). | - Copiar a silhueta, o nome ou o brasão de uma guilda real (ex.: *Freiburger Hexen*, *Bächleputzer*, *Ranzengarde*) sem autorização.<br>- Permitir que o jogador "compre e vista" um *Häs* idêntico ao de uma guilda real — além do risco jurídico, soa desrespeitoso para membros reais.<br>- Reproduzir acidentalmente nomes históricos delicados que ainda constam na lista real de guildas (ex.: *Sioux West*). | - **Regra dura:** criar **máscaras, motivos e agremiações 100% ficcionais** (ex.: oficina fictícia da praça inspirada em elementos da natureza/cidade), explicando nos textos educativos como as guildas reais funcionam sem copiar seus desenhos, brasões ou nomes registrados.<br>- Mesma regra para marcas de carros em Stuttgart: mencionar Mercedes-Benz e Porsche apenas como **fatos históricos/museológicos** nos diálogos; modelos restauráveis e oficinas do jogo usam marcas/nomes ficcionais. |
| **3. Símbolos religiosos e patrimônio vivo** | - A **Freiburger Münster „Unserer Lieben Frau“** é igreja paroquial ativa, catedral da Arquidiocese de Freiburg e monumento cultural nacional, com missas diárias (https://www.freiburgermuenster.info/).<br>- A *Fasnet* nasce ligada à Quaresma (inclui *Hästrägermesse* em St. Martin); o *Weihnachtsmarkt* fecha no *Totensonntag* (feriado silencioso) e tem meditação *Lichtworte* em St. Martin (https://www.breisgauer-narrenzunft.de/friburger-fasnet-2027/ ; https://weihnachtsmarkt.freiburg.de/ ; https://weihnachtsmarkt.freiburg.de/highlights).<br>- População de Freiburg em **30/09/2026**: **25% católicos, 17% evangélicos** (~58% sem filiação às duas igrejas ou outras crenças) (https://www.freiburg.de/pb/207904.html). | - Tratar a catedral ou ritos (missas, sacramentos, símbolos litúrgicos) como adereço de piada ou item colecionável trivial.<br>- Exigir que o jogador participe de ato religioso para concluir missão.<br>- Apagar completamente a origem histórica do calendário (ex.: fingir que *Aschermittwoch* ou *Advent* não têm relação com a história cristã). | - Adotar postura **cultural, histórica e secular respeitosa**: explicar a raiz histórica (ex.: por que a Fasnet varia com a Páscoa; por que o mercado fecha no *Totensonntag*) sem proselitismo nem escárnio.<br>- Usar a catedral como marco arquitetônico e musical (ex.: *Orgelmusik zur Marktzeit* aos sábados) sem gamificar ritos religiosos.<br>- Oferecer missões 100% focadas em artesanato, gastronomia, música, comunidade e idioma. |
| **4. Estereótipos regionais, nacionais e sociais** | - População de Freiburg em **30/09/2026**: **237.724 habitantes** (30/06/2026), sendo **19% estrangeiros** e **14% alemães com histórico migratório** (um terço da população) (https://www.freiburg.de/pb/207904.html).<br>- A *Fasnet* é um festival altamente organizado (não anarquia ou simples bebedeira) (https://virtuelles-fastnachtsmuseum.de/themenbereiche/organisation-der-fastnacht/).<br>- O *Freiburger Weinfest* oferece alternativas **sem álcool** em todas as áreas (https://weinfest.freiburg.de/).<br>- Stuttgart tem **mais de 40 museus** (arte, história, arquitetura UNESCO Weissenhof, viticultura) — não é "só carros" (https://www.stuttgart.de/en/kultur/kulturelle-vielfalt/museen). | - Reduzir a Alemanha a cerveja, *Lederhosen* e caricaturas bávaras.<br>- Retratar a *Fasnet* ou o *Weinfest* como estímulo a consumo de álcool.<br>- Caricaturar o dialeto alemânico (*Alemannisch*) como fala cômica/inferior.<br>- Retratar Freiburg como cidade homogênea ou utopia ecológica sem tensões reais (como a discussão real da *Verpackungssteuer*). | - Refletir a **Freiburg contemporânea plural** no elenco de NPCs (coerente com o repositório atual, que já inclui *Frau Yilmaz* em D-90).<br>- Sempre incluir opções **sem álcool** (*Kinderpunsch*, suco de maçã quente, *alkoholfreier Wein*) em qualquer interação de barraca.<br>- Tratar expressões regionais (*Weckle*, *Schreiner*, *Schmotz*, *Narri – Narro!*) como riqueza linguística ensinada em paralelo ao alemão padrão (*Hochdeutsch*), sem paródia. |

---

## 5. Recomendação fundamentada: Fasnet ou Natal como evento de demonstração do RPG-31?

O requisito **RPG-31** (`docs/rpg-visao-backlog.md`) pede demonstrar **um evento de Natal ou Fasnet** com overlay sazonal na mesma cidade, duas ações úteis, itens de lembrança persistentes com procedência, acesso posterior por reprise/arquivo sem FOMO e ativação/desativação limpa sem corromper mapa ou save.

### 5.1 Matriz comparativa (prós e contras)

| Critério | Mercado de Natal (*Freiburger Weihnachtsmarkt*) | Freiburger Fasnet (*Schwäbisch-Alemannische Fasnet*) |
|---|---|---|
| **Identidade específica de Freiburg** | **Contra:** Mercados de Natal existem em toda a Alemanha; risco de parecer genérico se não ancorar nos fatos locais (1973, precursor do séc. XIX na Münsterplatz, *Kinderbackstube*, *Lange Rote*, *Springerle*, 9 pontos na Altstadt). | **Pró forte:** Diferenciação cultural imediata. Prova de imediato que Freiburg não é Munique nem Colônia (*Holzlarven*, *Häs*, *Narri – Narro!*, *Schmutziger Dunschdig*, *Fasnetsküchli*). |
| **Custo técnico do overlay 3D e desempenho mobile (W21/W23)** | **Pró forte:** Reaproveita quase integralmente as barracas do Münstermarkt, trocando adereços (luzes, pinheiros, neve leve, placas). NPCs usam roupas de inverno simples. Sem desfile móvel complexo. | **Contra:** Exige novos modelos/texturas autorais (máscaras esculpidas, *Häs*, *Narrenbaum*) e sensação de cortejo/movimento; risco de parecer vazio com poucos NPCs no slice ou pesar no celular. |
| **Risco jurídico (música e arte)** | **Pró forte:** Melodias natalinas históricas (séc. XVIII–XIX) são de domínio público (§ 64 UrhG), permitindo arranjo simples CC0/original seguro. Visual de barracas e enfeites não colide com guildas reais. | **Contra:** Alto risco jurídico/cultural duplo: *Guggenmusik* costuma tocar arranjos de pop protegido (GEMA) e *Holzlarven*/*Häs* exigem criação 100% ficcional cuidadosa para não copiar nenhuma das 34 guildas da BNZ (§ 2 UrhG / § 14 MarkenG). |
| **Sensibilidade cultural e religiosa** | **Equilibrado (requer cuidado):** Foco secular em artesanato, panificação, inverno e convivência resolve bem; basta não gamificar ritos religiosos e respeitar a nota cultural do *Totensonntag* e do *Advent*. | **Equilibrado (requer cuidado):** Raiz pré-quaresmal (*Aschermittwoch*), *Hästrägermesse* e figuras de bruxas/diabos exigem explicação histórica clara para não virar clichê nem caricatura de bebedeira. |
| **Integração com as profissões-piloto (RPG-30)** | **Pró forte:** Liga naturalmente as duas profissões da praça já na Demo 1: **Padeiro** (*Plätzchen*, *Weckmänner*, *Lebkuchen*, *Springerle*) + **Marceneiro/Artesão** (enfeites e brinquedos de madeira da Floresta Negra). | **Pró forte:** Liga perfeitamente o **Artesão de máscaras** (entalhe de máscara ficcional e explicação de *Larve*/*Häs*) + **Padeiro** (*Fasnetsküchli* e *Scherben*). |
| **Acessibilidade linguística (A0 a C1)** | **Pró forte:** Vocabulário de alta frequência e utilidade imediata para iniciantes A0/A1 (comida, bebidas quentes, presentes, inverno, preços, pedidos) com profundidade histórica para B1+. | **Misto:** Vocabulário cultural riquíssimo para A2–C1 (dialeto, etimologia de *Schmotz*, guildas, calendário lunar), mas mais específico e menos transferível no dia a dia para um aprendiz A0. |
| **Regra de data e modo reprise sem FOMO** | **Pró técnico / Contra diegético:** Janela anual estável (nov–23/12), mais simples para o 1º protótipo; porém, jogar "Natal em julho" exige moldura explícita de *álbum/memória de estação*. | **Contra técnico / Pró diegético:** Exige fórmula lunissolar da Páscoa (bom teste para o motor depois); em compensação, o **Freiburger Fasnetmuseum** (aberto o ano todo aos sábados) dá justificativa diegética natural para revisitar a tradição fora de fevereiro. |

### 5.2 Recomendação final *(sujeita à curadoria do dono)*

- **[INTERPRETAÇÃO / RECOMENDAÇÃO]** Adotar o **Mercado de Natal (*Freiburger Weihnachtsmarkt*)** como **1º evento de demonstração do RPG-31**, deixando a **Freiburger Fasnet** especificada no calendário como **2º evento sazonal prioritário** (para provar a regra de data móvel e o contraste regional Freiburg vs. Colônia na etapa seguinte).
- **Por que esta ordem é mais segura para o vertical slice:**
  1. Valida toda a arquitetura de **overlay ativável/desativável, rotina sazonal, duas ações úteis, lembrança persistente com procedência e reprise sem FOMO** com risco jurídico mínimo (música natalina tradicional em arranjo CC0/original e zero colisão com desenhos/estatutos das 34 guildas da BNZ).
  2. Reaproveita o layout da praça/feira com impacto mínimo no orçamento mobile (W21/W23).
  3. Atende do iniciante **A0** ao avançado **B1/C1** com vocabulário imediatamente útil e conecta de cara duas profissões-piloto da praça (**Padeiro** + **Marceneiro**).
  4. Evita "Natal alemão genérico" ancorando as duas ações úteis em fatos verificados de Freiburg (**[SUGESTÃO DE FICÇÃO — em curadoria do dono]**):
     - *Ação 1 (Padeiro):* ajudar a preparar uma fornada especial de biscoitos inspirada na *Kinderbackstube* e no histórico *Münster-Springerle* (1980), interpretando ingredientes/quantidades e ganhando uma **receita ilustrada e lata de biscoitos datada** para a estante da casa.
     - *Ação 2 (Marceneiro/Artesão + barraca da praça):* escolher acabamento e inscrição em alemão para um enfeite de madeira artesanal e retirar uma bebida quente (*Glühwein* ou *Kinderpunsch* sem álcool) numa **caneca datada reutilizável (*Jahrestasse*)**, que fica como lembrança persistente com procedência e data na casa.
- **Condição explícita de inversão (curadoria do dono):** se o Caio priorizar **impacto de singularidade regional desde a primeira demo** — aceitando o esforço extra de arte 3D autoral para máscaras/trajes ficcionais, auditoria cuidadosa contra cópia das 34 guildas da BNZ e composição original inspirada em *Guggenmusik* — a **Fasnet** assume o posto de Demo 1 com as ações já esboçadas em `docs/rpg-visao-backlog.md` (conversar com o artesão sobre técnicas e regras de desfile, montar uma máscara ficcional de oficina + preparar *Fasnetsküchli* com o padeiro, com reprise ligada ao *Fasnetmuseum*).

---

## 6. Índice consolidado de fontes consultadas em `04/12/2026`

Todas as URLs abaixo responderam **HTTP 200** e tiveram conteúdo conferido diretamente em `04/12/2026` (exceto quando anotado como bloqueado/indisponível).

### Calendário e cidade de Freiburg
- https://visit.freiburg.de/en/freiburg-fasnet
- https://www.breisgauer-narrenzunft.de/
- https://www.breisgauer-narrenzunft.de/friburger-fasnet-2027/
- https://www.breisgauer-narrenzunft.de/unsere-zuenfte/
- https://www.vsan.de/
- https://virtuelles-fastnachtsmuseum.de/
- https://virtuelles-fastnachtsmuseum.de/themenbereiche/datum-und-termine/
- https://virtuelles-fastnachtsmuseum.de/themenbereiche/fastnacht-und-karneval/
- https://virtuelles-fastnachtsmuseum.de/themenbereiche/figurentypen-und-spielrollen/
- https://virtuelles-fastnachtsmuseum.de/themenbereiche/organisation-der-fastnacht/
- https://virtuelles-fastnachtsmuseum.de/tanz-und-musik/
- https://weihnachtsmarkt.freiburg.de/en
- https://weihnachtsmarkt.freiburg.de/
- https://weihnachtsmarkt.freiburg.de/geschichte
- https://weihnachtsmarkt.freiburg.de/highlights
- https://visit.freiburg.de/muenstermarkt
- https://muenstermarkt.freiburg.de/
- https://muenstermarkt.freiburg.de/service/allgemeine-informationen
- https://muenstermarkt.freiburg.de/service/ueber-uns
- https://muenstermarkt.freiburg.de/marktgenuss/marktprodukte
- https://muenstermarkt.freiburg.de/marktgenuss/marktgeschichten/detail/es-geht-um-die-wurst-lichts-wurststand
- https://visit.freiburg.de/en/muensterplatz-freiburg
- https://visit.freiburg.de/en/stadterlebnis-freiburg
- https://visit.freiburg.de/en/events/top-10-events
- https://weinfest.freiburg.de/
- https://zmf.de/en/
- https://www.mundologia.de/
- https://freiburgermess.freiburg.de/
- https://www.freiburgermuenster.info/
- https://www.freiburg.de/pb/208732.html *(Quartier Vauban)*
- https://www.freiburg.de/pb/207904.html *(Estatística populacional de Freiburg)*

### Contraste cultural e variação linguística
- https://www.muenchen.de/en/events/oktoberfest/visitor-service/oktoberfest-munich-opening-hours *(destino oficial de `oktoberfest.de/en/information/when-is-oktoberfest`)*
- https://koelnerkarneval.de/
- https://www.atlas-alltagssprache.de/runde-2/f03/ *(Fasching / Karneval / Fastnacht / Fasnet)*
- https://www.atlas-alltagssprache.de/r10-f5f/ *(Schreiner / Tischler)*
- https://www.vogtsbauernhof.de/en

### Profissões, institutos e Stuttgart
- https://www.germany.travel/en/experience-enjoy/german-bread-and-baked-goods.html
- https://www.brotinstitut.de/
- https://www.brotinstitut.de/brotkultur
- https://www.baeckerhandwerk.de/
- https://www.unesco.de/orte/immaterielles-kulturerbe/
- https://www.unesco.de/orte/immaterielles-kulturerbe/immaterielles-kulturerbe-in-deutschland/
- https://www.unesco.de/dokumente-und-hintergruende/publikationen/detail/bundesweites-verzeichnis-immaterielles-kulturerbe-2025/
- https://www.freiburg.fraunhofer.de/en/fraunhofer_ise.html
- https://www.ise.fraunhofer.de/en/about-us.html
- https://www.ise.fraunhofer.de/en/about-us/data-and-facts.html
- https://www.ise.fraunhofer.de/en/about-us/mission-statement.html
- https://www.ise.fraunhofer.de/de/ueber-uns/geschichte.html
- https://www.ise.fraunhofer.de/en/publications/studies/photovoltaics-report.html
- https://www.ise.fraunhofer.de/en/business-areas/solar-power-plants-and-integrated-photovoltaics/integrated-photovoltaics/agrivoltaics.html
- https://uni-freiburg.de/phys-en/research/extern/
- https://www.stuttgart.de/en/kultur/kulturelle-vielfalt/museen
- https://www.stuttgart-tourist.de/en/automobile
- https://group.mercedes-benz.com/company/tradition/company-history/1885-1886.html
- https://group.mercedes-benz.com/company/tradition/company-history/1886-1920.html
- https://www.mercedes-benz.com/en/art-and-culture/museum/
- https://motorworld.de/en/region-stuttgart/
- https://www.retro-classics.de/en/
- https://www.kfzgewerbe-oldtimer.de/

### Legislação federal alemã e gestão coletiva
- https://www.gesetze-im-internet.de/b_ausbv_2004/__2.html e `__5.html` *(BäAusbV 2004)*
- https://www.gesetze-im-internet.de/tischlausbv_2006/__2.html e `__4.html` *(TischlAusbV 2006)*
- https://www.gesetze-im-internet.de/holzbhausbv/__3.html e `__4.html` *(HolzbhAusbV)*
- https://www.gesetze-im-internet.de/kfzmechaausbv_2013/__2.html e `__3.html` *(KfzMechaAusbV 2013)*
- https://www.gesetze-im-internet.de/stvzo_2012/__23.html *(§ 23 StVZO)*
- https://www.gesetze-im-internet.de/fzv_2023/__2.html e `__10.html` *(§ 2 Nr. 22 e § 10 FZV)*
- https://www.gesetze-im-internet.de/urhg/__2.html , `__3.html`, `__64.html`, `__82.html`, `__85.html` *(UrhG)*
- https://www.gesetze-im-internet.de/markeng/__14.html *(§ 14 MarkenG)*
- https://www.gesetze-im-internet.de/geschmmg_2004/__2.html *(§ 2 DesignG)*
- https://www.gema.de/de

### URLs tentadas mas indisponíveis/bloqueadas em `04/12/2026` *(registradas por transparência)*
- `https://www.porsche.com/international/aboutporsche/porschemuseum/` (HTTP 403)
- `https://www.tischler-schreiner.de/` (HTTP 403)
- `https://www.schwarzwald-tourismus.info/erleben/kultur-geschichte/tradition-brauchtum/bollenhut` (HTTP 403)
- `https://www.unesco.org/en/memory-world/benz-patent-1886` (conexão encerrada sem resposta)
- `https://www.deutsche-lebensmittelbuch-kommission.de/leitsaetze/leitsaetze-fuer-brot-und-kleingebaeck` (HTTP 404; homepage da DLMBK acessada em HTTP 200, sem PDF direto das *Leitsätze* nesta rota)

---

## 7. Próximos usos no dossiê W24

- **`r7r7t4` (contratos):** usar as regras de recorrência (data fixa, semanal com exceções como 15/08 e *Totensonntag*, e regra móvel lunissolar a partir da Páscoa) e os campos de `fact` (`text`, `confidence`, `sourceUrl`, `checkedAt`) + `lexicon` (`term`, `article`, `plural`, `glossPt`, `cefr`) nos schemas de calendário cultural e pacote de profissão.
- **`r7r7t5` (elenco âncora e duas profissões):** escolher duas profissões da seção 3 (combinação mais alinhada à Demo 1 de Natal: **Padeiro** + **Marceneiro/Artesão**, ou **Padeiro** + **Pesquisador de energia solar** para contraste cotidiano/científico), preservando nomes e quantidades como propostas em curadoria do dono.
- **`r7r7t6` (calendário e evento de demonstração):** construir o calendário cultural e o evento de demonstração seguindo a recomendação da seção 5, respeitando rigorosamente as restrições da seção 2 (nada de Munique/Colônia/Stuttgart em Freiburg) e da seção 4 (licenças de música, zero cópia das 34 guildas da BNZ, respeito religioso e inclusão de opções sem álcool).
