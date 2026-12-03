# Pipeline de dados linguísticos (W10)

Roda **fora** do app (D-01): numa sessão do Claude ou na sua máquina. Gera um pacote JSON por idioma que é publicado ao lado do Artifact (D-13).

```bash
pip install msgpack
python3 scripts/data/build_pack.py de          # um idioma
python3 scripts/data/build_pack.py all         # os 25 (~1 GB de downloads na primeira vez, depois cache)
python3 -m unittest discover -s scripts/data   # testes do pipeline
```

- Saída: `src/data/lang/packs/<lang>.json` e o relatório `docs/data/packs.md`.
- Cache: `~/.cache/idiomas-data` (ou `$IDIOMAS_DATA_CACHE`).
- Fontes por idioma: `sources.py`. Matriz completa das 12 bases: `docs/data/matriz.md`.
- Depois de regerar, publique: Artifact com `files: {"lang/<lang>.json": "src/data/lang/packs/<lang>.json"}` na URL do app.

Formato do pacote (contrato em `src/data/lang/pack.ts` e na spec `docs/specs/W10-dados-linguisticos.md`): `forms` (20 mil formas por frequência), `z` (Zipf×10), `lemmas` + `pos` (lemas por frequência somada), `fl` (forma → lema), `ex` (frases i+1 do UD), `pseudo` (pseudopalavras validadas contra o vocabulário completo), `sources` (licenças).
