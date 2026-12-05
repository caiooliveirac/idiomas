# #370 · Peso e tempo do build (#366 / M1)

Execução: 2026-12-05T10:48:54.423Z (UTC); versão do site D-86: `934eac4-938864e75b`.
Duração da execução: 819.0 s, fim 2026-12-05T11:02:33.405Z.
Máquina: Intel Xeon Processor (Icelake); 2 CPUs disponíveis; 15992 MiB; linux 6.8.0-151-generic x64; Node v24.23.0; Chromium Google Chrome for Testing 159.0.8154.6; Playwright Core 1.65.2. WebGL por software (SwiftShader), não FPS de aparelho físico.
Limites cgroup: cpu.max=250000 100000; memory.max=4294967296 bytes.

Comando (com build previamente gerado):
~~~sh
IDIOMAS_E2E_URL=http://127.0.0.1:42027 CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome npx --yes -p playwright-core -c 'node scripts/pwa/medir.mjs'
~~~

| Arquivo / régua | Bytes |
| --- | ---: |
| dist/index.html | 3575563 |
| dist/artifact.html | 9142689 |
| siteInicial | 4229516 |

## Método e escopo
- 3 pares independentes por modo, viewport e rota. Cada par começa com um perfil Chromium descartável, cache vazio e um card alemão inventado vencido. Segunda visita: sair para about:blank e navegar de novo ao mesmo endereço no mesmo perfil (sem reload, back/forward ou bypass do cache); sem avaliar a revisão. Site com SW ativo e shell conferido pela lista real de entradas; Artifact local, não o publicado, sem SW e sem simular capacidades.
- Entradas diretas #hoje e #jogar; cada uma tem seu próprio par frio/quente, portanto o jogo frio não herda o cache de Hoje. Tempos em ms do navigationStart (performance.now). Hoje: primeira tarefa de revisão visível, estável, habilitada e recebendo eventos (trial click com scroll); clique real na segunda visita abre o card e o botão Virar, depois da medição. Jogo: canvas 3D visível com draw call no framebuffer padrão, pixels não uniformes e rAF subsequente, montagem encerrada e centro do menu recebendo eventos (hit-test). Nenhum tempo é o evento load.
- Rede: janela desde antes da navegação até o marco, instalação do SW (no site) e 1500 ms de silêncio sem requisições de sucesso pendentes. CDP Network.loadingFinished.encodedDataLength dos alvos página e service_worker, incluindo cabeçalhos contabilizados pelo Chromium, não tamanho decodificado do corpo. Respostas entregues pelo SW à página não são somadas de novo; os fetches de rede do próprio worker são contados. HTTP cache pode ter zero bytes; revalidação com bytes conta. Requisições HTTP(S) incluem as entregas lógicas à página e os fetches do worker (dois alvos CDP), falhas e redirects; bytes só de conclusões observáveis. Fetches com HTTP de erro sem loadingFinished após a janela são registrados como sem fim, com bytes parciais CDP à parte (fora do total). Download/atualização do script do SW pelo processo do navegador e bytes de requisições incompletas/redirects sem loadingFinished podem não ser atribuíveis pelo CDP; registros sem início não entram no total. Não é captura de pacotes TLS/TCP.
- Site inicial = soma dos arquivos únicos pré-cacheados no install do SW, não toda a transferência de primeira visita; não inclui sw.js nem packs/fontes/mundo sob demanda. O JSON guarda a lista, as requisições individuais, fontes, erros e contagem sem início.
- Servidor local sem compressão/latência de produção, fontes externas reais, sem throttling, celular emulado (390×844, toque). O Artifact local não contém a meta viewport que o host real acrescenta; o JSON registra o viewport CSS observado. O perfil é frio para o navegador, não para o cache de arquivos do SO.

## Tabelas · mediana / pior (3 rodadas por linha)

| Modo | Perfil | Entrada | Cache | Tela utilizável (ms) | Quadro desenhado/apresentável (ms) | Requisições CDP | Req. com bytes | Bytes transferidos | Página/rede (B) | Worker/rede (B) | HTTP sem fim | Parciais fora (B) | SW Cache Storage (req.) | SW via rede (req.) | Cache HTTP (req.) |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Site | desktop | hoje | frio | 3413 / 3860 | — | 36 / 36 | 25 / 25 | 11700242 / 11700242 | 5633873 / 5633873 | 6066369 / 6066369 | 0 / 0 | 0 / 0 | 2 / 2 | 3 / 3 | 6 / 7 |
| Site | desktop | hoje | quente | 1742 / 2990 | — | 11 / 11 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 9 / 9 | 0 / 0 | 1 / 1 |
| Site | desktop | jogar | frio | 36897 / 37313 | 36891 / 37304 | 100 / 101 | 57 / 59 | 14356356 / 14358619 | 5558158 / 5560164 | 8798422 / 8798455 | 4 / 4 | 766 / 766 | 0 / 0 | 34 / 35 | 5 / 6 |
| Site | desktop | jogar | quente | 21156 / 29965 | 21132 / 29956 | 47 / 47 | 4 / 4 | 1022 / 1022 | 574 / 574 | 448 / 448 | 4 / 4 | 542 / 542 | 23 / 23 | 17 / 17 | 1 / 1 |
| Site | celular | hoje | frio | 3176 / 4055 | — | 36 / 37 | 26 / 26 | 11700499 / 11702248 | 5633873 / 5635879 | 6066369 / 6066626 | 0 / 0 | 0 / 0 | 0 / 2 | 3 / 3 | 7 / 8 |
| Site | celular | hoje | quente | 845 / 1042 | — | 11 / 11 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 9 / 9 | 0 / 0 | 1 / 1 |
| Site | celular | jogar | frio | 10796 / 18048 | 10771 / 18016 | 81 / 81 | 58 / 58 | 14374282 / 14374282 | 6517298 / 6517298 | 7856984 / 7856984 | 3 / 3 | 766 / 766 | 0 / 0 | 16 / 16 | 4 / 4 |
| Site | celular | jogar | quente | 9373 / 15556 | 9332 / 15548 | 62 / 62 | 3 / 3 | 798 / 798 | 574 / 574 | 224 / 224 | 3 / 3 | 542 / 542 | 21 / 21 | 1 / 1 | 35 / 35 |
| Artifact local, não o publicado | desktop | hoje | frio | 1686 / 2438 | — | 9 / 9 | 9 / 9 | 11200849 / 11200849 | 11200849 / 11200849 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | desktop | hoje | quente | 1863 / 2540 | — | 8 / 8 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 7 / 7 |
| Artifact local, não o publicado | desktop | jogar | frio | 22896 / 32002 | 22892 / 31954 | 12 / 12 | 10 / 10 | 11125134 / 11125134 | 11125134 / 11125134 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | desktop | jogar | quente | 21257 / 28451 | 21241 / 28407 | 11 / 11 | 3 / 3 | 13377 / 13377 | 13377 / 13377 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 6 / 6 |
| Artifact local, não o publicado | celular | hoje | frio | 2310 / 2382 | — | 9 / 9 | 9 / 9 | 11200849 / 11200849 | 11200849 / 11200849 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | celular | hoje | quente | 1338 / 1777 | — | 8 / 8 | 1 / 1 | 297 / 297 | 297 / 297 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 0 / 0 | 7 / 7 |
| Artifact local, não o publicado | celular | jogar | frio | 20229 / 20523 | 19470 / 20441 | 12 / 12 | 10 / 10 | 11125134 / 11125134 | 11125134 / 11125134 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 0 / 0 |
| Artifact local, não o publicado | celular | jogar | quente | 14179 / 16299 | 14141 / 16241 | 11 / 11 | 3 / 3 | 13377 / 13377 | 13377 / 13377 | 0 / 0 | 2 / 2 | 542 / 542 | 0 / 0 | 0 / 0 | 6 / 6 |

Valores individuais e diagnóstico: [medicao.json](medicao.json).

<!-- fim da saída automática de medir.mjs -->

## Conferência desta entrega — dois ensaios completos

Estas notas se referem ao build **934eac4-938864e75b**, mesma máquina, servidor descartável e mesmos bytes de HTML nas duas execuções (SHA-256 do HTML e do Artifact conferem nos dois JSONs). Referências locais no início: origin/mission/366 em 3fd245c (#379) e origin/main em 0b79fa1 (#411); não houve fetch remoto nem troca de base.

| Execução | Início UTC | Duração do roteiro (s) | Pares / visitas | Saída | Evidência |
| --- | --- | ---: | ---: | ---: | --- |
| 1 | 2026-12-05T10:29:00.262Z | 1191,6 | 24 / 48 | 0 | [JSON](../issue-370/medicao-1.json), [tabela](../issue-370/medicao-1.md), [log](../issue-370/execucao-1.log) |
| 2 | 2026-12-05T10:48:54.423Z | 819,0 | 24 / 48 | 0 | [JSON](medicao.json), [log](../issue-370/execucao-2.log) |

O servidor de ambos foi iniciado com PORT=0 node server/static.mjs, retornando http://127.0.0.1:42027. Comando completo nos logs e acima; não recompilamos entre as execuções, não alteramos qualidade gráfica, hardwareConcurrency nem velocidade de rede. Chrome informou 4 processadores lógicos no perfil; o cgroup limita CPU a 2,5 cores e memória a 4 GiB. As tabelas automáticas mostram a execução 2, e cada célula representa mediana/pior de três amostras. Na comparação abaixo, Δ tempo é (mediana 2 / mediana 1 − 1) × 100.

| Modo | Perfil | Entrada | Cache | Utilizável 1 → 2 (ms) | Δ tempo | Quadro 1 → 2 (ms) | Bytes 1 → 2 | Δ bytes |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| Site | desktop | hoje | frio | 3600 → 3413 | -5.2% | — | 11.700.242 → 11.700.242 | +0 |
| Site | desktop | hoje | quente | 2330 → 1742 | -25.2% | — | 297 → 297 | +0 |
| Site | desktop | jogar | frio | 41092 → 36897 | -10.2% | 41074 → 36891 | 14.356.604 → 14.356.356 | -248 |
| Site | desktop | jogar | quente | 36628 → 21156 | -42.2% | 36618 → 21132 | 1.022 → 1.022 | +0 |
| Site | celular | hoje | frio | 3235 → 3176 | -1.8% | — | 11.701.428 → 11.700.499 | -929 |
| Site | celular | hoje | quente | 1816 → 845 | -53.4% | — | 297 → 297 | +0 |
| Site | celular | jogar | frio | 23132 → 10796 | -53.3% | 23098 → 10771 | 14.358.138 → 14.374.282 | +16144 |
| Site | celular | jogar | quente | 18987 → 9373 | -50.6% | 18953 → 9332 | 798 → 798 | +0 |
| Artifact local | desktop | hoje | frio | 4184 → 1686 | -59.7% | — | 11.200.849 → 11.200.849 | +0 |
| Artifact local | desktop | hoje | quente | 2561 → 1863 | -27.2% | — | 297 → 297 | +0 |
| Artifact local | desktop | jogar | frio | 43562 → 22896 | -47.4% | 43549 → 22892 | 11.125.134 → 11.125.134 | +0 |
| Artifact local | desktop | jogar | quente | 29871 → 21257 | -28.8% | 29863 → 21241 | 13.377 → 13.377 | +0 |
| Artifact local | celular | hoje | frio | 3376 → 2310 | -31.6% | — | 11.200.849 → 11.200.849 | +0 |
| Artifact local | celular | hoje | quente | 1760 → 1338 | -24.0% | — | 297 → 297 | +0 |
| Artifact local | celular | jogar | frio | 26284 → 20229 | -23.0% | 26243 → 19470 | 11.125.134 → 11.125.134 | +0 |
| Artifact local | celular | jogar | quente | 24055 → 14179 | -41.1% | 24040 → 14141 | 13.377 → 13.377 | +0 |

**Reprodutibilidade:** as 16 medianas de tempo até tela utilizável ficaram na mesma ordem de grandeza (maior razão 2,48×); para os 8 marcos de quadro, maior razão 2,14×. A segunda execução foi mais rápida, mas o código e o servidor eram os mesmos: não atribuir essa diferença a uma melhoria do app. As medianas de transferência diferiram no máximo 0,112% (16.144 B a mais no jogo frio móvel). A primeira execução teve, em uma rodada quente de Hoje no celular, 215.814 B contra 297 B nas outras duas: 215.517 B vieram de fontes externas, não do shell. A mediana quente continuou 297 B nas duas execuções. A variação de rede/CPU é real; por isso tempos e transferência CDP são evidências, e o CI usa a soma estática de bytes.

A transferência inicial Site é de ~11,7 MB em Hoje e ~14,4 MB em Jogar nesta máquina (sem compressão HTTP local); o total inclui o pré-cache (nova busca do HTML e manifest/ícones) e os downloads de pacotes de idioma e recursos/fontes sob demanda. A segunda visita Site trouxe o HTML de Cache Storage em todos os 24 casos quentes (0 bytes do documento). O Artifact local teve o HTML servido do cache HTTP em todos os 24 casos quentes (0 bytes do documento, sem SW); Jogar ainda transfere status de voz e índice de áudio local. Não concluir a partir do Artifact local que o host publicado usa o mesmo cache.

## Orçamento determinístico e controle negativo

Base medida no dia 05/12/2026, no build limpo D-86 934eac4-938864e75b:

| Métrica | Base (bytes) | Maior inteiro sem justificativa (+5%) |
| --- | ---: | ---: |
| dist/index.html | 3.575.563 | 3.754.341 |
| dist/artifact.html | 9.142.689 | 9.599.823 |
| siteInicial | 4.229.516 | 4.440.991 |

O shell instalado tem 13 arquivos únicos: HTML, manifest, dois ícones fixos, três ícones do manifest e seis ícones dos atalhos. A lista de nomes e bytes está no JSON; cada visita Site confere as chaves reais do Cache Storage. O Worker (dist/sw.js, 15.709 bytes no build medido), splash, packs por idioma, fontes, áudio e recursos do jogo sob demanda não são parte da soma pré-cacheada. Por isso os bytes frios de rede podem ser bem maiores que siteInicial (inclusive a segunda transferência do HTML para o install do SW). O Artifact local deixa 6.857.311 bytes de margem até 16.000.000.

A régua fica em [orcamento-base.json](../../../scripts/pwa/orcamento-base.json), não é escrita pelo comando. O novo passo do CI roda depois do build, sem navegador. A comparação é inteira e estrita: exatamente +5% passa; 1 byte acima do limite falha. O script reprova Artifact > 16.000.000, mesmo com justificativa. O passo preexistente de 16 MB foi mantido byte a byte e continua exigindo tamanho **estritamente menor** que 16.000.000, portanto o CI em conjunto segue mais estrito no ponto exato do teto.

Uma exceção exige uma entrada em **justificativas** com os campos metrica, baseBytes, bytesAprovados (valor exato), motivo, pr e revisadoPor. Exemplo de esquema, não uma autorização real:

~~~json
{
  "metrica": "dist/index.html",
  "baseBytes": 3575563,
  "bytesAprovados": 3800000,
  "motivo": "<motivo do aumento>",
  "pr": "<PR>",
  "revisadoPor": "<revisor>"
}
~~~

A autorização não vale para outra métrica, base ou tamanho. O script verifica os campos, mas não certifica a identidade do revisor; o PR deve conferir a justificativa, a evidência e o diff da base. Se o novo patamar for aprovado como referência, atualizar os valores expressamente no JSON por diff revisado, nunca regenerar a base no build. A referência desta issue foi inicialmente medida em 632da9e-be9f1a1444; foi confirmada nos builds limpos seguintes e seu metadado aponta para a versão efetivamente medida nas duas execuções definitivas, sem alteração dos três valores.

Controle negativo reproduzível (referência reduzida em exatamente 6%, arredondada para baixo, numa cópia descartável, não no checkout):

~~~sh
BASE_TEMP=$(mktemp)
node --input-type=module - "$BASE_TEMP" <<'JS'
import { readFileSync, writeFileSync } from 'node:fs'
const base = JSON.parse(readFileSync('scripts/pwa/orcamento-base.json', 'utf8'))
for (const k of Object.keys(base.bytes)) base.bytes[k] = Math.floor(base.bytes[k] * 0.94)
writeFileSync(process.argv[2], JSON.stringify(base))
JS
node scripts/pwa/orcamento.mjs --base "$BASE_TEMP"; echo "exit $?"
node scripts/pwa/orcamento.mjs
unlink "$BASE_TEMP"
~~~

Saídas observadas:

~~~text
Build local D-86: 934eac4-938864e75b
$ wc -c dist/index.html dist/artifact.html
 3575563 dist/index.html
 9142689 dist/artifact.html
12718252 total
exit 0
$ node scripts/pwa/orcamento.mjs
OK: dist/index.html: 3575563 bytes (base 3575563, +0.000%) — dentro do orçamento
OK: dist/artifact.html: 9142689 bytes (base 9142689, +0.000%) — dentro do orçamento
OK: siteInicial: 4229516 bytes (base 4229516, +0.000%) — dentro do orçamento
exit 0
$ node scripts/pwa/orcamento.mjs --base "$BASE_TEMP" # referência reduzida em 6%
FALHA: dist/index.html: 3575563 bytes (base 3361029, +6.383%) — aumento > 5% sem justificativa revisada para estes bytes
FALHA: dist/artifact.html: 9142689 bytes (base 8594127, +6.383%) — aumento > 5% sem justificativa revisada para estes bytes
FALHA: siteInicial: 4229516 bytes (base 3975745, +6.383%) — aumento > 5% sem justificativa revisada para estes bytes
exit 1
$ node scripts/pwa/orcamento.mjs # base versionada intacta
OK: dist/index.html: 3575563 bytes (base 3575563, +0.000%) — dentro do orçamento
OK: dist/artifact.html: 9142689 bytes (base 9142689, +0.000%) — dentro do orçamento
OK: siteInicial: 4229516 bytes (base 4229516, +0.000%) — dentro do orçamento
exit 0
Cópia temporária descartada; JSON versionado permaneceu byte a byte igual durante o teste.
~~~

## Esperado × observado

| Verificação | Observado |
| --- | --- |
| Build e wc -c | exit 0, valores idênticos ao JSON das duas execuções e à base |
| 3 rodadas por condição; servidor local | 24 pares / 48 visitas por execução, 96 visitas ao todo, exit 0 nos dois comandos |
| Site frio → quente | documento frio baixado, 24/24 documentos quentes pelo SW/cache-storage, cache do shell confere com a régua em todas as 48 visitas Site |
| Artifact local, não o publicado | 48 visitas sem registro ou resposta SW, 24/24 documentos quentes em cache HTTP; sem simulação de capacidades do host |
| Primeira tarefa | 48 provas de actionability do botão da revisão; 24 cliques reais na segunda visita abriram o card inventado e Virar, sem dar nota |
| Primeiro quadro | 48 provas de draw no framebuffer, pixels não uniformes (≥2 cores distintas) e rAF posterior; canvas e centro do menu visíveis, nenhum fallback 2.5D aceito |
| Rede | 96 somas CDP recomputadas dos recursos brutos, sem duplicar entrega do SW; nenhuma requisição de sucesso pendente; mediana/pior recalculados das três amostras por condição |
| Exceções de página | 0 nas 96 visitas; erros HTTP e avisos de console permanecem no JSON |
| Orçamento | base atual exit 0; referência temporária 6% menor exit 1 (+6,383% em três métricas); base intacta exit 0 |
| Testes novos | 8 testes (5%, teto, justificativa e soma do shell; CDP, cachê/HTTP incompleto e estatística com 3 amostras) no Vitest atual |
| Check e build | NO_COLOR=1 npm run check && NO_COLOR=1 npm run build: exit 0, typecheck e lint verdes; 134 arquivos, 1534 testes aprovados, 3 skips preexistentes, Vitest 102,33 s. [Log final](../issue-370/check-build.log) |

Conferência dos dois JSONs por recomputação separada da lógica do roteiro, usando apenas a biblioteca padrão do Python: [saída](../issue-370/conferencia-medicoes.log). Nenhuma amostra descartada ou escolhida para o resumo; ambos os ensaios definitivos contêm todos os pares.

## Achados e limites (05/12/2026)

- **M3 · Hoje:** a primeira tarefa ficou acima da dobra em 12/12 visitas Site desktop (topo do botão 735–741 px numa altura de 800), mas em **0/12 visitas Site celular** (topo 1089–1095 px para altura de 844). O trial click precisou rolar a página para tornar a tarefa clicável. Os tempos incluem esse scroll; não confundir com aprovação do critério G2 de primeira tarefa sem rolagem. Encaminhado a M3, até 23/01. Não se modificou o app.
- **M5 + M6 · Corpus na entrada do jogo:** 96 respostas CDP 503 de /api/corpus/sentences (duas por visita de jogo) no servidor descartável sem Postgres, inclusive Artifact local. É a mesma família do achado t1/W22 bloco 9. A cena 3D desenhou sem pageerror, mas isso não prova escuta/conversa real. M5/M6, junto de M3 para o caminho de entrada, conferem banco/capacidades e alternativa disponível até 20/02; não se desabilitou ou mexeu em roteiro W22, nem se declarou o bloco 9 verde.
- **M6 · Recursos e render:** manifestos opcionais HD não versionados não estavam no servidor local (39 registros 404 em /world/hd/manifest.json, 24 em /world/hd/people/parts/manifest.json, incluindo entregas lógicas e fetches do worker). O jogo mostra a cena 3D com o kit disponível; o ensaio não prova HD. Houve também 24 avisos Three sobre PCFSoftShadowMap removido em favor de PCFShadowMap. Avaliar com M6; não corrigido nesta missão. SwiftShader, sem GPU física: tempo de primeiro quadro inclui compilação/render e a leitura síncrona da pequena amostra de pixels, não é FPS nem previsão de Android. Ensaio real G4/Android físico permanece com M6 até 27/02.
- **Artifact local, não o publicado:** emulação de tela 390×844 e toque, mas o HTML cru do Artifact não contém meta viewport; o viewport CSS observado foi 980×2121 em todas as visitas móveis. Não se inseriu um wrapper/viewport falso nem capacidades do host. Isso limita a comparação direta com o Site móvel. Operador/M3/M6 devem conferir host e aparelho real até 23/01, com teste final até 27/02. Não testado dentro do claude.ai.
- **Limites do CDP:** 132 respostas de erro HTTP sem evento loadingFinished na janela (máximo de 766 B parciais observados e não somados por visita); 19 eventos loadingFinished sem início atribuível (4.883 B brutos). O JSON conserva esses eventos e status. Os bytes reportados são as transferências concluídas que o CDP atribuiu aos alvos, não uma captura exaustiva no fio: download/atualização do próprio script SW no processo do navegador, redirects/incompletos sem loadingFinished e outros eventos sem início podem escapar. Não estimar seus bytes como se fossem conclusões. Requisições que o SW entrega à página e os fetches internos são contadas por camada (o total de bytes não soma a entrega duas vezes). Fonte externa, OS cache e contenção da máquina podem mudar; nenhum resultado substitui medição de rede/uso publicada.

## Ciclos de implementação e crítica

1. **CDP, não bytes decodificados.** A sondagem no Chromium, a partir do harness #126, mostrou que o install e os fetches do SW não estão todos no alvo de página. Somar os dois alvos sem distinguir fromServiceWorker poderia duplicar transferência; contar só página perderia o pré-cache. Refinamento: auto-attach plano por sessão CDP, Network.enable antes de liberar o worker, IDs por sessão, fonte da resposta e encodedDataLength preservados no JSON. Teste unitário com IDs repetidos, cache HTTP, resposta via SW e fetch de rede real do worker. Conferência real do shell contra o manifest fecha o contrato estático do orçamento.
2. **Primeiro quadro e erro HTTP incompleto.** O motor chama onReady antes de renderizar o primeiro frame. O primeiro ensaio do jogo comprovou pixels, mas a espera de rede expirou. O [diagnóstico vermelho](../issue-370/diagnostico-rede.log) isolou quatro respostas 404/503 de Fetch sem loadingFinished mesmo após minutos. Refinamento: classificar resposta HTTP de erro sem conclusão na janela e registrar parcial à parte; sucesso pendente continua derrubando o roteiro. Não inventar bytes ou classificar canvas vazio/fallback como quadro. [Reteste do par](../issue-370/diagnostico-rede-refinado.log) comprovou os dois quadros.
3. **Segunda visita e GPU por software.** [Uma tentativa completa anterior](../issue-370/diagnostico-cdp-nova-aba.log) parou no Network.enable da nova aba, enquanto o SwiftShader ainda desenhava; o marco de frio do Artifact desktop tinha sido observado. Refinamento: navegar para about:blank e voltar por nova navegação normal, na mesma aba/sessão CDP, mantendo cache e SW; isolar listeners por visita. O [reteste do par Artifact desktop](../issue-370/diagnostico-cdp-mesma-aba.log) ficou verde. As duas execuções definitivas deste laudo avaliam o conjunto, sem alterar app ou rede do servidor.

Bases estudadas no código: scripts/pwa/revisao-e2e.mjs, scripts/world/entrada-e2e.mjs, docs/evidencias/issue-122/peso.md, src/sw/{handlers,policy}.ts, src/views/{Today,World3D}.tsx, src/views/world3d/engine.ts, server/static.mjs e manifest/build. Repos extras: recorte de harness, não nova funcionalidade/motor; reaproveita as referências W22/W24 sem introduzir runner ou dependência. A spec W26 e o inventário continuam com o coordenador/t5.

## Guia reexecutável e próxima ação (t5)

~~~sh
npm run build && wc -c dist/index.html dist/artifact.html
# Terminal 1 (ou PORT=0 e IDIOMAS_E2E_URL com a porta anunciada):
PORT=3160 node server/static.mjs
# Terminal 2:
CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1255/chrome-linux64/chrome npx --yes -p playwright-core -c 'node scripts/pwa/medir.mjs'
node scripts/pwa/orcamento.mjs
npx vitest run scripts/pwa/medir.test.mjs scripts/pwa/orcamento.test.mjs
npm run check && npm run build
~~~

O comando de medição sobrescreve a seção automática e o JSON do ensaio mais recente. Arquivar o resultado antes de repetir (ou passar MEDIR_EVIDENCIAS com um diretório separado). As notas manuais abaixo do marcador se referem às versões explicitadas; não interpretá-las como séries novas. Não alterar a base para fazer CI passar sem revisão. Se o install do SW mudar, revisar arquivosShell no orçamento e conferir com o navegador a lista de chaves. t5 repete os comandos e revisa a base e o diff antes de fechar W26 até 19/12; M6 reaproveita a régua no aparelho físico, M3 o achado da dobra, M5 o corpus.

**D-100:** implementado nesta branch e testado no fluxo local; integração e revisão independente t5 pendentes; disponível na versão publicada: não aferido; uso/aprendizagem comprovados: não aferidos. Não houve deploy, publicação do Artifact, teste de host real nem de aparelho físico. Nenhum arquivo de src/, server/, package.json, scripts do portão t1 ou dos três roteiros W22 foi modificado.

## Texto de decisão para o fechamento (não aplicado a DECISIONS.md)

A D-103 já está ocupada na integração pelo portão de estudo t1 e, na ref local origin/main, pelo Diretor de Mundo. D-104 é a próxima livre nas duas referências consultadas; confirmar a numeração no fechamento.

### D-104 · Orçamento de bytes iniciais e medição da partida do estudo/jogo (2026-12-05, W26, #366/#370)

**Decisão.** Complementa D-100/D-101: a base medida de 934eac4-938864e75b é 3.575.563 bytes de dist/index.html, 9.142.689 de dist/artifact.html e 4.229.516 bytes dos arquivos únicos do shell pré-cacheado (manifest e ícones/atalhos, além do HTML). node scripts/pwa/orcamento.mjs roda após o build no CI sem navegador, falha se o Artifact ultrapassar 16.000.000 bytes (mantém também o passo estrito preexistente) ou se qualquer métrica ultrapassar 105% da base sem justificativa específica com motivo, PR e revisão explícita no JSON versionado. Rebasear números somente por diff revisado, nunca automaticamente. scripts/pwa/medir.mjs mede com Chromium local, três pares frio/quente em desktop e celular, mediana/pior de transferências CDP (página e SW, sem duplicar cache) e tempo até tarefa utilizável em Hoje e quadro desenhado em Jogar; Artifact local é sempre rotulado como tal. Tempos e rede variável são evidências, não um novo teste de duração no CI. **Motivo.** Evitar crescimento invisível enquanto site e Artifact conservam contratos distintos e separar build verde da espera real do aluno. **Gatilho para rever.** Mudança no contrato do pré-cache ou orçamento/host; conferir no aparelho e versão publicados antes de reivindicar uso ou desempenho físico.
