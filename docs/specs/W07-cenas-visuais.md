# W07 · Cenas visuais multilíngues e image occlusion

Estado: **em andamento** · branch `claude/project-thread-oc8auq` · dono: thread W07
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
- [ ] 5 cenas embutidas utilizáveis em de, ja e ar sem rede nem Claude (Protótipo C do GP).
- [ ] Qualquer outro idioma gera o pacote pelo Claude, validado e em cache em `l-<lang>/scenes/`.
- [ ] 6 atividades funcionando; UI em PT; conteúdo no idioma-alvo; glosa PT visível até A2 e sob demanda depois.
- [ ] Cards de cena e de oclusão entram no FSRS e são revisados na aba Cards com a imagem.
- [ ] Editor de oclusão com testes de geometria; edição preserva o histórico dos cards que continuam.
- [ ] Mnemônico visual gerado e mostrado no verso.
- [ ] RTL correto no árabe (rótulos e frases), fontes certas em ja/ar.
- [ ] Build passa, testes passam, PR mergeado, Artifact publicado.

## Checklist
- [x] Ler CLAUDE, ROADMAP, DECISIONS, FINDINGS e o código (Cards, state, fsrs, claude, store, ui).
- [x] Estudar bases obrigatórias no código: image-occlusion-enhanced (ngen.py), image-occlusion-in-browser (normal.js/group.js), Anki IO nativo (rslib + ts/routes/image-occlusion), Spatial Lingo (AssistantAI.cs), Segment Anything (README/API de prompts), Influent (página e reviews; sem código).
- [x] 3–5 referências extras: Anki IO nativo, Carpenter & Olson 2012, codificação dual (Paivio) / multimídia (Mayer), TPR (Asher), porte WebXR do Spatial Lingo.
- [ ] Registrar tudo em FINDINGS.md com a coluna Uso.
- [ ] Fatia 1: tipos, geometria, DSL→SVG, validação, 5 cenas + pacotes de/ja/ar, testes.
- [ ] Fatia 1: aba Cenas com as 6 atividades e cards de cena; render no Cards.
- [ ] Fatia 2: editor de oclusão + cards de oclusão + testes.
- [ ] Fatia 3: pacotes gerados pelo Claude, cenas novas, mnemônicos.
- [ ] Ciclo de crítica 1 registrado.
- [ ] Ciclo de crítica 2 registrado.
- [ ] Teste manual em de, ja, ar (capturas).
- [ ] PR(s) mergeado(s), Artifact publicado, program-state atualizado.

## Ciclos de crítica
(preenchido durante o trabalho)

## Registro de sessão
- 2026-12-03: spec criada; bases estudadas.

## Pendências
-

## Próxima ação
Implementar a fatia 1 (src/lib/visual/*, src/data/scenes/*).
