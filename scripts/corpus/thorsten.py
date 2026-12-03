"""Importador Thorsten-Voice (W20). Um falante nativo alemão em estúdio, ~39 mil frases lidas, CC0.

Fonte: Thorsten-Voice/TV-44kHz-Full no Hugging Face (parquet, sem aceite de termo). Subconjuntos:
TV-2022.10-Neutral (12.451), TV-2021.02-Neutral (22.671), TV-2021.06-Emotional (2.020), TV-2023.09-Hessisch (2.106).
Por padrão só os neutros: o emocional exagera e o hessisch é dialeto.

O texto vem todo em minúsculas. Restauramos a maiúscula do começo e dos substantivos pelo POS do pacote do W10
(N/P) e marcamos a frase como 'derived': o texto original está no Hugging Face pelo source_item (subconjunto/id). CC0 deixa derivar,
então o wav vira mp3 64 kbps (mesmo caminho do FLEURS).

  python3 scripts/corpus/thorsten.py --out /dados/idiomas/corpus-lotes/thorsten-de [--subsets TV-2022.10-Neutral,TV-2021.02-Neutral]
      [--limit 0] [--max-words 20] [--keep-shards]
"""
from __future__ import annotations

import argparse
import os
import re
import sys
import tempfile
import time
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import CACHE, Bundle, Pack, difficulty, fetch, get_json, grammar_tags, norm_text, place_media, sentence_id, sources, to_mp3  # noqa: E402

REPO = 'Thorsten-Voice/TV-44kHz-Full'
HF = 'https://huggingface.co'
DEFAULT = 'TV-2022.10-Neutral,TV-2021.02-Neutral'
_TOK = re.compile(r"[\w'’-]+", re.U)


def shards(subset: str) -> list[str]:
    tree = get_json(f'{HF}/api/datasets/{REPO}/tree/main/{urllib.parse.quote(subset)}')
    return sorted(x['path'] for x in tree if x['path'].endswith('.parquet'))


def truecase(text: str, pack: Pack) -> str:
    """Maiúscula no começo da frase e nos substantivos e nomes próprios que o pacote conhece."""
    def up(m: re.Match) -> str:
        w = m.group(0)
        li = pack.lemma_of(w)
        if li is None:  # composto desconhecido: as duas partes no pacote (com ou sem -s- de ligação), a cabeça decide
            li = next((x for i in range(3, len(w) - 3) if (x := pack.lemma_of(w[i:])) is not None
                       and (pack.lemma_of(w[:i]) is not None or (w[i - 1] == 's' and pack.lemma_of(w[:i - 1]) is not None))), None)
        if li is not None and li < len(pack.pos) and pack.pos[li] in 'NP':
            return w[:1].upper() + w[1:]
        return w
    t = _TOK.sub(up, text.strip())
    # começo da frase e depois de . ! ?
    return re.sub(r'(^|[.!?]\s+)(\w)', lambda m: m.group(1) + m.group(2).upper(), t)


def rows(path: str):
    import pyarrow.parquet as pq
    pf = pq.ParquetFile(path)
    cols = ['audio', 'id', 'subset', 'style', 'text', 'durationSeconds', 'speaker']
    for rg in range(pf.num_row_groups):
        for r in pf.read_row_group(rg, columns=cols).to_pylist():
            yield r


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--subsets', default=DEFAULT)
    ap.add_argument('--limit', type=int, default=0)
    ap.add_argument('--max-words', type=int, default=20)
    ap.add_argument('--keep-shards', action='store_true', help='não apaga o parquet do cache depois de usar')
    a = ap.parse_args()
    lang = 'de'
    src = sources()['thorsten']
    pack = Pack(lang)
    b = Bundle(a.out, 'thorsten', lang, '2024-TV-44kHz-Full', {'subsets': a.subsets, 'limit': a.limit, 'max_words': a.max_words})
    tmp = tempfile.mkdtemp(prefix='thorsten-')
    seen: set[str] = set()
    skipped = {'longa': 0, 'repetida': 0, 'sem_audio': 0}
    done = 0
    for subset in a.subsets.split(','):
        for sp in shards(subset):
            local = fetch(f'{HF}/datasets/{REPO}/resolve/main/{urllib.parse.quote(sp)}', os.path.join(CACHE, 'thorsten', sp))
            print(f'{sp}: lendo', file=sys.stderr, flush=True)
            for r in rows(local):
                raw = (r.get('text') or '').strip()
                text = truecase(raw, pack)
                an = pack.analyze(text)
                if not raw or an['n_words'] > a.max_words:
                    skipped['longa'] += 1
                    continue
                sid = sentence_id(lang, text)
                if sid in seen:
                    skipped['repetida'] += 1
                    continue
                audio = r.get('audio') or {}
                data = audio.get('bytes') if isinstance(audio, dict) else None
                if not data:
                    skipped['sem_audio'] += 1
                    continue
                seen.add(sid)
                wav = os.path.join(tmp, 'a.wav')
                with open(wav, 'wb') as f:
                    f.write(data)
                mp3 = os.path.join(tmp, 'a.mp3')
                if to_mp3(wav, mp3):
                    med, kind_a = place_media(a.out, lang, 'thorsten', mp3, 'mp3'), 'derived'
                    os.remove(mp3)
                else:
                    med, kind_a = place_media(a.out, lang, 'thorsten', wav, 'wav'), 'original'
                os.remove(wav)
                d, cefr = difficulty(an)
                item = f"{r.get('subset')}/{r.get('id')}"
                b.write('sentences', {
                    'id': sid, 'lang': lang, 'text': text, 'norm': norm_text(text), **an, 'grammar': grammar_tags(lang, text),
                    'cefr': cefr, 'difficulty': d, 'quality': 0.7, 'register': 'leitura', 'domain': 'geral',
                    'provenance': [{'source_id': 'thorsten', 'source_item': item, 'license': src['license'],
                                    'author': 'Thorsten Müller (Thorsten-Voice)', 'url': src['item'], 'kind': 'derived'}],
                    'translations': [],
                })
                dur = r.get('durationSeconds')
                b.write('recordings', {**med, 'lang': lang, 'sentence_id': sid, 'word': None, 'source_id': 'thorsten',
                                       'source_item': item, 'license': src['license'], 'author': 'Thorsten Müller (Thorsten-Voice)',
                                       'url': src['item'], 'speaker': 'Thorsten Müller', 'gender': 'male',
                                       'duration_ms': int(dur * 1000) if dur else None, 'kind': kind_a})
                done += 1
                if done % 1000 == 0:
                    print(f'{done} frases', file=sys.stderr, flush=True)
                if a.limit and done >= a.limit:
                    break
            if not a.keep_shards:
                os.remove(local)
            if a.limit and done >= a.limit:
                break
            time.sleep(1)
        if a.limit and done >= a.limit:
            break
    b.params['skipped'] = skipped
    man = b.close()
    print(man['counts'], skipped)


if __name__ == '__main__':
    main()
