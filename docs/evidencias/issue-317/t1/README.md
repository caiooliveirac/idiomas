# #327 · Lugares, portas e persistência — #317/t1

Capturas da aplicação real, **Mundo (beta)** na Campanha, no modo Jogar. Não há mockup, teleporte de teste nem alteração das coordenadas do jogador pelo script. O cenário externo é o que estava na branch de t1 (a nova praça/fachadas da t2 está em outra branch). Os scripts leem o diagnóstico DEV da cena para comparar coordenadas e projetar cliques; a entrada, movimento, interação e viagem usam os controles reais.

## Jornada desktop e celular

Chromium 159.0.8154.6, ANGLE/SwiftShader (WebGL por software no servidor, **não** GPU ou aparelho físico). Desktop 1280×800, teclado F e cliques; celular emulado 390×844, ponteiro grosso/toque, `prefers-reduced-motion: reduce`. Caderno de alemão em A2. O único dado inicial preparado é o perfil/preferência beta; a coordenada é gravada pela aplicação durante a jornada.

| Etapa | Desktop | Celular |
|---|---|---|
| Porta da Apotheke e prompt Entrar | [01](desktop-01-porta.jpg) | [01](celular-01-porta.jpg) |
| Fade e carregamento | [02](desktop-02-transicao.jpg) | [02](celular-02-transicao.jpg) |
| Cartão de chegada e breadcrumb | [03](desktop-03-chegada.jpg) | [03](celular-03-chegada.jpg) |
| Sala caminhável, balcão, prateleiras, porta e Frau Vogel | [04](desktop-04-interior.jpg) | [04](celular-04-interior.jpg) |
| Atendimento, escolha de pedido em alemão e glosa | [05](desktop-05-atendimento.jpg) | [05](celular-05-atendimento.jpg) |
| Placa de horários e Notdienst fictício | [06](desktop-06-horarios.jpg) | [06](celular-06-horarios.jpg) |
| Dentro, antes de recarregar | [07](desktop-07-interior-antes-reload.jpg) | [07](celular-07-interior-antes-reload.jpg) |
| Dentro, depois de recarregar | [08](desktop-08-interior-depois-reload.jpg) | [08](celular-08-interior-depois-reload.jpg) |
| Saída na calçada da mesma porta, olhando para a rua | [09](desktop-09-saida-na-calcada.jpg) | [09](celular-09-saida-na-calcada.jpg) |
| Praça, em outro ponto, antes de recarregar | [10](desktop-10-praca-antes-reload.jpg) | [10](celular-10-praca-antes-reload.jpg) |
| Praça, depois de recarregar | [11](desktop-11-praca-depois-reload.jpg) | [11](celular-11-praca-depois-reload.jpg) |
| Visita Saint-Claire, depois de recarregar | [12](desktop-12-visita-depois-reload.jpg) | [12](celular-12-visita-depois-reload.jpg) |

![Entrada desktop](desktop-01-porta.jpg)

![Interior desktop](desktop-04-interior.jpg)

![Entrada celular](celular-01-porta.jpg) ![Interior celular](celular-04-interior.jpg) ![Saída celular](celular-09-saida-na-calcada.jpg)

**Verificações em [jornada.json](jornada.json).** Na planta aferida, a porta está em (x=0; z=−10,1) e o retorno na calçada em (x=0; z=−8,85), yaw=0 (para a rua), a 1,25 m do gatilho (raio+avatar=1,0 m). O ponto interno antes/depois do reload coincide exatamente, assim como o ponto da praça (não `home`). A visita francesa reabre em (0,8; 3,7), e «Voltar ao meu caderno» retoma exatamente o ponto de origem da praça. O script verifica ausência de reentrada automática, foco no canvas na chegada, segunda travessia sem atraso artificial, pilha de retorno, nenhum acesso ao namespace francês e nenhuma alteração em cards/eventos. Erros de página/WebGL capturados: zero nos dois perfis concluídos.

A primeira captura de transição segura o download **local** de `woman.glb` até registrar o estado de carregamento. A cena é real e a segunda entrada usa o kit já em cache, sem atraso. O aviso de desempenho não muda mais a altura do canvas, evitando que um toque perca o alvo pela mudança de layout.

## Medidas indicativas da sala (Leve)

Amostra de cerca de 3 s de intervalos entre `requestAnimationFrame`, cena real parada, DPR efetivo 1, SwiftShader em servidor compartilhado. Não é medição de GPU isolada nem prova de 30 FPS em Android físico.

| Medida | Desktop | Celular emulado |
|---|---:|---:|
| FPS médio (amostra curta) | 3,63 | 13,37 |
| Tempo de quadro p50 / p95 (ms) | 233,4 / 500 | 66,7 / 149,9 |
| Draw calls máx. | 39 | 39 |
| Triângulos máx. por quadro | 25.796 | 25.796 |
| Geometrias residentes (contagem) | 39 | 38 |
| Texturas residentes (contagem) | 26 | 26 |
| Entrada com atraso controlado + captura (ms) | 3.226 | 2.547 |
| Entrada quente sem atraso (ms) | 3.184 | 1.282 |
| Saída para a rua (ms) | 1.898 | 2.441 |

As latências são ponta a ponta observadas pelo Playwright (acionar e esperar primeiro quadro do destino; incluem overhead do navegador/automação e renderização por software). Os tempos não equivalem ao fade de 150 ms em si. Draw calls e triângulos da sala ficam abaixo dos tetos W22 Leve (80/60.000); a meta de FPS real continua pendente da t5/t6 em hardware. O kit referenciado da sala soma **892.456 bytes** (`adventurer` e `woman`, já existentes); `artifactAddedBytes: 0`. Os demais objetos são procedurais.

## Visita a uma sala com caderno estrangeiro

O roteiro adicional usa a **Campanha normal** (não apenas Jogar em tela cheia), caderno francês A1 e perfil linguístico alemão A2. Viaja a Freiburg pelo atlas, entra na Apotheke, usa a conversa, fecha pelo Esc e recarrega já dentro da sala. Em `visita.json`, a pilha é `visit` (Saint-Claire) + `door` (calçada da Apotheke); o botão «Voltar ao meu caderno» sai pela região pai e retorna a (0,8; 3,7) com a pilha vazia. Nenhuma leitura/gravação do namespace alemão, cards/eventos inalterados.

[Atendimento em visita](visita-atendimento.jpg) · [Reload dentro em visita](visita-reload.jpg) · [Dados verificados](visita.json)

## Reprodução

```sh
npm run dev -- --host 127.0.0.1 --port 5167
export NODE_PATH=/usr/lib/node_modules/playwright/node_modules
export CHROMIUM_PATH=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome
node scripts/world/apotheke-e2e.mjs http://127.0.0.1:5167 docs/evidencias/issue-327
# Opcional: PROFILE=desktop ou PROFILE=celular para rodar apenas um perfil.
node scripts/world/apotheke-extra-e2e.mjs visita http://127.0.0.1:5167 docs/evidencias/issue-327
# Depois de npm run build:
node scripts/world/apotheke-extra-e2e.mjs artifact http://127.0.0.1:5167 docs/evidencias/issue-327
```

O script de jornada separa processos Chromium por perfil para liberar recursos no servidor compartilhado. Ambos os scripts bloqueiam rede externa. Os JPEGs têm o tamanho de viewport solicitado e menos de 500 KB cada. A pasta `docs/evidencias/issue-317/t1/` contém a mesma evidência para a integração da missão.

## Verificação de código e build

- Testes direcionados de `places`, `doors`, `location`, atlas, câmera e streaming: **34/34** em seis arquivos; registro lazy de atividades + lugares: **5/5** em dois arquivos.
- `npm run check && npm run build`: **verde**; TypeScript e lint sem erros, Vitest **124 arquivos**, **1.452 testes passaram, 3 pulados** (1.455 no total). Build local concluído.
- `dist/index.html`: 3.355.076 bytes; `dist/artifact.html`: **8.922.202 bytes**, abaixo do teto de 16.000.000. Sem publicação/deploy.

## HTML do Artifact offline

Roteiro `apotheke-extra-e2e.mjs artifact`: carregou o HTML de build em Chromium com **todas** as requisições externas ao documento bloqueadas. Caminhou até a porta, entrou, falou com Frau Vogel, escolheu o pedido, recarregou dentro e saiu na calçada (0; −8,85), orientação 0. Pilha vazia ao sair; checkpoint interno idêntico antes/depois; sem mudança em cards/eventos, sem acesso a caderno estrangeiro e sem erros de página. O painel e o kit funcionaram sem requisições a `/world/`, `/src/` ou `/assets/`. As tentativas normais de fontes, ícone, pacote de língua e status de voz foram bloqueadas (listadas no JSON); não são necessárias para a atividade offline. Ensaio local do HTML, **não** execução no host publicado.

[Atendimento no Artifact](artifact-atendimento.jpg) · [Reload da sala](artifact-reload.jpg) · [Dados do ensaio](artifact.json)
