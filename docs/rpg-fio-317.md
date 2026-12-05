# O relógio que ninguém buscou — *Une minute encore* (#317)

## O que a aventura é hoje

Uma aventura bilíngue completa, jogável de ponta a ponta em 3D no **Mundo (beta)** e sincronizada no mesmo save D-91 com o **Diário**:

1. **Chegada e busca em Freiburg:** na Haltestelle, o jogador ouve o anúncio de chegada e encontra o canhoto nº 47 de 1987. Reconhece a fachada da **Uhrenwerkstatt Sommer**, entra na oficina e recebe de **Frau Sommer** o relógio de bolso de Élise (`« Une minute encore »`), mantido funcionando há décadas. No **Antiquariat Brandt**, a porta lateral do **Leseraum** só abre quando o Münstermarkt ou o Weihnachtsmarkt estão efetivamente abertos (`worldNow`); fora do horário, o escaninho externo e Brandt mantêm o caminho livre.
2. **Travessia de trem e escolha em Saint-Claire:** com o vale de Sommer, o jogador embarca na plataforma 2 para o **Quartier Saint-Claire** num vagão interativo onde a língua muda com o lugar. Em francês, fala com **Nadia** nas Archives, pode folhear voluntariamente o álbum na **Bibliothèque** de **Inès** (verso da foto de 1987: as duas amigas deixaram o trem partir de propósito) e chega à **Boulangerie** de **Lucie**, neta de Élise. Após ler a carta, decide livremente se o relógio fica com a família ou volta emprestado à vitrine de Sommer — a carta privada retorna à oficina em qualquer escolha.
3. **Retorno, vida e ganchos:** de volta a Freiburg, a entrega altera a vitrine exterior (relógio funcionando ou retrato estilizado de Hanna) e a segunda cadeira na oficina. Quatro detalhes vivos ficam gravados no save (`rpg/bonds`/`rpg/inv`): o caderno de bancada de Hanna (1987) sobre a mesa da oficina; o bilhete secreto do **Weihnachtsmarkt** na fachada de Brandt (visível só na janela aberta do evento); o comentário da vizinhança (`Bäckerei · Verkauf` e `Herr Brandt`) reagindo à vitrine escolhida; a segunda cena de café na oficina e o **postal de Saint-Claire** que chega após dois dias *jogados* e pode ser relido na Bolsa. Ao fim, o painel de partidas anuncia a linha 03 (`Plaza Mayor`, `planned` no Mapa-múndi) e o Historisches Kaufhaus promete sua sala fechada de malas de viagem.

## Estilização declarada (fato × ficção)

- **Freiburg real (estilizada em planta compacta de 76 × 62 m, não réplica 1:1):** Freiburger Münster (arenito, torre única e flecha vazada), Historisches Kaufhaus, Münstermarkt, Fischbrunnen, Bächle raso, relevo do Schlossberg ao fundo, parada Bertoldsbrunnen (deslocada ~250 m por jogabilidade) e calendário real das feiras em [calendar.ts](../src/lib/rpg/calendar.ts).
- **Ficção / condensação de jogo:** Uhrenwerkstatt Sommer, Antiquariat Brandt, anexo Leseraum, Weinstube am Bächle, Bäckerei Schmidt, Apotheke de bairro, elenco, documentos de 1987, a linha regional de trem e todo o **Quartier Saint-Claire** (bairro francês fictício). Não constituem guia turístico nem horário ferroviário real.

## Fontes, licenças e alinhamento com #318

- **Assets e licenças:** zero binários ou assets externos novos (`artifactAddedBytes: 0`). Fachadas, interiores, adereços narrativos (`hannas-lupe`, `advent-zettel`, vitrine, gare) e vagão SVG são arte procedural/vetorial original do Projeto Idiomas (CC0 1.0), reutilizando os personagens Quaternius CC0 e o kit auditado em [CREDITS.md](../public/world/CREDITS.md) e [kit.json](../src/lib/world/kit.json).
- **Sincronia com a missão irmã #318 (`fa3b328`):** conferida contra `LANTERNA_PACK`, `OBJETOS_FREIBURG` e `inventario/fichas.ts`; sem colisões de IDs de itens, vínculos ou memórias. Ajustamos `origem` em `ESQUECIDO_ITEMS` para os NPCs (`herr-brandt`, `frau-sommer`, `ines`, `lucie`) — corrigindo `re-carte-postale`, que antes usava `werkstatt` e seria classificado como `de` em vez de `fr` por `fichaDe()` — e acrescentamos `usos: ['casa']` a `re-photo-quai` e `re-carte-postale`. Hanna Sommer (mãe, 1987, #317) e Emil Berger (mestre, 1998, #318) convivem sem choque na história da oficina.

## Revisão independente (#419)

A revisão jogada cobriu as duas escolhas, presença/ausência dos moradores, feira fora do calendário e fechamento já dentro, visita de trem sem pista, álbum opcional, recargas de interior/vagão/bairro e intercâmbio entre o Diário e o palco. [Laudo, logs e capturas próprias](evidencias/issue-419/README.md). Corrigimos ajuda perdida ao remontar a fala, decisão de custódia parcialmente gravada, saída física do álbum, café sem Sommer e a contradição da fala B1 da gaveta. A localização e o grafo continuam os mesmos; não há outro save de história nem novos assets.

## Pendências reais

- **Hardware e voz:** FPS, transição e memória foram medidos em Chromium/SwiftShader por software (sem GPU física/Android médio para certificar ≥ 30 FPS) e sem TTS nativo ativo no ambiente headless; faltam playtest humano com voz e gravações dedicadas.
- **Lotes ainda externos:** Historisches Kaufhaus, Bäckerei Schmidt e Münster seguem sem interior jogável (apenas fachada/recepção).
- **Integração na `main`:** a numeração `D-95..D-97` em `DECISIONS.md` deverá ser renumerada ao integrar com a `main` (onde W25 já ocupou `D-95..D-102`).

## Próximas portas sugeridas

1. **Linha 03 · Plaza Mayor (Espanha):** já visível como *Em breve* no painel de partidas e no Mapa-múndi — uma encomenda ou correspondência em espanhol cruzando Saint-Claire até a praça de arcadas.
2. **Historisches Kaufhaus · mostra de malas antigas (Freiburg):** abrir a sala hoje fechada no andar de cima como vitrine de objetos trazidos de diferentes cidades e idiomas.
3. **Outras fotos com verso em Saint-Claire:** pequenas histórias voluntárias no arquivo de Nadia e na caixinha de troca de livros da praça, sem obrigatoriedade de missão principal.
