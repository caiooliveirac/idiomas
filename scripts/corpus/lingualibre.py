"""Importador Lingua Libre (W20). Pronúncia de palavra por falante, no Wikimedia Commons.

O dump por idioma está parado desde 2022 (Help:Download_datasets), então lemos a categoria do Commons
"Lingua Libre pronunciation-<iso3>" pela API. Cada arquivo chama "LL-Q<id> (<iso3>)-<usuário>-<palavra>.wav".
Licença e autor vêm do próprio arquivo (extmetadata), nunca presumidos. Só entram lemas do pacote do W10
(até --top), uma gravação por lema. Baixamos o mp3 que o próprio Commons deriva do wav (sem ffmpeg aqui).

  python3 scripts/corpus/lingualibre.py de --out /tmp/corpus/ll-de [--top 5000] [--limit 0]
"""
from __future__ import annotations

import argparse
import html
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.parse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import Bundle, Pack, fetch, get_json, place_media, sources  # noqa: E402
from packlib import norm_form  # noqa: E402

API = 'https://commons.wikimedia.org/w/api.php'
ISO3 = {'de': 'deu', 'en': 'eng', 'es': 'spa', 'fr': 'fra', 'it': 'ita', 'zh': 'cmn', 'ja': 'jpn', 'ko': 'kor', 'ar': 'ara',
        'ru': 'rus', 'nl': 'nld', 'sv': 'swe', 'no': 'nob', 'da': 'dan', 'fi': 'fin', 'sr': 'srp', 'hu': 'hun', 'cs': 'ces',
        'pl': 'pol', 'tr': 'tur', 'el': 'ell', 'he': 'heb', 'id': 'ind', 'vi': 'vie', 'th': 'tha'}
# Licenças que deixam servir o arquivo com crédito. Qualquer outra fica de fora.
ALLOWED = ('CC0', 'Public domain', 'CC BY 4.0', 'CC BY-SA 4.0', 'CC BY 3.0', 'CC BY-SA 3.0', 'CC BY 2.0', 'CC BY-SA 2.0')
_TITLE = re.compile(r'^File:LL-Q\d+ \(([a-z]{3})\)-(.+)\.(wav|ogg|flac|mp3)$')


def word_of(title: str, user: str) -> str | None:
    """Palavra gravada a partir do título e do usuário que subiu (o usuário pode ter hífen; a palavra também)."""
    m = _TITLE.match(title)
    if not m:
        return None
    rest = m.group(2)
    if user and rest.startswith(user + '-'):
        return rest[len(user) + 1:].strip() or None
    return rest.split('-', 1)[1].strip() if '-' in rest else None


def candidate_lemma(rest: str, lidx: dict[str, int], lang: str) -> int | None:
    """Lema provisório antes de saber o usuário: tenta cada sufixo depois de um hífen, do mais longo ao mais curto
    ("Jean-Luc-Hund" -> "Luc-Hund", "Hund"). O word_of() com o usuário real confirma depois."""
    parts = rest.split('-')
    for i in range(1, len(parts)):
        li = lidx.get(norm_form('-'.join(parts[i:]), lang))
        if li is not None:
            return li
    return None


def clean_artist(s: str) -> str:
    return html.unescape(re.sub(r'<[^>]+>', '', s or '')).strip()[:120]


def list_titles(iso3: str):
    params = {'action': 'query', 'format': 'json', 'list': 'categorymembers', 'cmtype': 'file', 'cmlimit': '500',
              'cmtitle': f'Category:Lingua Libre pronunciation-{iso3}', 'maxlag': '5'}
    while True:
        j = get_json(API + '?' + urllib.parse.urlencode(params))
        for m in j.get('query', {}).get('categorymembers', []):
            yield m['title']
        cont = j.get('continue')
        if not cont:
            return
        params.update(cont)
        time.sleep(0.2)


def file_info(titles: list[str]) -> dict[str, dict]:
    params = {'action': 'query', 'format': 'json', 'prop': 'videoinfo', 'viprop': 'url|size|user|extmetadata|derivatives',
              'titles': '|'.join(titles), 'maxlag': '5'}
    j = get_json(API + '?' + urllib.parse.urlencode(params))
    out = {}
    for p in j.get('query', {}).get('pages', {}).values():
        vi = (p.get('videoinfo') or [None])[0]
        if vi:
            out[p['title']] = vi
    return out


def choose(info: dict) -> dict | None:
    """Licença, autor e URL do mp3 derivado (ou do original). None se a licença não está em ALLOWED."""
    md = info.get('extmetadata') or {}
    lic = (md.get('LicenseShortName') or {}).get('value', '').strip()
    if not any(lic.lower() == a.lower() for a in ALLOWED):
        return None
    mp3 = next((d['src'] for d in info.get('derivatives') or [] if 'audio/mpeg' in d.get('type', '')), None)
    return {'license': lic, 'author': clean_artist((md.get('Artist') or {}).get('value', '')) or info.get('user', ''),
            'src': mp3 or info.get('url'), 'ext': 'mp3' if mp3 else info.get('url', '').rsplit('.', 1)[-1].lower(),
            'page': info.get('descriptionurl', ''), 'user': info.get('user', '')}


def fetch_patient(url: str, dest: str, waits=(30, 120)) -> str | None:
    """O Wikimedia devolve 429 em rajadas: espera e tenta de novo; se insistir, pula o arquivo em vez de abortar o lote."""
    for w in (0, *waits):
        if w:
            print(f'download falhou, nova tentativa em {w}s: {url}', file=sys.stderr)
            time.sleep(w)
        try:
            return fetch(url, dest, quiet=True)
        except subprocess.CalledProcessError:
            pass
    print(f'pulado: {url}', file=sys.stderr)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('lang')
    ap.add_argument('--out', required=True)
    ap.add_argument('--top', type=int, default=5000, help='só lemas até este rank no pacote')
    ap.add_argument('--limit', type=int, default=0)
    a = ap.parse_args()
    lang, iso3 = a.lang, ISO3[a.lang]
    src = sources()['lingualibre']
    pack = Pack(lang)
    b = Bundle(a.out, 'lingualibre', lang, time.strftime('%Y-%m'), {'top': a.top, 'limit': a.limit})

    by_lemma: dict[int, str] = {}  # índice do lema -> título (primeiro em ordem alfabética: estável)
    n = 0
    for t in sorted(list_titles(iso3)):
        n += 1
        m = _TITLE.match(t)
        if not m:
            continue
        li = candidate_lemma(m.group(2), pack.lidx, lang)
        if li is not None and li < a.top and li not in by_lemma:
            by_lemma[li] = t
    print(f'{n} arquivos na categoria; {len(by_lemma)} lemas do pacote até o rank {a.top}', file=sys.stderr)
    items = sorted(by_lemma.items())
    if a.limit:
        items = items[:a.limit]
    tmp = tempfile.mkdtemp(prefix='ll-')
    skipped = {'licença': 0, 'palavra': 0, 'formato': 0, 'download': 0}
    for i in range(0, len(items), 40):
        chunk = items[i:i + 40]
        infos = file_info([t for _, t in chunk])
        for li, t in chunk:
            info = infos.get(t)
            if not info:
                continue
            w = word_of(t, info.get('user', ''))
            if not w or pack.lidx.get(norm_form(w, lang)) != li:
                skipped['palavra'] += 1
                continue
            c = choose(info)
            if not c:
                skipped['licença'] += 1
                continue
            if c['ext'] not in ('mp3', 'ogg', 'wav'):
                skipped['formato'] += 1
                continue
            path = fetch_patient(c['src'], os.path.join(tmp, f'{li}.{c["ext"]}'))
            if not path:
                skipped['download'] += 1
                continue
            med = place_media(a.out, lang, 'lingualibre', path, c['ext'])
            os.remove(path)
            b.write('recordings', {**med, 'lang': lang, 'sentence_id': None, 'word': norm_form(pack.lemmas[li], lang),
                                   'source_id': 'lingualibre', 'source_item': t, 'license': c['license'], 'author': c['author'],
                                   'url': c['page'] or src['item'].format(item=urllib.parse.quote(t.replace(' ', '_'))),
                                   'speaker': c['user'], 'gender': '', 'duration_ms': None,
                                   'kind': 'derived' if c['ext'] == 'mp3' and t.endswith('.wav') else 'original'})
            time.sleep(0.5)
    b.params['skipped'] = skipped
    man = b.close()
    print(man['counts'], skipped)


if __name__ == '__main__':
    main()
