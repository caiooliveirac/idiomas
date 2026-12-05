# Criar uma região do Mundo (beta)

A França é a segunda região do [W22](specs/W22-mundo-conectado.md). Sua planta descreve o Quartier Saint-Claire e a Route des Champs, ligados à Altstadt pelo arco de fronteira. Site sem pacote opcional, site com pacote e Artifact usam a mesma planta, os mesmos acessos e as mesmas falas.

## 1. Desenhar a planta e as ligações

- Adicione uma planta ao catálogo em `src/lib/world/regionCatalog.ts`, com código exato de `LANGS` e ID estável. Use `src/lib/world/regions/fr-saint-claire.ts` como referência. Medidas em metros, origem no centro, norte em −z, máximo de 80 × 80 m. Use `home` como chegada pela Campanha e pelo mapa.
- Descreva terreno, caminhos, lotes, objetos, paleta e colisão. Use receitas existentes com variantes de acabamento nos dados. Na França, `lot/masonry` recebe cores para a pedra, a ardósia, a serralheria, a vitrine e o toldo. `terrain.paint` colore a praça, os talhões e o riacho. Os parapeitos e as margens são obstáculos declarados. A grade de alturas mantém a estrada contínua sobre a ponte. Se a câmera padrão cortar placas ou telhados, declare o enquadramento em `view` e teste nas duas larguras.
- Para uma estrada, declare a saída de cada região e a chegada correspondente na outra. A saída francesa `route-des-champs` aponta para a chegada `estrada` da Altstadt. A saída alemã aponta para `allemagne` na França. Coloque as chegadas na estrada e fora dos gatilhos, com folga para o avatar. Verifique a passagem a pé nos dois sentidos.
- Em `src/lib/world/atlas.ts`, declare o nó, a posição normalizada, o nome local e a descrição em português. Uma região em desenvolvimento usa `planned`. Passe para `available` quando entrar no catálogo. O mapa deriva as arestas a pé das saídas das plantas. Registre ligações planejadas e ligações exclusivas do atlas em `atlasLinks`. Remova a aresta planejada dessa lista quando a caminhada correspondente entrar.

## 2. Escrever falas e ligar atividades

- Escreva as placas e falas ambientais no idioma da região. Em Saint-Claire, Lucie fala sobre as baguetes da padaria e Camille oferece uma mesa no terraço. Use português para a interface, as descrições e os rótulos das saídas na Campanha.
- Use IDs de `stations()` em `src/lib/game/city.ts` e declare a porta ou ponto de acesso. As Archives levam a Cards pela placa de estudo dentro da sala de consulta (#381); o Quiosque da Place du Marché leva a Falar e escrever. Coloque o ponto na parte caminhável junto à entrada, com espaço para o avatar e a câmera.
- Para oferecer um desafio existente, vincule um morador ao papel de `city.ts` ou a um ID de missão registrado. Escreva o cumprimento na planta. A Campanha fornece os dados do caderno atual quando a língua da região coincide. Em visita, a cena usa as placas e falas públicas. O visitante pode ler a fala e voltar ao caderno pela estrada ou pelo botão.
- A seleção da vista é local ao caderno em `l-<lang>/game/world-view`. Deixe o estudo, XP e eventos a cargo das atividades existentes. Nenhuma planta importa dados privados do caderno.

## 3. Catalogar arte e gerar o manifesto

Registre as receitas Leve utilizáveis offline e as dependências no catálogo de ativos. Declare em `assets.hd` os IDs dos arquivos opcionais que o cliente pode ler. O Saint-Claire usa o kit existente para o Viajante e os moradores, receitas locais para a arquitetura e um pacote opcional com pigmento e normal de *White Plaster Rough 01*. Os créditos da arte e do software estão em [CREDITS.md](../public/world/CREDITS.md).

Para cada ativo de arte, aceite CC0 ou CC BY com autoria, página de origem, fonte exata, licença, modificações e SHA-256. Guarde também direitos e hashes dos decodificadores. Antes de incluir um novo arquivo, confirme a licença na fonte original. Arte própria recebe crédito do projeto, licença CC0 e referência à receita. Os hashes de arquivos do kit já estão em `src/lib/world/kit.json`.

Adicione os dados do pacote à lista de catálogos de `scripts/world/build_region.mjs`. Reaproveite as conversões de pigmento ETC1S e normal UASTC. O script também aceita uma receita Blender para gerar um GLB e compactar a malha com Meshopt. Use Node do projeto, ImageMagick e [KTX-Software](https://github.com/KhronosGroup/KTX-Software/releases/tag/v4.4.2). Modelos Blender exigem o exportador glTF, NumPy e `gltfpack`. As variáveis `TOKTX`, `IM_CONVERT`, `BLENDER` e `GLTFPACK` permitem apontar para os executáveis.

```sh
export IDIOMAS_WORLD_DIR=/tmp/idiomas-regioes
node scripts/world/build_region.mjs fr
node scripts/world/build_region.mjs de
PORT=3165 node server/static.mjs
```

O pacote francês sai em `IDIOMAS_WORLD_DIR/regions/fr/fr-saint-claire/`. O manifesto é gravado após verificar todos os hashes, e os arquivos com hash no nome recebem cache imutável. Versione apenas a planta, as receitas, os créditos e uma cópia JSON do manifesto para conferência. Mantenha os binários em `IDIOMAS_WORLD_DIR`. O Artifact referencia o kit de `scripts/artifact.mjs` e monta a mesma região só com as receitas e o kit.

## 4. Validar, capturar e medir

```sh
npm test -- src/lib/world/region.test.ts src/lib/world/atlas.test.ts src/views/worldConnected scripts/world/build_region.test.mjs
npm run dev -- --host 127.0.0.1 --port 5165
```

Use o teste da França como modelo. Valide referências, orçamento, posição de portas e moradores, chegada, caminhos e grafo do atlas. Compare uma sessão de estudo com uma visita, inclua o retorno pela estrada e pelo botão do caderno e confira as chaves lidas e gravadas no navegador. Abra uma estação do idioma ativo pela cena para verificar o percurso até a atividade real.

O roteiro de reprodução `scripts/world/shot_165.mjs` usa Chromium do Playwright, Vite na porta 5165 e os ativos opcionais do servidor local na 3165. Capture a praça, a estrada, o atlas e o seletor da Campanha em desktop de 1280 px e celular emulado de 390 px. Use JPEGs pequenos e guarde os resultados ao lado do manifesto e das medidas. Prefira manter o mesmo enquadramento antes e depois de um ajuste.

Meça em cache frio. Conte os bytes do manifesto, texturas, modelos, terrenos, ambiente e dependências, sem duplicar URLs. Registre o peso instalado do pacote e os bytes efetivamente baixados no Leve e no Alto. No Artifact, registre o tamanho real do HTML e os bytes do kit referenciados. Para FPS, registre viewport, DPR, renderer, modo, tempo de amostragem, média, p50/p95 e chamadas e triângulos por quadro, incluindo passes de sombra e pós. O [roteiro da França](evidencias/issue-122/franca/) usa SwiftShader por software. Confirme a meta de 30 fps do modo Leve em Android médio físico com pelo menos 60 s da praça até a fronteira.

No final, rode `npm run check && npm run build`. Abra `dist/artifact.html` com a rede bloqueada e faça a ida e volta até a outra região. Confira que o HTML fica abaixo de 16.000.000 bytes e que a Campanha permite trocar para 3D atual ou Cidade 2.5D. Registre as evidências e os itens ainda abertos no checklist do W22.

## 5. Acrescentar um interior de estabelecimento (#317)

Use `src/lib/world/regions/interiors/apotheke.ts` como exemplo. Cadastre a fábrica e o ID do lote em `regions/interiors/index.ts`; não copie a coordenada da fachada. A planta interna aponta seu único `exit.kind: 'door'` para o pai, com `pair` (ID da porta externa), `toSpawn` (ID exclusivo da chegada criada no pai) e `arrivalYaw: lot.bounds.yaw`. A frente do lote é +z local. Reserve 1,25 m de calçada após `lot.door` (ou a entrada derivada). A planta interna declara `interior` (paleta, móveis com `bounds`, `doorX`), o alvo de saída em `z = depth/2 - 0,9` e uma chegada `home` livre de gatilhos. A sala não precisa de nó nem manifesto opcional no atlas; a receita e os personagens do kit já ficam disponíveis offline.

No catálogo de lugares, acrescente metadados locais/PT e número fictício do estabelecimento (se novo), com o ID de `LUGARES` quando houver equivalente. O interior herda o endereço. Em `activities/registry.ts`, registre o painel lazy pelo ID da sala e ID do alvo (morador ou `prop.access`). Não gravar XP/estudo no painel ambiental. Reexecute os testes de catálogo, portas, local e streaming da #327 e verifique o fluxo real da porta em desktop e toque. Confira reload no interior, saída na mesma calçada e visita/retorno. Os checkpoints são por caderno do navegador em `l-<lang>/game/world-location`, conforme D-95.


## 6. Linha de viagem entre regiões (#381)

A Haltestelle de Freiburg e a Gare de Saint-Claire são paradas ficcionais, condensadas nas plantas existentes. O manifesto puro de `src/lib/world/travel/rail.ts` registra dois sentidos, cada plataforma com ID de lugar, região, alvo de embarque, spawn seguro, orientação, nome local e glosa. `validateRailRoutes` exige que ambas as pontas existam; os validadores das plantas e lugares conferem caminho e folga contra colisão. O atlas desenha a linha separadamente do grafo de estradas: «Ir à plataforma» caminha, não transporta.

Não fazer do embarque um gatilho de estrada. O motor confirma proximidade ao painel e grava `rail.trip` no checkpoint local D-95 do caderno ativo; `boarding.ts` confirma a aresta opcional do mesmo Run pela ponte de palco. A fase `aboard` abre o interlúdio vetorial, pré-carrega bytes do destino, mantém o ponto da plataforma e guarda a interação/anúncio. Ao desembarcar, `arriving` usa fade/loading do streaming. Só após montagem confirmada grava simultaneamente o novo checkpoint e `rail.seen`. Se carregar falhar, a origem fica acessível para repetir/cancelar. A próxima visita pode ser feita sem a cena completa. Save antigo sem `rail` segue válido.

O idioma de estudo continua ativo. O palco usa o idioma/nível da fala para registrar evidência explícita, nunca concede XP pela viagem livre. `notebookClock.ts` impede que a visita/carregamento conte minutos no caderno errado. A interpretação de um local ou item da quest não altera FSRS, perfis nem cards. A cena francesa usa o mesmo Run/inventário/vínculo da alemã, com saídas das três salas pela porta real. [D-96](../DECISIONS.md) · [evidências #381](evidencias/issue-381/).

### Travessia narrativa por lugar (#427)

Na encomenda das mirabelas, `Run.no` indica o próximo ato de custódia, não a posição do avatar. A banca em Freiburg, Odile e o armário do café em Saint-Claire são alvos da ponte; ir pela estrada, pelo Mapa-múndi ou por embarque livre não muda o Run. Use o motivo curto do atlas e o HUD para orientar o jogador, sem bloquear exploração. A recuperação da entrega está no próprio documento global de quest e os favores/evidências permanecem no idioma da pessoa/fala. O arco ferroviário do relógio mantém sua própria intenção de embarque. [D-104](../DECISIONS.md) · [contrato](../src/lib/world/story/README.md).
