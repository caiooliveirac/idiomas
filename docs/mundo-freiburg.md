# Freiburg · Münsterplatz — uma praça em escala de jogo (#328)

O **Mundo (beta)**, região `de-altstadt`, representa uma Münsterplatz estilizada de Freiburg im Breisgau (Baden-Württemberg). Não é um levantamento cartográfico nem uma réplica 1:1 da cidade. O W21 («3D atual») continua sendo a Altstadt am Markt original.

## O que existe em Freiburg

- O **Freiburger Münster** é o marco central: eixo oeste–leste, portal a oeste, arenito vermelho, contrafortes, janelas ogivais, torre única com campanário octogonal e flecha vazada. A igreja e a sua altura real foram fortemente comprimidas; vitral, cursos de pedra e rendilhado são interpretações de baixa resolução.
- Ao sul, o **Historisches Kaufhaus** é reconhecível pela fachada vermelho-escura, arcadas recuadas, figuras estilizadas e duas torrinhas policromas. O jogo põe uma exposição ali (a história do relógio do RPG cita o Kaufhaus); não reproduz o seu acervo real.
- O **Münstermarkt** circunda a nave. Nove Marktstände representam produtores, flores, queijo, pão, Lange Rote, ervas, frutas e cerâmica; o Fischbrunnen estilizado fica a noroeste. A feira real é muito maior. A banca e a vizinhança da Frau Yilmaz vêm do RPG, não de pessoas/lojas reais.
- A canaleta **Bächle** e os mosaicos de seixos do Reno (*Rheinkiesel*) lembram as ruas da Altstadt. Neste recorte há um trecho raso atravessável de 16,2 m, com bordas de até 6 cm e brilhos de água pintados; não é hidráulica simulada. O **Schlossberg** é apenas relevo arborizado de fundo a leste, fora do mapa navegável.

## O que foi deslocado ou inventado

- A planta manual tem **76 × 62 m**, exatamente a área anterior do beta. Mantém os lados principais da praça, não coordenadas geográficas. A biblioteca recebe uma empena escalonada inspirada no Kornhaus; o Stadtarchiv, a padaria e uma Apotheke de bairro ocupam a fileira norte. A Apotheke está mais perto da praça no jogo do que na Freiburg real.
- **Weinstube am Bächle** é o restaurante fictício de `LUGARES` (Stammtisch), inspirado nas casas de vinho de Baden. O cardápio e as vitrines são do jogo. Funkhaus, Turnhalle, Gründerzentrum, Klinikum, palco e arena são estações/atividades fictícias, não edifícios históricos da Münsterplatz.
- A **Haltestelle Bertoldsbrunnen** (Straßenbahn, símbolo H) representa a parada real a aproximadamente 250 m da praça, deslocada para a passagem oeste por jogabilidade. Freiburg não tem U-Bahn. A estrada para a França também é uma ligação esquemática do RPG.
- O mercado visível é o estado diurno de jogo: horários, corpos por rotina, interiores, comércio e viagem pela Haltestelle são ligações das demais partes da missão #317. Esta parte não grava no caderno estrangeiro nem distribui XP.

## Contrato para lugares e rotinas (#317)

`de-altstadt` preserva `home`, saída/chegada `estrada` (chegada em −20,5; 2,8), os oito IDs de lote e as seis estações (`arquivo`, `biblioteca`, `radio`, `ginasio`, `praca`, `arena`). Os lotes `muenster`, `kaufhaus`, `gasthaus`, `apotheke`, `baeckerei` têm `sign` e `door` próprios; cada `markt-*` e `haltestelle` tem `access`. Use `markt-yilmaz` (lado sul), `markt-meier`, `baechle` e `haltestelle` como IDs fixos, sem deduzir coordenadas da arte. Toda posição está na [planta serializável](../src/lib/world/regions/de-altstadt.ts). As portas são pontos livres diante da fachada, não buracos na colisão; entrar/sair depende da camada de lugares da t1/t3. A padaria e o Kaufhaus também têm recepcionistas com falas ambientais simples. A semente de variação vem do ID, não da ordem na lista.

## Referências e créditos

Segui a [pesquisa #169](https://github.com/caiooliveirac/idiomas/blob/mission/168/docs/research/freiburg-viva/01-cidade-osm-desempenho.md) da missão #168 (revisão local `677fd7c`, 04/12/2026). Referências visuais e culturais registradas naquele relatório: [Münster](https://visit.freiburg.de/en/discover/sightseeing/freiburger-muenster), [Kaufhaus](https://visit.freiburg.de/en/historisches-kaufhaus-historical-merchants-hall), [Münsterplatz](https://visit.freiburg.de/en/muensterplatz-freiburg), [Kornhaus](https://de.wikipedia.org/wiki/Kornhaus_%28Freiburg_im_Breisgau%29), [Fischbrunnen](https://de.wikipedia.org/wiki/Fischbrunnen_%28Freiburg_im_Breisgau%29), [Münstermarkt](https://muenstermarkt.freiburg.de/service/allgemeine-informationen), [Bächle](https://visit.freiburg.de/en/freiburger-baechle), [Alte Wache](https://visit.freiburg.de/en/alte-wache-house-of-baden-wines), [Schlossberg](https://visit.freiburg.de/en/schlossberg). A planta segue a recomendação de construção manual independente: nenhum polígono, dado OSM/ODbL, foto, textura de referência ou modelo externo foi importado.

As peças, placas Canvas e pigmentos são arte original procedural do Projeto Idiomas (CC0 1.0); reutilizam os personagens Quaternius CC0 e o pacote opcional W22 já existentes. Licenças, origens e hashes dos arquivos reutilizados em [CREDITS](../public/world/CREDITS.md) e [kit.json](../src/lib/world/kit.json). **Nenhum binário de runtime novo** (`artifactAddedBytes: 0`). Capturas, roteiro Chromium e medidas [da t2](evidencias/issue-317/t2/).
