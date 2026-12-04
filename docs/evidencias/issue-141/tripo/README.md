# #154 · Tripo P2

**Rota concluída sem GLB.** A consulta ao Mission mostrou a primeira rodada de t2 e nenhum ID Tripo. Em `mission/141` e no checkout de t2, o registro disponível continha a entrega de referências de t1. Não havia resultado, ID anterior ou reserva para o conjunto de entradas abaixo. O status do Mission não expõe histórico de tarefas no provedor nem saldo. Nesta execução, não havia canal Tripo autorizado para consultar esses dados. Uma consulta autenticada ao histórico e ao saldo pré-pago ficou indisponível. Foram feitos zero uploads, zero reservas e zero submissões, com gasto de zero créditos nesta rodada.

O [registro de t2](registro.json) fixa a chave `Tripo / P2-20260801 / 7144978e7f7f8d1555330e0dd1f77fbb8e77d496af98c3a4772ee6f916527b8b`. A chave deriva dos bytes das quatro vistas da #153, sem conversão. O mapeamento planejado é `front=frente`, `left=esquerda`, `back=tras`, `right=direita`. Os lados seguem o corpo da personagem no [gabarito](../refs/README.md), com a bolsa no quadril esquerdo. A documentação aceita essas chaves, mas não explicita a convenção de lateralidade. O mapeamento permanece uma hipótese sem amostra para conferência. [API multivista da série P](https://developers.tripo3d.ai/en/docs/generation-multiview-to-model/p)

| Item | Registro |
| --- | --- |
| Operação planejada | Uma geração `multiview_to_model`, API v3, `P2-20260801` |
| Parâmetros planejados | `texture=true`, `pbr=true`, `texture_quality=standard`, `quad=false`, `face_limit=25000`. Sementes, rig, segmentação, animação e refinamento ausentes |
| Tarifa pública consultada em 04/12/2026 | US$ 1,10 por geração, equivalente a 110 créditos. O saldo autorizado e as condições da conta ficaram sem confirmação |
| Licença | Sem ativo para licenciar. Os termos da API preveem direitos de distribuição para usuários pagos sob as condições da conta aplicável |
| Artefato, bytes, SHA-256, capturas, triângulos, materiais e resolução | Indisponíveis, pois nenhum modelo foi recuperado ou gerado |

[Tarifa do P2](https://developers.tripo3d.ai/en/models/p2) · [Saldo e cobrança](https://developers.tripo3d.ai/en/docs/billing) · [Termos da API, §§ 3.2 e 5.2](https://developers.tripo3d.ai/en/terms)

Se surgir um ID para a mesma chave, a recuperação consiste em consultar a tarefa e o custo real no histórico da API, baixar `output.model_url` e conferir a licença da conta. A retenção padrão da API é de sete dias a partir da geração. Registre `files_expire_at` e preserve os bytes originais e seu SHA-256 em armazenamento durável. Um GLB redistribuível pode entrar como `modelo.glb`. Em caso de envio incerto, o histórico do provedor é a referência antes de qualquer nova submissão. [Consulta de tarefas e ciclo de vida](https://developers.tripo3d.ai/en/docs/about-task) · [Retenção da API](https://developers.tripo3d.ai/en/blog/asset-retention-policy)
