# #415 (t3 de #391) · Revisão adversarial, playtest e evidências

Revisão jogada das dez missões autorais de Freiburg (`src/lib/rpg/packs/missoes/*.ts`, `src/views/rpg/Missoes.tsx`, `src/views/rpg/Adventure.tsx`), conferência das dez capturas de `docs/evidencias/issue-391/` e correção dos defeitos encontrados.

## Reprodução

```bash
npm run dev -- --host 127.0.0.1 --port 5415 --strictPort
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers node docs/evidencias/issue-415/verificar.mjs
```

- Ambiente: Chromium headless (`/opt/pw-browsers`), fallback 2.5D, DPR 1, sem GPU física, rede externa bloqueada, perfis descartáveis em `localStorage`.
- Registro estruturado das 25 rotas, 25 verificações de layout e 4 provas adversariais: [roteiros.json](roteiros.json).

## Capturas complementares da revisão

| Evidência | O que comprova |
|---|---|
| [Diário desktop (1280 × 900)](diario-desktop-1280.png) | 10/10 missões concluídas em B1 pelo 2º caminho, grade de duas colunas íntegra, € 12 na carteira |
| [Diário móvel pós-reload (390 × 844)](diario-mobile-andamento-390.png) | Estado `Em andamento` (caixa corrigida) e `Continuar missão` preservados após recarregar |
| [Diário móvel estreito (320 × 844)](diario-mobile-320.png) | Cabeçalho com botão Fechar `×` 16×16 íntegro e zero overflow horizontal |
| [Encomenda — leitura antes dos 4 € (B1)](ms-encomenda-aceitar-b1.png) | Verba só entra após ato linguístico real em alemão |
| [Troca — leitura do cesto (B1)](ms-troca-cesto-b1.png) | Rota do cesto agora exige leitura da placa em alemão |
| [Investigação — atalho Investigação 1 (B1)](ms-investigacao-atalho-b1.png) | Skill abre atalho sem pular o desafio linguístico |
| [Emprego — lembrança na Casa](ms-emprego-casa-lembranca.png) | `Dankeskarte von der Garderobe` exposta na Casa inicial com procedência |

As 10 capturas principais de contratempo e reparação atualizadas estão indexadas em [docs/evidencias/issue-391/README.md](../issue-391/README.md).
