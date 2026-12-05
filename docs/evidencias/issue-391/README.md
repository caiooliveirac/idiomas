# #391 · Missões variadas de Freiburg

Partes t1 (#392), t2 (#409) e revisão t3 (#415). Dez capturas de contratempos da interface real, em Chromium/Playwright, 390 × 844, caderno de alemão A0, cidade 2.5D. Cada cena foi reparada pela ação indicada, sem restaurar/abandonar, com recarga antes da conclusão. Na revisão t3 (#415), todas as dez capturas foram conferidas contra o app ao vivo e recapturadas limpas (sem o toast de erro de síntese de voz que cobria `ms-encomenda-falha.png` e `ms-troca-falha.png`, e com o botão Fechar `×` corrigido no cabeçalho móvel).

| Missão | Escolha de caminhos / prática | Contratempo e reparação |
|---|---|---|
| Os programas do coreto | [entrega (t1)](../issue-392/ms-entrega-escolha.png) | [destinatário errado](ms-entrega-falha.png) |
| A placa das aves | [investigação (t1)](../issue-392/ms-investigacao-escolha.png) | [pista antiga](ms-investigacao-falha.png) |
| Um peso para as folhas | [encomenda (t1)](../issue-392/ms-encomenda-escolha.png) | [peça reservada](ms-encomenda-falha.png) |
| De banca em banca | [troca (t1)](../issue-392/ms-troca-escolha.png) | [falta de algodão](ms-troca-falha.png) |
| O turno dos guarda-chuvas | [emprego (t1)](../issue-392/ms-emprego-escolha.png) | [fichas trocadas](ms-emprego-falha.png) |
| Um canto para os vasos | [empréstimo B1](../issue-409/ms-vizinho-emprestar-b1.png) | [porta obstruída](ms-vizinho-falha.png) |
| Xícara ou bolsa? | [Tasse × Tasche, A0 com ajuda](../issue-409/ms-malentendido-a0-par.png) | [palavra mal compreendida](ms-malentendido-falha.png) |
| A torre certa | [pedir o caminho B1](../issue-409/ms-perdido-perguntar-b1.png) | [Augustinerplatz em vez de Münsterplatz](ms-perdido-falha.png) |
| Um lugar no Hoffest | [combinar o horário B1](../issue-409/ms-festa-combinar-b1.png) | [som alto](ms-festa-falha.png) |
| As raposas de papel | [contar com permissão](../issue-409/ms-segredo-fim-contar-memoria.png), [guardar](../issue-409/ms-segredo-fim-guardar-memoria.png), [devolver](../issue-409/ms-segredo-fim-devolver-memoria.png) | [abrir a caixa em público](ms-segredo-falha.png) |

**Reprodução:** alemão → Jogar → Aventura → Diário → Missões de Freiburg. Abra cada cartão e siga a tentativa que leva ao contratempo, então siga “Como reparar”. Os cartões estão agrupados em [Afazeres e ofícios e Gente e conversa](../issue-409/diario-10-concluidas.png), com filtro para [as cinco novas](../issue-409/diario-gente-concluidas.png).

- [Roteiro automatizado e resultados da t1](../issue-392/README.md) (histórico da entrega das cinco primeiras).
- [Roteiro atualizado, enumeração de caminhos, capturas adicionais e resultados da t2](../issue-409/README.md).
- [Revisão adversarial, playtest de 25 rotas e capturas da t3](../issue-415/README.md).

## Revisão t3 (#415)

### O que foi jogado
- Todas as **10 missões** jogadas pela interface real (`Jogar → Aventura → Diário → Missões de Freiburg`) em **25 rotas completas** cobrindo todos os **23 finais distintos** + as duas rotas corrigidas (`ms-troca-cesto` e atalho `Investigação 1` em `ms-investigacao`), forçando e reparando narrativamente os **10 contratempos** sem usar `restaurar`/`abandonar`.
- Cobertura em **A0** e **B1**, em celular (**390 × 844** e **320 × 844**) e desktop (**1280 × 900**), com **6 recargas de página no meio da missão** (pós-reparo e durante desafio de escuta), verificação de isolamento do caderno francês (`fr` sem cartões de Freiburg), conferência de Bolsa, Pessoas e Casa e testes adversariais ao vivo contra geração indevida de evidência `independente`.

### Defeitos encontrados e corrigidos
1. **Evidência `independente` gerada após ajuda + `Voltar`/recarregar (`Adventure.tsx`, `Missoes.tsx`):** abrir tradução, ver texto em escuta ou tocar numa palavra e clicar em `Voltar` (ou recarregar) desmontava `Challenge` e zerava o estado local; ao reabrir e acertar, o app gravava `tipo: 'independente'`. Corrigido persistindo assistência e erros por passagem em `run.ajuda` (`edge:<id>` / `err:<id>`), sobrevivendo a `Voltar`, `restaurar`, `abandonar` e recarga.
2. **Evidência `independente` no `Run` após resposta errada (`Adventure.tsx`):** errar uma alternativa e depois acertar sem pedir tradução escolhia a passagem sem `-ajuda`, gravando `tipo: 'independente'` em `run.evidencias` e `hints: 0` no log. Corrigido roteando `tentativas > 1` para a gêmea `-ajuda` com `hints: 1` e `meta.tipo: 'assistida'`.
3. **Recompensa rara sem ato linguístico em `ms-troca` (`troca.ts`):** `ms-troca-cesto` concluía a cadeia e entregava `ms-troca-gravura` com `evidencias: []`. Corrigido com desafio de leitura (`ler`, A0/B1 + `-ajuda`) da plaquinha do cesto (sem exigir Mara).
4. **Recompensa sem ato linguístico via skill em `ms-investigacao` (`investigacao.ts`):** `ms-investigacao-atalho` (`Investigação 1`) pulava toda leitura em alemão e entregava `ms-investigacao-desenho` com `evidencias: []`. Corrigido com desafio de leitura (`ler`, A0/B1 + `-ajuda`) da etiqueta `P12`; também corrigidas as unidades B1 (`de.A2.explicar` → `de.A1.porque`; `de.A2.argumentar` → `de.A2.causa`).
5. **Dinheiro (4 €) ganho no 1º clique sem ato linguístico em `ms-encomenda` (`encomenda.ts`):** `ms-encomenda-aceitar` creditava 4 € gastáveis sem nenhum desafio. Corrigido com desafio de leitura (`ler`, A0/B1 + `-ajuda`) do bilhete de Leona antes de creditar os 4 €, além de ajustes de alemão/unidade (`de.A1.favor`) e botão opcional de retorno em `ms-encomenda-doacoes`.
6. **Cabeçalho móvel quebrado (`Hud.tsx`) e caixa do rótulo (`Missoes.tsx`):** em 390/320 px com subtítulos longos, o ícone `×` do botão Fechar encolhia até ~2–8 px (`shrink-0` e `flex-1` ausentes); `capitalize` exibia `"Em Andamento"` com “A” maiúsculo. Corrigidos ambos.
7. **Alemão, glosas e classificações (`emprego.ts`, `troca.ts`, `vizinho.ts`, `perdido.ts`, `festa.ts`, `segredo.ts`):** `ms-emprego-elogio` corrigido de `Dankeskarte für den Empfang` (`documento`) para `Dankeskarte von der Garderobe` (`lembranca` exponível na Casa inicial); refinamentos de alemão/glosa em `troca`, `vizinho`, `festa`, `segredo` e gênero consistente (`a Münsterplatz`) em `perdido`.
8. **Capturas em `docs/evidencias/issue-391/` com erro visível e ícone encolhido:** `ms-encomenda-falha.png` e `ms-troca-falha.png` exibiam o toast `"A voz do sistema falhou (synthesis-failed)."` (cobrindo botões), e quatro capturas mostravam o `×` encolhido. Todas as 10 foram recapturadas limpas contra o app corrigido.
9. **Lacunas nos testes (`missoes.test.ts`, `Missoes.test.ts`):** endurecidos para exigir ato linguístico em todo caminho que entrega item ou `euro` (em todos os contextos, incluindo skills), visitação de todos os nós de cada grafo, igualdade do grafo em B1, recompensa concreta (sem aceitar `marca` isolada) e regressões de persistência de ajuda/erros por passagem.

### O que ficou em aberto
- **Proporção de modalidades:** apenas 1 dos 25 desafios (`ms-investigacao-testemunha`) usa modalidade `ouvir`; os demais dividem-se entre `falar` e `ler`. Não viola o aceite, mas ampliar escuta pura fica como oportunidade editorial futura.
- **Toast de síntese de voz sem vozes no ambiente:** no Chromium headless sem vozes locais (e em navegadores sem SpeechSynthesis configurada), `src/lib/claude.ts` exibe `"A voz do sistema falhou (synthesis-failed)."` com o código em inglês do navegador; não alterado nesta revisão por ser camada global de áudio fora do pacote de missões.
- **Limites herdados da #391:** revisão por falante nativo, áudio online (ElevenLabs/produção), FPS em celular físico (testes rodaram em fallback 2.5D no Chromium headless) e comprovação de aprendizagem humana permanecem fora desta rodada.

## Depois do merge com a main (2026-12-05)

As dez capturas acima foram refeitas no app já mesclado com a `main` (aba Aventuras, Diretor de Mundo, relógio dos NPCs e Bolsa nova). O roteiro `docs/evidencias/issue-415/verificar.mjs` foi ajustado em dois pontos, porque a Aventura agora abre na aba Aventuras e o Inventário mostra o nome do objeto em alemão: ele clica em Diário ao abrir e confere o item pelo nome. Resultado: 25 rotas, 10 contratempos reparados, 25 checagens de layout e 0 erros de JavaScript, em Chromium headless no fallback 2.5D, sem GPU física.
