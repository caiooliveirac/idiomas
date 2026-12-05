# #376 · A cidade de amanhã (t7 da #342)

Direção criativa, fatia Freiburg. A oferta nasce no mesmo estado canônico que
o Diário utiliza. O jogador pode chegar pela Cidade, pela porta do Arquivo
ou pelo Diário; a bolsa e a evidência passam pelos adaptadores já existentes.
Nenhum serviço de produção/Artifact foi usado.

## Reprodução

```sh
DIRETOR_RELATORIO=docs/evidencias/issue-376/depois npx vitest run src/lib/rpg/diretor/quinzena.test.ts --reporter=verbose
# outras coberturas focadas de gramática, save, narrador, cultura e portas
npx vitest run src/lib/rpg/diretor src/views/world3d/hud/places.test.ts --reporter=dot

npm run dev -- --host 127.0.0.1 --port 5187 --strictPort
# outro terminal
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-376/captura.py
PYTHONDONTWRITEBYTECODE=1 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-376/captura3d.py
```

- [Antes: tabela](antes-tabela.md) e [diário](antes-diario.md): rodada real com o código integrado t1–t6, antes de alterar pesos/texto. A primeira versão do roteiro sinalizava violações sem interromper; as escolhas eram as mesmas categorias da prova final.
- [Depois: tabela](depois-tabela.md) e [diário](depois-diario.md): cinco saves, 05–18/12/2026. Sementes ponte, janela, papel, sino, luz; A0/ajuda e B1/mistério alternados. A versão final também reexecuta a visita depois de cada comando como a UI, imprime os marcos/rotas executados e relê todos os snapshots.
- [Fios concretos](depois-fios.md): nove ligações de gameplay escolhidas por família, incluindo os dois resultados distintos da etiqueta. O teste limita o catálogo para garantir que cada caso seja exercitado, mas gera slots, executa transição e grafo com as funções de produção; não injeta fatos/recibos nem prêmios.
- [Ausência e reprise](depois-ausencia.md): patrimônio obtido pelo jogo antes do retorno, notícias de uma oferta resolvida por Iris e gancho que amadureceu, aventura aceita preservada, oferta sazonal em reprise.
- [Resultado do navegador](resultado.json): dois saves independentes da semente costura-5 e um save móvel. As únicas inserções de dados são perfil, semente e relógio de teste; a UI real escreve inventário, grafo, memória, log e Almanaque. Bloqueamos URLs externas e simulamos **somente** a reprodução sonora (não a fala, respostas, nem evidência). Sem GPU/FPS na parte 2.5D; parte 3D usa SwiftShader. [Resultado da projeção 3D](resultado3d.json) (exit 0, sem caminhada aferida; `IDIOMAS_TEST_WALK=1` tenta caminhar num aparelho com renderização adequada).

## Caderno de direção: antes → depois (crítica das duas saídas)

| Antes (lendo o diário como jogador) | Ajuste e resultado observado |
|---|---|
| Caderno 25 ofertas e Achados 16 em 140; Joris e vestígios não apareciam; Iris apareceu uma vez. | Jitter por família e depois pelo slot, bônus de variedade, peso de encontro novo/segredo e redução dos coadjuvantes. Depois: Caderno 8, Achados 3, Joris 10, Iris 10, vestígios 9; as 15 famílias aparecem no conjunto. |
| Três colisões de tom consecutivo sem continuação (Caderno→Barquinho em ponte/sino, Abrigo→Achados em papel). | Cooldown de tom também descansa um dia, exceto promessa da própria origem. A prova agora falha se houver colisão; nenhuma nas cinco quinzenas. |
| Em ponte dia 15, Frau Maurer guardou **luva**; dia 16, a “continuação” tratava de um **caderno**, como se fosse o mesmo achado. | O gancho congela objeto, pessoa, incidente e lugar; espera dois dias. A prova verifica esses campos nos recibos. Recado novo para o mesmo objeto, não outro objeto com texto de retorno. Se a segunda conferência falhar, a cautela rende confiança/acesso narrativo ao balcão, não moeda nem mais uma repetição. |
| Em papel dias 13–15, Sommer reapareceu com “a resposta” do Caderno três vezes. A brincadeira virava aula de gestos. | Caderno passa a ter só uma abertura por pessoa e uma resposta por promessa. Engano no segundo capítulo vira o sinal de quem não sabe a regra e libera a dupla publicação no mural, não obrigação de refazer. Prova focada executa a nova rota; arquivos continuam retomáveis. |
| Achados/Caderno sem padrões recuperados; Iris podia puxar “rito de ofício”, pouco relacionado ao álbum. | Ambos recuperam padrões do índice; seleção de padrões da desenhista, Walz e vestígios limitada a mecanismos efetivamente encenados. 25→34 padrões distintos; 17→20 fatos distintos; nenhum novo snapshot sem padrão. |
| A mostra soava como explicação de aula (“A mostra universitária fictícia precisa de uma etiqueta…”). | Uma criança pergunta “Ist das echt?”; o verso diz Muster. Jogador decide como pôr a peça à disposição. Joris usa a etiqueta depois, até o engano vira humor; Iris ensina o caminho de duas legendas. |
| Joris e Iris faziam encontros pelo Diário, mas sem endereço compartilhado na Cidade, e o visitante podia parecer ainda estar ali depois de partir. | Uma só identidade e rotina; sinal direto no morador, distinção de local combinado, partida lembrada em Pessoas; porta do Arquivo aponta para o mesmo ID da oferta. |
| Dezembro tinha apenas contexto do calendário e regata sem data; quem não aceitava uma oferta sazonal não tinha reprise dinâmica. | Mesa dos enfeites sem nome, fatos do Weihnachtsmarkt, sem compra obrigatória, três formas com memória de balcão. Uma por temporada; arquivamento automático como reprise, sem prêmio perdido por ausência. |
| Uma opção de decisão longa na mostra cortava a frase no HUD desktop e podia cortar ainda mais no móvel; o Advento repetia a mesma expressão de prêmio cultural. | Botões de ação quebram linha; teste de navegador verifica largura útil dos textos. As duas descobertas culturais aparecem como uma contagem de Almanaque. |
| Uma oferta resolvida depois de 30 dias só emitia recibo no dia de retorno, atrasando artificialmente o próximo gancho. | Recibo civil no vencimento; notícia de mudança antes da rotina. O retorno pode encontrar o capítulo maduro sem simular as demais datas. |

## Caminho jogável — navegador

1. Menu do jogo → **Cidade** → Dr. Lenz “tem uma pista que ainda não encaixa” → cartão focado.
2. Mesma aventura em dois saves: aceitar → ler fonte/ficha → escrever etiqueta em B1 (ganha €3), ou ouvir curadora/consultar cronologia → montar mesa em A0 (ganha catálogo). Sem alteração do fato recuperado sobre as primeiras aulas da universidade.
3. Abertura em 09/12: Joris usa a lembrança da etiqueta que escrevemos em 07/12. A memória autoral aparece em Pessoas. O Almanaque tem classe, fato, aventura, fonte e data, e a ficha de origem expõe os mecanismos realmente recuperados.
4. Advento no dia 23/12, voltar 30 dias depois em viewport 390×844; notícias na Cidade e a mesma oferta em reprise. Nada expira em uma aventura aceita.
5. Porta do arquivo: a marca existente de estudo abre a oferta quando há um encontro no arquivo, e o atalho normal permanece quando não há. Clique real pelo mapa 2.5D, projeção conferida no mapa 3D por software. A caminhada 3D completa não foi concluída nos ensaios lentos do contêiner; o teste puro confere a rota da porta e o evento. Oficina, antiquário e Weinstube continuam condicionados ao kit HD; não são dependência da porta do arquivo.

Veja também [demonstração compacta da missão #342](../issue-342/t7-demonstracao.md).

## Limites

- Elenco e cenas são ficção; fontes históricas/culturais são as fichas t3/t5 recuperadas
  em contexto. Janela da feira de Natal é a aproximação anual documentada no calendário
  existente (20/11–23/12, não confirmação de datas oficiais de cada ano). Reprise conserva a
  situação já ofertada; não cria uma simulação retroativa para quem nunca a viu.
- No site local as cenas são “versão de bolso”. O texto “contada pelo narrador” lê
  o campo da t6; gate, quotas, cache, resposta simulada e preservação de fatos testados
  no harness da t6. Não afirmamos que uma IA externa foi chamada.
- As pessoas aparecem na Cidade e encontram-se pela porta; não foram inventados corpos,
  navmesh nem novo inventário de #317/#318. Locais combinados fora da rotina são rotulados.
- Nada de XP extra, custos pela ausência, notificação, nova meta de streak ou recompensa
  direta em componente. Não há garantia de transação distribuída em dois saves offline
  conflitantes; preservamos o contrato de recibos LWW anterior.
- Revisão nativa, áudio real, diversão/retorno voluntário e desempenho em aparelho físico
  continuam pendentes, bem como t8. Sem publicação, deploy, push, PR ou merge.

## Verificação final

Com o servidor de desenvolvimento e Chromium fechados (limite de workers para
respeitar o servidor compartilhado):

```sh
VITEST_MAX_WORKERS=1 npm run check && npm run build
```

**Exit 0.** TypeScript e oxlint passaram; 140 arquivos de teste, **1.702 testes
aprovados, 3 pulados preexistentes, zero falhas** (165,14 s no Vitest).
Vite singlefile, vendor, service worker e Artifact local compilados.
`dist/artifact.html`: **9.667.715 bytes**, abaixo do limite de 16 MB. Nada publicado.
