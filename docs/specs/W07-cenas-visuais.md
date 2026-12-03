# W07 · Cenas visuais multilíngues e image occlusion

Estado: **concluído (fatias 1, 2 e 3)**; pendente só o teste ao vivo com `sample` · branches `claude/project-thread-oc8auq` (1–2), `claude/project-thread-hfwgtu` (3) · dono: thread W07
Fontes: ROADMAP.md §W07, FINDINGS I-46, I-47, I-48, DECISIONS D-01, D-02, D-05, D-07.

## Escopo

**Entra**
1. Formato de cena neutro de idioma: `id`, ambiente, objetos com região (primitivas geométricas → SVG com `id="r-<obj>"`), relações espaciais, ações, proveniência.
2. Desenho por primitivas (DSL `rect/circle/ellipse/poly/line`), o que dá caixa delimitadora exata **sem DOM** (testável em Node) e torna seguro o SVG gerado pelo Claude (nada de markup cru: só números e cores validados).
3. Cinco cenas embutidas (cozinha, sala, estação, rua, feira) com pacotes de idioma escritos à mão para **de, ja, ar**; os outros 22 idiomas geram o pacote pelo `sample` e guardam em cache.
4. Atividades sobre a cena: Explorar (tocar e ouvir), Ouvir e tocar, Nomear (produção escrita ou falada), Seguir instrução / quem faz o quê, Onde está (relação espacial), Lembrar (esconder a cena e descrever; pontuação determinística por objetos lembrados).
5. Cards FSRS de cena (objeto destacado na própria cena, produção antes de virar).
6. Image occlusion sobre imagem carregada ou sobre uma cena: máscaras retângulo/elipse em coordenadas 0–1, grupos (vários pedaços = um card), modos *esconder todas, adivinhar uma* e *esconder uma, adivinhar uma*, edição que preserva cards (editar/criar/apagar como o IOE).
7. Mnemônico visual simples (mesma DSL) gerado pelo Claude para palavras difíceis, mostrado no verso do card.
8. Cenas novas geradas pelo Claude na mesma DSL, validadas antes de gravar.

**Não entra**
- Bitmap gerado por IA (D-05) e segmentação automática no runtime (SAM fica como pesquisa fora do app).
- Polígono livre no editor de oclusão (v1): no celular o retângulo/elipse resolve 95 % dos casos; ver D-11.
- Câmera ao vivo (Spatial Lingo): o Artifact não oferece câmera hoje; registrado como ideia.

## Dados no `db` (dentro de `data/users/<uid>/`)

| Caminho | Conteúdo |
|---|---|
| `l-<lang>/scenes/<sceneId>` | pacote de idioma gerado pelo Claude para uma cena (`LangPack`), só para idiomas sem pacote embutido |
| `l-<lang>/occl/<setId>` | conjunto de oclusão: imagem (data URL JPEG ≤ ~180 KB ou SVG de cena), dimensões, máscaras, modo, título |
| `l-<lang>/mnemo/<cardId>` | mnemônico visual do card (`{caption, shapes}`) |
| `visual/scenes/<sceneId>` | cena gerada pelo Claude (neutra de idioma, reaproveitada por todos os idiomas) |
| `l-<lang>/cards/<id>` | card normal do FSRS com campo opcional `vis` (ver contrato) |

Cenas embutidas e seus pacotes de de/ja/ar ficam no bundle (`src/data/scenes/`). Nada de idioma A é gravado em caminho de idioma B.

## Contratos (src/lib/visual/types.ts)

```ts
type Prim = ['r',x,y,w,h,fill,rx?] | ['c',cx,cy,r,fill] | ['e',cx,cy,rx,ry,fill] | ['p',points,fill] | ['l',x1,y1,x2,y2,stroke,width?]
interface SceneObj { k: string; pt: string; shapes: Prim[]; kind?: 'obj'|'person'|'animal'|'place' }
interface Relation { a: string; rel: 'on'|'under'|'in'|'above'|'left_of'|'right_of'|'next_to'; b: string }
interface Action { who: string; verb: string /* inglês, infinitivo */; obj?: string }
interface Scene { id; v: 1; pt: string; env: string; w: 800; h: 500; bg: Prim[]; objects: SceneObj[]; relations: Relation[]; actions: Action[]; prov: { by: 'claude-autor'|'claude-gerado'; date; note? } }
interface LangPack { lang; scene; v: 1; items: Record<k,{w,lemma,translit?}>; rel: string[] /* mesma ordem de scene.relations */; ins: {t,a}[]; act: {t,a}[]; prov }
interface Mask { id; shape: 'rect'|'ellipse'; x; y; w; h /* 0–1 */; label: string; g: number /* grupo = card */ }
interface OcclSet { id; title; img: string; iw; ih; masks: Mask[]; mode: 'ao'|'oa'; created; updated }
type VisRef = { k: 'scene'; s: sceneId; o: objKey } | { k: 'occl'; s: setId; g: group }
// Card.vis?: VisRef  (adição opcional em fsrs.ts; cards antigos não mudam)
```

Regras de validação (`validateScene`, `validatePack`, `validateOccl`): chaves únicas `[a-z0-9_]`, toda primitiva dentro da tela, cores `#hex` ou da paleta, toda relação/ação aponta para objeto existente **e** a relação é verdadeira na geometria (`relationHolds`), pacote cobre todos os objetos e todas as relações, máscara com área ≥ 0,04 % (o IOE descarta abaixo de 0,01 %), grupos renumerados preenchendo buracos (como o Anki).

## Plano de testes (vitest, `npm run check`)
- `geometry.test.ts`: bbox das primitivas; normalização de arrasto (direções invertidas, clamp 0–1); área mínima; `relationHolds` para cada relação; ordinais de grupo (preencher buracos, manter existentes).
- `scene.test.ts`: as 5 cenas embutidas validam; toda relação declarada é verdadeira na geometria; os 3 pacotes (de, ja, ar) cobrem tudo; SVG gerado contém `r-<k>` para todo objeto e nenhum `<script`/`on*=`.
- `occlusion.test.ts`: estados de máscara por modo (ao/oa, frente/verso), plano de cards ao editar (manter, criar, apagar), parse/validação de conjunto.
- `activities.test.ts`: checagem de resposta (artigo opcional, diacríticos do árabe, leitura em kana), pontuação do "Lembrar" em de/ja/ar, montagem de rodadas determinística com semente.
- Manual (Playwright, 390 px, claro/escuro): aba Cenas em de, ja, ar; editor de oclusão; card visual no Cards.

## Critérios de aceitação
- [x] 5 cenas embutidas utilizáveis em de, ja e ar sem rede nem Claude (Protótipo C do GP).
- [x] Qualquer outro idioma gera o pacote pelo Claude (código + validação testados; geração ao vivo pendente), validado e em cache em `l-<lang>/scenes/`.
- [x] 6 atividades funcionando; UI em PT; conteúdo no idioma-alvo; glosa PT visível até A2 e sob demanda depois.
- [x] Cards de cena e de oclusão entram no FSRS e são revisados na aba Cards com a imagem.
- [x] Editor de oclusão com testes de geometria; edição preserva o histórico dos cards que continuam.
- [x] Mnemônico visual (palavra-chave) gerado e mostrado no verso — código e validação testados; geração ao vivo pendente.
- [x] RTL correto no árabe (rótulos e frases), fontes certas em ja/ar.
- [x] Build passa, testes passam, PR mergeado, Artifact publicado.

## Fatia 3 (2026-12-03): viagem, 7 idiomas prontos, Pares e "o que já sei"
Pedido do Caio: tocar o que ficou adiado ou só parcial nos recursos visuais. O que a fatia 2 deixou como ponto fraco virou escopo.
- [x] 3 cenas de viagem desenhadas em primitivas (aeroporto, quarto de hotel, restaurante): 8 cenas no total, relações conferidas na geometria.
- [x] Vocabulário embutido em **de, ja, ar, en, es, fr, it** para as 8 cenas (56 pacotes): sem rede nem Claude nos 7 idiomas. es/fr/it com artigo (gênero; antes de vogal, indefinido, porque "l'" esconde o gênero).
- [x] Pares figura ↔ palavra (`pairStages`, `pairTry`, `objectSvg`): etapas de até 6 que repetem pares da anterior, como o modo Images do LangTrainer; "Misturar cenas" intercala todas as cenas do idioma (palavra repetida fica uma vez). Evento `drill` com `act: pares`.
- [x] "O que já sei" (`know.ts`): na cena, objeto acende verde (card maduro ou palavra conhecida no léxico) ou azul (aprendendo); na estante, uma fileira de pontos por cena. Só evidência (D-35).
- [x] Lembrar aceita formas extras (`forms`: Äpfel, Stühle, Pass, men…), também pedidas no prompt do pacote gerado. Corrige a falha 4 do Handoff.
- [x] Toque: `pickTarget` dá preferência a um objeto 6× menor colado no toque (maçã sobre a mesa, chave ao lado do abajur). Corrige a falha 3.
- [x] Bug achado: o artigo francês/italiano por regex comia letras ("les tomates" → "s tomates", "insalata" → "nsalata"). Corrigido, com teste; "l'addition" conta como certo para "une addition".
- [x] Testes (50 no W07), `npm run check` verde, capturas Playwright: de 1200 px claro (aeroporto, Pares), es 390 px escuro (estante, restaurante, Pares), ar 390 px claro (hotel, Pares RTL).

### Ciclo 3 (2026-12-03), contra LangTrainer Images, Mayer e as capturas
1. **Sobreposição maior que a prometida.** Com 8 objetos, a 2ª etapa repete 4 (a última etapa fica presa ao fim da lista, como no LangTrainer). O texto dizia "repete 1 ou 2"; agora diz "repete alguns pares". O teste confere 1–2 só nas etapas do meio.
2. **Pares no celular.** Com 2 colunas, as palavras ficavam abaixo da dobra e cada par pedia rolagem. Agora 3 colunas a 390 px: as 6 figuras e a 1ª palavra cabem na tela.
3. **RTL.** No árabe, "· 1 erro" saía invertido dentro do botão RTL; agora o aviso vai em `dir=ltr`.
4. **Figura sem contexto.** O travesseiro recortado sozinho é uma forma creme ambígua. Mantido de propósito: Pares vem depois de Explorar e o recorte é o mesmo desenho da cena (contiguidade de Mayer); registrado como ponto fraco.

## Checklist
- [x] Ler CLAUDE, ROADMAP, DECISIONS, FINDINGS e o código (Cards, state, fsrs, claude, store, ui).
- [x] Estudar bases obrigatórias no código: image-occlusion-enhanced (ngen.py), image-occlusion-in-browser (normal.js/group.js), Anki IO nativo (rslib + ts/routes/image-occlusion), Spatial Lingo (AssistantAI.cs), Segment Anything (README/API de prompts), Influent (página e reviews; sem código).
- [x] 3–5 referências extras: Anki IO nativo, Carpenter & Olson 2012, codificação dual (Paivio) / multimídia (Mayer), TPR (Asher), porte WebXR do Spatial Lingo.
- [x] Registrar tudo em FINDINGS.md com a coluna Uso (seção "W07 · bases estudadas").
- [x] Fatia 1: tipos, geometria, DSL→SVG, validação, 5 cenas + pacotes de/ja/ar, testes.
- [x] Fatia 1: aba Cenas com as 6 atividades e cards de cena; render no Cards.
- [x] Fatia 1: editor de oclusão + cards de oclusão + testes (entrou junto, mesmo PR).
- [x] Fatia 1: código para pacotes gerados pelo Claude, cenas novas e mnemônicos (validação testada; geração ao vivo pendente, ver Pendências).
- [x] Eventos W01: cada resposta grava `drill` (item `<cena>:<objeto>`), criação/remoção de cards grava `card_add`/`card_delete`.
- [x] Ciclo de crítica 1 registrado.
- [x] Adendo Meta: regra de dual coding e checklist "sem a imagem o card fica mais fraco?" aplicados no código (`src/lib/visual/dual.ts`: `imageEarns`, `mnemoEarns`, `DUAL_CHECKLIST`; botão de imagem só aparece em card já esquecido).
- [x] Adendo Meta: card de palavra-chave (keyword method): prompt pede palavra-chave em PT + legenda que a usa + desenho; mnemônico sem ligação é recusado.
- [x] Adendo Meta: palácio da memória experimental: rota automática pelos objetos (vizinho mais próximo + 2-opt), loci distintos, 1 palavra difícil por locus, história escrita ou pelo Claude, percurso de memória com evento `drill`. Dados em `l-<lang>/palace/<cena>`.
- [x] Adendo Meta: bases extras Word Atlas (código), KMind Palace (código), Anki IO (código), Neurako (produto fechado) em FINDINGS.
- [x] Proibidos D-35 conferidos: sem pontos/vidas; resposta só após tentativa; imagem só quando é pista; 1 card = 1 palavra (oclusão com grupo = 1 resposta).
- [x] Ciclo de crítica 2 registrado.
- [x] Teste manual em de, ja, ar (capturas).
- [x] PRs mergeados (#44, #57) e program-state atualizado. Publicação feita pela thread publicadora (D-37 / regra do coordenador): #44 na v30; #57 pedido em 2026-12-03.

## Ciclos de crítica

### Ciclo 1 (2026-12-03), contra IOE, Anki IO, Carpenter & Olson e D-35
1. **IOE/Anki, ordinais.** Ao apagar uma máscara e criar outra, o preenchimento de buracos (como o Anki faz) dava à nova o grupo da apagada; o card antigo "herdava" outra resposta com o histórico FSRS do objeto anterior. Teste de ponta a ponta mostrou "0 novos, 3 mantidos". Correção `[MELHORIA]`: `OcclSet.maxG` monotônico; grupos apagados não voltam. Depois: "1 novo, 2 mantidos, 1 apagado" (teste `grupo apagado não é reaproveitado`).
2. **D-35, resposta antes da tentativa.** Ouvir e tocar e Nomear mostravam o certo no 1º erro. Agora: 1º erro → o app diz o nome do que foi tocado (ou dá veredito + primeira letra); resposta só no 2º erro ou com "Mostrar"/"Não sei".
3. **Carpenter & Olson.** O botão ▶ Ouvir do card visual falava a resposta antes de virar. Agora só aparece no verso.
4. **UI.** O controle segmentado esticava os botões e sobrepunha "Seguir instrução"/"Onde está?" (flex:1 do `.seg`); a glosa da relação mostrava chaves em inglês ("cup ao lado de plate"); rótulos da cena ficavam claros no tema escuro sobre o desenho claro. Corrigidos e conferidos nas capturas (de 1200 px claro, ja 390 px, ar 390 px escuro).

### Ciclo 2 (2026-12-03), contra KMind Palace, Word Atlas, Paivio/Mayer e D-35
1. **Loci repetidos.** A 1ª rota do palácio pôs "almofada" e "sofá" como paradas 1 e 2, e livro/tapete/mesa de centro no mesmo ponto: loci que se confundem (o método pede lugares distintos). `[MELHORIA]`: objetos que estão em cima/dentro/embaixo de outro saem da rota (sala: 9 → 6 paradas). Teste atualizado.
2. **Porta da rota.** A fórmula de início misturava x de um objeto com y de outro; a rota da sala começava no relógio. Agora a "porta" é o objeto mais à esquerda e mais baixo (sofá), com teste.
3. **Rótulos ilegíveis no celular.** Os números do palácio e os rótulos da cena saíam com ~11 px a 390 px. Agora a fonte cresce com a largura real da cena (ResizeObserver, até 2,2×). Conferido na captura ar 390 px.
4. **Imagem decorativa.** O botão de mnemônico aparecia em todo card; pela regra "sem a imagem o card fica mais fraco?", agora só em card já esquecido (`imageEarns`), e o mnemônico sem palavra-chave ligada na legenda é recusado (`mnemoEarns`). Word Atlas usa um desenho por palavra para tudo; aqui a escolha é mais restrita de propósito.

## Marcações (D-31)
- `[INSPIRADO EM: image-occlusion-enhanced · github.com/glutanimate/image-occlusion-enhanced · BSD-2]` modos ao/oa, limiar de área, edição que preserva notas.
- `[INSPIRADO EM: Anki IO · github.com/ankitects/anki · AGPL-3, só ideias]` máscaras 0–1 como dado, ordinais.
- `[INSPIRADO EM: Spatial Lingo · github.com/oculus-samples/Unity-SpatialLingo · MIT]` artigo obrigatório e frases curtas no prompt do pacote.
- `[INSPIRADO EM: Influent · store.steampowered.com/app/274980 · comercial]` explorar tocando e achar o objeto falado.
- `[IDEIA ORIGINAL]` desenho em primitivas com caixa exata sem DOM: permite validar relações espaciais na geometria e torna seguro o desenho do Claude. Trade-off: cenas mais esquemáticas que ilustração.
- `[IDEIA ORIGINAL]` oclusão a partir de uma cena: as máscaras nascem dos objetos com o rótulo do idioma aberto.
- `[MELHORIA]` grupos de oclusão não reaproveitados (evidência no Ciclo 1).
- `[INSPIRADO EM: KMind Palace · github.com/suka233/kmind-palace · MPL-2.0]` rota por vizinho mais próximo + 2-opt, história por locus, recall parada a parada.
- `[INSPIRADO EM: Word Atlas · github.com/designfuchen/word-atlas · MIT/CC BY 4.0]` conhecer antes de recuperar; dica rebaixa a nota.
- `[MELHORIA]` loci distintos no palácio (Ciclo 2).

## Handoff (D-31)
- **Arquivos:** `src/lib/visual/{types,geometry,scene,activities,occlusion,store}.ts`, `Stage.tsx`, `OcclEditor.tsx`, testes `*.test.ts`; `src/data/scenes/{index,packs}.ts`; `src/views/Scenes.tsx`; aditivos em `App.tsx` (aba Cenas), `Cards.tsx` (VisualCard, MnemoBox), `fsrs.ts` (`vis?`), `prompts.ts` (3 prompts).
- **Testes:** `npm run check` → `Tests 405 passed (405)` (W07: 36 em 5 arquivos). Palácio conferido por Playwright em de 1200 px e ar 390 px. Manual com Playwright em `vite preview`: shelf/explorar/onde/nomear/card em de (1200 px), ja (390 px), ar (390 px, escuro); editor de oclusão com upload, 3 máscaras, risco minúsculo descartado, prévia, salvar, editar (1 novo, 2 mantidos, 1 apagado), oclusão a partir da feira com modo "esconder uma".
- **Não feito:** geração ao vivo de pacote/cena/mnemônico/história (o ambiente de teste não tem `sample`; validação coberta por testes). Polígono livre no editor (rejeitado, ver Escopo).
- **5 formas de falhar:** (1) o Claude devolve cena com objetos sobrepostos ou ilegíveis que passam na validação; (2) imagem de oclusão acima de ~220 KB mesmo comprimida (foto panorâmica) e o save falha; (3) toque em objeto pequeno no celular cai no vizinho (raio de 18 unidades); (4) `recallScore` não reconhece flexões irregulares (Apfel→Äpfel) e subconta; (5) o pacote gerado tem a palavra certa mas frase de relação que contradiz o desenho.
- **3 pontos fracos e mitigação:** cenas esquemáticas (mitigar com cenas geradas por tema e oclusão sobre fotos do Caio); avaliação de "Lembrar" é por substring (mitigar com o léxico do W03 e o recast que já roda junto); imagens no `db` ocupam espaço (mitigar migrando para `assets` se a D-37 passar a incluir a capacidade).
- **Fatia 3, arquivos:** `src/data/scenes/{index,packs,packs-latin,pack-util}.ts`, `src/lib/visual/{know,activities,geometry,scene,store}.ts`, `Stage.tsx` (`pickTarget`), `src/views/Scenes.tsx` (Pares, KnowDots), `.vis-shake` em `index.css`.
- **Próximo passo exato:** o Caio (ou uma sessão no claude.ai) testar ao vivo: preparar a Cozinha em espanhol, criar uma cena "farmácia", gerar uma palavra-chave num card esquecido. Se algum falhar, ajustar o prompt em `src/lib/prompts.ts` (W07) e os limites de `sanitize*`.

## Registro de sessão
- 2026-12-03: fatia 3 (pedido do Caio: o que ficou adiado nos recursos visuais): cenas de viagem, 7 idiomas embutidos, Pares, o que já sei, correções; ciclo 3.
- 2026-12-03: spec criada; bases estudadas; fatia 1 implementada, testada, criticada e mergeada (PR #44, publicada pela thread de textos reais como v30).
- 2026-12-03: fatia 2 (adendo Meta): dual coding, palavra-chave, palácio; ciclo 2.

## Pendências
- Testar ao vivo, no claude.ai, a geração de pacote em outro idioma (ex.: es), uma cena nova e um mnemônico.

## Próxima ação
Teste ao vivo com `sample` (ver Handoff). Critérios de aceitação: todos marcados abaixo, exceto o teste ao vivo.
