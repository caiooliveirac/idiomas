# W24 · Simulação anti-softlock da cadeia-piloto

Issue #229, parte r4t3 da missão #168. Nas três variantes, cada um dos 12.617 estados alcançáveis do modelo tem caminho até o mapa montado em Freiburg. A busca repetiu a prova com NPCs, destino, IA e voz indisponíveis, inclusive a partir de estados em que o jogador já estava no destino. O percurso turco A0 concluiu com ajuda máxima, três evidências assistidas em turco e zero evidências de maestria.

## Como rodar

Na raiz do repositório, com Python 3.10 ou mais recente e apenas a biblioteca padrão:

```sh
python3 -B docs/specs/W24/sim/simular.py
```

O comando lê a [fixture do grafo](fixtures/cadeia-piloto.questgraph.json), os dois perfis de exemplo e a [receita da coleção](fixtures/recipe.montar.exemplo.json). Uma invariante violada ou uma busca inconclusiva encerra com código 1. A [saída bruta da execução](../../evidencias/issue-229/simulacao.txt) está reproduzida ao final.

## Grafo e critério de prova

```mermaid
flowchart LR
    mercado["P1 · Pacote da feirante"] --> sul["P2 · Folha sul"]
    sul --> estacao["P3 · Bilhete no diário"]
    estacao --> destino["P4–P5 · Viagem, placas e sebo"]
    destino --> oeste["P6 · Folha oeste"]
    destino -->|Volta livre sem a folha| estacao
    oeste -->|P7 · Volta livre| casa["P8 · Montagem em Freiburg"]
    estacao --> visitante["P4–P6 · Banca visitante"]
    visitante --> casa
    visitante -->|Banca fechada| estacao
    estacao -->|Correspondência| casa
    casa --> fim["Fim · Mapa exposto e nova pista"]
```

Os perfis T (turco A0), F (francês B1) e V (francês C1) apontam para os mesmos 11 nós e 30 passagens. Variam material, língua, formato da resposta e apoios. Freiburg usa alemão B1 como perfil independente nesta fixture. O destino é uma cena textual. O cartão de frases usa o mesmo item de apoio nas três versões e traz as cinco frases turcas na T. A visita à feira mantém o idioma do visitante.

O estado que entra na busca inclui nó, checkpoint, pausa, fatos já no diário, itens efetivamente em posse ou extraviados, saldo integral, recibos e desbloqueios. Cada passagem usa guardas e efeitos da fixture. A busca direta enumera os estados alcançáveis e guarda a sequência de comandos. A busca reversa parte dos finais com mapa em posse e percorre as escolhas disponíveis ao jogador. A propriedade demonstrada é `AG EF fim`: de todo estado alcançável existe uma sequência de escolhas que conclui. A prova recusa um estado que só consiga sair se outra falha ocorrer ou se um NPC ou serviço voltar.

- **Base por perfil.** Enumera todas as passagens, incluindo troca, favor, caixa de retiradas, visita, correio, trabalho, compra, pausa, retorno e reinício. Pode injetar o extravio de qualquer item em posse quando ainda não há outro extraviado. A reposição de um protegido preserva o recibo e volta a permitir a injeção. O limite é de 120.000 estados por busca.
- **Falhas combinadas por perfil.** A partir de cada estado da base, mantém ausentes os seis NPCs e indisponíveis a nova partida, a IA e a voz. O desafio do destino exige ajuda máxima. Opções de progresso que dependiam de pessoas ou serviços ficam desabilitadas. Assim o mesmo teste cobre ausências individuais e o desaparecimento de um NPC depois de o jogador entrar no sebo. O perfil, a legenda e a interpretação de resposta alteram a evidência ou mantêm o estado atual. As escolhas guiadas continuam disponíveis.
- **Pistas e dependências.** O validador exige fontes locais ou fatos já adquiridos para as pistas de cada passagem exercitada. Os cinco apoios escritos e as passagens de resolução guiada completam os seis degraus de ajuda do contrato. Em cada estado ativo, há pelo menos uma opção indicada no diário que reduz a distância até o final. O fecho de produtores verifica se cada item, fato e saldo exigido pode existir sem executar a passagem que o exige. A exploração concreta também verifica a ordem e o consumo.
- **Saída e contabilidade.** Cada estado no destino, inclusive pausado, permite uma volta imediata à região de casa sem item, NPC, dinheiro ou desafio. O inventário, o saldo e os desbloqueios são conferidos contra os recibos a cada estado. A concessão de cada etapa usa uma chave estável por quest e versão. Rotas que rendem a mesma recompensa compartilham a chave. O simulador reaplica cada passagem efetivada e compara o estado inteiro, incluindo qualquer evidência nova.
- **Recarga.** O passo prepara a revisão seguinte em memória e grava um único agregado. Antes da gravação, o save serializado ainda tem a revisão anterior. Depois, posição, checkpoint, inventário, recibos e evidência pendente vêm da nova revisão. Reenviar o comando após perder a confirmação preserva a revisão já gravada. Esse desenho torna cada estado transitório recuperável por um dos dois snapshots que entram na busca.

A tabela estende os casos da [pesquisa r3r3t2](../../missoes/issue-168/pesquisa-anti-softlock-e-perfil.md#falhas-a-simular) com estados e testemunhas executáveis, usando os invariantes da [r4t1](contratos-exploracao-complemento.md#31-validações-estáticas-antes-de-publicar). A parte r3r3t3 (#238) constava em andamento no dossiê sem os artefatos da matriz nas referências locais. O recorte executa RPG-16.h2 (proteção e reposição), RPG-17.2 e .9 (receita e atomicidade), RPG-18.4–.11 e critérios herdados (rotas, diário, retomada, falhas), RPG-19.6–.10 e .h1 (saída, variante e handoff) e RPG-21.7 e .12 (validação e fallback). A numeração é a canônica da r4t1.

## Falhas injetadas e caminhos executados

| Falha | Estado da injeção | Caminho de recuperação | Evidência registrada |
| --- | --- | --- | --- |
| Feirante ou titular ausente. Titular e substituto também testados em conjunto | `markt`, `fr-praca`, `fr-padaria` | Vizinho entrega o pacote e substituto aceita o favor. Com todos ausentes, pacote em casa, aviso da porta e correspondência. Se já estiver no sebo, volta livre antes do correio | **E01** confirma a montagem nos três casos |
| Peça crítica perdida ou tentativa de venda. Presente de troca perdido | `fr-com`, `fr-padaria` | Venda da folha recusada. Se ela sumir por falha, voltar e repor pelo recibo original. Sem xícara, fazer o favor | **E02** comprova reposição única, troca indisponível sem xícara e conclusão nas duas rotas |
| Saldo insuficiente, inclusive para regressar | `fr-com`, €0 e passagem extraviada | Compra opcional de €6 recusada. Voltar pelo diário e montar | **E03** mantém €0 e conclui sem passagem |
| Desconexão ou recarga durante o passo | `markt`, `antiquario` | Recarga anterior à gravação oferece o mesmo passo. Recarga posterior abre a revisão confirmada e aceita o reenvio sem efeito | **E04** preserva uma evidência do pedido e uma troca, com um postal debitado e uma folha entregue |
| Desconexão ou recarga durante a fabricação | `casa` | Antes, as três folhas ainda estão disponíveis. Depois, reaplicar a montagem mantém a saída confirmada | **E05** confirma zero folhas restantes, um mapa e dois desbloqueios |
| Viagem interrompida | Partida em `pedido2`, retorno em `fr-com` | Chegada pendente retoma na origem. Chegada confirmada abre `fr-praca` na ida ou `casa` na volta | **E06** preserva recibos, inventário e saldo |
| Resposta inesperada ou paráfrase | `fr-praca`, B1 | Resposta sem objetivo mantém o checkpoint. A paráfrase curada é aceita. Mostrar o bilhete também permite prosseguir | **E07** registra a paráfrase como independente. Mostrar o bilhete conclui sem evidência |
| Desafio acima do perfil de iniciante absoluto | `pedido2`, turco A0 | Tentativa sem ajuda não avança. Resolver o bilhete com ajuda 6, obter direção, mostrar o bilhete e fazer o favor guiado | **E08** conclui com três evidências em `l-tr/events/`, todas assistidas, e nenhuma de maestria. Mesmo o destaque no B1 é assistido quando revela o alvo |
| IA ou voz offline | Desde `markt` | Materiais locais e legenda permitem passar pelo mesmo grafo | **E09** registra `T-pedir-direcoes` como `listen → read`, com resultado `done` |
| Abandono e retomada | `fr-padaria`, inclusive após recarga | Retomar no próprio nó ou voltar ainda pausado. Em Freiburg, retomar em `pedido2` e usar a correspondência | **E10** verifica preservação de recibos e conclusão |
| Reinício da quest | `antiquario`, `pedido2`, `fim` | Reconstruir o último marco ganho pelos recibos. No final, manter a revisão concluída | **E11** preserva pacote, folha sul, débito da troca e concessão do mapa |
| Passo repetido ou confirmação perdida | Todas as passagens efetivadas. Testemunha com moeda em `pedido` e `fr-com` | Reaplicar pela mesma chave, inclusive após recarga | **E12** confirma €8 de trabalho, um débito de €6 e saldo €2. A busca verifica todas as reaplicações |
| Destino indisponível | `pedido2` | Visitar a banca em Freiburg e trocar. Se está vazia, usar correio e montar | **E13** confirma o mesmo mapa pelas duas saídas locais |
| Saldo zero, NPCs e serviços fora, três itens extraviados | `fr-padaria` | Voltar sem passagem, responder a partir do endereço guardado e repor a folha norte no diário | **E14** confirma a conclusão com os extravios simultâneos de passagem, bilhete e folha |
| Resposta correta rejeitada por diferença de caixa no turco | `fr-padaria`, turco A0 | Responder `kırmızı` ou `Kırmızı` no favor, voltar e montar o mapa | **E15** confirma o mesmo avanço e a mesma evidência de `KIRMIZI`, com ajuda 0 e sem maestria. Também testa a rejeição de `kirmizi`, o `İ` decomposto na troca e maiúsculas no aviso em alemão |

## Lacunas encontradas e correções propostas

- **Diferenças de caixa no turco.** O `casefold()` padrão fazia `kırmızı` ficar no sebo e aceitava `kirmizi` por engano. O redutor normaliza em NFC e aplica os pares `I/ı` e `İ/i` às respostas e aos aceites dos desafios em turco antes da comparação. O idioma vem do próprio desafio, inclusive nas cenas em alemão do perfil T.
- **Bloqueio com extravio do bilhete antes da primeira leitura.** A posse protegida previne a venda, mas uma perda por defeito ainda impediria obter `endereco-sebo`. Ao remover a reposição, a busca encontra `markt → ouvir-pedido → extravio:bilhete-sebo` como contraexemplo (N06). A fixture permite repor itens protegidos pelo recibo original no diário. Folhas consumidas pela receita deixam de ser elegíveis. O endereço já marcado continua legível mesmo que o papel se perca depois.
- **Banca vazia e entrega de correspondência.** A r4t2 descreve a retirada do envelope com o vizinho. A fixture propõe retirar o envelope na caixa da casa quando a banca estiver vazia, seguindo o precedente do pacote do P1. Assim a recuperação funciona com os dois atendentes do sebo e o vizinho indisponíveis.
- **Pistas do C1 incompletas.** A troca pressupõe que a feirante disse que o mapa ficaria sem revenda. O P1 da r4t2 diz que o jogador pode ficar com ele. A fixture acrescenta o pedido explícito de não vender e guarda os dois fatos no diário. Para a mediação de *Maßstab*, também acrescenta uma legenda com escala e um exemplo da relação entre mapa e terreno. N03 mostra que a busca acusa a ausência da pista da troca mesmo com outras rotas abertas. As novas falas e pistas ficam como proposta de ajuste à [cadeia r4t2](cadeia-piloto-complemento.md#17-passos-no-destino-perfil-v-francês-c1).
- **Volta com custo ou dependência de passagem.** N04 demonstra a rejeição dessa regressão. A fixture concretiza a saída direta da r4t2 também dentro do sebo, antes de receber a folha. A correspondência preserva a chave da folha oeste (N05) e o reinício usa os marcos já recebidos. Trabalho e postal são operações opcionais para exercitar crédito e débito em euros.
- **Demais contraprovas.** N01 injeta um NPC inexistente. N02 faz o bilhete exigir o próprio endereço que revela. A fixture válida passa sem estados presos no domínio enumerado.

## Limites

A prova vale para a fixture e para as falhas representadas. O jogador precisa escolher uma ação de recuperação. A enumeração inclui um extravio por vez e uma execução dirigida com três extravios simultâneos. Disponibilidade de NPCs é representada como presença ou ausência persistente, sem relógio, probabilidades ou rotinas completas.

A simulação trata recarga e desconexão como cortes na publicação de um snapshot JSON. A concorrência entre dispositivos, corrupção de storage, migração de saves, sincronização da fila de evidências e falhas reais de rede ficam para a integração. Na busca, o histórico de evidências pode ser omitido porque nenhuma guarda ou recompensa o consulta. As testemunhas guardam esse histórico para conferir modalidade, idioma, ajuda e deduplicação por tentativa. A fixture usa amostras determinísticas de paráfrase e materiais escritos. A qualidade da compreensão livre, a correção das falas, a clareza das pistas para um iniciante e a diversão exigem revisão e playtest.

A cena textual permite testar o contrato de viagem com um destino controlado. O atlas, a entrada e saída de cenas 3D, o layout do diário, a IA externa, a voz real, as demais coleções e comércio, o currículo de A0 a C2 e qualquer integração com o motor ficam fora deste recorte.

## Saída real

```text
#229 | cadeia-piloto.questgraph.json | piloto-mapa@1
Estrutura OK | 11 nós, 30 passagens, 6 NPCs, 10 itens únicos e 7 locais
Catálogo fechado, dependências, pistas declaradas, receita, variantes e retornos livres: OK
T base | 12617 estados com caminho a fim, 10977 injeções de extravio, 10335 reaplicações sem efeito
T falhas combinadas | 12617 estados com caminho a fim, 10977 injeções de extravio, 6985 reaplicações sem efeito
F base | 12617 estados com caminho a fim, 10977 injeções de extravio, 10335 reaplicações sem efeito
F falhas combinadas | 12617 estados com caminho a fim, 10977 injeções de extravio, 6985 reaplicações sem efeito
V base | 12617 estados com caminho a fim, 10977 injeções de extravio, 10335 reaplicações sem efeito
V falhas combinadas | 12617 estados com caminho a fim, 10977 injeções de extravio, 6985 reaplicações sem efeito
E01 NPC ausente | markt / fr-praca / fr-padaria | vizinho e substituto → favor; todos ausentes → pacote em casa, caixa e correio; fim
E02 item perdido/vendido | fr-com / fr-padaria | venda da folha recusada; extravio → volta, repor pelo recibo, montar; xícara perdida → favor; fim
E03 saldo insuficiente | fr-com, €0 e sem passagem | compra de €6 recusada sem débito → volta a €0 → montar; fim
E04 desconexão/recarga no passo | markt / antiquario | antes: pacote e troca pendentes; depois: 1 evidência, postal debitado e folha sul entregue uma vez; fim
E05 desconexão/recarga na fabricação | casa | antes: três folhas completas; depois: zero folhas, um mapa, dois desbloqueios e retry sem efeito; fim
E06 viagem interrompida | pedido2 / fr-com | chegada pendente → origem; confirmada → fr-praca / casa sem débito nem entrega duplicada; fim
E07 resposta inesperada/paráfrase | fr-praca | falta o objetivo → mesmo checkpoint; paráfrase curada ou mostrar bilhete → fr-padaria → fim
E08 idioma acima do perfil | T A0, pedido2 | tentar sem ajuda não avança → guia 6, placa/direção, mostrar bilhete, favor → fim; 3 evidências tr assistidas, 0 maestria
E09 IA/voz offline | desde markt até fim | IA ausente ainda conclui; voz ausente usa legenda, l-tr/events/T-pedir-direcoes: listen → read, done
E10 abandono/retomada | fr-padaria pausado | voltar ainda pausado → pedido2 → retomar → correspondência → fim
E11 reinício | pedido2 / fim | último marco pago preservado, postal continua consumido; mapa e desbloqueios permanecem únicos
E12 passo repetido | pedido / fr-com / fim | trabalho +€8, compra −€6 uma vez, saldo €2; um postal, um mapa e dois desbloqueios
E13 destino indisponível | pedido2 | visitante na feira → troca → fim; banca vazia → correspondência → fim
E14 falhas combinadas | fr-padaria, €0, 3 extravios, NPCs e serviços ausentes | voltar → correspondência guiada → repor folha → fim
E15 maiúsculas em turco | fr-padaria | KIRMIZI, kırmızı e Kırmızı → fr-com → fim com a mesma evidência e 0 maestria | kirmizi rejeitado | troca aceita İ decomposto | aviso em alemão aceita maiúsculas
N01 NPC inexistente REJEITADA | V-02 ouvir-pedido: NPC inexistente fantasma
N02 dependência circular REJEITADA | V-06 bilhete: dependência sem produtor anterior; fatos=['endereco-sebo'], itens=[], saldo=8/0
N03 pista indisponível REJEITADA | V-09 troca-local: pista indisponível ['intencao-mapa']; markt: ouvir-pedido › ir-antiquario › troca-sul › bilhete › andar-feira › contato-local; nó=feira-sebo, checkpoint=feira-visitante, pausado=False, euros=0, fatos=['endereco-sebo', 'pedido-mapa'], recibos=['ouvir-pedido', 'troca-sul'], extraviados=[]
N04 retorno preso à passagem REJEITADA | V-10 fr-com: sem retorno livre ao diário
N05 prêmio divergente REJEITADA | V-08/V-20 oeste: alternativas sem a mesma concessão
N06 extravio sem recuperação REJEITADA | V-05 sem recuperação: markt: ouvir-pedido › extravio:bilhete-sebo; nó=pedido, checkpoint=pedido, pausado=False, euros=0, fatos=['pedido-mapa'], recibos=['ouvir-pedido'], extraviados=['bilhete-sebo']
RESULTADO | 3 variantes, 15 testemunhas, 6 contraprovas rejeitadas; zero estados sem recuperação no modelo
```
