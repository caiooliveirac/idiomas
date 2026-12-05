# Issue #395 — Encomenda no forno (parte t1 de #393)

Evidência local da fatia jogável, sobre a base `c01e766`. Não é evidência de publicação nem de C3 com pessoas. O acesso por uma porta da praça, o retorno pelo cenário e o E2E da missão inteira são o escopo da t2.

## Roteiro automatizado

```sh
# terminal 1
npm run dev -- --host 127.0.0.1 --port 4177
# terminal 2
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright --no-project python docs/evidencias/issue-395/forno.py
```

O roteiro usa a aplicação real por **Hoje → Jogar → Aventura → Ofício → Forno da Frau Hug**. Chromium headless, viewport mobile 390×844, escala 1, toque e qualidade Leve (perfil emulado com 2 núcleos). WebGL por software (SwiftShader); não é uma medição de FPS ou de aparelho físico. São três contextos independentes, sem conta, com carteira inicialmente vazia. Só se permite acesso ao servidor local. O perfil alemão é semeado em A0 ou B1; não se injeta estado do forno, inventário nem memória. Pode-se executar separadamente com `MODO=certa`, `MODO=ruim-entregue` ou `MODO=recuperada`.

| Mesmo pedido: Dambedei para Frau Ziegler | Ação | Resultado | Evidência linguística | Memória em Pessoas |
|---|---|---|---|---|
| A0, sem ajuda | Schokolade; conferir e aceitar | certa · 6 € | independente | “Obrigada! Dois sem passas, exatamente como pedi.” |
| B1, sem ajuda | Rosinen; conferir e entregar mesmo assim | ruim-entregue · 0 € | não independente | “Não, por favor confira a encomenda. Assim não vou levá-la.” |
| A0, ajuda 2 | Rosinen, recarregar antes de assar, desligar rede, conferir, refazer com a reserva da Frau Hug, conferir de novo | recuperada · 4 € | assistida (níveis 2 e 3) | “Agora está certo! Obrigada por assar de novo.” |

O roteiro verifica o resultado gravado, a operação única `forno:1:forno-dambedei:entrega`, o saldo, o fato da memória, a glosa e a evidência. No caminho certo, volta à encomenda após recarregar, sem pagamento extra; no caminho recuperado, retoma a etapa e os níveis de ajuda com 0 € e conclui com a rede desligada. O caminho certo é acionado por Tab/Enter nas escolhas. Sem erro JavaScript capturado pelo navegador; opções lado a lado e conteúdo sem rolagem lateral no diálogo.

- [Roteiro Python/Playwright](forno.py)
- [Resultados](resultados.json)

## Regressões da rodada de correção

Com o mesmo servidor local, execute:

```sh
PYTHONDONTWRITEBYTECODE=1 PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright --no-project python docs/evidencias/issue-395/revisao.py
```

O [roteiro de revisão](revisao.py) usa o fallback 2.5D da aplicação real, no mesmo viewport
390×844 (opcionalmente `RENDER=3d` para WebGL por software). Injeta falhas locais temporárias
em seis pontos: intenção, inventário, memória, procedência, fila W01 e confirmação final. Exige entrega
pendente após a falha, retomada com exatamente 6 €, um cartão, uma operação, uma memória e
procedência correta. Para memória, procedência e fila W01, recarrega a página antes da retomada;
para os demais, retoma na mesma sessão. Em todos, abre Aprendi após a entrega, sem reabrir a
Aventura: “seguir instruções de trabalho” muda de nova para usada sem ajuda, com um único
evento W01. Também confere a fala persistida em Pessoas.

- [Resultados da revisão](resultados-revisao.json).
- [Regressão da fila de evidências W01 (achado 4810873368)](resultados-revisao-evidencia.json):
  `MODO=evidencia` no build atualizado, com `npm run preview -- --host 127.0.0.1 --port 4177`.
  Somente a escrita de `id:evq:local` lança `QuotaExceededError`, enquanto carteira, memória
  e procedência gravam normalmente. A entrega fica pendente, sem evento W01 e com a unidade
  "seguir instruções de trabalho" ainda nova em Aprendi. Após recarregar, desliga a rede e retoma:
  entrega confirmada, 6 € (sem salário duplicado), cartão, operação, memória e evidência únicos;
  Aprendi muda para "usada sem ajuda" imediatamente. Sem erro JavaScript.
- [Reteste dos desfechos recusado e recuperado no build corrigido](resultados-reteste.json): roteiro original `forno.py`, `MODO=ruim-entregue` e `MODO=recuperada`, servidor `npm run preview -- --host 127.0.0.1 --port 4177`, WebGL por software. B1 recusada com 0 €; A0 recuperada offline após reload, 4 € e ajuda registrada. Ambos sem erro JS.
- Testes em `src/lib/rpg/fornoSave.test.ts` exercitam o store real com falhas de localStorage
  e um adaptador de banco fictício que retorna `unavailable` na primeira tentativa: mesmo com
  a fila ociosa antes do retry, a confirmação espera o sucesso efetivo. O teste usa o log de
  eventos real para simular quota excedida só na fila W01, com e sem UID, e comprova que o
  evento não fica restrito à memória nem é repassado à UI antes da gravação durável.

| Entrega pendente após falha da carteira | Aprendi na mesma sessão após retomar |
|---|---|
| ![Retomar entrega](revisao-pendente.jpg) | ![Evidência atualizada](revisao-aprendi.jpg) |

| Falha de quota só na fila W01 | Aprendi sem evidência durável | Aprendi após retomar offline |
|---|---|---|
| ![Entrega pendente com salário já gravado](fila-pendente.jpg) | ![Unidade ainda nova](fila-aprendi-nova.jpg) | ![Unidade usada sem ajuda](fila-aprendi-retomada.jpg) |

## Capturas

| | |
|---|---|
| ![Lista de encomendas da padaria](lista-a0.jpg) | ![Decisão em A0 com 0 €](opcoes-a0.jpg) |
| ![Mesma decisão em B1](opcoes-b1.jpg) | ![Conferência ruim e recuperação gratuita](conferencia-ruim.jpg) |
| ![Entrega certa, pagamento e evidência independente](certa.jpg) | ![Memória da entrega certa](pessoas-certa.jpg) |
| ![Entrega recusada, pagamento zero](ruim-entregue.jpg) | ![Memória da entrega recusada](pessoas-ruim.jpg) |
| ![Entrega recuperada e ajuda registrada](recuperada.jpg) | ![Memória da recuperação](pessoas-recuperada.jpg) |

## Cobertura dos requisitos

- **RPG-04:** a dinâmica não é a do diagnóstico da oficina nem a de montar sacolas da banca. Há bilhete, cartão de receita, escolhas, prova e comparação da fornada; pode-se corrigir ou aceitar a consequência.
- **RPG-21:** o perfil `de` seleciona a variante A0/B1 ao abrir a encomenda. O motor e a decisão são iguais; três níveis de ajuda, evidência assistida/independente.
- **RPG-30:** vocabulário de ingredientes, pesos, instruções e controle da fornada; NPCs e itens do pacote de padaria já existente. Fatos reais separados da ficção no topo de `fornoCasos.ts`, com as referências locais da #168. O cartão da primeira entrega aceita tem procedência; o avental da madrugada melhora a remuneração. Revisão linguística independente e uso humano ficam pendentes.

Os testes de unidade em `src/lib/rpg/forno.test.ts` cobrem as quatro encomendas e todas as combinações de opções, recuperação, idempotência, ajuda e reconstrução de save, além do contrato de memória/catálogo. A renovação exige outro dia jogado depois de concluir a lista; pendências não vencem com a ausência real.
