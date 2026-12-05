# W22 · Mundo conectado por regiões

[D-88](../../DECISIONS.md#d-88--mundo-conectado-por-regiões-pequenas-na-campanha) · [Plano t3](../missoes/issue-122/t3.md) · [Pesquisa técnica](../pesquisa/issue-122-tecnica.md) · [Pesquisa de mundo e arte](../pesquisa/issue-122-mundo-e-arte.md) · [Guia de regiões](../mundo-regioes.md)

A primeira fatia conecta a Altstadt e o Quartier Saint-Claire a pé, com mapa-múndi e acesso pela opção «Mundo (beta)» da Campanha. W21 continua disponível. Há um jogador local. A praça de 56 × 46 m do W21 serve de referência de escala. Na primeira fatia cada zona fica dentro de 80 × 80 m, incluindo seu corredor. «RPG online isométrico» descreve câmera, navegação e conexão das cidades.

## Planta declarativa

Contrato TypeScript de `src/lib/world/region.ts`. Os dados são serializáveis, em metros como W21 (origem no centro, norte em −z). IDs de variantes visuais são referências ao catálogo, nunca URLs soltas. Uma planta pode incluir terreno plano ou malha de alturas de superfície única.

```ts
import type { Lang } from '../languages'
import type { Npc, Station } from '../game/city'

type Point = { x: number; z: number }
type Box = { center: Point; width: number; depth: number; yaw: number }
type Asset = { light: string; hd?: string }
type Obstacle = { shape: 'box'; bounds: Box }
  | { shape: 'circle'; center: Point; radius: number }
type TerrainPaint = {
  plaza?: { at: Point; width: number; depth: number; stone: string; inlay: string }
  fields?: readonly { at: Point; width: number; depth: number; color: string; yaw: number }[]
  stream?: { x: number; width: number; color: string }
}

type InteriorFurniture = {
  id: string; kind: 'counter' | 'shelves' | 'table' | 'cabinet'
  bounds: Box; height: number; color?: string
}
type InteriorRecipe = {
  floor: string; floorAccent: string; walls: string; trim: string; wood: string
  furniture: readonly InteriorFurniture[]; doorX: number
}

export interface RegionDef {
  id: string
  kind?: 'outdoor' | 'interior'    // ausente = exterior (D-95)
  parent?: string                // região externa, para interior
  parentLot?: string             // ID estável do lote nessa região
  interior?: InteriorRecipe      // piso, paleta, batente e móveis; ver D-95
  lang: Lang['code']
  culture: string                // descrição cultural em português
  name: string                   // topônimo no idioma-alvo
  size: { width: number; depth: number }
  palette: { sky: string; fog: string; sun: string; vegetation: string }
  view?: { yaw: number; pitch: number; distance: number; targetHeight: number }
  terrain: {
    heights?: { columns: number; rows: number; meters: readonly number[] }
    ground: Asset
    splat?: Asset
    paths: readonly { points: readonly Point[]; width: number; surface: Asset }[]
    obstacles: readonly Obstacle[]
    paint?: TerrainPaint          // praça, talhões e riacho definidos pela planta
  }
  spawns: Readonly<Record<string, Point>> // 'home' obrigatório
  lots: readonly {
    id: string; bounds: Box; floors: number; appearance: Asset
    station?: Station['id']; door?: Point; sign?: string
    finish?: { walls: string; roof: string; trim: string; storefront?: string; awning?: string }
  }[]
  props: readonly {
    id: string; at: Point; yaw?: number; scale?: number
    appearance: Asset; obstacle?: Obstacle; station?: Station['id']; access?: Point; sign?: string; signLines?: readonly string[]
  }[]
  residents: readonly {
    id: string; at: Point; name: string; greeting: string; appearance: Asset
    role?: Npc['role']; missionId?: string
  }[]
  exits: readonly {
    id: string; kind: 'road' | 'portal' | 'door'; at: Point; radius: number
    preloadRadius: number; toRegion: string; toSpawn: string; labelPt: string
    pair?: string; lotId?: string; arrivalYaw?: number // contraparte e orientação de porta (D-95)
  }[]
  assets: { light: readonly string[]; hd: readonly string[] }
  budget: { siteLightBytes: number; siteHighBytes: number; artifactAddedBytes: number }
}

export interface AtlasNode {
  id: RegionDef['id']
  lang: Lang['code']
  name: string
  place: string                   // referência geográfica em português
  description: string
  map: { u: number; v: number } // coordenadas normalizadas, origem no canto superior esquerdo
  status: 'available' | 'planned'
}
```

`light` aponta para modelo de kit compartilhado ou receita procedural com geometria e material da mesma linha visual. `hd` é melhoria opcional. Cada lista declara o fechamento de dependências da variante, incluindo ambiente e animações. Manifest ausente não muda colisão, spawns e alvos. A geometria de bloqueio é declarada na planta e fica independente de LOD, variante ou êxito do download.

t4 valida catálogo e grafo antes de registrar regiões. Validar IDs únicos, código exato em `LANGS` (`byCode` aceita desconhecido com fallback), referências de ativos, estações emitidas por `stations()`, missões existentes para o idioma, limites e conectividade do chão. Pontos de interação e `home` devem ser alcançáveis, fora de colisão. Toda saída disponível precisa de rota de volta e chegada navegável fora de qualquer gatilho, com folga para o raio do avatar. Nós planejados não podem ser destinos de saída. Os orçamentos declarados podem ser menores que os globais.

**Migração.** Manter `worldFor`, `DE_WORLD`, `ES_WORLD`, `placeNpcs` e `worlds.test.ts` como referência do fallback e sem mudança de contrato. t4 fornece adaptador puro para copiar dimensões, spawns, lotes, placas, props e estações de W21, com pontos de porta derivados de `doorOf` e colisores equivalentes à superfície leve. t5 fornece a sobreposição declarativa de `de-altstadt` (terreno, aparência, corredor e moradores). A Plaza Mayor (#116) ganha `es-plaza-mayor` pelo mesmo adaptador em fatia posterior, preservando as estações, arcadas e sinalização. O método `World.say` continua no W21. W22 usa cumprimentos escritos na planta e resolve desafios e missões pelo contrato atual, sem executar código dependente de idioma dentro do motor. Verificar paridade de estações, placas e acessos nos dados adaptados, além dos testes atuais. Uma nova região de um idioma em `LANGS` entra com planta, catálogo/manifest, nó e arestas declarativas, sem ramo por idioma no motor ou na UI. A fatia de dados aproveita a planta pura do W21 e o reuso de estações descrito em t2 §5.2.

A implementação de t4 registra `de-altstadt` e `de-landstrasse`, um trecho de estrada de teste do mesmo idioma. O adaptador aproveita as plantas leves de W21 e declara também a escada e as paredes visíveis da arena como bloqueios no beta. O kit decodificado pertence à montagem atual. O motor recebe a fábrica visual por injeção, e a fábrica provisória em `worldConnected/prototype.ts` usa as peças leves de W21 e receitas locais.

## Mapa-múndi e fronteiras

Um grafo usa `exits` para ligações caminháveis. O atlas referencia os mesmos IDs e agrega ligações de longa distância em uma lista declarativa de pares de nós (arestas bidirecionais), com validação das referências no catálogo. Mapa esquemático de autoria do projeto, com SVG e lista de destinos operável por teclado. O botão «Mapa-múndi» fica acima da cena beta. Selecionar um nó mostra nome local e descrição em português. «Ver saída» marca a estrada na região atual; «Viajar» para um nó disponível usa a mesma transição do portal e chega em `home`. Nós planejados aparecem sem ação de viagem.

| Nó | Idioma | Posição (u, v) | Ligações do plano |
|---|---|---|---|
| `de-altstadt` · Altstadt am Markt | de | (0,49; 0,27) | Estrada ↔ França na primeira fatia |
| `fr-saint-claire` · Quartier Saint-Claire | fr | (0,44; 0,34) | Estrada ↔ Alemanha, estrada ↔ Espanha planejada |
| `es-plaza-mayor` · Plaza Mayor | es | (0,40; 0,40) | Estrada ↔ França, atlas ↔ Japão planejados |
| `ja-machiya` · bairro histórico japonês | ja | (0,88; 0,42) | Atlas ↔ Espanha e ↔ China antiga planejados |
| `zh-siheyuan` · bairro da China antiga | zh | (0,79; 0,48) | Atlas ↔ Japão planejado |

A estrada da primeira fatia cruza a borda da Altstadt e reaparece na Route des Champs, com arco/ponte de referência comum e ponto de chegada fora do raio do portal. O atlas habilita apenas Alemanha e França. O desenho segue as zonas e o atlas de t2 §2, com distâncias de percurso ajustadas à Campanha.

**Idioma de estudo e idioma da região são estados separados.** Com `activeLang === region.lang`, a Campanha injeta estações, desafios e missões do caderno atual. Uma fronteira de outro idioma abre **visita**, com UI em português, placas e cumprimentos estáticos no idioma local e indicação «Visitando · idioma de estudo: …». O anfitrião só passa ao motor dados públicos da planta: sem pendências, ações de estação, missões, dados do caderno visitado ou chamadas de voz que dependam do caderno. A proteção vale também no despacho de ações, inclusive clique que termina depois da troca. Visitar nunca chama `setLang`, lê ou grava o namespace estrangeiro, registra eventos ou paga XP.

«Voltar ao meu caderno» retorna ao último ponto seguro da região do idioma ativo, ou a `home`; se esse idioma ainda não tem região, retorna à cidade W21. Cruzar a estrada de volta também retoma as ações do caderno quando os idiomas coincidem. A troca de idioma é ação explícita pelo seletor existente do app, que cancela a viagem, desmonta a cena e lê a preferência do novo idioma. **D-95 (#317) revê a regra anterior de não guardar posição:** o checkpoint de exploração (inclusive visita e interior) pertence ao caderno ativo e é restaurado após reload, sem ler ou gravar o caderno estrangeiro. A escolha preserva a sessão de estudo e separa visita de aprendizagem conforme D-03/D-84.

## Streaming e limites

Cena three.js/WebGL criada por importação tardia na Campanha; um renderizador reutilizado por sessão beta. Depois de a região atual carregar, ao entrar a até 12–15 m de uma saída, pré-carregar **uma** vizinha (a saída mais próxima; o destino confirmado no atlas tem prioridade). Prefetch são manifesto e bytes em CPU/cache, sem cena, decode de textura ou upload na GPU. Cancelar ao mudar de vizinha, de idioma ou desmontar. A transição cancela input, limpa diálogo e destino do clique, cobre a cena com fade para opaco de aproximadamente 150 ms, libera a origem e monta o destino atrás da tela opaca; revelar com outro fade de 150 ms quando pronto. Exibir texto de carregamento em português se a espera passar do fade. Sem render simultâneo das duas cenas. O curso das estradas dá continuidade espacial, como em t2 §2.1; o fade opaco limita o pico de GPU que um crossfade de dois render targets criaria.

Só uma transição em curso; usar `AbortController` e identificador de geração para descartar resultados atrasados inclusive em decoders sem cancelamento. Guardar origem e posição segura como dados até confirmação. Se o pacote opcional falhar, tentar destino leve; se a montagem leve falhar, reconstruir origem leve e oferecer nova tentativa; falha da origem, WebGL/contexto perdido ou import inviável aciona fallback da Campanha. Sem reentrada pelo mesmo portal até sair do raio. Durante teardown, remover a cena, parar animações, liberar geometria, materiais, texturas, skeletons, PMREM e targets exclusivos com `dispose()`, fechar bitmaps e revogar URLs transitórias. Recursos compartilhados têm dono explícito e contagem de referências; no unmount liberar também renderer, composer, loaders/workers, RAF e listeners.

| Limite | Site Leve | Site Alto | Artifact Leve |
|---|---:|---:|---:|
| Bytes de ativos por região visitada (1 MB = 1.000.000 bytes) | 3 MB | 5 MB totais | 3 MB referenciados do kit existente; 0 MB de novos binários por região na primeira fatia |
| Triângulos submetidos em um quadro | 60.000 | 150.000 | 60.000 |
| Draw calls por quadro | 80 | 140 | 80 |
| Texturas residentes (estimativa com mipmaps, sem framebuffer) | 24 MB | 48 MB | 24 MB |
| FPS em percurso de referência | ≥30 em Android médio físico | alvo ≥45 em desktop | ≥30 no mesmo Android, se suportado pelo host |

Contar manifesto externo, terreno, ambiente, texturas, modelos, animações, dependências compartilhadas e decoders usados no primeiro acesso com cache frio. Somar bytes de arquivos usados sem duplicar URLs; no Artifact registrar separadamente bytes do kit referenciados e o tamanho real do HTML (≤16.000.000 bytes, incluindo código e expansão base64). Os limites por quadro incluem passes de sombra e pós, atores e UI 3D. Orçamentos são tetos de projeto, a confirmar medindo; t2 §4/§6 estima 3–5 MB e 60 mil triângulos, enquanto t1 §2 mede custo por passe e a vantagem de reduzir DPR. A candidata de sombra no celular ainda registrou 296 draws e 87.265 triângulos: o resultado de +8% de tempo não aprova o orçamento. t5 precisa reduzir materiais, casters e geometria por LOD/instâncias e, se ainda exceder o teto, deixar a sombra direcional desligada no Leve. Se a média móvel cair abaixo de 30 fps por 3 s, Alto desce para Leve; no Leve retirar sombra direcional e manter contato, reduzir distância de detalhes e repetir a medição. Persistindo desempenho insuficiente, oferecer a vista 2.5D. DPR máximo 1 no Leve e 1,5 no Alto.

## Câmera, movimento e colisão

Perspectiva 3/4 em diagonal (yaw inicial 45°, pitch 0,72 rad, FOV 34° desktop / 38° retrato, distância inicial 18 m). A planta pode ajustar o enquadramento inicial. Na França, a câmera se abre e baixa para mostrar telhados e placas. A inclinação fica fixa durante a órbita com Q/E ou arraste. Roda e pinça regulam a distância entre 12 e 24 m. Bordas baixas próximas, vegetação e fachadas distantes enquadram a cena. A fábrica visual atenua oclusores entre câmera e avatar e oculta rótulos distantes. Testar leitura de placas e telhados em 390 px. A câmera e as bordas respondem ao corte documentado em t2 §1 e §2.3.

Clique/toque distingue arraste (limiar 8 px, até 300 ms); raycast no chão encontra destino e exibe marcador. A* em grade de 0,5 m, com obstáculos dilatados pelo raio do avatar (0,35 m), sem corte diagonal de canto, com suavização por linha de visão usando a mesma ocupação. Ajustar clique fora da área apenas para célula alcançável próxima ou informar «Sem caminho». Para NPC/porta, navegar até ponto livre no alcance e confirmar a interação na chegada. Usar altura interpolada, caixas/círculos e resolução em passos curtos para todo movimento. Teclado (WASD/setas) e joystick assumem imediatamente e cancelam caminho/ação pendente; arraste e pinça só movem a câmera. W21 mantém seus controles e só a vista montada recebe input. A* mediu ~10 KB de RAM e 0,4 ms/consulta na Altstadt (t1 §3.6); navmesh pré-gerada/Recast, BVH e física ficam para quando a superfície simples deixar de cobrir uma região.

## Salto visual e ativos

Estilizado pictórico PBR com *trim sheets* por família cultural. Quaternius CC0 como base: Medieval Village, Stylized Nature, Downtown City e Fantasy Props MegaKits, Universal Base Characters e Universal Animation Library 1/2. Fachadas próprias Blender CC0 seguem a modularização do Stadtarchiv (#105); enxaimel alemão, calcário/ardósia francesa e arcadas ibéricas variam forma e paleta. Texturas/HDRI CC0 de ambientCG e Poly Haven com contraste e ruído fotográfico suavizados offline. A auditoria t2 §1/§4 encontrou choque entre avatares, props facetados e fotoescaneados e 6,52 milhões de triângulos na cena espanhola HD; o beta usa catálogo estilizado próprio. O material fotoescaneado, Kenney facetado e MakeHuman da D-85 continuam disponíveis pela vista W21. Só CC0 ou CC BY com crédito, inclusive em derivados. Nenhum mapa, arte, nome ficcional ou música de jogo existente. [Auditoria](../evidencias/issue-122/auditoria/)

As cinco frentes abaixo selecionam o ranking t1 §4 e incorporam o diagnóstico t2. Alto preserva as cinco e aumenta detalhe dentro dos tetos.

| Frente | Leve | Alto | Achado aplicado |
|---|---|---|---|
| 1. Volume e contato | Prédios modulares, AO assada no canal R e sombra de contato sob personagens e props principais | Mais detalhe geométrico e de textura; UV para lightmaps em arcadas quando houver necessidade | O Stadtarchiv mostra profundidade com GLB de ~71 KB; a auditoria encontrou caixas planas e personagens flutuando |
| 2. Sombra direcional | PCF 1024, frustum de ~36 m, alinhado a texels e emissores seletivos | PCF 2048 no mesmo recorte | A candidata custou +8% em software com DPR 1. O r187 instalado converte o antigo `PCFSoftShadowMap` em `PCFShadowMap`; usar a constante efetiva |
| 3. Terreno e borda | Altura moderada, mistura de até três superfícies, quebra de repetição e borda com LOD | Quarta superfície e mapas de normal/rugosidade onde couberem | Chão repetido e horizonte vazio dominam a auditoria; t1 estima 20–30 KB para heightmap/splat por região |
| 4. Cor e leitura | AgX, céu/PMREM compartilhado, sol oblíquo e névoa por paleta; sem pós | AgX + SMAA, sem MSAA 4× ou GTAO integral | AgX sem custo adicional observado; a candidata com SMAA foi 3,74× mais rápida que o Alto atual em software |
| 5. Água e volume de cena | Água com duas normais animadas, Fresnel e espuma de borda; materiais compartilhados e instâncias/merge por célula de ~20 m | Mesma água, geometria em LOD e silhueta distante feita com proxy local | Reflexos de cena de Water/Water2 multiplicam passes, e merge global piorou o recorte no celular |

Oclusão em tela, bloom/LUT e lightmaps generalizados ficam para comparação posterior. As silhuetas remotas sugeridas no ranking Alto são proxies da própria região, contabilizados no orçamento; a vizinha continua em bytes. CSM/VSM, Draco, WebGPU/TSL e react-three-fiber ficam fora da fatia pelo custo descrito em t1 §5 e W21.

### Pipeline e distribuição

t5 entrega `scripts/world/build_region.mjs` com entrada de catálogo revisada (URL original, revisão/hash da fonte, licença e seleção de modelos), pasta de trabalho temporária e saída `IDIOMAS_WORLD_DIR/regions/<lang>/<id>/`. Baixar fontes fixadas, converter em Blender quando necessário, gerar UV/trim sheets e LOD, compactar glTF com gltfpack/meshopt. Gerar texturas KTX2 (ETC1S para cor e máscaras quando adequado, UASTC para normais), com variante raster leve no kit/procedural quando o decoder ou formato não estiver disponível. t1 §3.3 mediu KTX2 praticamente neutro em download e ~7,8× menor em VRAM estimada, com risco de incorporar ~810 KB de transcoder no HTML único.

O `manifest.json` versionado por esquema lista `regionId`, revisão do pacote e por entrada `id`, caminho relativo imutável por hash, variante/LOD, dependências, título, autor, URL de origem, licença e URL da licença, modificações, bytes e sha256 do resultado. Validar arquivos, licenças, hashes, referências e tetos antes de publicar o manifesto por último; conservar os arquivos da revisão anterior enquanto puderem ser referenciados pelo cache. Servir sob `/world/regions/<lang>/<id>/`, com precedência já existente do `IDIOMAS_WORLD_DIR`. t5 amplia extensões/MIME para KTX2 e, se o loader usar arquivos externos, WASM, JS e BIN somente nos caminhos necessários, preservando a validação de caminhos e cache coerente entre manifesto e bytes. Link «Créditos dos ativos» na cena, com créditos do manifesto e do kit em `public/world/CREDITS.md`.

No site, as variantes regionais Leve/Alto ficam fora do git e são pedidas só na Campanha beta. No Artifact, sem rede e sem loader KTX2, a mesma planta usa apenas receitas locais e referências ao kit leve já embutido por `scripts/artifact.mjs`; selecionar apenas peças compatíveis com a linha estilizada e completar as demais proceduralmente. Pacotes HD W21 e W22 ficam no site. Separar bootstrap do decoder do runtime offline e verificar o tamanho do HTML de saída, pois `import()` sozinho não impede inlining no singlefile (t1 §3.3). Site sem pacote carrega a mesma variante local por kit/receitas, sem alterar rotas, fala ou estações; falha de um ativo leve pode usar geometria procedural equivalente.

## Opção na Campanha e limites do estudo

O seletor da Campanha oferece «Mundo (beta)», «3D atual» e «Cidade 2.5D», com uma explicação curta da prévia. A seleção fica em `localStorage` em `l-<lang>/game/world-view` com `beta | 3d | 2d`, sem sincronização ou escrita no db. Na ausência de chave, o seletor respeita `idiomas.campanha.vista` para 3D e 2.5D. O beta depende da escolha do aluno. Storage indisponível mantém a escolha em memória. Falhas temporárias preservam a preferência, que pode ser acionada novamente. A ordem de fallback é beta → 3D atual → 2.5D. Estações e missões do caderno ativo seguem disponíveis fora do canvas, inclusive em visita ou erro de render. Só atividades de estudo existentes registram evidência. t2 §6 sustenta o isolamento do fallback. A chave segue a granularidade do avatar W21.

## Ciclos da arquitetura

### Ciclo 1 · Da proposta de travessia ao contrato de carregamento

A proposta híbrida de t2 trouxe estrada, pré-carga e crossfade. Na revisão da minuta, um crossfade com as duas cenas e a silhueta carregada da vizinha (t1, ranking Alto) contrariavam a meta de uma única cena na GPU. A especificação passou a usar pré-carga de bytes, fade opaco, proxy local e reconstrução da origem se o destino falhar. A revisão do fluxo de fronteira também separou a visita da troca explícita de caderno, que t2 cogitava colocar no atlas.

### Ciclo 2 · Da seleção visual ao orçamento por quadro

A primeira seleção adotou a sombra de t1 pelo acréscimo de 8% no tempo medido. A conferência dos contadores mostrou 296 draws e 87.265 triângulos na candidata, acima dos dois tetos do Leve. A revisão passou a contar todos os passes e estabeleceu redução de casters, agrupamento por célula e desativação da direcional quando exceder os limites. A leitura do WebGLShadowMap do r187 também corrigiu a constante para PCF. A segunda revisão do empacotamento separou o decoder KTX2 do caminho offline porque o Vite singlefile pode embuti-lo mesmo com importação tardia.

Os ciclos acima são da especificação. Os ciclos de implementação e medição em hardware ficam no checklist.

## Altstadt am Markt · implementação da #150

A praça, as portas e as falas partem da planta da D-85. O perímetro navegável agora tem 76 × 62 m. O caminho oeste sai do paralelepípedo, passa pelo arco «Nach Frankreich» e continua entre pomares e talhões. A montagem da #150 usou a Landstraße da t4. A #165 registra `ALTSTADT_FRANCE_EXIT` com chegada `allemagne` na França e usa a chegada `estrada` na volta. O portal, a passagem e a colisão ficam na planta, inclusive offline.

A fábrica `worldVisualFactory(regions, renderer)` recebe a planta, lê bytes durante a pré-carga e monta a arte por região. O catálogo `ALTSTADT_ASSETS` relaciona as receitas locais e os IDs disponíveis no pacote. Fachadas com alvenaria, enxaimel, beirais, vitrines recuadas e toldos usam cor nos vértices e uma folha de desgaste com AO no canal R. O chão varia em escala de pedra e em escala de rua. As três superfícies do Leve são paralelepípedo, estrada de cascalho e campos. A fonte usa duas ondas para as normais, Fresnel e espuma na borda. No Alto a linha se mantém com detalhes mais distantes, normal e rugosidade do revestimento e a lindeira Meshopt nos lotes próximos.

Ambos os modos usam AgX, luz oblíqua e sombra de contato. O Leve desenha direto no canvas, com iluminação difusa e projeções suaves para os volumes estáticos. O Alto acrescenta PMREM a partir do céu pintado, material PBR e sombra PCF de 2048 px num recorte de 36 m, recalculado ao deslocar a área coberta. Com suporte a alvos em meia precisão, o Alto filtra as arestas com SMAA antes da saída AgX. As fachadas e a mobília são agrupadas por células de 20 m. Árvores e outros objetos recorrentes usam instâncias, com uma copa simplificada à distância. Os seis materiais do morador Worker viram uma malha animada com cor no vértice.

Na órbita da câmera, paredes e telhados têm caixas de colisão separadas. A caixa do telhado vem dos vértices da cobertura já posicionados no lote e inclui os beirais e a cumeeira. [Ensaio na Apotheke](../evidencias/issue-150/#órbita-diante-da-apotheke)

### Ciclo 3 · Contraste e leitura do terreno

A primeira montagem trouxe enxaimel com volume, o traçado oeste, talhões e um arco próprio. As capturas mostraram que a névoa apagava o fundo das casas, o chão ainda parecia uniforme e o tampo do tanque cobria a água. O registro da praça de desktop também apontou 95 chamadas e 61.668 triângulos em um quadro Leve sem renovar a sombra. Desloquei a névoa para depois da praça, variei desgaste, juntas e anéis do piso e elevei a superfície de água até dentro da borda do tanque. A malha animada combinada e a redução de densidade fora da área navegável baixaram o quadro equivalente para 71 chamadas e 52.984 triângulos em regime. [Capturas do primeiro ciclo](../evidencias/issue-150/)

### Ciclo 4 · Escala da feira e uso da praça

A segunda captura já mostrava o tanque azul e a estrada em luz oblíqua. Havia muito espaço vazio entre a feira e as fachadas. O toldo da padaria escondia parte da própria placa e os dois telhados em primeiro plano na vista de teste da estrada encobriam a continuação do vale. Acrescentei uma banca de ervas, mesas, jardineiras e floreiras, subi as placas sobre os toldos e acentuei o anel de pedra que conduz à fonte. Agrupei as sombras dos moradores e passei a compartilhar as malhas das árvores entre células. No primeiro ensaio de quadros completos, a praça ultrapassou 60 mil triângulos ao atualizar o PCF e o tempo em software piorou. O terreno passou a ter a pintura pré-calculada em CPU, e o Leve passou a usar materiais difusos, sombra de contato e projeções suaves dos principais volumes. Mantive as câmeras da comparação e acrescentei uma vista pelo próprio caminho para registrar a continuidade da estrada. [Capturas e medições](../evidencias/issue-122/alemanha/)

### Gerar e instalar o pacote da região

Use Node do projeto, ImageMagick `convert`, Blender 4 com exportador glTF (NumPy disponível) e `toktx` do [KTX-Software](https://github.com/KhronosGroup/KTX-Software). O script usa `npx gltfpack@0.24.0` por padrão. `BLENDER`, `TOKTX`, `IM_CONVERT` e `GLTFPACK` permitem indicar executáveis locais.

```sh
IDIOMAS_WORLD_DIR=/dados/world node scripts/world/build_region.mjs de
npm test -- scripts/world/build_region.test.mjs
```

O catálogo baixa duas fontes do Poly Haven com SHA-256 fixado e gera a lindeira original a partir da receita Blender. A cor usa ETC1S e a normal usa UASTC com mipmaps. O gerador verifica os arquivos finais, grava o manifesto por último por renomeação atômica e conserva revisões anteriores dos bytes. O site serve o manifesto com revalidação e os arquivos hashados em cache imutável. O wrapper JavaScript e o WASM do Basis têm licença de software documentada e ficam fora do HTML. O cliente verifica a procedência dos dois pelos hashes do three.js instalado antes de criar o worker. A seleção do pacote ocorre na montagem. Alternar a qualidade atualiza luz, LOD, pós-processamento e DPR na cena aberta. Os ativos opcionais da nova qualidade entram na próxima montagem.

O Artifact e o site sem pacote montam o mesmo terreno, os mesmos prédios e a mesma rota com materiais e lindeiras procedurais. Quando o cliente passa 3 s abaixo de 30 fps no Alto, desce ao Leve. Após outros 3 s abaixo desse limite, retira as projeções dos volumes, mantém o contato sob atores e objetos e aproxima o corte de detalhes. O seletor mantém as vistas W21 e 2.5D disponíveis. [Créditos](../../public/world/CREDITS.md) · [Manifesto da revisão aferida](../evidencias/issue-150/manifest.json)

## Quartier Saint-Claire e atlas · implementação da #165

A planta francesa coloca a boulangerie, o Café des Tilleuls e o Bistrot du Marché em frente à praça de calcário. Peças de alvenaria, telhados de quatro águas, lucarnas e toldos recebem acabamento definido por lote. A Route des Champs passa por um riacho, campos de lavanda e trigo e o arco «Vers l’Allemagne». As seis estações da Campanha têm um acesso na planta. Os moradores oferecem falas francesas e vinculam papéis de desafio ao caderno francês.

O grafo deriva as estradas das saídas das plantas e valida também as ligações declaradas do atlas. A Alemanha e a França aceitam viagem. Espanha, Japão e China antiga aparecem como «Em breve». O mapa pausa a navegação da cena, indica a região atual e permite marcar uma saída ou viajar para `home` pelo mesmo fade. Um caderno sem região abre a Altstadt como visita se o aluno escolher o beta. «Voltar ao meu caderno» retoma as coordenadas seguras da região de estudo (agora persistidas, D-95), ou abre o 3D atual se o idioma ainda aguarda uma região. [Guia de regiões](../mundo-regioes.md)

### Ciclo 5 · Leitura da praça

A primeira montagem com a câmera da Altstadt mostrava o desenho do piso, mas cortava os telhados e deixava o toldo por cima da placa do café. A planta de Saint-Claire ganhou enquadramento mais aberto, alvo mais alto e inclinação menor. As placas comerciais subiram acima dos toldos. O contrato de câmera aceita os ajustes por planta e mantém o comportamento da Altstadt. [Capturas da França](../evidencias/issue-122/franca/)

### Ciclo 6 · Legibilidade das rotas e retorno

A primeira projeção do atlas deixava o ponto espanhol sobre o Atlântico. O contorno europeu e as posições dos nós foram revistos. A lista identifica o local atual com texto e `aria-current`, e o diálogo libera o foco no fechamento. Os testes distinguem marcar a saída, chegar caminhando e viajar para a praça pelo mapa. A volta ao caderno restaura o ponto seguro da sessão, enquanto a volta pela estrada chega no ponto fixo da fronteira. [Verificações da #165](../evidencias/issue-165/)

## Repositórios estudados no dossiê

- [INSPIRADO EM: marginsystems/the-lost-storm, `data/world.json` e `data/zones/`] Atlas declarativo e bordas baixas junto à câmera.
- [INSPIRADO EM: orion3dgames/t5c, `public/models/navmesh/`] Separação entre malha visual e superfície navegável por zona. O W22 usa grade.
- [INSPIRADO EM: NASA-AMMOS/3DTilesRendererJS, fila de streaming e descarte] Cancelamento de pré-carga obsoleta e liberação explícita de recursos.
- [INSPIRADO EM: playcanvas/engine, pipeline glTF] Combinação de Meshopt e Basis/KTX2 na variante servida pelo site.

As observações de código, links e licenças estão na [pesquisa de mundo e arte, §2.4](../pesquisa/issue-122-mundo-e-arte.md#24-referências-públicas-open-source-verificadas-o-que-aproveitar-de-cada-uma) e o uso por decisão consta em [FINDINGS](../../FINDINGS.md#referências-de-arquitetura-do-w22).

## Divisão e checklist (D-07)

| Parte | Arquivos sob sua responsabilidade | Interface |
|---|---|---|
| t4 · motor | `src/lib/world/{region,regionLegacy,navigation}.ts`, validação e testes correspondentes, `src/views/worldConnected/{engine,streaming,input}.ts` | Montagem/desmontagem, seleção de destino, controle e eventos transitórios de proximidade/viagem; recebe catálogo e fábrica visual injetados. A entrega inclui a fábrica provisória, a estrada de teste e o seletor funcional |
| t5 · visual e Alemanha | `src/lib/world/regions/de-altstadt.ts`, `src/views/worldConnected/visual/`, `scripts/world/build_region.mjs`, `server/static.mjs`, `public/world/CREDITS.md` | Fábrica visual W22, catálogo e assets, paleta alemã, saída para `fr-saint-claire`; valida budgets e mantém script do Artifact como única via de embed do kit |
| t6 · França, atlas e UI | `src/lib/world/regions/fr-saint-claire.ts`, `src/lib/world/{regionCatalog,atlas}.ts`, `src/views/worldConnected/{ConnectedWorld,WorldAtlas}.tsx`, `src/views/{CampaignRpg,World3D}.tsx` | Compõe motor e visual, registra as plantas, contrato de retorno e isolamento, preferências e fallback. Controle de vista de W21 aceita modo externo para evitar seletor duplo |
| t7 · revisão | `docs/evidencias/issue-122/`, checklist desta spec | Evidências de estudo, licença, peso e desempenho |

Nenhuma parte tem dependência de alteração em `src/lib/fsrs.ts`, `src/lib/schedule/**`, `src/lib/events.ts`, `src/contracts/**` ou `src/lib/agentInbox.ts` (D-43). W21 preserva seu motor, seus dados e seus testes.

- [x] Confrontar dossiês e fixar escopo, contratos, limites e responsabilidades ([t3](../missoes/issue-122/t3.md)).
- [x] t4 valida plantas, grafo de saída e chegada, conectividade e acesso a estações e moradores. Testa navegação, descarte, ida e volta, corrida entre carregamentos e recuperação de falha no destino. [Evidências da #134](../evidencias/issue-134/README.md)
- [x] t4 demonstra a opção por idioma, o fallback, o Artifact offline e a travessia Altstadt ↔ Landstraße em desktop e celular emulado. [Capturas](../evidencias/issue-122/motor/) · [Peso](../evidencias/issue-122/peso.md)
- [x] t5 preserva estações, falas e missões na Altstadt. [Evidências da #150](../evidencias/issue-150/)
- [x] t6 registra a França, o atlas, os controles da Campanha e o guia de regiões. [Guia](../mundo-regioes.md)
- [x] t6 verifica a travessia a pé nos dois sentidos, a viagem pelo mapa, a volta ao ponto seguro, as falas de visita, a entrada em Cards pelo caderno francês e o isolamento dos dados. [Verificações da #165](../evidencias/issue-165/)
- [x] t6 preserva os atalhos de missões do caderno quando a região de origem não tem moradores com missão. A regressão abre as três missões em Saint-Claire e verifica o acesso ao caderno francês. [Verificações da #165](../evidencias/issue-165/travessias.json)
- [x] t6 mede peso e quadros do Saint-Claire em Chromium e verifica ida e volta no Artifact offline, abaixo de 16 MB e com zero requisições a `/world/`. [Medições da França](../evidencias/issue-122/franca/medidas.json) · [Ensaio offline](../evidencias/issue-165/artifact.json)
- [x] t5 registra os dois ciclos da Altstadt, com capturas equivalentes, peso e contadores Chromium.
- [x] t6 registra os ciclos de enquadramento e legibilidade do atlas. [Capturas e medições](../evidencias/issue-122/franca/)
- [ ] t7 mede tamanho com cache frio, HTML em bytes, draw calls/triângulos com todos os passes e FPS médio e tempos de quadro p50/p95 em Android médio físico, em percurso da praça à fronteira, com pelo menos 60 s no Leve. Registrar aparelho, viewport, modo e DPR. Em desktop e largura 390 px, reproduzir câmera/leitura e comparar capturas. SwiftShader serve para contagens e regressões relativas.
- [ ] t7 repete dez travessias e verifica estabilização dos contadores de recursos, sem terceira região em RAM nem segunda cena na GPU. Testa cancelamento, pacote ausente, falha do motor e Artifact offline com requisições externas bloqueadas.
- [ ] t7 verifica que visita passiva e retorno não leem/gravam o idioma visitado nem alteram FSRS, eventos, XP ou seleção; ações narrativas explícitas registram somente a evidência da língua da fala (D-95/D-96); reproduz entrada em atividade normal da Campanha. Confere créditos, licenças, hashes, `npm run check && npm run build` e evidências em `docs/evidencias/issue-122/`.

**Próxima ação.** t7 faz a revisão independente e a medição em aparelho físico. Os três itens da t7 seguem abertos até essa rodada. Os quadros da #165 foram medidos em SwiftShader, por software.


## Lugares, interiores e persistência (#317)

**Fatia t1 (#327), D-95.** A árvore pura de `places.ts` liga `de` (Deutschland) → `de-freiburg` → `de-altstadt` (Münsterplatz) → `de-altstadt/lot/<id-do-lote>` (estabelecimento) → região interna. O primeiro interior é `de-altstadt/apotheke`, Verkaufsraum. França → `fr-saint-claire` permanece disponível. Cada nó tem nome no idioma local, rótulo em português, idioma, endereço de jogo, região e ponto de entrada. Os números das casas são **fictícios, estáveis**; não são endereços postais reais nem afirmação de uma planta histórica exata. IDs não mudam ao trocar nome, fachada ou ordem de cadastro. A praça aponta para `LUGARES.muensterplatz`, o arquivo para `LUGARES.archiv`, e o Gasthaus tem a referência `weinstube` quando o lote entrar. Novos bairros entram nos metadados `AREAS`, não em condicionais do motor. Breadcrumb e validação são derivados da árvore; a localização espacial salva é o bairro no exterior ou o interior de fato carregado.

### Contrato para fachadas e interiores seguintes

- A t2 é dona de `de-altstadt.ts`, `visual/buildings.ts` e `visual/props.ts`. t1 não copia coordenadas desses arquivos: preserva os IDs `arquivo`, `biblioteca`, `apotheke`, `baeckerei`, `radio`, `klinikum`, `gruender`, `ginasio`; quando t2 acrescentar `muenster`, `gasthaus`, `kaufhaus`, seus lugares já têm metadados. Os lotes presentes são os que entram na árvore.
- Uma sala em `regions/interiors/` é uma planta normal com `kind: 'interior'`, `parent` (ID da região externa), `parentLot` e receita `InteriorRecipe`. Em `regions/interiors/index.ts`, registrar `{ parent, lotId, make(lot) }`. `connectInterior` compõe a porta da rua sem editar a planta-mãe. Cada lote tem uma entrada nesta fatia; o atlas recebe **somente** as regiões externas e suas ligações não-porta. A porta dentro aponta exclusivamente ao pai.
- O ponto de interação externo usa `lot.door` quando declarado; senão deriva `bounds.center + frente × (depth/2 + 1,4 m)`. Frente é +z local girado por `bounds.yaw` (sen yaw, cos yaw). Preservar a folga de colisão e a calçada até 1,25 m para fora desse ponto. O par usa `pair` com o ID exato da contraparte, `toSpawn` exclusivo e `arrivalYaw`. A saída traz o jogador à calçada da mesma porta, 1,25 m para a frente, virado para a rua. O raio do gatilho é 0,65 m (avatar 0,35 m). Na sala, a parede sul tem batente em `doorX`; o alvo está em `z = depth/2 − 0,9` e `home` está fora de todos os gatilhos.
- `regionValidation.ts` rejeita porta sem par, entrada por outra região, nó de atlas interno, retorno que não corresponde ao lote e ponto bloqueado/inalcançável/em gatilho. A navegação usa a planta dos móveis como obstáculos; a apresentação monta piso ladrilhado, paredes recortadas, porta, balcões, estantes, mesas, armários e avisos com receitas em `visual/interior.ts`. O kit de personagens é o existente; sem binários novos.
- Portas são ações explícitas de proximidade (`F`, `Enter`, «Entrar»/«Sair»). Clicar/tocar na fachada caminha até ela, e o prompt aparece; não autoatravessa. Estradas e portais antigos continuam automáticos. A lista de caminhos permite caminhar até a porta; o mapa-múndi fica indisponível dentro da sala até sair. Streaming usa pré-carga de uma vizinha, uma cena GPU por vez, fade opaco, cancelamento e recuperação do último local seguro em caso de falha. O HUD anuncia lugar/breadcrumb (`aria-live`), mostra cartão de chegada, texto de carregamento e devolve foco ao canvas; o movimento reduzido elimina os fades.
- Alvos de atividade são `(placeId, targetId)` em `worldConnected/activities/registry.ts`, com painel React por importação tardia. Registrar novo painel ali (não editar `ConnectedWorld.tsx`); para placa/objeto, declarar `prop.access`; para conversa, `resident.at`. IDs de alvo dentro do lugar devem ser distintos. A Apotheke tem Frau Vogel (`frau-vogel`) e o aviso `oeffnungszeiten`, com alemão offline, glosas até A2 e horários explicitamente fictícios. Pedir lenços, perguntar horário ou localizar o aviso de plantão são ações narrativas, sem compra real, card, moeda, XP ou conselho clínico. W21 e estações sem sala permanecem como antes.

### Local do jogador (D-95)

`location.ts` usa `localStorage` no namespace `l-<lang>/game/world-location` (escolha por aparelho/navegador, como `world-view`; não é o armazenamento do RPG textual nem um documento sincronizado). Esquema v1: `{ version: 1, placeId, regionId, point: { x, z }, yaw, returns: [ ... ] }`. A pilha tem no máximo a origem da visita e, por cima, a calçada da porta da sala. O retorno da porta é recalculado pelo par atual ao carregar: se a t2 mover a fachada, não volta às coordenadas antigas. O ponto salvo é o último navegável **fora de todos os gatilhos**, com orientação. Atualiza em memória a cada movimento seguro; grava no máximo a cada 750 ms durante movimento, imediatamente na chegada confirmada, na pausa/saída, e em `visibilitychange`/`pagehide`. Uma tentativa abortada ou falha de montagem não grava o destino. Ao carregar, versão, IDs, relação lugar/região, finitude, colisão, alcançabilidade e gatilhos são conferidos; local removido/inválido cai em `home`. Retorno de visita inválido cai no `home` do caderno. Não grava dados no idioma visitado. «Voltar ao meu caderno» também funciona a partir de uma sala de uma região visitada: sai pela porta ao pai e só depois retorna pelo streaming à origem guardada. O caminho pela estrada continua usando o spawn da estrada. Storage bloqueado permite jogar na sessão; não há promessa de retomada entre dispositivos.

### Checklist da t1

- [x] RPG-01/15: árvore, IDs, endereço de jogo, vínculo com rotinas, validação pura e catálogo extensível.
- [x] RPG-02/04: porta por ID do lote, sala caminhável com colisão, spawn e retorno seguro à mesma calçada; sem alteração nos arquivos reservados para t2.
- [x] RPG-04/24: Frau Vogel e placa com interação textual offline e glosa A0–A2, registro de atividades independentes de estudo.
- [x] RPG-01/18: local do caderno v1, recarga interior/rua/visita, saneamento, pilha e botão de retorno; isolamento do progresso.
- [x] UX de prompt por tecla/toque, cartão de chegada, carregamento, foco, anúncio e movimento reduzido.
- [x] Testes vitest de lugares, portas, ida/volta, persistência e streaming; jornada real desktop 1280×800 e celular emulado 390×844 nas [evidências da #327](../evidencias/issue-327/) (também em [#317/t1](../evidencias/issue-317/t1/)).
- [x] t2: planta/fachadas da Münsterplatz; r2t3: roteiro; r2t4: palco Freiburg, demais interiores e rotinas do relógio em cima desse contrato.
- [x] r2t5 (#381): viagem contextualizada pela Haltestelle/trem e ato francês (D-96, abaixo).
- [ ] r2t6/7: direção da jornada integrada, benchmark físico e revisão. Não são requisitos encerrados do backlog.

**Próxima ação da #317:** r2t6 dirige a jornada integrada e os ajustes criativos; r2t7 revisa a experiência e o desempenho. O playtest físico e a revisão independente permanecem abertos; as medições de Chromium com SwiftShader não representam aparelho físico.

### Palco do relógio em Freiburg (#359, r2t4)

Fatia narrativa de RPG-01/02/03/04/08/16/17/23/24: encenar o roteiro da #333 sem substituir a quest. [Contrato e passagem a t5](../../src/lib/world/story/README.md#palco-alemão-materializado-359-r2t4). Endereços/retornos de D-95 preservados. Três novos lotes na mesma região; quatro novos interiores (oficina, antiquário, Leseraum e Weinstube). Não altera a planta W21 nem os dados de estudo. O inventário, as operações, a proveniência, as evidências por língua da fala, o vínculo e o Run mantêm os caminhos D-91. A posição continua no namespace D-95 do caderno ativo; liberdade de explorar antes/durante/depois da história.

- [x] Validar planta dos novos móveis, alvos, spawns e pares de porta; a sala lateral é anexo de fachada própria, não acesso pelo balcão nem pelo atlas.
- [x] Motor de quest único, opções por alvo/rotina/calendário, ações guiadas no próprio lugar, gravação/pontes com Diário e idempotência testadas.
- [x] Visual de feira aberta/fechada, cópia de rua e campainhas; dentro, sempre livre a leitura/saída. Recuperação se local espacial e nó do Diário divergirem.
- [x] Memória de custódia pelo inventário/flags/operação, mudança de vitrine e saudação, coda com dias jogados. Projeção em vez de flags de render; sem novos binários ou recompensas ambientais.
- [x] r2t5: trem/ato francês e retorno físicos, continuação das rotinas e dos detalhes franceses.
- [ ] r2t6/7: direção da jornada, revisão independente, áudio e hardware real. Não declarar RPG-03/08/14/18 concluídos globalmente por esta fatia.


### Linha regional, ato francês e reencontro (#381, r2t5/D-96)

Fatia de RPG-01/03/04/08/15/16/17/18/23/24. O mesmo ID de região e a mesma quest do relógio continuam válidos; nenhuma alteração no formato do Run ou do inventário. O percurso pode ser feito por trem sem mapa ou Diário, e também sem a pista.

- [x] Manifesto de plataformas, spawns e `rail` no checkpoint D-95; redutor/testes de ida, volta, estados intermediários, skip, reload, cancelamento e validação de identidade.
- [x] Pré-carga de bytes, uma cena WebGL por vez, cobertura/loading, rollback/retry e interlúdio interativo sem binários adicionais; local e fim do percurso confirmados na mesma gravação.
- [x] Archives/Bibliothèque/Boulangerie com portas pareadas, retornos seguros, rotinas de Nadia/Inès/Lucie e alternativas físicas. O álbum opcional não tem marcador obrigatório. As duas conclusões e a memória/vitrine/saudação reutilizam o grafo, não um save de arte.
- [x] Preservar caderno ativo, perfis CEFR por idioma, atividades antigas dentro das salas e namespace de evidência. Suspender o contador genérico de tempo durante visita/vagão (não atribuir francês ao alemão).
- [x] Jornada real em Chromium com toque: pista → vagão (reload) → Gare → álbum → Archives (reload dentro da sala) → Lucie/escolha → trem abreviado → Haltestelle → reencontro, memória e reload. Viagem livre nos dois sentidos com caderno francês, e retorno ao Cards. [Capturas, reprodução e limites das medidas](../evidencias/issue-381/README.md).
- [ ] r2t6/7: revisão de direção e teste integrado em aparelho físico, inclusive áudio nativo, passagem repetida e medição longa; seguir os limites abertos da W24, sem declará-la concluída só por esta fatia.

## Travessia por lugar (#427)

**RPG-18 — A encomenda das mirabelas.** Freiburg → banca de Odile na Place du Marché, ou armário autorizado de Marcel no Café des Tilleuls → Freiburg. Uma etiqueta antiga pode levar à padaria; a indicação corrigida no quiosque recupera a rota sem perder a caixa. Interação no Mundo (beta) pelo palco da quest; o Diário apenas indica o local. A estrada, o atlas e o trem livre mudam o checkpoint do caderno ativo, jamais a custódia. As variantes A0/A1 e B1 e cinco degraus de ajuda usam a língua do diálogo; o favor usa a memória do morador na mesma língua.

- [x] RPG-18 (#424 t3): quest multirrota com ida e volta por lugar, proteção da custódia e alternativa física independente do expediente; pista no HUD e no atlas, ajuda, memória e retorno após recarga. Contrato das nove combinações de transporte e falhas entre gravações em `src/lib/world/story/travessia-saint-claire.test.ts`.
- [ ] #424 t4: revisar a integração do elenco e missões locais franceses (#425/#426), jogar o circuito combinado, medir o Leve em percurso e validar a última milha antes de publicação. Sem alterar o arco do relógio.

**Evidências t3:** [issue-427](../evidencias/issue-427/) · [travessia da missão 424](../evidencias/issue-424/travessia/).
