# E01 · Recuperação × releitura (efeito de teste) — protocolo

**Status:** pronto para rodar no app (Laboratório → Experimentos). Primeiro registro do Caio entra aqui com o relatório copiado do app.

## Pergunta
Para o Caio, neste idioma, estudar palavras novas tentando lembrá-las (prática de recuperação) retém mais por minuto do que relê-las?

## Por que esta pergunta primeiro
É a técnica com a evidência mais forte da lista do GP §21, e o app já depende dela (cards, Raio-X, recast). Se ela não ganhar para ele, algo no desenho do app está errado.

| Base | Achado | Nível de evidência |
|---|---|---|
| Roediger e Karpicke (2006), *Psychological Science* | Recuperação vence releitura depois de 2 dias e de 1 semana, embora perca no teste imediato | Experimentos controlados, replicados |
| Rowland (2014), *Psychological Bulletin*, meta-análise | g ≈ 0,50 a favor da recuperação; maior com feedback e intervalos longos | Meta-análise (159 efeitos) |
| Adesope, Trevisan e Sundararajan (2017), *Review of Educational Research* | g ≈ 0,61; vale para vocabulário de L2 | Meta-análise |
| Cepeda et al. (2006), *Psychological Bulletin* | Espaçamento melhora retenção; o intervalo ótimo cresce com o prazo do teste | Meta-análise |
| Swain (1985, 2005) | Produzir força a notar lacunas (hipótese do output) | Teoria com apoio empírico moderado; braço opcional |
| Brown, Roediger e McDaniel, *Make It Stick* (citado pelo Meta) | Síntese para leigos das acima | Divulgação |

## Desenho N-of-1
- **Unidades:** 20 palavras novas equivalentes (mesma faixa de frequência logo acima do nível, sem cognatos de pt/en/es, comprimento parecido), geradas pelo Claude a partir das palavras marcadas como desconhecidas na leitura. `src/lib/prompts.ts` → `expItemsPrompt`.
- **Sorteio:** blocos ordenados por comprimento e sorteados dentro do bloco (mulberry32 com semente gravada no experimento): os braços diferem em no máximo 1 item e ficam equilibrados em comprimento. `assign()` em `src/lib/experiments.ts`.
- **Braços (dia 0, uma sessão, passos intercalados):**
  - Recuperação: ver 1× (palavra, tradução, frase) → 2 tentativas digitadas com correção.
  - Releitura: ver 3×.
  - Produção (opcional): ver 1× → escrever uma frase própria.
- **Medida:** evocação digitada a partir da tradução e da frase com lacuna, a 1, 7 e 30 dias. Acento e sinais diacríticos ignorados; artigo opcional; 1 erro de digitação tolerado em palavras de 6+ letras; botão "eu sabia" registra a correção manual (fica no dado). Janela: 1 d até o dia 4, 7 d até o dia 18, 30 d até o dia 45.
- **Custo:** tempo ativo por braço (cap de 2 min por passo). Resultado em itens retidos por minuto (D-03).
- **Análise:** proporção por braço e intervalo com IC 95% de Wilson; diferença entre braços com teste exato de Fisher. Pré-registrado aqui: o desfecho principal é a diferença a **7 dias**; 1 e 30 dias são secundários.
- **Ameaças e controle:** reencontrar as palavras fora do experimento (as palavras não viram card até o fim; o Caio evita procurá-las); o teste de 1 dia também é prática de recuperação para os dois braços (vale igual para ambos, mas infla o resultado a 7 e 30 dias); com 10 itens por braço só diferenças ≥ 40 pontos chegam a p < 0,05: a regra é replicar com itens novos antes de mudar o método.

## Critério de decisão
- Recuperação ≥ releitura em retidos/min a 7 dias em 2 replicações: mantém o app como está.
- Releitura ganhar em 2 replicações: abrir item no ROADMAP para rever o formato dos cards (W05) e a ordem do Hoje (W09).
- Empate: a pergunta não muda o que o Caio faz; passar ao E02 (intercalado × em bloco, Kornell e Bjork 2008).

## Registros
_(colar aqui o relatório Markdown do app ao terminar cada replicação)_
