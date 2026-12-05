# Auditoria AI-first e gasto de tokens (05/12/2026)

Pergunta do Caio: o projeto gasta tokens demais porque os agentes ficam em "loop visual" (capturas, idas e vindas subjetivas), o modo de falha 1 do RFC "Porque eu não uso GAME ENGINE para CRIAR JOGOS com IA"?

## Resposta curta: em parte

- **Medido** (painel `custos_e_desempenho` do Mission Control no magalu, 7 dias, números autodeclarados pelas CLIs, custo em preço de API, não o que a assinatura cobra): todos os repositórios somaram 432 execuções, 3,57 bilhões de tokens e ~US$ 1.313; o `idiomas` sozinho foi 59% (228 execuções, 2,43 bilhões de tokens, ~US$ 773). Quase tudo em 04 e 05/12.
- **Para onde vão os tokens:** 95 a 98% são *cache* (a mesma conversa reenviada a cada passo do agente). Codex: 11 milhões de tokens por execução, mediana de 25 min. Gemini: 15,6 milhões por execução. Claude Fable: 2,3 milhões. O custo cresce com **tamanho do contexto × número de passos**, não com o número de imagens.
- **Uma imagem custa pouco:** uma captura de 1440x900 vale ~1.600 tokens para o Claude (estimativa pela regra largura×altura/750, teto ~1,15 MP). Uma revisão de arte com 6 imagens ≈ 10 mil tokens, cerca de 0,1% de uma execução típica do Codex.
- **O que o loop visual custa de verdade:** rodadas e tempo. Em 05/12, das 10h38 às 14h23, saíram 5 vitrines de arte e ~26 PRs gráficos; cada rodada é uma sessão nova que relê regras e documentação. A captura no perfil Alto passa de 25 min no SwiftShader do magalu, e capturas simultâneas derrubaram sessões por falta de memória (PR #456). Missões com foco visual (#122, #141, #156, #317, #435) somaram ~US$ 190 dos ~US$ 773 (≈ 25%).
- **Os dois maiores desperdícios não são visuais:**
  1. **Falhas.** No `idiomas`, 68 de 228 execuções falharam (30%); o Codex teve 67% de sucesso em 192 execuções. Execução que falha gasta tokens e não entrega.
  2. **Contexto obrigatório gigante.** O CLAUDE.md mandava ler ROADMAP, DECISIONS, FINDINGS e (no RPG) `docs/rpg-visao-backlog.md`; a preferência registrada pede revisar `docs/INSIGHTS-CHECKLIST.md`. Juntos são ~310 KB ≈ 90 mil tokens (estimativa, ~3,5 caracteres por token) antes de qualquer trabalho, reenviados a cada passo. Daqui não dá para medir quanto cada CLI realmente lê: o painel não separa leitura de documento de leitura de código.
- **Fora do painel:** as threads do projeto (direção de arte, câmera, luz…) rodam como sessões do Claude e não aparecem no Mission Control. A cota semanal do Claude estava em 61% e a de 5 h em 54%; o roteador já desvia trabalho do Claude para o Codex por falta de folga.

## Onde o RFC se aplica e onde não

- **Não se aplica:** o repo já é texto puro, sem editor visual, cena serializada nem blueprint. O Three.js é a "biblioteca fina e consolidada" do vídeo (equivalente a OpenGL + utilitários), não uma engine com editor. Migrar para Unity/Godot seria ir na direção contrária ao vídeo.
- **Aplica-se, com outro nome:** a nossa "engine pesada" é o processo. (a) Documentação obrigatória enorme (modo 2 do RFC: metadado verboso poluindo o contexto). (b) Registros espalhados que obrigam a abrir muitos arquivos para uma mudança simples (fluxos abaixo). (c) Loop visual usado para o que um número resolve (modo 1). (d) Camadas de ponte (modo 3): orquestrador por issue, vitrine no magalu e Remote Control são pontes necessárias, mas cada uma é uma sessão a mais que recarrega tudo.

## 1. Dependências (package.json)

| Pacote | Classe | Por quê |
|---|---|---|
| `react`, `react-dom` | A | UI; os modelos dominam. |
| `three` | A | Biblioteca consolidada do jogo; 33 arquivos. Não substituir. |
| `pg` | A | Infra (Postgres do site), carregado sob demanda no servidor. |
| `@elevenlabs/client` | A | Protocolo de voz de terceiro; 1 arquivo, import dinâmico. |
| `motion` | B | 58 usos de entrada/saída em 10 telas; dá para trocar por transições CSS (~50 linhas). Não pesa em tokens: prioridade baixa. |
| `tailwindcss`, `@tailwindcss/vite` | A | Classes curtas (~3 por elemento), muito presentes no treino dos modelos. |
| `vite`, `vite-plugin-singlefile`, `typescript`, `vitest`, `oxlint`, `@types/*` | A | Build, teste e lint. |

Nenhuma dependência é classe C. O peso não está nas bibliotecas.

## 2. Os 3 fluxos com mais indireção

1. **Pessoa do jogo (NPC).** A Frau Keller aparece em ~40 arquivos fora de teste: `src/data/rpg/npcs/*.ts`, `src/data/personas.json`, `src/data/voices.json`, `src/lib/rpg/{residentes,routines,quest,stories,casa,luna,…}.ts`, `src/lib/world/{worlds,companion,presence}.ts`, `meshy-npcs.json`, `src/views/world3d/{build.ts,hud/marks.ts}` e vários packs. Não há uma ficha única "quem é esta pessoa" (nome, voz, persona, casa, rotina, modelo 3D, posição). Mudar o nome ou a rotina de alguém exige caçar em dezenas de arquivos.
2. **Nova história/frente do RPG (pack).** Ex.: família Hoffmann (#263) tocou 14 arquivos; cidade viva (#257), 13. Além do pack, é preciso registrar à mão em `curriculum.ts` (lista única de unidades), `stories.ts`, `routines.ts`, `quest.ts`, `validate.ts`, `Adventure.tsx`, na aba, e editar testes de outros packs (`pilotLines.test.ts`, `misterio-pao.test.ts`) que importam as falas de cada pack uma a uma.
3. **Ajuste visual da praça.** As constantes do visual estão espalhadas: `ART` em `engine.ts` (895 linhas), `LOOK` em `grade.ts`, `renderProfile.ts`, `painted.ts`, `glow.ts`, `camera.ts`, `build.ts`, `worlds.ts`. E a única prova aceita é a captura do site (25 min no SwiftShader). Resultado: muitas rodadas curtas, cada uma com sessão, captura e revisão.

## 3. Plano incremental (sem reescrita)

Em ordem de retorno por esforço. Cada passo é um PR pequeno.

1. **Política de contexto e capturas no CLAUDE.md (PR desta auditoria).** Documentos grandes lidos por busca de ID, não inteiros; regra de quando uma captura é necessária; uma revisão de arte por rodada para todas as frentes.
2. **Mesmas regras para todas as CLIs.** `AGENTS.md` (Codex) e `GEMINI.md` curtos apontando para o CLAUDE.md, e conferir no orquestrador do magalu o que o prompt de cada execução manda ler.
3. **Cortar falhas no orquestrador.** Ver nos logs por que 30% das execuções do `idiomas` falham e corrigir a causa mais frequente; em implementação, preferir quem tem melhor custo por sucesso (Claude Opus US$ 3,28 e Codex US$ 2,90, contra Gemini xhigh US$ 8,13).
4. **Nota numérica de imagem.** Script que compara a captura com o conceito A em números (paleta média, brilho, saturação, contraste por terço da tela) e testes de enquadramento pela matriz da câmera (como o `cutAtBottom` já faz). O agente só abre a imagem quando o número melhorou; a comparação subjetiva fica para a vitrine.
5. **Captura barata para iterar, cara para provar.** Iterar no vite dev em 800x500 sem pacote HD; a captura do site no perfil Alto só na vitrine.
6. **Um arquivo de constantes visuais.** Juntar `ART`, `LOOK`, névoa, câmera e brilho em `src/views/world3d/look.ts`, só números, para cada ajuste de arte tocar um arquivo.
7. **Ficha única de NPC.** `src/data/rpg/elenco/<cidade>.ts` com nome, voz, persona, casa, rotina, modelo 3D e posição; os outros módulos passam a ler dela, um consumidor por PR.
8. **Registro automático de packs.** Cada pack exporta falas e unidades; `stories.ts` e os testes de cobertura percorrem a lista de packs em vez de importar cada um à mão.
9. **Imagens fora do Git.** ~111 MB de PNG/JPG no repositório pesam em cada clone dos containers. Evidências novas em JPG ≤ 300 KB; as antigas podem ir para `/dados` no magalu ou para os arquivos do projeto.
10. **Índice do DECISIONS/FINDINGS.** Uma linha por decisão (ID, título, status), gerada por script, para o agente achar o ID sem abrir 200 KB.

## Rodada 2 (05/12, depois do "precisamos mudar muito mais")

### O que entrou

- `node scripts/docs/indice.mjs | grep -i <tema>`: índice de uma linha por D-xx, I-xx, RPG-xx e DC-xx (~7 mil tokens no total, gerado na hora, nunca fica velho).
- `node scripts/world/nota_imagem.cjs <captura>`: nota numérica contra o conceito A (distância ΔE numa grade 16x10; brilho, croma e contraste por terço da tela). Sem dependência nova (decodifica no Chromium do Playwright).
- CLAUDE.md mais curto: publicação do Artifact, pacotes de idioma, áudio e voz foram para `docs/regras/publicar-dados-audio.md`, lido só por quem mexe nisso. Regra nova "uma sessão, uma meta".
- `AGENTS.md` (Codex) e `GEMINI.md` apontam para o CLAUDE.md: as três IAs seguem as mesmas regras.

### O que a nota mostrou nas 5 vitrines de hoje

| Captura (computador, cena) | Distância ao conceito A |
|---|---|
| antes (fotográfico) | 24,4 |
| vitrine 1 | 19,4 |
| vitrine 2 | 19,2 |
| vitrine 3 | 21,4 |
| vitrine 4 | 21,0 |
| vitrine 5 | 19,5 |

O salto real foi um só (do fotográfico para o pintado). As vitrines 2 a 5 ficaram paradas entre 19 e 21: quatro rodadas de idas e vindas sem ganho mensurável no quadro inteiro. O que ainda separa do conceito, em número: céu com menos cor (croma −13 no terço de cima) e chão escuro (brilho −13 no terço de baixo). A nota não mede composição nem "dá vontade de entrar"; isso continua com a revisão de arte, mas uma por vez e só quando o número andar.

### Captura

Na nuvem, uma captura 1120x700 no vite dev sem o pacote HD levou 72 s (medido). No magalu, o perfil Alto com o pacote HD a 1440x900 passa de 25 min (SwiftShader, sem placa de vídeo). Iterar fica na nuvem; o magalu só para a vitrine.

### Escopo (franco)

- O backlog do RPG (`docs/rpg-visao-backlog.md`) tem 1 de 36 itens marcados como feitos e 19 P0 abertos, entre eles RPG-02 (a praça), RPG-04 (comprar, pedir, entrar nos lugares) e RPG-08 (motor de quests). As caixas podem estar desatualizadas, mas o padrão bate com o histórico: em dois dias saíram romance com tango, Fasnet, observatório, dominó, herbário, Kleingarten e loja, quase todos como abas e telas ao lado do mundo 3D, não como coisas que se fazem andando na praça.
- Há missões abertas para uma segunda cidade (#424 França viva) e para a "fábrica de cidades dos 25 idiomas" (#435), contra a regra do próprio Caio de uma praça excepcional antes de outras cidades.
- ~20 threads e centenas de execuções em dois dias, cada uma relendo o mesmo contexto e editando os mesmos arquivos (`engine.ts`, `Adventure.tsx`, `curriculum.ts`). Paralelismo nesse grau gera conflito, retrabalho e falha; ele só rende quando as frentes não se tocam.
- Proposta: congelar frentes novas e as missões de outras cidades até existir um roteiro de 10 minutos jogável na praça (entrar, conversar com 3 moradores em alemão, cumprir um pedido na padaria, ganhar algo, ver a cidade reagir), com um teste e2e que o percorre sozinho. No máximo 2 ou 3 frentes ao mesmo tempo, cada uma dona de arquivos diferentes.

### Proteção contra descarte (pedido do Caio, 05/12)

A troca de "realista" (03/12) para "diorama pintado" (05/12) descartou fachadas HD, pessoas e texturas já pagas em tokens e créditos. Regra nova no CLAUDE.md, "Amostra antes de escalar": rumo novo começa com uma amostra em qualidade final aprovada pelo Caio no jogo rodando antes de qualquer produção em volume; mudar uma direção aprovada exige lista do que se descarta, do que se reaproveita e do custo, aprovada por ele; o novo entra ao lado, atrás de uma opção, sem apagar o aprovado.
