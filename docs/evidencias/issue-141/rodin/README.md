# Rodin Gen-2.5 na missão #141

**Rota concluída sem GLB em 04/12/2026.** A consulta ao status da missão e ao histórico Git disponível de `mission/141` encontrou as referências da #153, sem registro de tarefa Rodin para estas vistas. O container não dispunha de acesso autenticado à conta Rodin. O histórico da conta e o saldo pré-pago autorizado ficaram sem verificação. A rodada terminou com **zero submissões, zero créditos gastos e nenhum ID de tarefa encontrado**. O teto de Meshy na missão é de **zero créditos novos**, com zero chamadas nesta rodada.

| Campo | Resultado |
| --- | --- |
| Tarifa pública da API para a configuração planejada | 0,5 crédito por geração (equivalente indicativo de US$ 0,75 à tarifa pública de US$ 1,50 por crédito direto) |
| Desembolso desta rodada | US$ 0,00 e 0 créditos |
| Reserva | Sem reserva, pois a rodada terminou antes da submissão |
| GLB, bytes e SHA-256 de saída | Indisponíveis |
| Capturas de frente e ¾, triângulos, materiais e resolução de textura | Indisponíveis para a candidata Rodin |
| Licença de saída | Sem ativo para verificar. A seção 5(b) dos termos gerais do Rodin permite o uso sujeito ao contrato, à lei e a termos de terceiros. A redistribuição de um ativo recuperado depende dos termos aplicáveis à tarefa, da origem das entradas e da autorização para o destino no projeto. |

[Tarifa da API](https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5#pricing) · [Tarifa pública do crédito direto](https://hyper3d.ai/help/articles/how-much-do-hyper3d-plans-cost) · [Termos do Rodin](https://hyper3d.ai/legal/terms?lang=en)

## Entrada e configuração planejada

São os quatro PNGs originais de 1024 × 1024 da #153, com **965.827 bytes** no total. O registro guarda SHA-256, tamanho e ordem de cada arquivo. A API usa a primeira imagem para gerar os materiais, por isso a frente vem primeiro. Os rótulos planejados em `image_label` são `F` para frente, `B` para costas, `L` para o perfil com a bolsa no quadril esquerdo e `R` para o perfil do lado da alça no ombro direito. [Registro](registro.json) · [Referências da #153](../refs/README.md) · [Especificação da API](https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5#input)

A opção planejada foi `Gen-2.5-Medium`, que requer acesso Full à API, com `material=PBR`, `texture_mode=medium`, GLB e sem pacote adicional. O preset `Raw` com `quality=extra-low` tem alvo de 20.000 triângulos para se aproximar da meta da #138. O pacote padrão documenta texturas de 2K. Ambos são parâmetros esperados, sem medição nesta rodada. A requisição planejada omite prompt e seed e prevê apenas a geração texturizada, sem serviços de rig, segmentação, animação ou refinamento adicional. [Parâmetros de Gen-2.5](https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5) · [Níveis de acesso](https://docs.hyper3d.ai/en/get-started/quick-start#prerequisites)

## Identificação e recuperação

A chave da reserva combina `hyper3d/rodin-gen-2.5/sha256:` e o hash do manifesto de nomes e conteúdos em ordem alfabética. Assim a mesma coleção de vistas tem a mesma chave mesmo que a ordem de envio mude. Na raiz do repositório, o comando abaixo reproduz o sufixo `60e692184f65d09a0a721d0337f5226a099d77f20b14624dc403a37891f1e7e4`.

```sh
(cd docs/evidencias/issue-141/refs && sha256sum direita.png esquerda.png frente.png tras.png) | sha256sum
```

Em uma retomada, consulte a chave no registro compartilhado e confira o histórico da conta antes de qualquer envio. Se surgir um resultado, um UUID ou uma submissão de estado incerto, reconcilie pelo histórico e recupere a mesma tarefa. Para uma nova submissão dentro do limite de uma amostra, confirme a tarifa e o saldo pré-pago autorizado, e coordene uma reserva exclusiva pela chave entre os executores. O JSON versionado registra o estado da rodada. A reserva requer um mecanismo compartilhado que confirme exclusividade antes de enviar.

Se uma tarefa for localizada ou aceita, registre o `uuid` e o `consumed` no armazenamento compartilhado da missão. A consulta de status usa `jobs.subscription_key`, que fica fora do Git, e o download usa o `uuid` da tarefa. Preserve o GLB original como `modelo.glb` se os termos permitirem redistribuir. Caso contrário, registre o UUID, bytes, SHA-256 e como recuperar com acesso autorizado. A API publica retenção de sete dias em sistemas ativos, então documente a disponibilidade do arquivo ao registrar a recuperação. [Ciclo da tarefa](https://docs.hyper3d.ai/en/api-specification/rodin-gen2-5#response-and-lifecycle) · [Política de retenção](https://docs.hyper3d.ai/en/legal/data-retention-policy)

## Exportação para o piloto

- **Personagem (#138).** Escala-alvo de 1,68 m. Busque até 3 MB e 25.000 triângulos para a personagem equipada, incluindo os seis clipes. Meça no derivado local e preserve a forma da malha e os materiais relevantes para o cabelo, as pregas e a bolsa. [Orçamento da biblioteca modular](https://github.com/caiooliveirac/idiomas/blob/ac3f237119a492439535eaed65c05e19f242db1a/docs/evidencias/issue-138/README.md)
- **Região (#122).** Leve/Alto no site têm tetos de 3/5 MB de ativos a frio, 60.000/150.000 triângulos, 80/140 *draw calls* por quadro e 24/48 MB de texturas residentes. Inclua cenário, atores e todos os passes, com seis moradores em cena. Use LODs e texturas compartilhadas e meça novamente no jogo. No Artifact Leve, a primeira fatia referencia até 3 MB do kit existente, com HTML de até 16.000.000 bytes. A especificação W22 pede ativos CC0 ou CC BY com crédito, inclusive para derivados. [Especificação da #122](https://github.com/caiooliveirac/idiomas/blob/f1c4a567c6d1c3da1c82f80e06e514b639d53e4e/docs/specs/W22-mundo-conectado.md)
