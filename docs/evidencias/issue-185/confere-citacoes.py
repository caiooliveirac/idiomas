#!/usr/bin/env python3
"""Confere as citações `caminho:linha` dos documentos da parte r7r7t2 (#185).

Uso: python3 docs/evidencias/issue-185/confere-citacoes.py [checkout]
`checkout` é a raiz de um checkout de origin/main (padrão: diretório atual).
Para cada citação, verifica que o arquivo existe e que a linha (ou faixa) cabe nele.
Não julga o conteúdo: só pega citação para arquivo ou linha que não existe.
"""
import re, sys, pathlib

root = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else '.')
here = pathlib.Path(__file__).resolve().parents[3]
docs = [here / 'docs/specs/W24/inventario-identidade-voz-overlay.md', here / 'docs/missoes/issue-168/r7r7t2.md']
tick = re.compile(r'`([^`]+)`')
ref = re.compile(r'^((?:src|server|scripts|docs|audio)/[\w./*-]+?\.(?:ts|tsx|mjs|json|md))((?::\d+(?:-\d+)?)?)$')
extra = re.compile(r'^:(\d+)(?:-(\d+))?$')
bad = total = 0
for doc in docs:
    if not doc.exists():
        continue
    last = None
    for n, line in enumerate(doc.read_text(encoding='utf8').splitlines(), 1):
        for t in tick.findall(line):
            m = ref.match(t)
            spans = []
            if m:
                last = m.group(1)
                if m.group(2):
                    spans.append(m.group(2))
                elif '*' not in last and not (root / last).exists() and not (here / last).exists():
                    bad += 1; print(f'{doc.name}:{n}: arquivo ausente {last}')
            elif extra.match(t) and last:
                spans.append(t)
            for s in spans:
                a, b = extra.match(s).groups()
                a = int(a); b = int(b or a)
                f = root / last
                if not f.exists():
                    f = here / last
                total += 1
                if not f.exists():
                    bad += 1; print(f'{doc.name}:{n}: arquivo ausente {last}'); continue
                size = len(f.read_text(encoding='utf8', errors='replace').splitlines())
                if not (1 <= a <= b <= size):
                    bad += 1; print(f'{doc.name}:{n}: {last}{s} fora do arquivo ({size} linhas)')
print(f'{total} citações com linha conferidas, {bad} com problema')
sys.exit(1 if bad else 0)
