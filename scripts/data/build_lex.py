"""Gera a camada léxica por lema (W18, I-21, D-72): src/data/lang/lex/<c>.json.

    python3 scripts/data/build_lex.py de        # um idioma
    python3 scripts/data/build_lex.py all       # os 25

Lê o pacote já gerado (src/data/lang/packs/<c>.json) só para saber quais lemas e classes interessam. Rede:
raw.githubusercontent.com (OMW, UD, CEFR-J) abre na nuvem; o registro vem do Kaikki (kaikki.org), que só abre
no Mac: sem ele o arquivo sai sem `rg`. Depois de gerar, publique com
files: {"lang/<c>.lex.json": "src/data/lang/lex/<c>.json"}.
"""
from __future__ import annotations

import csv
import datetime as dt
import io
import json
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from build_pack import CACHE, KAIKKI, fetch, fetch_curl, text_lines, ud_lines, wordfreq_file  # noqa: E402
from lexlib import cefrj_levels, collocations, conllu_trees, index_omw, kaikki_registers, read_omw, senses  # noqa: E402
from packlib import norm_form, read_cbpack  # noqa: E402
from sources import LANGS  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PACKS = os.path.join(ROOT, 'src', 'data', 'lang', 'packs')
OUT = os.path.join(ROOT, 'src', 'data', 'lang', 'lex')
OMW = 'https://raw.githubusercontent.com/omwn/omw-data/main/wns'
CEFRJ = 'https://raw.githubusercontent.com/openlanguageprofiles/olp-en-cefrj/master'
TOP = 8000       # lemas considerados (por frequência)
BUDGET = 400_000  # bytes por idioma: a ficha baixa o arquivo só quando abre

# Wordnets por idioma: os do OMW 1.x (curados) primeiro, depois os extraídos do Wiktionary (mais cobertura, mais ruído).
OMW_FILES = {
    'de': ['wikt/wn-wikt-deu.tab'], 'en': ['eng/wn-data-eng.tab'], 'es': ['mcr/wn-data-spa.tab', 'wikt/wn-wikt-spa.tab'],
    'fr': ['fra/wn-data-fra.tab', 'wikt/wn-wikt-fra.tab'], 'it': ['ita/wn-data-ita.tab', 'iwn/wn-data-ita.tab', 'wikt/wn-wikt-ita.tab'],
    'zh': ['cow/wn-data-cmn.tab', 'wikt/wn-wikt-cmn.tab'], 'ja': ['jpn/wn-data-jpn.tab', 'wikt/wn-wikt-jpn.tab'],
    'ko': ['wikt/wn-wikt-kor.tab'], 'ar': ['arb/wn-data-arb.tab', 'wikt/wn-wikt-arb.tab'], 'ru': ['wikt/wn-wikt-rus.tab'],
    'nl': ['nld/wn-data-nld.tab', 'wikt/wn-wikt-nld.tab'], 'sv': ['swe/wn-data-swe.tab', 'wikt/wn-wikt-swe.tab'],
    'no': ['nor/wn-data-nob.tab', 'wikt/wn-wikt-nob.tab'], 'da': ['dan/wn-data-dan.tab', 'wikt/wn-wikt-dan.tab'],
    'fi': ['fin/wn-data-fin.tab', 'wikt/wn-wikt-fin.tab'], 'sr': ['wikt/wn-wikt-hbs.tab'], 'hu': ['wikt/wn-wikt-hun.tab'],
    'cs': ['wikt/wn-wikt-ces.tab'], 'pl': ['pol/wn-data-pol.tab', 'wikt/wn-wikt-pol.tab'], 'tr': ['wikt/wn-wikt-tur.tab'],
    'el': ['ell/wn-data-ell.tab', 'wikt/wn-wikt-ell.tab'], 'he': ['heb/wn-data-heb.tab', 'wikt/wn-wikt-heb.tab'],
    'id': ['msa/wn-data-ind.tab', 'wikt/wn-wikt-ind.tab'], 'vi': ['wikt/wn-wikt-vie.tab'], 'th': ['tha/wn-data-tha.tab', 'wikt/wn-wikt-tha.tab'],
}
PT_FILES = ['por/wn-data-por.tab', 'wikt/wn-wikt-por.tab']
EN_FILES = ['eng/wn-data-eng.tab']

OMW_SRC = {'id': 'omw', 'name': 'Open Multilingual Wordnet 1.4 (omw-data)', 'url': 'https://github.com/omwn/omw-data',
           'license': 'licença de cada wordnet, todas permitem redistribuição (CC BY / CC BY-SA / WordNet)',
           'use': 'sentidos do lema; glosas PT do OpenWN-PT (CC BY-SA) e do Wiktionary, EN do Princeton WordNet'}
UD_COLLOC = {'id': 'ud', 'name': 'Universal Dependencies (mesmo treebank do pacote)', 'url': 'https://universaldependencies.org/',
             'license': 'a do treebank (ver o pacote)', 'use': 'colocações: adjetivo + substantivo, verbo + objeto, verbo + preposição + substantivo'}
KAIKKI_REG = {'id': 'kaikki', 'name': 'Kaikki.org / Wiktextract', 'url': 'https://kaikki.org/', 'license': 'CC BY-SA 4.0 / GFDL',
              'use': 'registro (coloquial, gíria, vulgar, formal, datado)'}
CEFRJ_SRC = {'id': 'cefrj', 'name': 'CEFR-J Vocabulary Profile 1.5 + Octanove C1/C2 1.0', 'url': 'https://github.com/openlanguageprofiles/olp-en-cefrj',
             'license': 'CEFR-J: uso livre com citação (Tono, TUFS); Octanove: CC BY-SA 4.0', 'use': 'nível CEFR do lema (inglês)'}


def fetch_retry(url: str, name: str) -> str | None:
    """raw.githubusercontent responde 429 quando o lote baixa muitos arquivos seguidos: espera e tenta de novo."""
    import time
    import urllib.error
    for k in range(6):
        try:
            return fetch(url, name)
        except urllib.error.HTTPError as e:
            if e.code != 429 or k == 5:
                raise
            time.sleep(15 * (k + 1))
    return None


def omw(files: list[str]) -> list[tuple[str, str]]:
    out = []
    for f in files:
        p = fetch_retry(f'{OMW}/{f}', 'omw-' + f.replace('/', '-'))
        if p:
            with open(p, encoding='utf-8') as fh:
                out.extend(read_omw(fh))
    return out


def zipfs(code: str) -> dict[str, float]:
    z: dict[str, float] = {}
    for w, v in read_cbpack(wordfreq_file(code)):
        z.setdefault(w.lower(), v)
    return z


def build(lang: str, pt_s2l, en_s2l, ptz, enz) -> dict:
    with open(os.path.join(PACKS, f'{lang}.json'), encoding='utf-8') as f:
        pack = json.load(f)
    lemmas, pos = pack['lemmas'][:TOP], pack['pos'][:TOP]
    out: dict = {'v': 1, 'lang': lang, 'built': dt.date.today().isoformat(), 'sources': []}

    sn = {}
    w2s, _ = index_omw(omw(OMW_FILES.get(lang, [])))
    if w2s:
        for l, p in zip(lemmas, pos):
            if p not in 'NVADPX':
                continue
            s = senses(l, p, w2s, pt_s2l, en_s2l, ptz, enz)
            if s:
                sn[l] = s
        if sn:
            out['sn'] = sn
            out['sources'].append(OMW_SRC)

    keep = {}
    tagged = any(p in 'NVA' for p in pos)  # o pacote tailandês não tem classe (tudo X): aí vale qualquer lema
    for l, p in zip(lemmas, pos):
        if p in 'NVA' or not tagged:
            keep.setdefault(norm_form(l, lang), l)
    trees = []
    for repo, prefix, _ in LANGS[lang]['ud']:
        lines, _ = ud_lines(repo, prefix)
        trees.extend(conllu_trees(lines))
    # coreano: o lema do UD é o eojeol segmentado ('보수+를'); o pacote guarda o primeiro morfema
    if lang == 'ko':
        trees = [[(i, lem.split('+')[0], up, h, rel) for i, lem, up, h, rel in t] for t in trees]
    co = collocations(trees, keep, norm=lambda x: norm_form(x, lang)) if trees else {}
    if co:
        out['co'] = co
        out['sources'].append(UD_COLLOC)

    kname = LANGS[lang].get('kaikki')
    if kname and os.environ.get('IDIOMAS_NO_KAIKKI') != '1':
        p = fetch_curl(KAIKKI.format(name=kname), f'kaikki/kaikki-{lang}.jsonl.gz')
        if p:
            rg = kaikki_registers(text_lines(p), set(lemmas))
            if rg:
                out['rg'] = rg
                out['sources'].append(KAIKKI_REG)

    if lang == 'en':
        rows = []
        for f in ('cefrj-vocabulary-profile-1.5.csv', 'octanove-vocabulary-profile-c1c2-1.0.csv'):
            p = fetch(f'{CEFRJ}/{f}', 'cefrj-' + f)
            if p:
                with open(p, encoding='utf-8-sig') as fh:
                    rows.extend(csv.DictReader(fh))
        lv = cefrj_levels(rows)
        got = {l: lv[l.lower()] for l in lemmas if l.lower() in lv}
        if got:
            out['lv'] = got
            out['sources'].append(CEFRJ_SRC)

    s = dumps(out)
    while len(s.encode()) > BUDGET and out.get('sn'):  # corta os sentidos dos lemas menos frequentes primeiro
        for l in list(out['sn'])[-200:]:
            del out['sn'][l]
        s = dumps(out)
    return out


def dumps(x: dict) -> str:
    return json.dumps(x, ensure_ascii=False, separators=(',', ':'))


def main():
    langs = sorted(LANGS) if sys.argv[1:] == ['all'] else sys.argv[1:]
    if not langs:
        raise SystemExit(__doc__)
    _, pt_s2l = index_omw(omw(PT_FILES))
    _, en_s2l = index_omw(omw(EN_FILES))
    ptz, enz = zipfs('pt'), zipfs('en')
    os.makedirs(OUT, exist_ok=True)
    rep = []
    for lang in langs:
        lx = build(lang, pt_s2l, en_s2l, ptz, enz)
        s = dumps(lx)
        with open(os.path.join(OUT, f'{lang}.json'), 'w', encoding='utf-8') as f:
            f.write(s + '\n')
        n_pt = sum(1 for v in lx.get('sn', {}).values() for x in v if x[2] == 'pt')
        n_all = sum(len(v) for v in lx.get('sn', {}).values())
        rep.append((lang, len(lx.get('sn', {})), n_pt, n_all, len(lx.get('co', {})), len(lx.get('rg', {})), len(lx.get('lv', {})), len(s.encode())))
        print(f'[{lang}] sentidos {rep[-1][1]} lemas ({n_pt}/{n_all} com glosa PT), colocações {rep[-1][4]}, registro {rep[-1][5]}, {rep[-1][7] // 1000} KB', file=sys.stderr)
    write_report(rep)


def write_report(rep):
    path = os.path.join(ROOT, 'docs', 'data', 'lex.md')
    old = {}
    if os.path.exists(path):
        for ln in open(path, encoding='utf-8'):
            c = [x.strip() for x in ln.strip().strip('|').split('|')]
            if len(c) == 8 and len(c[0]) == 2:
                old[c[0]] = ln.rstrip('\n')
    for r in rep:
        old[r[0]] = f'| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} | {r[5]} | {r[6]} | {r[7] // 1000} KB |'
    head = ('# Camada léxica por idioma (W18, I-21)\n\nGerado por `scripts/data/build_lex.py`. Sentidos: lemas com ao menos um sentido do OMW; '
            'glosa PT: sentidos glosados em português (o resto em inglês). Registro só onde o Kaikki rodou (Mac).\n\n'
            '| idioma | lemas com sentidos | sentidos com glosa PT | sentidos | lemas com colocações | registro | CEFR-J | tamanho |\n|---|---|---|---|---|---|---|---|\n')
    with open(path, 'w', encoding='utf-8') as f:
        f.write(head + '\n'.join(old[k] for k in sorted(old)) + '\n')


if __name__ == '__main__':
    main()
