# Plaza Mayor espanhola · issue #115

`ES_WORLD` ("Plaza Mayor") é a segunda cidade completa, depois da Altstadt alemã. Usa os mesmos usos do alemão: estações da Campanha (`arquivo`, `biblioteca`, `radio`, `praca`, `ginasio`, `arena`) e missões existentes (`consulta`, `pitch`, `mercado`), com placas em espanhol (Archivo, Biblioteca, Farmacia, Panadería, Radio, Hospital · Urgencias, Centro de Innovación, Gimnasio, Mercado, Escenario, Metro / Plaza Mayor). A cena leve reutiliza o kit atual com reboco quente e telha de terracota (`plain`/`brick`/`funk`/`klinik`/`glass`); o pacote HD troca quatro casas do lado norte por fachadas fotográficas de pedra com arcadas no térreo e sacadas nos andares.

## Candidatos HD avaliados no Objaverse (CC0/CC BY)

| # | uid | licença | autor | tamanho (GLB original) | decisão |
| --- | --- | --- | --- | --- | --- |
| 1 | `959f9012d65a4f15ba0f809f05fd7d1c` | CC BY 4.0 | abscisa3d | 84,8 MB | rejeitado: tema espanhol perfeito (Corral de Comedias de Almagro, na Plaza Mayor), mas escaneamento enorme inviável para o HD |
| 2 | `9300bd658aa8457fae6236d61248d4a7` | Editorial (Sketchfab) | miguelbandera | — | rejeitado: licença Editorial e fora do Objaverse (Soportales plaza mayor de León não baixa pelo pipeline) |
| 3 | `4fa678329d0f4d4b883405562347a162` | CC BY-NC (Sketchfab) | GlobalDigitalHeritage | — | rejeitado: licença NC (Point Cloud Plaza Mayor de Almagro é nuvem de pontos, não malha de fachada) |
| escolhido | `cde0ef76b4ab482bad79d29fe5fb7a88` | CC BY 4.0 | Lost_Gecko | 3,37 MB → 3,01 MB convertido | escolhido: fachada de pedra com arcadas e sacadas (Bordeaux Flat 1 corner), mesma tipologia de bloco de praça uniforme |
| escolhido | `d390f8d7c3064060b03a753ec02c1da1` | CC BY 4.0 | Lost_Gecko | 3,09 MB → 3,00 MB convertido | escolhido: bloco de esquina em pedra com arcadas e sacadas (Bordeaux Flat 2 corner), para fundo da praça |

Por que os escolhidos: os escaneamentos espanhóis com licença livre são grandes demais (30–85 MB) ou NC/Editorial; os únicos pequenos com CC BY no Objaverse e com os três traços pedidos (arcadas, pedra, sacadas) são os dois blocos de Bordéus do Lost_Gecko, mesmo autor das casas de Troyes já usadas na Altstadt (pipeline metal-rough + gltfpack provado, ~3 MB cada). A escala HD foi ajustada (`scale 0.55`) porque os blocos têm 18 m e a planta é de 3 andares (~9 m).

## Prova de download e conversão

```sh
node scripts/world/hd_buildings.mjs /tmp/world_hd
```

Saída (resumo): 16 casas, incluindo `bordeaux-flat-1 3011 KB` e `bordeaux-flat-2 3000 KB`, manifest em `/tmp/world_hd/hd/manifest.json` com autor, licença CC-BY-4.0, bytes e sha256. Os GLBs ficam fora do Git (`public/world/hd` é gitignored, servido por `IDIOMAS_WORLD_DIR`); o Artifact segue com a cena leve procedural.

## Capturas no Chromium

Chromium 159.0.8154.6 no Ubuntu 24.04, **WebGL por software (ANGLE/SwiftShader)** — FPS não é representativo de GPU/Android. Motor real com `ES_WORLD`, câmera fixa da praça para o lado norte, modo Leve, 960×600. "Antes" bloqueia `/world/hd/*` com 404 (procedural); "depois" permite (HD).

| Antes (a pirâmide | Depois (o pirymide |
| --------------------------------------- | ---------------------------------------- |
| ![Plaza Mayor procedural](antes.jpg) | ![Plaza Mayor em HD](depois.jpg) |

Antes: reboco quente, telha de terracota, placas Archivo/Biblioteca/Farmacia (verde) e Panadería. Depois: as quatro casas viram foto de pedra com arcadas e sacadas; a placa continua; o chafariz vira o obelisco HD do pacote. Medido no SwiftShader: antes 116 draw calls / 33.332 triângulos, depois 86 / 61.768 (modo Leve, sem o HD do Poly Haven).

## Reprodução

```sh
npm run dev -- --host 127.0.0.1
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers /tmp/idiomas-115-bench/bin/python /tmp/shot_es.py
```

O script abre `/__bench115`, cria o motor com `ES_WORLD` e captura `antes.jpg`/`depois.jpg`.
