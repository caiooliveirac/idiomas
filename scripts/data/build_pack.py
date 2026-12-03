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
from seg import analyzer_for  # noqa: E402
from extras import KELLY_FILES, kelly_layer, kelly_levels, iter_links, iter_tatoeba, kaikki_layers, pick_tatoeba, read_kaikki  # noqa: E402
from sources import KELLY_SRC, KAIKKI, KAIKKI_SRC, TATOEBA, TATOEBA_SRC, PYTHAINLP_VER, TNC_SRC, FW_RAW, FW_SRC, LANGS, UD_RAW, UM_RAW, WORDFREQ_SRC, WORDFREQ_VER, ud_src, um_src  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'src', 'data', 'lang', 'packs')
BUDGET = 1_000_000  # bytes; o teste (pack.test.ts) aceita até 1 MiB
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


def build(lang: str, top: int, examples: int, tx_cap: int = 2000, ipa_top: int = 5000) -> dict:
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
    add_extras(lang, cfg, pack, tx_cap, ipa_top)
    os.makedirs(OUT, exist_ok=True)
    s = dumps(pack)
    while len(s.encode()) > BUDGET and pack.get('tx'):  # D-38: ≤ 1 MB; corta primeiro as frases dos lemas menos frequentes
        pack['tx'] = pack['tx'][: int(len(pack['tx']) * 0.9)]
        s = dumps(pack)
    with open(os.path.join(OUT, f'{lang}.json'), 'w', encoding='utf-8') as f:
        f.write(s)
    stats = {
        'lang': lang, 'bytes': len(s.encode()), 'forms': len(pack['forms']), 'lemmas': len(pack['lemmas']),
        'mapped': sum(1 for x in pack['fl'] if x >= 0), 'examples': len(pack['ex']), 'pseudo': len(pack['pseudo']),
        'tx': len(pack.get('tx', [])), 'kelly': sum(1 for c in pack.get('lv', '') if c != '-'), 'gender': sum(1 for c in pack.get('g', '') if c != '-'),
        'plural': sum(1 for x in pack.get('pl', []) if x), 'ipa': sum(1 for x in pack.get('ipa', []) if x),
        'cov2k': coverage(sents, pack['forms'], lang, 2000), 'cov5k': coverage(sents, pack['forms'], lang, 5000),
        'covAll': coverage(sents, pack['forms'], lang, len(pack['forms'])), 'sources': [x['id'] for x in sources],
    }
    print('  ' + json.dumps(stats), file=sys.stderr)
    return stats


def fetch_curl(url: str, name: str) -> str | None:
    """Arquivos grandes (Kaikki ~100 MB, Tatoeba): curl retoma e tenta de novo; urllib estoura o timeout."""
    import subprocess
    path = os.path.join(CACHE, name)
    if os.path.exists(path):
        return path
    os.makedirs(os.path.dirname(path), exist_ok=True)
    r = subprocess.run(['curl', '-sfL', '--retry', '5', '-C', '-', '-o', path + '.part', url])
    if r.returncode != 0:
        return None
    os.replace(path + '.part', path)
    print(f'  baixado {name} ({os.path.getsize(path) / 1e6:.1f} MB)', file=sys.stderr)
    return path


def text_lines(path: str):
    import bz2
    import gzip
    op = bz2.open if path.endswith('.bz2') else gzip.open if path.endswith('.gz') else open
    with op(path, 'rt', encoding='utf-8') as f:
        yield from f


def add_extras(lang: str, cfg: dict, pack: dict, tx_cap: int, ipa_top: int):
    """Kaikki (gênero, plural, IPA) e Tatoeba (frases reais com tradução). Sem rede para eles: o pacote sai sem as camadas."""
    kname = cfg.get('kaikki')
    if kname:
        p = fetch_curl(KAIKKI.format(name=kname), f'kaikki/kaikki-{lang}.jsonl.gz')
        if p:
            kk = read_kaikki(text_lines(p), set(pack['lemmas']))
            layers = kaikki_layers(pack['lemmas'], pack['pos'], kk, ipa_top)
            if layers:
                pack.update(layers)
                pack['sources'].append(KAIKKI_SRC | {'use': 'gênero, plural e IPA dos lemas (' + kname + ')'})
    if lang in KELLY_FILES:
        url, sheet, wc, cc = KELLY_FILES[lang]
        p = fetch_curl(url, f'kelly/{lang}-{os.path.basename(url)}')
        if p:
            try:
                import xlrd  # só o pipeline precisa (pip install xlrd)
                sh = xlrd.open_workbook(p).sheet_by_index(sheet)
                rows = [(r[wc], r[cc]) for r in (sh.row_values(i) for i in range(1, sh.nrows)) if len(r) > max(wc, cc)]
                lv = kelly_layer(pack['lemmas'], lang, kelly_levels(rows, lang, norm_form), norm_form)
                if lv.strip('-'):
                    pack['lv'] = lv
                    pack['sources'].append(KELLY_SRC | {'license': 'CC BY 4.0' if lang == 'sv' else 'CC BY-NC-SA 2.0'})
            except ImportError:
                print('  xlrd ausente: KELLY ignorado', file=sys.stderr)
    t3 = cfg.get('t3')
    if t3 and tx_cap:
        base = TATOEBA + '/per_language'
        sp = fetch_curl(f'{base}/{t3}/{t3}_sentences_detailed.tsv.bz2', f'tatoeba/{t3}_sentences_detailed.tsv.bz2')
        trans: dict[int, list[tuple[str, str]]] = {}
        for tl, t3b in (('pt', 'por'), ('en', 'eng')):
            if t3b == t3:
                continue
            lp = fetch_curl(f'{base}/{t3}/{t3}-{t3b}_links.tsv.bz2', f'tatoeba/{t3}-{t3b}_links.tsv.bz2')
            tp = fetch_curl(f'{base}/{t3b}/{t3b}_sentences_detailed.tsv.bz2', f'tatoeba/{t3b}_sentences_detailed.tsv.bz2')
            if not (lp and tp):
                continue
            links: dict[int, list[int]] = {}
            for a, b in iter_links(text_lines(lp)):
                links.setdefault(b, []).append(a)
            for tid, text, _ in iter_tatoeba(text_lines(tp)):
                for sid in links.get(tid, ()):
                    trans.setdefault(sid, []).append((tl, text))
        if sp and trans:
            form_rank = {f: i + 1 for i, f in enumerate(pack['forms'])}
            lidx = {}
            for i, l in enumerate(pack['lemmas']):
                lidx.setdefault(norm_form(l, lang), i)
            form_lemma = {}
            for f, li in zip(pack['forms'], pack['fl']):
                x = li if li >= 0 else lidx.get(f)
                if x is not None:
                    form_lemma[f] = x
            analyze = analyzer_for(lang)  # ko, th, vi: segmentação e POS de verdade (W20 P0)
            tx = pick_tatoeba(iter_tatoeba(text_lines(sp)), trans, lang, form_rank, form_lemma, pack['pos'], norm_form, tx_cap,
                              max_len=14 if lang == 'vi' else 10, analyze=analyze, lidx=lidx)
            if tx:
                pack['tx'] = tx
                pack['sources'].append(TATOEBA_SRC)


def write_report(stats: list[dict]):
    path = os.path.join(ROOT, 'docs', 'data', 'packs.md')
    old = {}
    if os.path.exists(path):  # mantém linhas de idiomas não regerados nesta execução
        for ln in open(path, encoding='utf-8'):
            if ln.startswith('| ') and not ln.startswith('| Idioma') and not ln.startswith('|--'):
                old[ln.split('|')[1].strip()] = ln.rstrip('\n')
    for s in stats:
        old[s['lang']] = (f"| {s['lang']} | {s['bytes'] / 1024:.0f} | {s['forms']} | {s['lemmas']} | {s['mapped']} | {s['examples']} | "
                          f"{s['cov2k']:.0%} | {s['cov5k']:.0%} | {s['covAll']:.0%} | {s.get('tx', 0)} | {s.get('gender', 0)} | {s.get('plural', 0)} | "
                          f"{s.get('ipa', 0)} | {s.get('kelly', 0)} | {', '.join(s['sources'])} |")
    order = list(LANGS)
    rows = [old[k] for k in order if k in old]
    with open(path, 'w', encoding='utf-8') as f:
        f.write('# Pacotes de dados linguísticos: tamanho e cobertura\n\n'
                'Gerado por `scripts/data/build_pack.py`. Cobertura = fração dos tokens de palavra do treebank UD do idioma '
                'cobertos pelas 2.000, 5.000 e todas as formas do pacote (proxy do quanto o pacote enxerga de texto real). '
                '"Mapeadas" = formas com lema diferente da própria forma. Frases = exemplos do UD; Tatoeba = frases reais com tradução; '
                'Gênero, Plural, IPA = lemas com o dado do Kaikki; KELLY = lemas com nível CEFR.\n\n'
                '| Idioma | KB | Formas | Lemas | Mapeadas | Frases | Cob. 2k | Cob. 5k | Cob. total | Tatoeba | Gênero | Plural | IPA | KELLY | Fontes |\n'
                '|--|--|--|--|--|--|--|--|--|--|--|--|--|--|--|\n' + '\n'.join(rows) + '\n')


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
