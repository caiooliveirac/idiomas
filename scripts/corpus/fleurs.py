"""Importador FLEURS (W20). CC BY 4.0. https://huggingface.co/datasets/google/fleurs

As mesmas frases do FLORES lidas por falantes nativos em 102 idiomas. O FLEURS traz a frase no idioma e, pelo mesmo
`id`, a frase em pt_br e en_us: a tradução é humana e da mesma fonte (kind original).

Separação estudo/avaliação: train e dev vão para estudo; test vai para avaliação (tabela separada), sem áudio.
Uma frase cujo texto cair nos dois lados fica só na avaliação.

  python3 scripts/corpus/fleurs.py de --out /tmp/corpus/fleurs-de [--splits train,dev] [--per-sentence 2] [--limit 0]

Baixa só o que pede: os TSV (pequenos) e o tar.gz de áudio de cada split de estudo. Converte wav -> mp3 64 kbps
mono quando há ffmpeg (CC BY permite obra derivada); sem ffmpeg guarda o wav.
"""
from __future__ import annotations

import argparse
import csv
import os
import sys
import tarfile
import tempfile

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CACHE, Bundle, norm_text, Pack, difficulty, fetch, grammar_tags, place_media, sentence_id, sources, to_mp3, translation_id  # noqa: E402

BASE = 'https://huggingface.co/datasets/google/fleurs/resolve/main/data'
VERSION = 'hf-main-2024'
CODES = {'de': 'de_de', 'en': 'en_us', 'es': 'es_419', 'fr': 'fr_fr', 'it': 'it_it', 'zh': 'cmn_hans_cn', 'ja': 'ja_jp',
         'ko': 'ko_kr', 'ar': 'ar_eg', 'ru': 'ru_ru', 'nl': 'nl_nl', 'sv': 'sv_se', 'no': 'nb_no', 'da': 'da_dk',
         'fi': 'fi_fi', 'sr': 'sr_rs', 'hu': 'hu_hu', 'cs': 'cs_cz', 'pl': 'pl_pl', 'tr': 'tr_tr', 'el': 'el_gr',
         'he': 'he_il', 'id': 'id_id', 'vi': 'vi_vn', 'th': 'th_th', 'pt': 'pt_br'}
csv.field_size_limit(10 ** 7)


def read_tsv(path: str):
    """id, arquivo, transcrição crua, normalizada, caracteres, amostras, gênero."""
    with open(path, encoding='utf-8', newline='') as f:
        for row in csv.reader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            if len(row) >= 7 and row[0].isdigit():
                yield {'id': row[0], 'file': row[1], 'text': row[2].strip(), 'samples': int(row[5] or 0), 'gender': row[6].strip().lower()}


def tsv(code: str, split: str) -> str:
    return fetch(f'{BASE}/{code}/{split}.tsv', os.path.join(CACHE, 'fleurs', code, f'{split}.tsv'), quiet=True)


def parallel(lang: str) -> dict[str, dict[str, str]]:
    """id -> {'pt': texto, 'en': texto} de todas as divisões."""
    out: dict[str, dict[str, str]] = {}
    for tl in ('pt', 'en'):
        if tl == lang:
            continue
        for split in ('train', 'dev', 'test'):
            for r in read_tsv(tsv(CODES[tl], split)):
                out.setdefault(r['id'], {}).setdefault(tl, r['text'])
    return out


def pick_recordings(rows: list[dict], n: int) -> list[dict]:
    """Até n gravações por frase, alternando gênero quando possível, na ordem do arquivo (estável)."""
    picked, seen = [], set()
    for r in rows:
        if r['gender'] not in seen:
            picked.append(r); seen.add(r['gender'])
        if len(picked) >= n:
            return picked
    for r in rows:
        if r not in picked:
            picked.append(r)
        if len(picked) >= n:
            break
    return picked


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('lang')
    ap.add_argument('--out', required=True)
    ap.add_argument('--splits', default='train,dev')
    ap.add_argument('--per-sentence', type=int, default=2)
    ap.add_argument('--limit', type=int, default=0, help='no máximo N frases de estudo (0 = todas)')
    a = ap.parse_args()
    lang, code = a.lang, CODES[a.lang]
    src = sources()['fleurs']
    study_splits = [s for s in a.splits.split(',') if s in ('train', 'dev')]
    b = Bundle(a.out, 'fleurs', lang, VERSION, {'splits': study_splits, 'per': a.per_sentence, 'limit': a.limit})
    pack = Pack(lang)
    par = parallel(lang)

    # avaliação primeiro: o que estiver no test não entra no estudo, nem pelo texto
    eval_ids, eval_sids = set(), set()
    for r in read_tsv(tsv(code, 'test')):
        if r['id'] in eval_ids:
            continue
        eval_ids.add(r['id'])
        sid = sentence_id(lang, r['text'])
        eval_sids.add(sid)
        b.write('eval', {'id': sid, 'lang': lang, 'text': r['text'], 'norm': norm_text(r['text']), 'source_id': 'fleurs', 'source_item': f'{code}/test/{r["id"]}',
                         'license': src['license'], 'data': {'fleurs_id': int(r['id']), 'tr': par.get(r['id'], {})}})

    groups: dict[str, list[dict]] = {}
    split_of: dict[str, str] = {}
    for split in study_splits:
        for r in read_tsv(tsv(code, split)):
            if r['id'] in eval_ids:
                continue
            groups.setdefault(r['id'], []).append(r)
            split_of.setdefault(r['id'], split)
    ids = sorted(groups, key=int)
    if a.limit:
        ids = ids[:a.limit]
    want: dict[str, tuple[str, dict]] = {}  # nome do wav -> (id fleurs, linha)
    rows_out: dict[str, dict] = {}
    for fid in ids:
        rows = groups[fid]
        text = rows[0]['text']
        sid = sentence_id(lang, text)
        if sid in eval_sids:
            continue
        an = pack.analyze(text)
        d, cefr = difficulty(an)
        tr = par.get(fid, {})
        rows_out[fid] = {
            'id': sid, 'lang': lang, 'text': text, 'norm': norm_text(text), **an, 'grammar': grammar_tags(lang, text), 'cefr': cefr, 'difficulty': d,
            'quality': 0.9, 'register': 'formal', 'domain': 'wikipedia',
            'provenance': [{'source_id': 'fleurs', 'source_item': f'{code}/{split_of[fid]}/{fid}', 'license': src['license'],
                            'url': src['url'], 'author': '', 'kind': 'original'}],
            'translations': [{'id': translation_id(sid, tl, t), 'lang': tl, 'text': t, 'source_id': 'fleurs',
                              'source_item': f'{CODES[tl]}/{fid}', 'license': src['license'], 'kind': 'original'} for tl, t in sorted(tr.items())],
        }
        for r in pick_recordings(rows, a.per_sentence):
            want[f'{split_of[fid]}/{r["file"]}'] = (fid, r)
    for fid in ids:
        if fid in rows_out:
            b.write('sentences', rows_out[fid])

    tmp = tempfile.mkdtemp(prefix='fleurs-')
    for split in study_splits:
        names = {k.split('/', 1)[1] for k in want if k.startswith(split + '/')}
        if not names:
            continue
        tar = fetch(f'{BASE}/{code}/audio/{split}.tar.gz', os.path.join(CACHE, 'fleurs', code, f'{split}.tar.gz'))
        with tarfile.open(tar, 'r:gz') as tf:
            for m in tf:
                base = os.path.basename(m.name)
                if not m.isfile() or base not in names:
                    continue
                fid, r = want[f'{split}/{base}']
                wav = os.path.join(tmp, base)
                with tf.extractfile(m) as fsrc, open(wav, 'wb') as fdst:
                    fdst.write(fsrc.read())
                mp3 = wav[:-4] + '.mp3'
                ext, path = ('mp3', mp3) if to_mp3(wav, mp3) else ('wav', wav)
                med = place_media(a.out, lang, 'fleurs', path, ext)
                b.write('recordings', {**med, 'lang': lang, 'sentence_id': rows_out[fid]['id'], 'word': None, 'source_id': 'fleurs',
                                       'source_item': f'{code}/{split}/{base}', 'license': src['license'], 'author': '',
                                       'url': src['url'], 'speaker': '', 'gender': r['gender'],
                                       'duration_ms': round(r['samples'] / 16), 'kind': 'derived' if ext == 'mp3' else 'original'})
                for p in (wav, mp3):
                    if os.path.exists(p):
                        os.remove(p)
    man = b.close()
    print(man['counts'])


if __name__ == '__main__':
    main()
