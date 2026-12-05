# Evidências #364 — mistérios históricos e Almanaque

Playtest do aplicativo real, com Chromium headless em Vite local. **Não foram inseridos snapshots de aventura, fatos, itens ou resultados no localStorage.** O harness pré-configura somente o idioma/nível, semente do save e relógio; navega por Campanha → Jogar → Aventura, aceita a oferta do seletor completo, percorre os desafios e decisões, inspeciona o save/ledger/registro W01, abre o Aprendi e verifica fontes.

## Três sementes da mesma família, seis conclusões no UI

05/12/2026 às 10h, UTC. Rota 1: arquivo e legenda pública, B1; rota 2: depoimento e referência no lugar, A0 com ajuda, álbum privado. Saves separados para cada rota. Em todos, o Almanaque ganhou uma ficha com o ID realmente recuperado; duas evidências de desafio foram gravadas em alemão. Via ledger, rota 1 recebeu 2 €, rota 2 recebeu uma folha de vistas. Reabrir depois da conclusão não alterou o prêmio.

| Semente do save | Fato recuperado | Rota 1 (arquivo) | Rota 2 (voz) | Fonte no Diário | Almanaque |
|---|---|---|---|---|---|
| historia-16 | fato-fr-martinstor-reforma | [B1](martinstor-reforma-rota-1-leitura.png) | [A0](martinstor-reforma-rota-2-leitura.png) | [origem](martinstor-reforma-rota-1-origem.png) | [ficha](martinstor-reforma-rota-2-almanaque.png) |
| historia-19 | fato-fr-schlossberg-bismarck | [B1](schlossberg-bismarck-rota-1-leitura.png) | [A0](schlossberg-bismarck-rota-2-leitura.png) | [origem](schlossberg-bismarck-rota-1-origem.png) | [ficha](schlossberg-bismarck-rota-2-almanaque.png) |
| historia-23 | fato-fr-baechle-beira-rua | [B1](baechle-beira-rua-rota-1-leitura.png) | [A0](baechle-beira-rua-rota-2-leitura.png) | [origem](baechle-beira-rua-rota-1-origem.png) | [ficha](baechle-beira-rua-rota-2-almanaque.png) |

![Origem legível, com padrão e fonte cultural](martinstor-reforma-rota-1-origem.png)

## Outras situações verificadas

- **Erro e retificação:** [rascunho contestado](etiqueta-contestada.png), [comentário novo de Rosa](retificacao-leitura.png), [conclusão na segunda visita](etiqueta-retificada.png). Sem descoberta ou prêmio quando a hipótese está errada; o retorno usa mesmo fato e objeto.
- **Mostra universitária:** [etiqueta digitada B1](mostra-legenda-b1.png), [A0 com modelo após erro](mostra-legenda-a0.png). Save fresco em 07/12/2026, seed historia-18; evento `write` respectivamente independente e assistido.
- **Lenda do Schwabentor:** 09/12/2026 às 20h30, seed historia-1. [Relato oral explicitamente rotulado](lenda-mobile-leitura.png), [Almanaque a 390 px](almanaque-lenda-mobile.png), [glosa e fonte da lenda](almanaque-lenda-fonte.png). Duas fichas, classes diferentes, fonte de cada uma, nenhuma rolagem horizontal.
- **Dois capítulos de Elsbeth:** 05/12 e 12/12, seed historia-3. [Segunda página com continuidade e atalho pelo Almanaque](capitulo-dois.png), [ficha única](capitulo-almanaque-unico.png). Sete dias civis passaram (um novo dia jogado), mesma vida fictícia e mesma referência histórica; fechar a segunda página e recarregar preservou a descoberta e inventário.

![Escrita guiada em alemão B1](mostra-legenda-b1.png)

![Fonte de uma lenda, explicitamente não comprovada](almanaque-lenda-fonte.png)

Resultados lidos do save e contagem dos eventos: [resultado.json](resultado.json) (11 jogadas/cenários; os cenários de retificação e capítulo incluem duas visitas). Sem erros JS. Modo 2.5D, viewport 1160×925 e 390×844, sem GPU, sem medição de FPS. Em uma primeira execução sem mock, a fala do sistema falhou no container e o jogo prosseguiu pela transcrição/glosa. Capturas finais com a saída da síntese simulada; teste do idioma de-DE, não avaliação acústica.

## Repetição local

Na branch de t5 (se t4/t7 alterarem o conjunto de famílias, as seeds do seletor completo podem escolher outras ofertas; os testes unitários de cada autor são isolados desse ranking):

```sh
npm run dev -- --host 127.0.0.1 --port 5184 --strictPort
# outro terminal
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-364/captura.py
npx vitest run src/lib/rpg/diretor --reporter=verbose
```

Ver também [spec W24](../../specs/W24-misterios-e-almanaque.md): os testes enumeram slots, sementes, corte temporal e classes de fala, testam duas rotas de sucesso por cada uma das quatro famílias em três sementes, bancada opcional, correções e capítulo, conhecimento cruzado, deduplicação e replay do save real.

## Verificação final

A primeira rodada completa teve somente o timeout preexistente do caso monolítico de `stories.test.ts` (o mesmo registrado na t2). Repetiu isoladamente (8,465 s para o lote, timeout padrão de 5 s). Separei as mesmas asserções por história/faixa, sem mudar timeout nem grafo estático; execução isolada: 71/71 casos verdes.

Após o ajuste, com o dev server fechado:

```sh
VITEST_MAX_WORKERS=1 npm run check && npm run build
```

**Exit 0.** TypeScript, oxlint, 137 arquivos de teste, 1.636 testes passaram e 3 pulados (preexistentes), zero falhas. Vitest: 168,65 s nesta execução serial. Build Vite singlefile, vendor, service worker e Artifact local concluído. `dist/artifact.html`: 9.503.786 bytes (9281 KiB, abaixo de 16 MB). Sem publicação.
