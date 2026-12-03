"""Monta o conjunto rotulado usado para validar o estimador de nível de texto (W13).

Roda fora do app (D-01). Uso:
  python3 scripts/cefr/prepare.py <pasta-com-os-clones> <saida.jsonl>
Clones esperados na pasta (git clone --depth 1):
  rstodden/DEPlain        alemão, documentos A1/A2 (Leichte/Einfache Sprache) x B2/C2 (originais)
  evanclan/OpenJLPT       japonês, frases-exemplo de 526 pontos gramaticais N5..N1 (CC BY-SA 4.0)
  tareknaous/readme       ReadMe++: frases rotuladas 1..6 (A1..C2) em ar, en, fr, ru, hi (CC BY-SA-NC 4.0)
Opcional (P3, baixados do Hugging Face para <pasta>/UniversalCEFR/):
  merlin-de.json          UniversalCEFR/merlin_de: 1.033 textos de aprendizes A1..C2 (CC BY-SA 4.0)
  elg-cefr-de.json        UniversalCEFR/elg_cefr_de: 509 textos de leitura de referência A1..C2 (CC BY-NC-SA 4.0)
DEplain-web-doc/auto (documentos alinhados automaticamente) entra junto do manual.
Os dados não entram no repositório; só o resultado da validação (docs/experiments/cefr-validacao.md).
"""
import csv, json, sys, os, random
csv.field_size_limit(10**9)
root, out = sys.argv[1], sys.argv[2]
rows = []
LV = {'a1': 1, 'a2': 2, 'b1': 3, 'b2': 4, 'c1': 5, 'c2': 6}

def words_head(t, n=220):
    w = t.split()
    return ' '.join(w[:n])

# de: DEplain-web (teste manual, documentos)
p = os.path.join(root, 'DEPlain/B__Document-level_Corpus/DEplain-web-doc/manual/open/plain-text/test.csv')
seen = set()
for r in csv.DictReader(open(p, encoding='utf-8')):
    for k, lv in (('original', r['complex_level']), ('simplification', r['simple_level'])):
        t = words_head(r[k].strip())
        if lv in LV and t and t not in seen:
            seen.add(t); rows.append({'lang': 'de', 'level': LV[lv], 'text': t, 'src': 'DEplain-web/' + r['domain'], 'license': r['license']})

# de: DEplain-web automático (mais documentos, mesmos rótulos de nível); dedup pelo texto
p = os.path.join(root, 'DEPlain/B__Document-level_Corpus/DEplain-web-doc/auto/open/plain-text/all.csv')
if os.path.exists(p):
    for r in csv.DictReader(open(p, encoding='utf-8')):
        for k, lv in (('original', r.get('complex_level', '')), ('simplification', r.get('simple_level', ''))):
            t = words_head((r.get(k) or '').strip())
            if lv in LV and t and t not in seen:
                seen.add(t); rows.append({'lang': 'de', 'level': LV[lv], 'text': t, 'src': 'DEplain-web-auto/' + r.get('domain', ''), 'license': r.get('license', '')})

# de: UniversalCEFR (MERLIN = escrita de aprendizes; ELG = textos de leitura de referência)
for f, tag in (('merlin-de.json', 'MERLIN'), ('elg-cefr-de.json', 'ELG')):
    p = os.path.join(root, 'UniversalCEFR', f)
    if not os.path.exists(p):
        continue
    for r in json.load(open(p, encoding='utf-8')):
        t = words_head(' '.join((r.get('text') or '').split()))
        lv = (r.get('cefr_level') or '').lower()
        if lv in LV and len(t.split()) >= 20 and t not in seen:
            seen.add(t); rows.append({'lang': 'de', 'level': LV[lv], 'text': t, 'src': tag, 'license': r.get('license', '')})

# ja: OpenJLPT, exemplos de gramática agrupados por ponto gramatical
for n, lv in (('n5', 1), ('n4', 2), ('n3', 3), ('n2', 4), ('n1', 5)):
    for g in json.load(open(os.path.join(root, f'OpenJLPT/data/json/grammar/{n}.json'), encoding='utf-8')):
        t = ''.join(e['ja'] for e in g.get('examples', []))
        if t: rows.append({'lang': 'ja', 'level': lv, 'text': t, 'src': 'OpenJLPT/grammar/' + g['id'], 'license': 'CC BY-SA 4.0'})

# ar, en, fr, ru: ReadMe++ (frases, rótulo 1..6)
try:
    import openpyxl
    for lang in ('ar', 'en', 'fr', 'ru'):
        for split in ('train', 'val', 'test'):
            f = os.path.join(root, f'readme/dataset/{lang}/readme_{lang}_{split}.xlsx')
            ws = openpyxl.load_workbook(f, read_only=True).active
            it = ws.iter_rows(values_only=True); head = next(it)
            si, ri, di = head.index('Sentence'), head.index('Rating'), head.index('Domain')
            for x in it:
                if len(x) > max(si, ri) and x[si] and x[ri]: rows.append({'lang': lang, 'level': int(x[ri]), 'text': str(x[si]).strip(), 'src': 'ReadMe++/' + str(x[di]), 'license': 'CC BY-SA-NC 4.0', 'split': split})
except ImportError:
    print('openpyxl ausente: ReadMe++ ignorado', file=sys.stderr)

# split determinístico 70/30 onde a base não traz um
random.seed(13)
for r in rows:
    if 'split' not in r: r['split'] = 'test' if random.random() < 0.3 else 'train'
    elif r['split'] == 'val': r['split'] = 'train'
with open(out, 'w', encoding='utf-8') as f:
    for r in rows: f.write(json.dumps(r, ensure_ascii=False) + '\n')
from collections import Counter
print(Counter((r['lang'], r['level']) for r in rows))
