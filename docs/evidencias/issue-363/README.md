# t4 / #363 — Ajuda cotidiana, reencontros e segredos

## Roteiro de reprodução local

Na raiz do repo (a fatia t1+t4, antes da integração de t5/t6):

```sh
npm run dev -- --host 127.0.0.1 --port 5176 --strictPort
# Em outro terminal:
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-363/captura.py
npx vitest run src/lib/rpg/diretor --reporter=dot
```

O playtest abre **Campanha → Cidade 2.5D → Jogar → Aventura → Aventuras** em Chromium headless (1280×930).
Cada contexto começa com somente perfil alemão e semente (A0, B1, A0 respectivamente).
A data civil simulada é 05–11/12/2026, sempre às 10h, fuso UTC; a página é recarregada em cada dia.
A aprovação de desafios se dá por botões da UI e a transcrição/glosa é usada nas escutas e no A0.
O script lê snapshots para escolher um caminho legítimo do grafo e conferir o resultado, mas **não escreve**
missões, recibos, fatos, inventário ou evidências. Bloqueia requisições fora do Vite local.
O navegador não dispõe da voz real neste contêiner (fallback de texto; não se mediu qualidade acústica nem FPS).
O resultado verificável dos três saves fica em [resultado.json](resultado.json).

| Cena/ganho | Captura |
|---|---|
| Diário em 06/12, barquinho e WG | [00](00-diario-dezembro.png) |
| Observar o rastro e escrever um bilhete em duas partes | [02](02-barquinho-observacao.png), [03](03-bilhete-wg.png) |
| Segredo que só aparece após o conhecimento e seu segundo capítulo | [04](04-segredo-conhecimento.png), [05](05-segredo-versos.png) |
| Duas soluções de balcão: hora da retirada × acordo, com padrões diferentes | [06](06-balcao-horario.png), [07](07-balcao-negociacao.png) |
| O barco some; dois dias depois aparece consertado na regata | [08](08-barco-sumiu.png), [09](09-regata-reencontro.png) |
| Iris: primeiro desenho e retorno com páginas próprias novas | [10](10-iris-primeira-pagina.png), [11](11-iris-reencontro.png) |
| Recusa de Joris e reencontro em outro dia/local, rito fictício e símbolo de brincadeira | [12](12-walz-recusa.png), [13](13-walz-reencontro.png), [14](14-walz-lembranca.png) |
| Escuta de horário e de instruções (tradução voluntária) | [15](15-balcao-escuta.png), [16](16-walz-gesto.png) |

As sementes são exemplos reproduzíveis selecionados para cobrir as rotas e os capítulos, não um
roteiro de ofertas pré-gravado nem uma mudança no seletor. O teste fixa o conjunto t1+t4 para não
quebrar por variação legítima quando t5 acrescentar mistérios. Um teste separado usa o registro
inteiro. As ofertas de pessoa/lugar não se sucedem espontaneamente em nenhum dos três saves;
uma promessa explícita de reencontro pode repetir a pessoa (e, nas sementes preexistentes de
t1, o lugar). Os tons de duas ofertas consecutivas são sempre distintos nestes saves.

## Resultado da semana

| Semente | Faixa inicial | Ofertas | Evidências W01 distintas | Parte que se destacou |
|---|---|---:|---:|---|
| `ruas-2` | A0 | 14 | 10 | 06/12 observa a água, 07/12 encontra o segredo, 09/12 lê o caderno e 10/12 organiza a retirada |
| `ruas-157` | B1 | 14 | 10 | 05/12 negocia a reserva; Iris em 09–10/12; falha do barco em 09/12 e regata em 11/12 |
| `ruas-29` | A0 | 14 | 11 | recusa Joris na oficina em 07/12; solenidade na praça em 09/12 |

42 ofertas (32 novas desta parte), 40 conclusões, uma falha que virou regata e uma recusa que
virou saudação de reencontro. As oito famílias aparecem; as três recorrentes têm segundo
capítulo vivido em dia distinto. 18 IDs diferentes de padrões recuperados. Os três saves
foram recarregados no último dia: mesmas instâncias, mesmos saldos, recibos e IDs de evidência.
Sem erros JS; voz do sistema indisponível, escutas concluídas com a ajuda existente.
17 PNGs, nenhum acima de 178 kB; dez capturas principais também em `../issue-342/t4-*.png`.

## Validação dos grafos

124 combinações iniciais semanticamente compatíveis; cada uma em A0/B1 e duas épocas
(496 snapshots). 1.396 snapshots de continuações por gancho/resultado anterior e
80 variações de bilhete com/sem acesso. Total de **1.972** composições nesses testes
cartesianos, além dos testes de rotas, save, cadeia de conhecimento, ausência e simulações.
As combinações sem sentido (pessoa/lugar/objeto incompatível ou segundo capítulo antes da
hora) não são ofertas. O compilador e o validador anti-softlock existentes foram usados em
todos os snapshots compostos. A tabela de 42 ofertas é o resultado da UI, não a enumeração
de testes unitários.

**Check da rodada de autoria:** `VITEST_MAX_WORKERS=1 npm run check && npm run build`
passou com 136 arquivos de teste (1.580 aprovados, 3 skips preexistentes). A primeira
execução havia excedido o timeout de 5 s em `stories.test.ts` (5,245 s; mesma flutuação
reportada por t2), e o timeout voltou a ocorrer na verificação do orquestrador.

**Rodada de correção:** cada combinação de história/capítulo e faixa A0/B1 agora tem
um caso independente em `stories.test.ts`. As 66 chamadas ao validador anti-softlock
e suas asserções continuam as mesmas, com o timeout padrão de 5 s por caso, sem mudar
o validador, o motor ou as aventuras. O teste isolado passou 71/71.

**Check da primeira correção:** `npm run check && npm run build` — exit 0, sem ajuste de workers.
TypeScript, lint e 136 arquivos de teste (1.645 aprovados, 3 skips preexistentes,
142,26 s no Vitest). São 65 casos a mais pela separação do teste agregado, não uma
expansão artificial da cobertura. Build local de 9.554.849 bytes no Artifact, sem
publicação. Os resultados e as capturas do playtest continuam válidos: não houve
mudança no conteúdo jogável nesta rodada.

### Nova rodada de correção — prazos dos casos de teste exaustivos

A verificação posterior do orquestrador encontrou um timeout de 5 s no teste específico
de `relogio.test.ts`. Ao contrário da antiga enumeração agregada de histórias, esse caso
explora um único grafo cíclico, com todos os cenários de ausência de NPC, perda de item e
encerramento de evento. A falha foi reproduzida isoladamente (5.843 ms). Foi dado um prazo
de 30 s **somente** a essa validação e às duas chamadas do mesmo grafo em A0/B1 no contrato
de histórias. As asserções e a exploração continuam intactas.

- `npx vitest run src/lib/rpg/relogio.test.ts src/lib/rpg/stories.test.ts --reporter=verbose`:
  81/81 aprovados (20,17 s no total; validações do relógio em 6.032, 4.979 e 3.181 ms).
- O primeiro check completo desta correção confirmou os testes de histórias e relógio,
  mas encontrou outro timeout preexistente: 600 ditados UTF-8 em `events.test.ts` (5.200 ms).
  O teste isolado passou, com 31/31 aprovados em 19,06 s. Apliquei somente ao caso dos 600
  ditados a mesma margem de 30 s que já existia no teste vizinho de 1.200 eventos.
  Não alterei `events.ts`, contratos, quantidade de eventos, limite de bytes ou asserções.
- **Check final desta rodada:** `npm run check && npm run build` — exit 0 (sem mudar
  workers nem o timeout global). TypeScript e lint verdes; 136 arquivos, 1.645 testes
  aprovados, 3 skips preexistentes, zero falhas (230,80 s no Vitest). Build completo,
  `dist/artifact.html` com 9.554.849 bytes, sem publicar.

As correções são exclusivamente de teste; nenhuma família, recompensa, regra de geração
ou evidência da semana foi alterada.

## Rastreio da frente RPG-08/13/16/17/20/22/24/25/28/29/31

- Oito módulos de autoria descobertos pelo glob de t1. Sem edição do registro, núcleo ou UI.
- Cinco cotidianos: barco/avaria/regata; reserva/fila; anúncio e recados escritos; abrigo/emprestar;
  avaliar, ajustar ou reaproveitar uma peça. Um incidente e seu objeto mudam ações e pistas, não
  apenas palavras. Os bilhetes especiais só cabem no mundo após o acontecimento que os motiva.
- Três encontros: Joris (Walz/rito inventado); Iris (álbum que cresce por conta própria);
  vestígios (um caderno coletivo atrás de uma pista visual). Segunda etapa exige recibo/gancho
  da primeira e espera civil. A fala varia conforme ajuda, recusa, falha ou resolução na cidade.
- Sete lembranças em alemão com glosa; procedência pelo recibo do núcleo. Memórias de moradores
  existentes usam os IDs das rotinas já registradas. Joris e Iris têm papéis fictícios e
  rotinas locais exportadas e efetivamente consultadas na composição. A ligação de seus
  paradeiros à Cidade/HUD é trabalho de costura t7.
- `origem.padroes` resulta de `buscarPadroes` com natureza, modalidade, tags pertinentes e
  semente derivada da combinação/momento. `buscarFatos` seleciona os registros de t3 sobre
  Bächle, Walz e gárgulas; rótulos distinguem tradição/fato e ficção. Nenhum fato novo foi
  deduzido de lenda ou fala de personagem.
- A observação do caminho da água pode render conhecimento **sem item** e desbloquear a
  família dos vestígios. Conhecimento da orientação de peças abre uma solução adicional
  no rito; acesso ao mural comunitário abre a publicação das duas versões de um recado.
  Nenhuma habilidade/objeto é necessário para concluir uma oferta já aceita por pelo menos
  duas rotas. Não há XP concedido pelas famílias: todas as mutações passam pelo núcleo.
- `familias-t4.test.ts`: enumeração cartesiana das combinações compatíveis em inverno/verão,
  nas duas faixas, com continuações por memória, ganchos e caminhos cruzados; validação
  anti-softlock, caminhos concluídos e recibos reexecutados, recusa, acesso, 8 dias de
  ausência de Iris e as 3×7 visitas. Testes das duas famílias-semente fixam somente seus
  fixtures; o restante do teste do registro continua cobrindo o elenco ampliado.

### Ciclo 1 — contrato, composição e consequências

**Crítica:** uma ficha com caminhos plausíveis ainda não era uma aventura válida — todo nó
intermediário do contrato precisa dos cinco níveis de ajuda; o validador descartava grafos sem
esses níveis. Os testes de regressão das sementes também pressupunham que as duas únicas ofertas
eram Achados/Caderno.
**Refino:** ajuda completa em todos os nós, pistas próprias nas passagens centrais e alternativas
assistidas pelo compilador; testes enumeram os slots em vez de considerar presença no glob como
sucesso. Separados os fixtures t1 do novo playtest. A falha da regata, da oficina e dos catálogos de
Iris desemboca em recados específicos, não em uma repetição da mesma tarefa.

### Ciclo 2 — leitura, continuidade e cidade

**Crítica:** a primeira captura da montagem do bilhete cortava uma frase longa no botão;
algumas frases no cartão tratavam a barista como se fosse dona da casa, e uma continuação de
balcão repetia o tom/local. A presença de Joris na regata não dialogava com a lembrança de
seu próprio capítulo.
**Refino:** alemão e glosa completos no objetivo, decisões curtas nos botões, composição em duas
linhas, marca de encontro combinado quando fora da rotina. O aviso de retirada ganhou incidente
próprio, destino distinto e novo tom. A visita do carpinteiro na regata cria uma memória real
e sua presença respeita o fim da viagem; o rito responde à recusa. Repetido o playtest com as
novas combinações, sem alterar o seletor. Nenhuma homenagem reproduz roteiro, diálogo ou nome
distintivo de outro jogo; o prêmio de chegar lembra discretamente a fábula antiga da lebre e da
tartaruga.

Repos extras: esta fatia usa a pesquisa já estruturada/curada da biblioteca t2 e os fatos
institucionais t3, explicitamente solicitados como fontes. Abrir implementações de outros
repositórios de jogos para escrever estas aventuras originais não seria útil à validação.

## Limites para costura criativa

Na entrega original, o contrato t1 copiava `f.origem` após `compor`. No merge de t5/t6,
as oito famílias adotam `Roteiro.origem`: cada geração devolve a ficha recuperada sem mutar
o registro. O resultado não contém estado global do jogador nem rede. A produção escrita
desta fatia continua sendo montagem por escolhas, não escrita livre com avaliação; a escrita
guiada da t5 foi preservada. Desafios linguísticos continuam `PilotLine` / eventos W01 existentes.
O segredo é ambiental na cena textual; os quadros e as novas rotinas ainda precisam aparecer
fisicamente no mapa/HUD pela t7. Não há material publicado, revisão nativa final ou teste acústico.

## Rodada de integração t5/t6 — base da missão `a33e0a44`

- Resolvidos os conflitos dos quatro testes (`diretor.test.ts`, `save.test.ts`,
  `relogio.test.ts`, `stories.test.ts`). Os casos que dependem de rotas das
  sementes usam fixtures explícitos; a seleção geral passa a exercitar o registro
  inteiro, inclusive os quatro mistérios. O teste do recibo da exposição, escrita
  guiada e Almanaque é mantido. A validação de histórias continua separada por
  grafo/faixa, com margem local de 30 s da t6; o relógio e o teste de volume UTF-8
  conservam todos os cenários e asserções.
- A simulação sem aceitar ofertas detectou dias sem vagas: as novas ofertas podem
  ficar abertas por dois dias. O teste exige as três vagas ocupadas para admitir
  um dia sem nova oferta, verifica o cooldown específico de cada família e
  considera a exceção de pessoa/lugar somente no gancho de reencontro prometido.
  O teste t1+t4 de três sementes continua exigindo novas ofertas todos os dias
  em que o jogador encerra as anteriores.
- Adotado `Roteiro.origem` nas oito famílias, preservando a consulta ao catálogo,
  as sementes e os snapshots, sem mais atribuir a origem ao registro global.
  Cada combinação testada confirma a origem do roteiro e a ausência de mutação
  da família. O helper de desafio aceita a modalidade nova `escrever` do
  `PilotLine` como ação `anotar`, sem mudar as rotas autorais.
- `npx vitest run src/lib/rpg/diretor src/lib/rpg/relogio.test.ts src/lib/rpg/stories.test.ts --reporter=dot`:
  175 casos passaram; o único caso inicialmente vermelho foi a expectativa de
  oferta diária com as três vagas já ocupadas. Após a correção, o teste focado
  de 5 sementes × 7 dias passou. As 1.972 composições t4 e os testes de história,
  narrador, persistência, relógio e histórias estáticas passaram.
- **Check final integrado:** `npm run check && npm run build` (sem ajustar workers),
  exit 0, TypeScript e lint verdes, **139 arquivos de teste, 1.697 aprovados,
  3 pulados preexistentes, zero falhas** (181,21 s no Vitest). Build singlefile,
  vendor, SW e Artifact local de **9.641.691 bytes**, abaixo de 16 MB.
- As capturas e os três saves desta evidência são da fatia anterior, t1+t4;
  não foram substituídos por resultados escolhidos artificialmente após a
  integração. A costura t7 deve repetir o playtest de UI com o registro inteiro.
  Não houve alteração do núcleo pela t4, publicação ou envio ao remoto.
