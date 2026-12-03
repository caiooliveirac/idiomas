"""Importador Tatoeba com voz humana para o corpus (W20). Vai além do pacote (uma frase por lema, D-77 no git):
traz TODAS as frases do idioma que têm gravação com licença de republicação, com tradução PT/EN do próprio Tatoeba.

Texto: CC BY 2.0 FR (autor por frase). Gravação: licença do autor da voz; vazia = sem uso fora do site, fica de fora.
O mp3 é o arquivo original, byte a byte (vale para ND): não recomprimimos.

  python3 scripts/corpus/tatoeba.py de --out /mnt/dados/corpus-lotes/tatoeba-de [--limit 20000] [--workers 2]

Exports (cache em IDIOMAS_DATA_CACHE): per_language/<t3>/<t3>_sentences_detailed.tsv.bz2, os links <t3>-por/eng e as
frases por/eng, e sentences_with_audio.tar.bz2 (global). O id de áudio do CSV às vezes não é o arquivo atual: se o
download falhar, a página da frase diz qual é (o mesmo caminho do human_audio.py).
"""
from __future__ import annotations

import argparse
import bz2
import os
import sys
import tarfile
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CACHE, Bundle, Pack, difficulty, fetch, grammar_tags, norm_text, place_media, sentence_id, sources, translation_id  # noqa: E402
from extras import iter_links, iter_tatoeba  # noqa: E402
from human_audio import ALLOWED, is_mp3, page_audios, pick  # noqa: E402
from sources import _T3  # noqa: E402

BASE = 'https://downloads.tatoeba.org/exports'


def lines(path: str):
    op = bz2.open if path.endswith('.bz2') else open
    with op(path, 'rt', encoding='utf-8', errors='replace') as f:
        yield from f


def audio_csv() -> str:
    dest = os.path.join(CACHE, 'tatoeba', 'sentences_with_audio.csv')
    if os.path.exists(dest):
        return dest
    tb = fetch(f'{BASE}/sentences_with_audio.tar.bz2', os.path.join(CACHE, 'tatoeba', 'sentences_with_audio.tar.bz2'))
    with tarfile.open(tb, 'r:bz2') as tf:
        m = next(m for m in tf if m.name.endswith('.csv'))
        with tf.extractfile(m) as src, open(dest + '.part', 'wb') as out:
            out.write(src.read())
    os.replace(dest + '.part', dest)
    return dest


def audio_rows(path: str, wanted: set[int]) -> dict[int, list[tuple[str, str, str]]]:
    by: dict[int, list[tuple[str, str, str]]] = {}
    for ln in lines(path):
        p = ln.rstrip('\n').split('\t')
        if len(p) >= 4 and p[1].isdigit() and int(p[1]) in wanted:
            by.setdefault(int(p[1]), []).append((p[0], p[2], p[3] if p[3] != '\\N' else ''))
    return by


def download(audio_id: str, dest: str) -> bool:
    import subprocess
    r = subprocess.run(['curl', '-fsSL', '--retry', '2', '--retry-delay', '2', '--max-time', '30', '-A',
                        'idiomas-corpus/1.0 (+https://idiomas.mnrs.com.br)', '-o', dest,
                        f'https://tatoeba.org/en/audio/download/{audio_id}'], check=False)
    if r.returncode != 0 or not os.path.exists(dest):
        return False
    with open(dest, 'rb') as f:
        return is_mp3(f.read())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('lang')
    ap.add_argument('--out', required=True)
    ap.add_argument('--limit', type=int, default=20000)
    ap.add_argument('--workers', type=int, default=2)
    a = ap.parse_args()
    lang, t3 = a.lang, _T3[a.lang]
    src = sources()['tatoeba']
    pack = Pack(lang)

    sp = fetch(f'{BASE}/per_language/{t3}/{t3}_sentences_detailed.tsv.bz2', os.path.join(CACHE, 'tatoeba', f'{t3}_sentences_detailed.tsv.bz2'))
    sents = {sid: (text, user) for sid, text, user in iter_tatoeba(lines(sp))}
    rows = audio_rows(audio_csv(), set(sents))
    # traduções PT e EN do próprio Tatoeba
    trans: dict[int, dict[str, tuple[int, str, str]]] = {}
    for tl, t3b in (('pt', 'por'), ('en', 'eng')):
        if t3b == t3:
            continue
        lp = fetch(f'{BASE}/per_language/{t3}/{t3}-{t3b}_links.tsv.bz2', os.path.join(CACHE, 'tatoeba', f'{t3}-{t3b}_links.tsv.bz2'))
        tp = fetch(f'{BASE}/per_language/{t3b}/{t3b}_sentences_detailed.tsv.bz2', os.path.join(CACHE, 'tatoeba', f'{t3b}_sentences_detailed.tsv.bz2'))
        links: dict[int, list[int]] = {}
        for x, y in iter_links(lines(lp)):
            if x in rows:
                links.setdefault(y, []).append(x)
        for tid, text, user in iter_tatoeba(lines(tp)):
            for sid in links.get(tid, ()):
                cur = trans.setdefault(sid, {})
                if tl not in cur or len(text) < len(cur[tl][1]):
                    cur[tl] = (tid, text, user)

    # candidatas: tem gravação com licença na lista; preferir com tradução PT, depois EN, depois curta
    cand = [sid for sid, rs in rows.items() if any(r[2] in ALLOWED for r in rs)]
    cand.sort(key=lambda s: ('pt' not in trans.get(s, {}), not trans.get(s), len(sents[s][0]), s))
    if a.limit:
        cand = cand[:a.limit]
    skipped_lic = len(rows) - len([1 for rs in rows.values() if any(r[2] in ALLOWED for r in rs)])
    print(f'{len(sents)} frases; {len(rows)} com áudio; {len(cand)} candidatas; {skipped_lic} só com licença fora da lista', file=sys.stderr)

    b = Bundle(a.out, 'tatoeba', lang, time.strftime('%Y-%m-%d'), {'limit': a.limit})
    tmp = tempfile.mkdtemp(prefix='tatoeba-')
    written: set[str] = set()

    def one(sid: int):
        best = pick(rows[sid])
        dest = os.path.join(tmp, f'{sid}.mp3')
        if not (best and download(best[0], dest)):
            alt = pick(page_audios(sid))  # o CSV apontou um arquivo velho: a página diz o atual e a licença atual
            if not alt or not download(alt[0], dest):
                return sid, None
            best = alt
        return sid, best

    fails = 0
    with ThreadPoolExecutor(max_workers=a.workers) as pool:
        futs = [pool.submit(one, sid) for sid in cand]
        for n, fut in enumerate(as_completed(futs), 1):
            sid, best = fut.result()
            if n % 200 == 0:
                print(f'{n}/{len(cand)} falhas {fails}', file=sys.stderr, flush=True)
            if not best:
                fails += 1
                continue
            audio_id, voice, lic = best
            text, author = sents[sid]
            sid_c = sentence_id(lang, text)
            path = os.path.join(tmp, f'{sid}.mp3')
            med = place_media(a.out, lang, 'tatoeba', path, 'mp3')
            os.remove(path)
            if sid_c not in written:
                written.add(sid_c)
                an = pack.analyze(text)
                d, cefr = difficulty(an)
                tr = trans.get(sid, {})
                b.write('sentences', {
                    'id': sid_c, 'lang': lang, 'text': text, 'norm': norm_text(text), **an, 'grammar': grammar_tags(lang, text),
                    'cefr': cefr, 'difficulty': d, 'quality': 0.8, 'register': 'cotidiano', 'domain': 'geral',
                    'provenance': [{'source_id': 'tatoeba', 'source_item': str(sid), 'license': src['license'], 'author': author,
                                    'url': src['item'].format(item=sid), 'kind': 'original'}],
                    'translations': [{'id': translation_id(sid_c, tl, t[1]), 'lang': tl, 'text': t[1], 'source_id': 'tatoeba',
                                      'source_item': str(t[0]), 'license': src['license'], 'author': t[2], 'kind': 'original'}
                                     for tl, t in sorted(tr.items())],
                })
            b.write('recordings', {**med, 'lang': lang, 'sentence_id': sid_c, 'word': None, 'source_id': 'tatoeba',
                                   'source_item': f'audio/{audio_id}', 'license': lic, 'author': voice,
                                   'url': src['item'].format(item=sid), 'speaker': voice, 'gender': '', 'duration_ms': None,
                                   'kind': 'original'})
            time.sleep(0.2)
    b.params['falhas'] = fails
    man = b.close()
    print(man['counts'], 'falhas', fails)


if __name__ == '__main__':
    main()
