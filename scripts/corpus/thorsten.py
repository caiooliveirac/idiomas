"""Importador Thorsten-Voice (W20). Um falante nativo alemão em estúdio, ~39 mil frases lidas, CC0.

Fonte: Thorsten-Voice/TV-44kHz-Full no Hugging Face (parquet, sem aceite de termo). Subconjuntos:
TV-2022.10-Neutral (12.451), TV-2021.02-Neutral (22.671), TV-2021.06-Emotional (2.020), TV-2023.09-Hessisch (2.106).
Por padrão só os neutros: o emocional exagera e o hessisch é dialeto.

O texto vem todo em minúsculas. Restauramos a caixa por contagem nas frases alemãs do Tatoeba (CaseModel,
com a palavra anterior como contexto) e marcamos a frase como 'derived': o texto original está no Hugging Face pelo source_item (subconjunto/id). CC0 deixa derivar,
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


class CaseModel:
    """Truecaser por contagem num corpus alemão com caixa correta (as frases do Tatoeba). Para cada palavra fora do
    começo da frase conta minúscula x maiúscula, sozinha e depois da palavra anterior. 'liebe' depois de 'ich' fica
    minúscula; 'Liebe' depois de 'die' sobe. Sem evidência clara, fica minúscula (errar para baixo é menos grave)."""

    def __init__(self):
        self.uni: dict[str, list[int]] = {}
        self.bi: dict[tuple[str, str], list[int]] = {}

    def train(self, sentences) -> 'CaseModel':
        for text in sentences:
            prev = None
            for m in re.finditer(r"[.!?]|[\w'’-]+", text):
                w = m.group(0)
                if w in '.!?':
                    prev = None
                    continue
                if prev is not None and w[:1].isalpha() and not (len(w) > 1 and w.isupper()):
                    k = w.lower()
                    cap = 1 if w[:1].isupper() else 0
                    self.uni.setdefault(k, [0, 0])[cap] += 1
                    self.bi.setdefault((prev, k), [0, 0])[cap] += 1
                prev = w.lower()
        return self

    def upper(self, prev: str | None, w: str) -> bool | None:
        """True/False quando o corpus decide; None quando não conhece a palavra."""
        b = self.bi.get((prev, w)) if prev else None
        if b and max(b) >= 0.8 * sum(b):
            return b[1] > b[0]
        u = self.uni.get(w)
        if u and sum(u) >= 3:
            return u[1] >= 0.8 * sum(u)
        return None


def truecase(text: str, pack: Pack, model: CaseModel) -> str:
    """Maiúscula no começo da frase e onde o corpus de caixa correta manda. Composto que o corpus não viu sobe só
    se as duas partes existem no pacote e a cabeça é substantivo sem ambiguidade no corpus."""
    out, prev, last = [], None, 0
    for m in re.finditer(r"[.!?]|[\w'’-]+", text.strip()):
        w = m.group(0)
        out.append(text.strip()[last:m.start()])
        last = m.end()
        if w in '.!?':
            out.append(w)
            prev = None
            continue
        up = model.upper(prev, w) if prev is not None else True
        if up is None:
            up = False
            for i in range(3, len(w) - 3):
                head, mod = w[i:], w[:i]
                if pack.lemma_of(head) is not None and (pack.lemma_of(mod) is not None or (mod.endswith('s') and pack.lemma_of(mod[:-1]) is not None)):
                    up = bool(model.upper(None, head))
                    break
        out.append(w[:1].upper() + w[1:] if up else w)
        prev = w.lower()
    out.append(text.strip()[last:])
    return ''.join(out)


def case_model(sp: str) -> CaseModel:
    from extras import iter_tatoeba
    from tatoeba import lines
    return CaseModel().train(t for _, t, _ in iter_tatoeba(lines(sp)))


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
    # caixa correta aprendida das frases alemãs do Tatoeba (o mesmo arquivo que o tatoeba.py usa)
    sp = fetch('https://downloads.tatoeba.org/exports/per_language/deu/deu_sentences_detailed.tsv.bz2',
               os.path.join(CACHE, 'tatoeba', 'deu_sentences_detailed.tsv.bz2'))
    model = case_model(sp)
    print(f'modelo de caixa: {len(model.uni)} palavras', file=sys.stderr)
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
                text = truecase(raw, pack, model)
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
