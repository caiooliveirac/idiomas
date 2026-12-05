# W21 · Mundo 3D por idioma (2026-12-03)

Pedido do Caio: a Campanha deixa de ser 2.5D e vira 3D de verdade. Boneco de qualidade com boa mobilidade, um cenário por idioma com traços da cultura local, e moradores (NPCs) falando aquele idioma que entregam os casos de uso e os textos que o app já tem. Sem modelagem à mão: modelos prontos com licença que permite redistribuir. Começa pelo alemão (B2.1, foco em medicina) antes dos 25. Decisão: D-85. Ideias: I-163 a I-171.

## Plano curto

1. **Fatia vertical do alemão** (este PR): "Altstadt am Markt" em three.js, com o boneco animado, os seis prédios da Campanha (D-84) como prédios alemães, três moradores de missão (Notaufnahme, Gründerzentrum, Wochenmarkt) e os NPCs do `city.ts` falando alemão.
2. **Uso real**: o Caio anda na cidade no celular e no Mac, e as missões abertas pelos moradores viram evidência no log (W01). Ajustar câmera, velocidade e falas com o que ele disser.
3. **Salto de render** (feito, PR deste ciclo): humanos realistas do Quaternius, texturas PBR e céu HDRI do Poly Haven, ambiente PMREM, sombra suave, vidro que reflete o céu e pós-processamento no modo alto. Tudo CC0 e embutido no Artifact (7,4 MB).
3b. **Alta definição no site** (feito): pacote HD em `/world/hd` com objetos do Poly Haven (CC0) e casas fotográficas do Objaverse (Lost_Gecko, CC-BY), só no site; o Artifact fica com o kit leve.
4. **Interiores**: entrar na Notaufnahme vira uma cena própria (sala de triagem, Kabine 3) onde a missão `consulta` acontece em volta do paciente.
5. **Os outros 24**: uma planta por idioma, com prédios e placas da cultura local, na ordem do grupo A da lista do Caio (en, es, fr, it, zh, ja, ko, ar, ru). Até lá, cada idioma abre a cidade genérica, sem placa em alemão.

## Arquitetura (o que já é código)

```
src/lib/world/worlds.ts     puro: planta por idioma, falas no idioma-alvo, colisão, onde cada NPC fica, o que está perto
src/lib/world/kit.json      lista do kit 3D: autor, licença, origem, bytes e sha256 de cada arquivo
public/world/kit/*.glb      15 modelos CC0 (bonecos, carros, árvores, chafariz); créditos em public/world/CREDITS.md
public/world/tex/*.jpg      texturas PBR do Poly Haven a 512 px (cor, normal, arm)
public/world/env/           céu HDRI do Poly Haven: sky.jpg (fundo) e sky-env.hdr (luz de ambiente)
src/views/world3d/          three.js: textura em canvas (enxaimel, telha, placa, cartaz), montagem e motor
src/views/World3D.tsx       a tela: canvas, joystick, diálogo, missão embutida, escolha de aparência, volta ao 2.5D
server/static.mjs           /world/… com IDIOMAS_WORLD_DIR (ex.: /dados/world) antes de public/world
```

- **Sem react-three-fiber.** O motor é three.js puro, carregado por `import()` só quando a Campanha abre. O Artifact continua um arquivo só (2 MB com o three).
- **Os desafios continuam do `city.ts`.** O mundo só decide onde e como o morador fala. Aceitar leva à aba onde a evidência acontece; nada no mundo paga XP (D-03, D-35, D-84).
- **Missão dentro da cidade.** O morador de missão abre `Missions` embutida abaixo da cena (`initial` + `embedded`), com o mesmo motor de cenário do W06.
- **Falas.** No alemão, cada papel do `city.ts` tem nome e fala alemães (`DE_ROLE`, `DE_NAME`, `sayDe`); a bibliotecária cita o título do texto do dia, a domadora cita a palavra sanguessuga, a guarda cita a fera, o HP e a fraqueza. O botão 🔊 lê a fala com a voz do app. O desafio aparece em português embaixo (UI em PT; sem glosa a partir do B1).
- **Fallback em camadas.** Sem os `.glb` (Artifact sem os arquivos extras, rede): bonecos e árvores simples, a cidade continua. Sem WebGL ou com erro no motor: a cidade 2.5D do PR #100. O botão 3D/2.5D fica guardado no `localStorage`.
- **Render.** Ambiente PMREM do HDRI e fundo equiretangular; sol na direção do brilho do céu; sombra PCF suave que segue o boneco; fachada com mapa de rugosidade (vidro liso reflete o céu, parede fosca) e relevo de reboco ou tijolo; etiquetas numa cena à parte, desenhada por cima. No modo alto de desktop: MSAA, GTAO lendo a profundidade da própria cena e bloom leve; a queda automática tira primeiro o pós e depois a sombra.
- **Celular.** Pixel ratio no máximo 1,75 (1 no modo leve), sombra só no modo alto, qualidade cai sozinha depois de 3 s abaixo de ~30 fps, laço parado fora da tela e com a aba oculta, etiquetas em tamanho fixo de tela.

## Repositórios estudados

- [INSPIRADO EM: mentor-residencia, `src/components/HospitalHub.tsx` via a cidade 2.5D da D-84] prédios que abrem as abas e morador com balão de fala; aqui o balão virou diálogo no idioma-alvo com 🔊 e o prédio ganhou porta e fachada típicas.
- [INSPIRADO EM: KenneyNL/Starter-Kit-City-Builder (commit 4535092)] controles de câmera (WASD, roda para aproximar, arrastar para girar) e o chafariz `pavement-fountain`; lá a câmera é de construtor, aqui segue o boneco em terceira pessoa e não atravessa prédio.
- [INSPIRADO EM: allenai/objaverse (Hugging Face)] metadados com licença e autor de cada modelo do Sketchfab; daqui saiu a busca por casas de enxaimel CC-BY sem conta.
- [INSPIRADO EM: codepawl/quaternius-glb (Hugging Face)] a camada "objects" com GLB já em meshopt e os clipes preservados; daqui vieram os humanos, recompactados com `gltfpack -cc`.
- [INSPIRADO EM: netnetdev/net-forge, pacote `@netforge/asset-library-files@0.2.0`] o `NOTICE` com origem e licença por pacote; aqui virou `kit.json` com bytes e sha256 por arquivo e um teste que confere os dois.

## Ciclos (implementar → criticar → refinar)

### Ciclo 1
- Implementar: planta da Altstadt, motor three.js, bonecos do kit clonados com `SkeletonUtils`.
- Criticar (no Chromium): os bonecos sumiam e um borrão preto aparecia perto da câmera. A caixa do clone com esqueleto saía deitada (64 unidades), o boneco encolhia para 2 % e esticava. O chafariz vinha sem textura (`Textures/colormap.png` externo). Etiquetas de nome cobriam metade da tela quando o morador estava perto. Arbustos do kit ficavam pretos.
- Refinar: `skeleton.update()` antes de medir; `fit` devolve um grupo em metros (a água do chafariz deixou de herdar a escala); textura embutida no `.glb`; etiquetas em tamanho fixo de tela; arbusto e jardineira em geometria própria.

### Ciclo 2
- Criticar: as árvores continuavam pretas do lado da sombra e a câmera entrava na copa; os rótulos da aparência se sobrepunham a 390 px; faltava ver o build de produção sem os modelos (caso do Artifact).
- Refinar: o glTF sem `metallicFactor` vale metal = 1, que sem mapa de ambiente fica preto; metal zerado e sombreamento plano. Braço da câmera encurta ao cruzar um prédio, árvore/poste entre câmera e boneco some. Rótulos curtos (Viajante, Capuz, Paisana). Build servido sem `world/`: bonecos simples e cidade inteira; servido pelo `static.mjs`: kit completo.

### Ciclo 3 (salto de qualidade gráfica, pedido do Caio)
- Implementar: humanos do Quaternius (Animated Men/Women, Hugging Face `codepawl/quaternius-glb`, `gltfpack -cc`), texturas PBR e HDRI do Poly Haven (Hugging Face), HDRLoader + PMREM, `pbrMat`, pós-processamento.
- Criticar (no Chromium): o céu saía de cabeça para baixo (o EXRLoader inverte as linhas); o paralelepípedo ficava grande demais para o boneco; o GTAO desenhava as normais com os bonecos na pose de origem e manchava o chão atrás deles; as etiquetas também entravam na AO; o chafariz do kit ficava azul-claro contra o arenito.
- Refinar: linhas invertidas na conversão; ladrilho de 1,4 m; GTAO lê a `DepthTexture` do próprio desenho (os dois buffers do compositor dividem a mesma), sem segundo desenho; etiquetas numa cena de sobreposição; chafariz em arenito sem o mapa do kit.

### Ciclo 4 (alta definição no site, pedido do Caio: "ainda parece Minecraft")
- Implementar: pacote HD baixado no magalu pelo Remote Control (Poly Haven) e pelo `scripts/world/hd_buildings.mjs` (Objaverse); `hdManifest`, `hdObject`, troca de postes, árvores e chafariz, casas fotográficas no lugar das caixas de enxaimel, casas de fundo.
- Criticar (no Chromium): o manifest veio como `{items}` e com o mesmo id para a árvore e a versão _lite; as casas do Lost_Gecko vinham cinza (material spec-gloss, que o three.js não lê mais); o banco HD é um banco de igreja; a árvore HD tampava a câmera.
- Refinar: o manifest é lido pelo nome do arquivo; conversão para metal-rough com gltf-transform antes do gltfpack; banco continua o desenhado; raio de sumir maior para árvore HD; o chafariz virou o obelisco de Nivelles.

## Checklist

### Fatia vertical do alemão
- [x] Assets com licença verificada: Quaternius (adventurer, hooded-adventurer, worker, dragon-whelp) e Kenney (ambulance, sedan, tree-oak, tree-pine, fountain), todos CC0; origem, bytes e sha256 em `kit.json`; teste confere arquivo, licença e créditos
- [x] Textura do chafariz (Kenney, `Textures/colormap.png` externo) embutida no `.glb`, para servir de um arquivo só
- [x] Arbustos e jardineiras do kit trocados por geometria própria (o `.glb` deles ficava preto sem normais)
- [x] Árvores do kit: metal zerado e sombreamento plano (sem `metallicFactor` o glTF vale metal = 1 e a árvore ficava preta)
- [x] Altstadt: Fachwerk (Stadtarchiv, Stadtbibliothek, Apotheke com o "A" vermelho, Bäckerei), Funkhaus com antena, Klinikum com marquise e ambulância, Gründerzentrum de vidro, Turnhalle de tijolo, Marktbrunnen, Litfaßsäule com cartazes em alemão, Bühne, Wochenmarkt, placa da U-Bahn, tílias, bancos, postes, arena com o dragão da fera
- [x] Boneco: andar, correr (Shift caminha), rolar (Espaço), girar a câmera arrastando, roda/pinça para aproximar, tocar no chão ou no morador para ir até ele, joystick analógico no celular
- [x] Câmera não atravessa prédio; árvore, poste ou coluna entre a câmera e o boneco some enquanto atrapalha
- [x] Moradores animados viram para você e acenam; marca ! (desafio), ✓ (feito), ✦ (missão); pendência das portas (cards vencidos) flutua sobre a porta
- [x] Diálogo em alemão com 🔊, desafio em português e botão que leva à aba ou abre a missão embutida
- [x] Aparência escolhida e guardada por idioma em `l-<lang>/game/avatar` (parte da I-154)
- [x] Outros 24 idiomas: cidade genérica na cor do caderno, placas por pictograma e cumprimento no idioma; sem alemão na placa (teste)
- [x] `/world/` no `server/static.mjs` com `IDIOMAS_WORLD_DIR` antes de `public/world`, caminho validado
- [x] Testes: planta sem sobreposição, portas e moradores em chão livre, NPCs sem empilhar, falas alemãs sem rótulo em português, kit CC0 com sha256
- [x] Visto no Chromium (desktop 1280 e celular 390), com o kit e sem ele

### Depende de outra thread ou do Caio
- [x] Kit no Artifact: o Artifact recusou `.glb` como arquivo extra (v56); `scripts/artifact.mjs` embute o kit em base64 só no `artifact.html` (4,1 MB), visto no Chromium sem a pasta `world/`
- [ ] Republicar o Artifact com a página nova (thread "Trazer textos reais da web")
- [ ] O Caio andar na Altstadt no celular e dizer o que trava (câmera, velocidade, tamanho do joystick)

### Salto de qualidade gráfica (ciclo 3)
- [x] I-165 Humanos do Quaternius (Animated Men/Women: casual, terno, camisa, vestido, alternativa), CC0, via Hugging Face; jogador escolhe Ele, Ela, Viajante ou Capuz; Dr. Weber de jaleco branco sobre roupa azul
- [x] Texturas PBR do Poly Haven (paralelepípedo, telha, tijolo, grama, reboco), 512 px, registradas no `kit.json` com sha256
- [x] Céu HDRI do Poly Haven: fundo + luz de ambiente PMREM; névoa na cor do horizonte; sol do lado do brilho do céu
- [x] Sombra suave, vidro que reflete o céu, relevo de reboco e tijolo alinhado ao desenho
- [x] Pós-processamento só no modo alto de desktop (MSAA, GTAO pela profundidade, bloom); queda automática tira o pós antes da sombra
- [x] `/world/` do site serve também `.jpg` e `.hdr`; o kit inteiro (3,9 MB) vai embutido no `artifact.html` (7,4 MB, abaixo de 16 MB), visto no Chromium sem a pasta `world/`

### Alta definição no site (ciclo 4)
- [x] Pacote HD do Poly Haven (40 objetos CC0) em `/dados/world/hd`, com manifest (autor, fonte, sha256)
- [x] Casas fotográficas do Objaverse (Lost_Gecko, CC BY 4.0) por `scripts/world/hd_buildings.mjs`; créditos com autor e link em `/world/CREDITS.md` e link abaixo da cena; teste confere crédito de cada casa
- [x] Stadtarchiv, Stadtbibliothek, Apotheke e Bäckerei com fachada de foto; casas de fundo fecham a praça com colisão onde ficam no mapa
- [x] Postes, árvores e chafariz HD; café, barris, caixotes, vasos, lixeiras, hidrante e bueiros espalhados
- [x] Artifact sem o pacote: cena igual à do ciclo 3
- [ ] Ligar `IDIOMAS_WORLD_DIR=/dados/world` no site (espera o OK do Caio no servidor)
- [x] I-174 Pessoas realistas (MakeHuman CC0 + animações Quaternius CC0 no pacote HD; o kit estilizado continua no Artifact)

### Stadtarchiv estilizado (issue #105)

- Ciclo 1: o GLB entrou no lote do Arquivo. A checagem no navegador apontou beirais além da folga da câmera e a placa ganhou suportes no modelo. O encaixe passou a ser verificado pelo benchmark.
- Ciclo 2: as capturas equivalentes mostraram a fachada com profundidade e o primeiro benchmark apontou o custo dos triângulos no SwiftShader. A malha passou a omitir faces embutidas das travessas, usar planos nos detalhes das janelas e compartilhar a aresta da fiada de telhas.

- [x] GLB original CC0 no kit do site e do Artifact, com fallback para a casa procedural e precedência sobre a fotoescaneada no lote do Arquivo
- [x] [Auditoria, capturas, protocolo de benchmark e plano modular](../evidencias/issue-105/README.md)
- [ ] Medir a mesma vista em Android físico no modo Leve (I-171) antes de repetir o modelo pela praça. A referência arquitetônica desta issue se aplica ao alemão.

### Turnhalle em alta definição (issue #113)

- Ciclo 1: a "Victorian Factory" (paolo.mercoglia, CC BY 4.0, Objaverse) entrou no lote `ginasio`; a captura mostrou a chaminé de fábrica e o maquinário animado pela janela, com 181 malhas. O `hd_buildings.mjs` ganhou `drop` (malhas por nome, sem animação), e a casa caiu para 803 KB e 9 mil triângulos.

- [x] Galpão de tijolo com empenas e janelas em arco no lugar da caixa `brick`, placa e estação `ginasio` mantidas, fallback procedural sem o pacote ([capturas](../evidencias/issue-113/))
- [ ] Medir no Android físico junto com o resto do pacote HD (I-171)

### Piso e entorno HD no site (issue #145)

- Ciclo 1. As capturas de referência localizaram o descampado atrás da fileira norte e no corredor leste. A praça ganhou paralelepípedo próprio, as ruas foram desenhadas em torno dos lotes e os canteiros seguiram as árvores existentes. Os planos do piso passaram a ser recortados para dar desnível real entre rua, calçada e canteiro.
- Ciclo 2. A primeira comparação mostrou que os quarteirões de fundo tomavam a vista no limite norte e a sombra deixava o piso pouco legível. A fileira externa recuou, o reboco ganhou variação, o campanário ficou na segunda fileira e o céu, a luz de preenchimento e a sombra foram equilibrados. A rua leste termina antes da fachada existente.
- Ciclo 3. A inspeção do limite norte revelou que a árvore do canteiro aparecia ausente. As posições quantizadas do kit passaram a ser decodificadas antes da transformação em metros. O teste agora atravessa a copa perto do limite.

- [x] Praça, asfalto, calçada e grama com mapas 2K de cor, normal e ARM do Poly Haven (CC0), variação de escala e juntas no meio-fio.
- [x] Bueiros rasos, folhas, manchas e travessias desgastadas, agrupados em uma malha.
- [x] Quarteirões em dois anéis com coberturas, campanários e árvores do kit. Verificação do horizonte em toda a volta na Altstadt e na Plaza Mayor.
- [x] Luz e névoa ajustadas ao HDRI. O desktop Leve usa os materiais do kit para as zonas e mantém o entorno. Celular, Artifact e site sem pacote continuam com o cenário anterior.
- [x] Gerador `node scripts/world/hd_ground.mjs /dados/world`, créditos e [capturas e métricas](../evidencias/issue-145/README.md).
- [x] Integração do PR #158 com a main `347389c`: o índice HD compartilha a leitura do manifest com as máscaras dos figurantes (teste de contrato), e a [revalidação das duas cidades](../evidencias/issue-145/pos-merge/README.md) preservou as zonas, a sinalização, a luz e o fechamento do horizonte.
- [x] Nova integração com a main `0b79fa1`: conserva a câmera, resolução dinâmica, sombras de contato e tone mapping; calibra o bloom só da camada HD. [Capturas e métricas atualizadas](../evidencias/issue-145/main-atual/README.md), incluindo o Alto com pós-processamento e a checagem dos fallbacks.

### NPCs por peças (issue #138, teste)

- Ciclo 1: corpo base por sexo, 24 peças CC0 e 8 peles pelo `scripts/world/hd_parts.mjs`; sorteio por semente em `src/lib/world/parts.ts`. A primeira captura mostrou o boneco do kit: a semente de teste saía vazia e só as aparências `man/woman/…` entravam no sorteio. A semente passou a ser procurada em mais tentativas e todo morador com semente usa as peças.

- Ciclo 2 (ajustes do dono antes do merge): as capturas mostravam punho fechado no Idle (o retarget copiava os dedos da biblioteca de animação), a saia de camadas com buraco sob a barra (a máscara tirava a coxa atrás do pano) e os babados de cima furando o suéter. O gerador agora grava uma pose fixa de dedos semiabertos em todos os clipes do corpo base, a máscara da saia só tira o quadril (8 cm acima da barra para cima) e o cós de toda peça de baixo afunda 2 mm na pele acima da barra das blusas. O servidor passou a entregar `.webp` em `/world/` (achado P1 do Codex), com a tabela de tipos em `server/worldPath.mjs`.

- [x] Biblioteca em `<pasta>/hd/people/parts/` (2 corpos, 7 cabelos, 5 de cima, 4 de baixo, 4 sapatos, 4 presets de rosto, 8 peles), tudo no esqueleto `game_engine`, com manifest (autor, licença, origem, bytes, sha256, triângulos)
- [x] Sorteio determinístico por `idioma:id do morador`, tint por paleta, saia xadrez, teste de unidade
- [x] Materiais: pele 2K com relevo e `sheen`/`clearcoat`, tecido com `sheen` e normal map, olho com `clearcoat`, cabelo/sobrancelha/cílio com alpha
- [x] Celular (`coarse`) e Artifact: versão de um arquivo (I-174 ou kit)
- [x] [Peso por peça](../evidencias/issue-138/README.md): até 2,4 MB por NPC montado
- [x] `/world/` serve as peles `.webp` (teste em `server/worldPath.test.ts`, com o servidor de verdade)
- [x] Mãos relaxadas no corpo base; saia sem buraco e por baixo da blusa; praça com 6 sorteados nas capturas
- [ ] Triângulos: 42 a 55 mil antes da máscara (meta ~25 mil). Falta um corpo base decimado ou o proxy `female_generic`/`male_generic` como LOD
- [ ] Rodar o gerador no servidor (`node scripts/world/hd_parts.mjs /dados/world`) e o Caio comparar com a referência
- [ ] Bolsa e mais roupas (os pacotes CC BY `shirts02`, `pants02`, `hair02` têm peças melhores; pedem crédito por peça)

### Figurantes variados a partir das bases do Meshy (issue #156)

Quatro personagens do Meshy (`baker`, `base_m`, `base_old`, `base_young`) viram muitos figurantes sem gastar crédito: uma máscara de regiões gerada offline, a cor trocada no shader e as proporções mexidas no esqueleto.

- Ciclo 1: sorteio, shader e figurantes escritos contra um substituto sintético (`scripts/world/npc_standin.py`), porque o container do agente não tem os GLBs do Meshy nem a chave. A primeira captura apontou o que as máscaras precisavam (olhos fora da pele, calha entre ilhas) e a ordem das contas (altura pela pose de origem, largura depois).
- Ciclo 2: correções do pedido do Caio na máscara (barba de `base_m`, cardigã de `base_old` pela posição no corpo, emenda de pele escura) e no sorteio (ruivo acobreado).

- [x] Máscara offline: `scripts/world/npc_variants.py --mask-only` grava `<dir>/hd/people/<id>.regions.png` (512², índice por pixel: 0 outro, 1 pele, 2 cabelo, 3 camisa, 4 camada de cima, 5 calça, 6 sapatos) e a mediana de cada região; `meshy_npc.mjs --regions` ou `--regions-only` roda depois do merge, sem API e retomável; o manifest ganha `regions` e `regionMeans`
- [x] Sobrancelha no cabelo e olhos fora; cabelo dilatado só nas ilhas UV de cabelo; calha com o rótulo da ilha vizinha
- [x] `base_m`: cabelo abaixo dos olhos, na frente do rosto, volta para a pele; `base_old`: cardigã pelo tronco e braços; pele do rosto contígua
- [x] Shader (`src/views/world3d/variants.ts`): `onBeforeCompile` com a máscara em `NearestFilter`; pele por razão por canal com ganho de contraste quando escurece, resto por luminância vezes a cor nova; material por pessoa, textura e programa compartilhados
- [x] Sorteio puro com teste (`src/lib/world/variants.ts`): semente `idioma:id`, 4 bases, cabelo preto/castanho/ruivo/loiro (grisalho fora), 4 tons de pele, roupas por idioma (`de`, `es`, neutra), altura 0,92–1,08, ombro e quadril ±6% só nos ossos Hips/Spine2 (escala na matriz de bind, filhos não herdam)
- [x] Figurantes sem nome andando em percursos de chão livre; personagem de missão fica com o próprio modelo (a Frau Yilmaz não é recolorida) e figurante com a base dela não chega a menos de 8 m
- [x] Fallback: celular (ponteiro coarse), Artifact e pacote sem `regions` ficam como antes (sem figurantes)
- [x] [Capturas e medidas](../evidencias/issue-156/README.md) com o substituto sintético
- [ ] Gerar as máscaras dos 4 personagens reais numa cópia de `/dados/world` (`node scripts/world/meshy_npc.mjs <cópia> --regions-only`), conferir as imagens de conferência e só então copiar `*.regions.png` e o manifest para o pacote do site (o agente não tem os GLBs do Meshy; os perfis de cor vieram do teste offline)
- [ ] Rever no modelo real: barba de `base_m`, cardigã de `base_old`, emenda de pele escura e ruivo (as quatro falhas anotadas só puderam ser reproduzidas no substituto)

### Próximas fatias (abertas, com motivo)
- [ ] I-166 Interior da Notaufnahme com a missão `consulta` em volta do paciente
- [ ] I-167 Cenário do grupo A (en, es, fr, it, zh, ja, ko, ar, ru), um por PR, com placas e falas no idioma
- [ ] I-168 Fala do morador com a voz fixa do idioma (D-79) em mp3 gerado uma vez (D-76), em vez da voz do navegador
- [ ] I-169 Moradores que andam por rotas (padeiro abre a loja de manhã, rádio à noite) ligados à hora do dia do aluno
- [ ] I-170 Lemas do pacote nas placas e cartazes (i+1 ambiental): a Litfaßsäule mostra frases com 1 palavra nova do aluno
- [ ] I-171 Teste de desempenho num Android médio (meta: 30 fps no modo leve)

### Rejeitado (com motivo)
- ~~Pós-processamento no celular~~: o GTAO e o bloom dobram o custo do quadro; no celular a meta é 30 fps no modo leve (I-171)
- ~~GTAO com desenho próprio de normais~~: põe boneco com esqueleto na pose de origem e mancha o chão; a profundidade da cena basta
- ~~react-three-fiber/drei~~: soma peso e uma camada a mais ao Artifact de arquivo único, e o motor cabe em ~400 linhas de three.js
- ~~Modelos com licença CC BY ou de loja (Mixamo, Sketchfab)~~: a regra é CC0 ou licença que deixe redistribuir sem amarra; o Mixamo não deixa redistribuir o arquivo cru
- ~~Mundo aberto grande com streaming~~: 9 MB+ de modelos e celular quente. A [D-88](../../DECISIONS.md#d-88--mundo-conectado-por-regiões-pequenas-na-campanha) revê a rejeição para o [W22](W22-mundo-conectado.md), com regiões pequenas, uma cena ativa, uma vizinha em pré-carga e orçamento medido por região. O mundo aberto por chunks permanece rejeitado para preservar o custo no celular e o tempo de estudo.
- ~~XP por explorar, por falar com NPC ou por entrar em prédio~~: D-03/D-84, só evidência paga

## Crianças e animais (figurantes do Meshy, 04/12/2026)

Bases geradas no Meshy: `kid_girl` (8 anos, 1,28 m), `kid_boy` (11 anos, 1,45 m) e `dog` (vira-lata caramelo, quadrúpede),
em `/dados/world/hd/people/` e `/dados/world/hd/animals/` (kinds `person-ai` e `animal-ai`). Variações por máscara de regiões e semente, como os adultos.

**Regra de contrato (obrigatória):** criança é sempre NPC **residente** dentro de uma família, com um adulto responsável por perto
na simulação e na cena. Criança nunca entra em romance, comércio (vender, comprar, contratar, pagar) nem segue o jogador sozinha;
não é companheira, não recebe pedidos de busca fora da vista do responsável e não é alvo de nenhum sistema de afinidade.
Diálogo com criança é curto, simples e público (o responsável participa ou está no quadro). Testes de contrato devem barrar
qualquer quest, evento do diretor ou relação que viole isso.

Cachorro residente anda sempre com um dono figurante (coleira ou junto); o cão do jogador ou do vizinho é NPC âncora (nome e
identidade fixos, RPG-29). Clipes do cachorro: Idle (Dog-Idle01), Walk e Run (do rig), Wave = abanar o rabo, Interact = receber carinho.

## Luz e render (05/12/2026, frente gráfica separada)

Diagnóstico com capturas a 390 px (iPhone 13, tela 3x) e 1440 px: o celular desenhava a 1x ou 1,75x (pela contagem de núcleos)
sem antisserrilhado e sem sombra; o sol vinha de frente para a câmera inicial, então tudo o que se via estava na própria sombra.
Evidências em `docs/evidencias/luz-render/`.

- [x] Perfis puros em `src/views/world3d/renderProfile.ts` (testados): celular alto = até 2x, MSAA, sombra 1024 em ±15 m; leve = 1,5x sem sombra
- [x] Resolução dinâmica: o pixel ratio desce em passos de 0,125 até o piso antes de desligar pós ou sombra; sobe de volta quando sobra quadro
- [x] MSAA no canvas também no celular (GPU de ladrilho) e no Mundo (beta)
- [x] Sol de três quartos por trás da câmera (céu e luz giram meia volta juntos), ~44°; menos preenchimento (hemi 0,3, ambiente 0,6, sol 3,8)
- [x] Sombra presa à grade de texels; no celular o mapa é redesenhado um quadro sim, outro não
- [ ] Medir FPS num celular real (SwiftShader só dá proporção: 2x com sombra ≈ 3,4× o custo de 1x sem sombra em pixels)
- [x] Sombra de contato sob pessoas e bichos (`contactShadow.ts`, um quad por boneco): no lugar de AO no celular, ancora o pé no chão em todos os perfis
- [x] Celular no alto igual ao desktop (Caio, 05/12: "roda bem"): pós com AO, brilho e vinheta, sombra macia 2048 em ±20 m, até 2,5x, árvores HD; a resolução dinâmica segue como rede
- [x] Print do Caio no desktop (05/12, "baixíssima resolução"): névoa do pacote HD de 16–84 m para 45–170 m, supersampling 1,5x em monitor 1x, anisotropia no máximo da placa em toda textura
- [x] Conceito A (ART-BIBLE §3–4, 05/12): sol #FFD9A0 a ~32°, hemisfério #BFD8E8/#8A6A50, sombra tingida #5B5277 (`installTintedShadows`), AO forte, névoa quente 60–200 m, brilho só acima de 1; constantes em `ART` (engine.ts) e `LOOK`/`SHADOW_TINT` (grade.ts)
- [x] Tetos altos (ART-BIBLE v2, 05/12): sombra 4096 no computador, profundidade de campo leve (`dofPass`, lê a profundidade do compositor, desfoca só atrás do jogador)
- [x] Fim de tarde (pedido da direção de arte após a vitrine 3): vitrines do térreo acesas em âmbar e um calor fraco nas janelas de cima (`glow.ts`; fachada desenhada pela máscara de vidro do roughnessMap, casa de foto de Troyes pelo vidro escuro e frio lido num mipmap borrado, telhado e prédio de vidro de fora), cúpula das lanternas âmbar sem sombra, névoa dourada `#E8C893` de 42 a 190 m. Testado com o pacote HD de casas gerado na nuvem por `hd_buildings.mjs`; capturas em docs/evidencias/luz-render/fim-de-tarde-*.jpg
- [ ] Captura no site (1440 e 390 px) ao lado do conceito A: a nuvem não passa do Cloudflare Access
- [x] Correção de cor no pós do desktop (`grade.ts`: saturação 1,12 e vinheta leve antes do ACES)
- [x] Direção "Stylized Diorama" (05/12): calor e saturação no tone mapping (`installDioramaToneMapping`, custo zero, vale no celular); o passe do desktop ficou só com a vinheta
