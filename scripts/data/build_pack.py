#!/usr/bin/env python3
"""Gera o pacote de dados linguísticos de um ou mais idiomas (W10).

Uso:
    pip install msgpack
    python3 scripts/data/build_pack.py de            # um idioma
    python3 scripts/data/build_pack.py all           # os 25
    python3 scripts/data/build_pack.py de --top 20000 --examples 1500

Saída: src/data/lang/packs/<lang>.json (publicado ao lado do Artifact como lang/<lang>.json, ver D-11)
       docs/data/packs.md (tamanho e cobertura de cada pacote)
Cache dos downloads: ~/.cache/idiomas-data (ou $IDIOMAS_DATA_CACHE). Só baixa o que o pacote usa.
"""
from __future__ import annotations

import argparse
import datetime as dt
import io
import json
import os
import sys
import urllib.error
import urllib.request
import zipfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from packlib import iter_conllu_ko, norm_form, LemmaIndex, PackInput, build_pack, coverage, dumps, iter_conllu, iter_unimorph, read_cbpack, read_count_list  # noqa: E402
from sources import PYTHAINLP_VER, TNC_SRC, FW_RAW, FW_SRC, LANGS, UD_RAW, UM_RAW, WORDFREQ_SRC, WORDFREQ_VER, ud_src, um_src  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'data', 'lang', 'packs')
CACHE = os.environ.get('IDIOMAS_DATA_CACHE', os.path.expanduser('~/.cache/idiomas-data'))


def fetch(url: str, name: str) -> str | None:
    """Baixa para o cache (uma vez). Devolve o caminho ou None se 404."""
    os.makedirs(CACHE, exist_ok=True)
    path = os.path.join(CACHE, name)
    if os.path.exists(path):
        return path
    try:
        with urllib.request.urlopen(url, timeout=300) as r:
            data = r.read()
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    with open(path + '.part', 'wb') as f:
        f.write(data)
    os.replace(path + '.part', path)
    print(f'  baixado {name} ({len(data) / 1e6:.1f} MB)', file=sys.stderr)
    return path


def wordfreq_file(code: str) -> str:
    """Extrai large_<c> (ou small_<c>) do wheel do wordfreq no PyPI."""
    dest = os.path.join(CACHE, f'wordfreq-{code}.msgpack.gz')
    if os.path.exists(dest):
        return dest
    whl = os.path.join(CACHE, f'wordfreq-{WORDFREQ_VER}.whl')
    if not os.path.exists(whl):
        meta = json.load(urllib.request.urlopen(f'https://pypi.org/pypi/wordfreq/{WORDFREQ_VER}/json', timeout=60))
        url = next(u['url'] for u in meta['urls'] if u['filename'].endswith('.whl'))
        fetch(url, os.path.basename(whl))
    with zipfile.ZipFile(whl) as z:
        names = set(z.namelist())
        for size in ('large', 'small'):
            n = f'wordfreq/data/{size}_{code}.msgpack.gz'
            if n in names:
                with open(dest, 'wb') as f:
                    f.write(z.read(n))
                return dest
    raise SystemExit(f'wordfreq não tem {code}')


def pythainlp_file(name: str) -> str:
    """Arquivo de corpus que vem dentro do wheel do PyThaiNLP (lista de frequência segmentada do TNC)."""
    dest = os.path.join(CACHE, f'pythainlp-{name}')
    if os.path.exists(dest):
        return dest
    whl = os.path.join(CACHE, f'pythainlp-{PYTHAINLP_VER}.whl')
    if not os.path.exists(whl):
        meta = json.load(urllib.request.urlopen(f'https://pypi.org/pypi/pythainlp/{PYTHAINLP_VER}/json', timeout=60))
        url = next(u['url'] for u in meta['urls'] if u['filename'].endswith('.whl'))
        fetch(url, os.path.basename(whl))
    with zipfile.ZipFile(whl) as z, open(dest, 'wb') as f:
        f.write(z.read(f'pythainlp/corpus/{name}'))
    return dest


def ud_lines(repo: str, prefix: str) -> tuple[list[str], str | None]:
    for branch in ('master', 'main', 'dev'):
        for split in ('train', 'test'):
            p = fetch(f'{UD_RAW}/{repo}/{branch}/{prefix}-ud-{split}.conllu', f'{prefix}-{split}.conllu')
            if p:
                with open(p, encoding='utf-8') as f:
                    return f.readlines(), split
    return [], None


def unimorph_lines(code: str) -> list[str]:
    p = fetch(f'{UM_RAW}/{code}/master/{code}', f'um-{code}.tsv')
    if not p:  # paradigma dividido em partes numeradas (fin -> fin.1, fin.2)
        out = []
        for i in range(1, 10):
            pp = fetch(f'{UM_RAW}/{code}/master/{code}.{i}', f'um-{code}.{i}.tsv')
            if not pp:
                break
            with open(pp, encoding='utf-8') as f:
                out.extend(f.readlines())
        return out
    with open(p, encoding='utf-8') as f:
        lines = f.readlines()
    # Alguns repositórios guardam o paradigma dividido (fin -> fin.1, fin.2); o arquivo principal só lista as partes.
    if len(lines) < 10 and all('\t' not in ln for ln in lines):
        out = []
        for part in (ln.strip() for ln in lines if ln.strip()):
            pp = fetch(f'{UM_RAW}/{code}/master/{part}', f'um-{part}.tsv')
            if pp:
                with open(pp, encoding='utf-8') as f:
                    out.extend(f.readlines())
        return out
    return lines


def build(lang: str, top: int, examples: int) -> dict:
    cfg = LANGS[lang]
    top = min(top, cfg.get('top', top))  # escritas de 3 bytes por caractere (th) cabem no orçamento com menos formas
    print(f'[{lang}]', file=sys.stderr)
    sources = []
    kind, code = cfg['freq']
    if kind == 'wordfreq':
        freq = read_cbpack(wordfreq_file(code))
        sources.append(WORDFREQ_SRC)
    elif kind == 'tnc':
        with open(pythainlp_file('tnc_freq.txt'), encoding='utf-8') as f:
            freq = read_count_list(f)
        sources.append(TNC_SRC)
    else:
        p = fetch(f'{FW_RAW}/{code}/{code}_50k.txt', f'fw-{code}_50k.txt')
        with open(p, encoding='utf-8') as f:
            freq = read_count_list(f)
        sources.append(FW_SRC)

    idx = LemmaIndex(lang=lang)
    for w, z in freq:
        idx.vocab.setdefault(norm_form(w, lang), z)
    sents = []
    ex_src = -1
    for repo, prefix, lic in cfg['ud']:
        lines, split = ud_lines(repo, prefix)
        if not lines:
            print(f'  sem UD {repo}', file=sys.stderr)
            continue
        ss = list(iter_conllu_ko(lines) if lang == 'ko' else iter_conllu(lines))
        idx.add_ud(ss, lang)
        sents.extend(ss)
        sources.append(ud_src(repo, lic) | {'split': split})
        ex_src = len(sources) - 1

    keep = {norm_form(w, lang) for w, _ in freq[: top * 3]}
    for code in cfg['unimorph']:
        lines = unimorph_lines(code)
        if lines:
            idx.add_unimorph(iter_unimorph(lines), lang, keep)
            sources.append(um_src(code))

    en_vocab = None
    if lang != 'en':
        en_vocab = {}
        for w, z in read_cbpack(wordfreq_file('en')):
            en_vocab.setdefault(norm_form(w, 'en'), z)
    inp = PackInput(lang, freq, idx, sents, sources, top, examples, ex_src, en_vocab=en_vocab, script_latin=cfg.get('latin', True))
    pack = build_pack(inp, dt.date.today().isoformat())
    os.makedirs(OUT, exist_ok=True)
    s = dumps(pack)
    with open(os.path.join(OUT, f'{lang}.json'), 'w', encoding='utf-8') as f:
        f.write(s)
    stats = {
        'lang': lang, 'bytes': len(s.encode()), 'forms': len(pack['forms']), 'lemmas': len(pack['lemmas']),
        'mapped': sum(1 for x in pack['fl'] if x >= 0), 'examples': len(pack['ex']), 'pseudo': len(pack['pseudo']),
        'cov2k': coverage(sents, pack['forms'], lang, 2000), 'cov5k': coverage(sents, pack['forms'], lang, 5000),
        'covAll': coverage(sents, pack['forms'], lang, len(pack['forms'])), 'sources': [x['id'] for x in sources],
    }
    print('  ' + json.dumps(stats), file=sys.stderr)
    return stats


def write_report(stats: list[dict]):
    path = os.path.join(ROOT, 'docs', 'data', 'packs.md')
    old = {}
    if os.path.exists(path):  # mantém linhas de idiomas não regerados nesta execução
        for ln in open(path, encoding='utf-8'):
            if ln.startswith('| ') and not ln.startswith('| Idioma') and not ln.startswith('|--'):
                old[ln.split('|')[1].strip()] = ln.rstrip('\n')
    for s in stats:
        old[s['lang']] = (f"| {s['lang']} | {s['bytes'] / 1024:.0f} | {s['forms']} | {s['lemmas']} | {s['mapped']} | {s['examples']} | "
                          f"{s['cov2k']:.0%} | {s['cov5k']:.0%} | {s['covAll']:.0%} | {', '.join(s['sources'])} |")
    order = list(LANGS)
    rows = [old[k] for k in order if k in old]
    with open(path, 'w', encoding='utf-8') as f:
        f.write('# Pacotes de dados linguísticos: tamanho e cobertura\n\n'
                'Gerado por `scripts/data/build_pack.py`. Cobertura = fração dos tokens de palavra do treebank UD do idioma '
                'cobertos pelas 2.000, 5.000 e todas as formas do pacote (proxy do quanto o pacote enxerga de texto real). '
                '"Mapeadas" = formas com lema diferente da própria forma.\n\n'
                '| Idioma | KB | Formas | Lemas | Mapeadas | Frases | Cob. 2k | Cob. 5k | Cob. total | Fontes |\n'
                '|--|--|--|--|--|--|--|--|--|--|\n' + '\n'.join(rows) + '\n')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('langs', nargs='+')
    ap.add_argument('--top', type=int, default=20000)
    ap.add_argument('--examples', type=int, default=1500)
    a = ap.parse_args()
    langs = list(LANGS) if a.langs == ['all'] else a.langs
    stats = [build(l, a.top, a.examples) for l in langs]
    write_report(stats)


if __name__ == '__main__':
    main()
