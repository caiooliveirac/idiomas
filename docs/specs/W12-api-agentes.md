# W12 · API para agentes (ArtifactData) e tarefas agendadas

Estado: **fatia 1 implementada** (W01 harness mergeado no #12).
Branch: `claude/project-thread-u3rwcg`. Dono dos arquivos: `docs/agent-api.md`, `src/lib/agentInbox.ts` (+ `agentInbox.test.ts`). Aditivo em `state.tsx` (ler a caixa de entrada no `loadLang`).

## Problema

Sessões do Claude (uma conversa, uma tarefa agendada, outra thread) já escrevem no `db` do Artifact pela ferramenta ArtifactData (D-06): a busca diária grava `l-<lang>/library`. Mas não há contrato: cada agente adivinha formatos, nada é validado, e escrever direto em `cards/` pode corromper o estado do FSRS. D-02 diz que o software é dono do estado. O W12 cria uma **caixa de entrada** que o app valida antes de aplicar, documenta o que um agente pode **ler** e o que pode **pedir**, e liga tarefas agendadas úteis.

## Escopo

**Entra**
- `docs/agent-api.md`: contrato completo, com caminhos, campos, limites, códigos de erro e exemplos prontos de chamadas ArtifactData.
- Caixa de entrada por idioma: `data/users/<uid>/l-<lang>/inbox/<id>`. O agente só cria documentos com `status: "pending"`; o app valida (função pura), aplica pelas mutações já existentes (`addCards`, `schedule`) e grava de volta `status` + `result` no mesmo documento.
- Tipos de pedido v1:
  - `cards.add`: criar cards (até 50 por pedido).
  - `review.log`: revisão conversacional (o agente fez a pergunta no chat, deu a nota; o app aplica o FSRS e grava o evento do W01 com `src: "agent"`).
  - `note`: recado curto para o Caio (aparece como aviso no app), por exemplo "8 cards novos sobre DiGA".
  - `fsrs.params`: pesos do otimizador vindos de fora (W02 vai consumir; o W12 só valida forma e guarda em `prof.fsrsParams`).
- Resumo para agentes: o app grava `l-<lang>/agent/summary` (nível, cards devidos, sanguessugas, lacunas e erros recentes, interferência, ids de cards com lema) para que um agente leia pontos fracos sem baixar mil cards.
- Leitura documentada dos caminhos existentes (perfil, cards, dias, eventos do W01, léxico, biblioteca).
- Tarefas agendadas: (1) semanal "Cards dos meus erros" (lê o resumo, cria `cards.add` a partir de `gapEx`), (2) semanal do otimizador do W02 quando o W02 entregar o export (deixar o prompt pronto aqui), (3) a busca diária de textos reais continua e passa a citar o contrato.

**Não entra**
- Servidor MCP próprio (D-06).
- Escrita direta de agentes em `cards/`, `days/`, `events/` ou no perfil: tudo que muda estado passa pela caixa de entrada. Exceção legada documentada: `library` e `library-req` (a busca diária já escreve ali e o leitor do app trata os campos como dados).
- Missões e cenários na caixa de entrada (o motor é do W06; o tipo `mission.queue` fica reservado e rejeitado com `unknown_kind` até lá).
- Aprovação manual item a item: o app aplica automaticamente o que passa na validação e mostra o que fez. Motivo: o Caio deu autonomia e não quer interrupção; o histórico fica no próprio documento e pode ser desfeito apagando os cards (ver Pendências).

## Dados e caminhos (sempre `l-<lang>/…`)

| Caminho | Quem escreve | Quem lê |
|---|---|---|
| `l-<lang>/inbox/<id>` | agente cria (`pending`); app atualiza (`applied`/`partial`/`rejected`) | app; agente lê o resultado |
| `l-<lang>/agent/summary` | app (no carregamento, no máximo 1×/hora) | agente |
| `l-<lang>/library`, `library-req` | agente (legado, contrato da busca diária) | app |
| `global`, `l-<lang>`, `cards/*`, `days/*`, `events/*`, `meta/lexicon` | app | agente (só leitura) |

### Documento da caixa de entrada (v1)

```json
{
  "v": 1,
  "kind": "cards.add",
  "lang": "de",
  "created": 1764770000000,
  "from": { "agent": "tarefa semanal", "session": "opcional" },
  "status": "pending",
  "payload": { "...": "conforme o kind" }
}
```
O `doc_id` é a chave de idempotência (padrão idempotent consumer / inbox): o app só processa `pending`, e um documento processado nunca é aplicado de novo. Dentro de `review.log`, cada revisão tem `rid` próprio; o app guarda os `rid` aplicados nos eventos (W01) e ignora repetidos (lição do `sid` do Engram).

Resultado gravado pelo app:
```json
{ "status": "partial", "result": { "at": 1764770100000, "app": "v12", "applied": 7, "skipped": [{"i": 3, "code": "duplicate", "msg": "…"}], "errors": [] } }
```

## Contratos (validação em `src/lib/agentInbox.ts`, pura e testada)

- `validate(doc, ctx) → { ok, kind, items, problems[] }` sem efeitos; `ctx` traz `lang`, nível, lemas existentes, ids de cards, `now`.
- Regras gerais: `v === 1`; `lang` igual ao idioma do caminho (nunca misturar idiomas); `kind` conhecido; strings aparadas e com tamanho máximo; nada de HTML (o app já escapa ao renderizar, mas `<` em lema é rejeitado); `created` não pode estar no futuro (> 5 min).
- `cards.add`: `cards[]` 1–50; `lemma` 1–80 caracteres e com letras da escrita do idioma (`script` em `languages.ts`: latim, cirílico, árabe, kana/han, hangul…); `pt` obrigatório se o nível do idioma for ≤ A2 (CLAUDE.md); `front` opcional e precisa conter o lema (ou a forma) marcado com `**…**`; duplicado por lema normalizado vira `skipped: duplicate`. Cards entram com `domain: "agente"` (ou o domínio pedido, se for um dos domínios conhecidos) e `source` = `from.agent`.
- `review.log`: `reviews[]` 1–100, cada uma `{ rid, card | lemma, grade 1–4, at, answer?, note? }`; card precisa existir; `at` entre 7 dias atrás e agora; revisões aplicadas em ordem de `at`; `at` anterior à última revisão do card vira `skipped: stale` (não reescreve a história).
- `note`: `text` 1–280 caracteres, mostrado em português.
- `fsrs.params`: `w` com 19 (FSRS-5) ou 21 (FSRS-6) números finitos, `retention` opcional entre 0,7 e 0,97, `n_reviews` e `metrics` opcionais. Guardado em `prof.fsrsParams` com data; quem usa é o W02.
- Códigos de problema: `bad_version`, `bad_lang`, `unknown_kind`, `bad_payload`, `too_many`, `bad_field`, `wrong_script`, `missing_gloss`, `duplicate`, `unknown_card`, `stale`, `future`, `too_old`.

## Plano de testes (vitest do W01)

- Validação: documento mínimo válido para cada kind; cada código de erro com um caso; limites (50 cards, 280 caracteres, 100 revisões).
- Escritas: alemão (latim), japonês (kana/han, sem espaços), árabe (RTL): lema na escrita certa passa, lema em latim num card `ja` falha com `wrong_script`.
- Idempotência: aplicar o mesmo documento duas vezes não muda nada; `rid` repetido é ignorado.
- `review.log`: sequência fixa de notas produz o mesmo card que o `schedule()` do app aplicado à mão.
- Sem mistura: documento com `lang: "ja"` em `l-de/inbox` é rejeitado.
- Ponta a ponta (manual, com evidência): uma sessão do Claude grava `cards.add` com ArtifactData; o app abre, aceita, e o documento volta com `status: applied`; um pedido inválido volta `rejected` com o motivo.

## Critérios de aceitação (ROADMAP W12)

- Uma sessão do Claude cria cards pela caixa de entrada e o app aceita ou rejeita com validação testada.
- `docs/agent-api.md` com exemplos de cada kind e das leituras.
- Pelo menos uma tarefa agendada nova usando o contrato.

## Checklist

- [x] Ler CLAUDE.md, ROADMAP, DECISIONS, FINDINGS e o código (`store.ts`, `state.tsx`, `fsrs.ts`, `sources.ts`)
- [x] Estudar as bases obrigatórias no código: spacedrep, Engram (nagisanzenin), tarefa diária existente
- [x] Referências extras: mcp-ankiconnect, Memora MCP, padrão idempotent consumer / inbox
- [x] Registrar em FINDINGS.md
- [x] Spec (este arquivo) e program-state.json
- [x] Esperar o merge do W01 (vitest mergeado no #12; `events.ts` ainda não existe, ver fatia 2)
- [x] Fatia 1: `agentInbox.ts` com validação dos quatro kinds + 26 testes (de, ja, ar, sr)
- [x] Fatia 1: ler a caixa no `loadLang`, aplicar, gravar resultado, aviso no app; PR #16 mergeado, Artifact v11 publicado (capacidades mantidas: db, user, sample, tts, dictation, mcp host:claude_browser)
- [x] Fatia 1: `docs/agent-api.md`; o lado do agente foi testado com ArtifactData (batch de 3 pedidos gravado em `data/users/me/l-de/inbox`, 2026-12-03 12:55 UTC)
- [ ] Teste ponta a ponta: pedidos de teste gravados (`w12-teste-cards-…` deve voltar `partial` com 2 cards e `wrong_script` no item 2; `w12-teste-idioma-errado-…` `rejected`/`bad_lang`; `w12-teste-recado-…` `applied`). Falta o Caio abrir o app em alemão; conferir os documentos depois
- [x] `review.log` com idempotência por `rid` (guardado no `result.created` do próprio pedido, sem depender do W01)
- [ ] Fatia 2: `review.log` grava evento `review` com `src: "agent"` quando o `events.ts` do W01 existir
- [x] `agent/summary` (pontos fracos) gravado pelo app a cada abertura
- [x] `fsrs.params` validado e guardado em `prof.fsrsParams`
- [ ] Combinar com o W02 o uso de `prof.fsrsParams`
- [x] Tarefa agendada semanal "Cards dos meus erros" (trig_01JWB5BMgjnbQJ1yFUZYmmce, domingo 05:23 São Paulo, sessão nova a cada execução)
- [ ] Prompt da tarefa semanal do otimizador (ativa quando o W02 entregar)
- [~] Rejeitado: a ferramenta não permite editar o prompt de uma tarefa que abre sessão nova; recriar perderia o histórico, e o prompt atual já segue o contrato da biblioteca (que o `agent-api.md` documenta)
- [x] Ciclo de crítica 1 (contra spacedrep/Engram) e refino
- [ ] Ciclo de crítica 2 e refino
- [x] Testes em de, ja e ar (unitários; ponta a ponta só em de)
- [ ] DoD D-07 completo; program-state.json atualizado

## Ciclos de crítica

**Ciclo 1 (2026-12-03), contra spacedrep, Engram, mcp-ankiconnect e Memora**
- Engram valida o lote inteiro antes de aplicar ("um lote meio aplicado é um rasgo"). Aqui aplicamos parcialmente (`partial`), mas é seguro porque o `doc_id` nunca é reprocessado e cada revisão tem `rid`: reenviar um `review.log` inteiro não conta nada duas vezes. Teste: "é idempotente entre cargas". Mantido, e documentado no contrato.
- Engram separa tutor e avaliador para não inflar notas. Não dá para impor no app; virou regra no contrato ("na dúvida, a nota menor").
- spacedrep devolve `{error, message, suggestion}`. Nossas mensagens já dizem o que fazer; os códigos ficaram fechados e listados.
- mcp-ankiconnect aceita notas por nome: aceitamos `again/wrong/hard/good/easy` além de 1–4.
- Memora corta o lote em `MAX_CARDS`; nós recusamos (`too_many`) para o agente saber que precisa dividir, em vez de perder cards calado.
- Refinos: revisões de card novo agora contam em `newCards` do dia; vários pedidos de uma vez viram um aviso só.

**Ciclo 2**: pendente (depois do teste ponta a ponta).

## Decisões

- Auto-aplicar o que passa na validação (sem fila de aprovação): ver Escopo.
- `library` continua escrita direta (legado), por compatibilidade com a busca diária.

## Pendências

- Desfazer um pedido aplicado (apagar os cards que ele criou): avaliar na fatia 2; o `result` guarda os ids criados para isso.

## Próxima ação

Conferir com ArtifactData (`list` em `data/users/me/l-de/inbox`) se os 3 pedidos de teste voltaram com o status esperado e se `l-de/agent/summary` existe; registrar a evidência aqui e fazer o ciclo de crítica 2. Quando o `events.ts` do W01 mergear, gravar evento `review` com `src: "agent"` no `saveReviewed`.
