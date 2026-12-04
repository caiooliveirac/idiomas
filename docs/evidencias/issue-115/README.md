# Plaza Mayor espanhola · issue #115

`ES_WORLD` ("Plaza Mayor") é a segunda cidade completa, depois da Altstadt alemã. Usa os mesmos usos do alemão: estações da Campanha (`arquivo`, `biblioteca`, `radio`, `praca`, `ginasio`, `arena`) e missões existentes (`consulta`, `pitch`, `mercado`), com placas em espanhol (Archivo, Biblioteca, Farmacia, Panadería, Radio, Hospital · Urgencias, Centro de Innovación, Gimnasio, Mercado, Escenario, Metro / Plaza Mayor). A cena leve reutiliza o kit atual com reboco quente e telha de terracota (`plain`/`brick`/`funk`/`klinik`/`glass`).

## HD de prédios: adiado para quando houver fachada espanhola CC0/CC BY viável

Na primeira versão, o lado norte usava duas casas de pedra de Bordéus (CC BY) com arcadas e sacadas no pacote HD. Na revisão antes do merge, o HD de prédios saiu do `ES_WORLD`: as casas de Bordéus são mansardas parisienses — estreitas, com vãos entre elas — e não fecham a praça como uma Plaza Mayor; além disso o chafariz HD do pacote é um obelisco belga, não espanhol. Em vez disso, o `World` ganhou um campo opcional `hdProps` (lista de kinds de prop elegíveis para as trocas `HD_FOR`); o `ES_WORLD` usa `['lamp', 'tree', 'pine']`, então no site só árvores e postes trocam pelo modelo fotoescaneado e o chafariz continua procedural. O HD de prédios espanhol fica para quando houver fachada espanhola CC0/CC BY de tamanho viável.

## Candidatos HD avaliados no Objaverse (CC0/CC BY)

| # | uid | licença | autor | tamanho (GLB original) | decisão |
| --- | --- | --- | --- | --- | --- |
| 1 | `959f9012d65a4f15ba0f809f05fd7d1c` | CC BY 4.0 | abscisa3d | 84,8 MB | rejeitado: tema espanhol perfeito (Corral de Comedias de Almagro, na Plaza Mayor), mas escaneamento enorme inviável para o HD |
| 2 | `9300bd658aa8457fae6236d61248d4a7` | Editorial (Sketchfab) | miguelbandera | — | rejeitado: licença Editorial e fora do Objaverse (Soportales plaza mayor de León não baixa pelo pipeline) |
| 3 | `4fa678329d0f4d4b883405562347a162` | CC BY-NC (Sketchfab) | GlobalDigitalHeritage | — | rejeitado: licença NC (Point Cloud Plaza Mayor de Almagro é nuvem de pontos, não malha de fachada) |
| 4 | `cde0ef76b4ab482bad79d29fe5fb7a88` | CC BY 4.0 | Lost_Gecko | 3,37 MB → 3,01 MB convertido | rejeitado na revisão: Bordeaux Flat 1 corner é mansarda parisiense estreita com vãos; não fecha a praça como bloco espanhol |
| 5 | `d390f8d7c3064060b03a753ec02c1da1` | CC BY 4.0 | Lost_Gecko | 3,09 MB → 3,00 MB convertido | rejeitado na revisão: idem acima (Bordeaux Flat 2 corner) |

Os escaneamentos espanhóis com licença livre são grandes demais (30–85 MB) ou NC/Editorial; os únicos pequenos com CC BY no Objaverse e com os traços pedidos (arcadas, pedra, sacadas) foram os dois blocos de Bordéus, rejeitados na revisão por não passarem de mansardas parisienses estreitas. `bordeaux-flat-1/2` saíram de `src/lib/world/hd-buildings.json` e de `public/world/CREDITS.md`; o `ES_WORLD` não tem mais `hd` em prédios nem casas de fundo HD.

## Prova de download e conversão

```sh
node scripts/world/hd_buildings.mjs /tmp/world_hd
```

Gera o pacote HD de casas (sem os Bordeaux agora). Os GLBs ficam fora do Git (`public/world/hd` é gitignored, servido por `IDIOMAS_WORLD_DIR`); o Artifact segue com a cena leve procedural. No site, as trocas `HD_FOR` respeitam o `hdProps` do mundo: no `ES_WORLD` só postes e árvores, nunca o chafariz.

## Capturas no Chromium

Chromium 159.0.8154.6 no Ubuntu 24.04, **WebGL por software (ANGLE/SwiftShader)** — FPS não é representativo de GPU/Android. Motor real com `ES_WORLD`, câmera fixa da praça para o lado norte, modo Leve, 960×600. "Antes" bloqueia `/world/hd/*` com 404 (procedural puro); "depois" permite (cena leve + árvores/postes HD).

| Antes (cena leve) | Depois (cena leve + árvores/postes HD) |
| --------------------------------------- | ---------------------------------------- |
| ![Plaza Mayor procedural](antes.jpg) | ![Plaza Mayor com árvores e postes HD](depois.jpg) |

Antes: reboco quente, telha de terracota, placas Archivo/Biblioteca/Farmacia (verde) e Panadería, chafariz procedural. Depois: a mesma cena leve, mas árvores (`island_tree_01_lite`) e postes (`street_lamp_01`) viram modelos fotoescaneados do Poly Haven; o chafariz continua procedural (o obelisco HD ficou de fora pelo gate `hdProps`) e não há casas HD. Medido no SwiftShader (modo Leve): antes 127 draw calls / 33.540 triângulos, depois 130 / 6.521.826 (o HD do Poly Haven das árvores é pesado: ~300 mil triângulos por árvore).

## Reprodução

```sh
npm run dev -- --host 127.0.0.1
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node /tmp/shot_es.mjs http://127.0.0.1:5173
```

O script abre `/__bench115`, cria o motor com `ES_WORLD` e captura `antes.jpg`/`depois.jpg` (o "depois" usa o pacote HD em `public/world/hd/`, com `street_lamp_01`, `island_tree_01_lite` e `tree_small_02_lite` do Poly Haven em 1k).
