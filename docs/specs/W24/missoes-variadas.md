# W24 · Dez missões autorais de Freiburg (#391)

RPG-08/17/22 · Ficção contemporânea em lugares de Freiburg, alemão como piloto. Base: [motor de quest multirrota](missao-multirrota-exemplo.md), [simulação anti-softlock](simulacao-anti-softlock.md) e [backlog RPG](../../rpg-visao-backlog.md). Sem pesquisa adicional nesta implementação.

- [x] Entrega — Os programas do coreto (`ms-entrega`)
- [x] Investigação — A placa das aves (`ms-investigacao`)
- [x] Encomenda — Um peso para as folhas (`ms-encomenda`)
- [x] Troca — De banca em banca (`ms-troca`)
- [x] Emprego de um dia — O turno dos guarda-chuvas (`ms-emprego`)
- [ ] Ajudar vizinho
- [ ] Mal-entendido de idioma
- [ ] Perdido na cidade
- [ ] Festa
- [ ] Segredo de família

## Handoff t1 → t2

- Uma missão por arquivo em `src/lib/rpg/packs/missoes/`, exportando um `MissaoDef` de `tipos.ts`. Importe e acrescente **uma entrada** em `CONTEUDO` do `index.ts`; `MISSOES`, `MISSOES_PACK`, cartões e testes surgem daí. A lista `finais` associa id do nó terminal ao rótulo em português; `falhas` associa nó de erro a `aconteceu` e `reparo`. O Diário usa esses dados, não deduz a rota pelo texto da fala.
- Use `FREIBURG` (língua/região nos dados), lugares de `LUGARES`, ids `ms-…` únicos, cinco níveis de ajuda (`H`); `comAjuda(edge, line, alvo)` gera a gêmea `-ajuda` com mesmos efeitos/op. Cada desafio tem `PilotLine` A0/B1, glosa e unidades presentes no texto. Fatos de `marca` entram em `fatos`; `lembra` tem fala em `memoria`. Itens críticos protegidos; recompensas finais pela operação idempotente já existente. Evite `requer` de um item que a própria operação já consumiu (reenvio); `tomar` já verifica saldo.
- `caminhos.ts` percorre estados lógicos simples (nó, checkpoint, flags, itens e ops), não apenas nós: ciclos sem progresso são cortados, convergências mantêm cada sequência. Testa contextos estáveis de skill/evento/companhia; `validate` continua cobrindo todas as recuperações e desaparecimento de recursos/NPCs. `missoes.test.ts` e `Missoes.test.ts` são orientados pela lista.
- Saves existentes `rpg/quest-<id>`, `rpg/inv`, `rpg/bonds`, `rpg/prov`. O nó final identifica a rota sem migração; a evidência só vem de desafio, sem XP por clique. A tela de missão usa o motor atual; a #342 continua dona exclusivamente do gerador procedural em `diretor/`.
- **Próxima ação:** t2 acrescenta as cinco missões pendentes e suas capturas em [issue-391](../../evidencias/issue-391/), roda os testes orientados pela lista; t3 revisa as dez (enredos, alemão, reparos, reload, uso no celular). Publicação e uso físico não estão comprovados pela t1.

### Ciclo 1 — conteúdo
Crítica: a recuperação com inventário/flags preservados não pode depender do NPC nem consumir o mesmo item novamente. Refinamento: recipientes/avisos autorizados, item crítico protegido, aquisição com op compartilhada e retomada na entrega; testes exercitam todos os estados/rotas.

### Ciclo 2 — Diário e navegador
Crítica: o player não deve receber mais cinco botões soltos, perder o estado ao alternar ou precisar rolar horizontalmente para ler a reparação. Refinamento: cartões recolhíveis, cache de Runs por id, save imediato das escolhas, texto de contratempo e botões com quebra de linha. Roteiros reais em [issue-392](../../evidencias/issue-392/).
