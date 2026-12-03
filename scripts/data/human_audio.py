#!/usr/bin/env python3
"""Gravações humanas do Tatoeba para as frases que já estão no pacote (D-77).

O export semanal traz, por gravação: id do áudio, id da frase, autor, licença
e um link de perfil. Licença vazia significa "sem uso fora do Tatoeba" e fica
de fora. O mp3 é o arquivo original: este script não recomprime.

Uso, na raiz do repositório:
  python3 scripts/data/human_audio.py de
"""
from __future__ import annotations

import hashlib
import json
import os
import subprocess
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor, as_completed

ISO3 = {'de': 'deu'}
# Menor número = licença que menos restringe. ND entra porque o arquivo
# publicado é o original, byte a byte, e a página não é comércio.
ALLOWED = {
    'CC0': 0,
    'CC BY 4.0': 1, 'CC BY 3.0': 2,
    'CC BY-SA 4.0': 3, 'CC BY-SA 3.0': 4,
    'CC BY-NC 4.0': 5, 'CC BY-NC 3.0': 6,
    'CC BY-NC-SA 4.0': 7, 'CC BY-NC-SA 3.0': 8,
    'CC BY-ND 4.0': 9, 'CC BY-ND 3.0': 10,
    'CC BY-NC-ND 4.0': 11, 'CC BY-NC-ND 3.0': 12,
}
UA = 'idiomas-human-audio/1.0 (+https://idiomas.mnrs.com.br)'


def pick(rows: list[tuple[str, str, str]]) -> tuple[str, str, str] | None:
    """Uma gravação por frase: a licença mais aberta e, no empate, o menor id."""
    ok = [r for r in rows if r[2] in ALLOWED]
    if not ok:
        return None
    return min(ok, key=lambda r: (ALLOWED[r[2]], int(r[0])))


def is_mp3(b: bytes) -> bool:
    if len(b) < 1000 or len(b) > 400_000:
        return False
    if b[:3] == b'ID3':
        return True
    return b[0] == 0xFF and (b[1] & 0xE0) == 0xE0


def load_rows(csv_path: str, wanted: set[int]) -> dict[int, list[tuple[str, str, str]]]:
    by: dict[int, list[tuple[str, str, str]]] = defaultdict(list)
    with open(csv_path, encoding='utf-8', errors='replace') as f:
        for line in f:
            audio_id, sid, user, lic, _url = line.rstrip('\n').split('\t')
            n = int(sid)
            if n in wanted:
                by[n].append((audio_id, user, lic))
    return by


def audios_from_html(html: str, sid: int) -> list[tuple[str, str, str]]:
    """Áudios da própria frase. Ignora o áudio das traduções e o id velho do CSV."""
    import html as htmlmod
    text = htmlmod.unescape(html).replace('\\/', '/')
    dec = json.JSONDecoder()
    needle = '{"id":%d,' % sid
    best: list[tuple[str, str, str]] = []
    start = 0
    while True:
        i = text.find(needle, start)
        if i < 0:
            break
        try:
            obj, _ = dec.raw_decode(text[i:])
        except json.JSONDecodeError:
            start = i + len(needle)
            continue
        audios = obj.get('audios') if isinstance(obj, dict) else None
        if obj.get('id') == sid and isinstance(audios, list):
            got = []
            for a in audios:
                if isinstance(a, dict) and a.get('id'):
                    got.append((str(a['id']), str(a.get('author') or ''), str(a.get('license') or '')))
            if len(got) > len(best):
                best = got
        start = i + len(needle)
    return best


def page_audios(sid: int) -> list[tuple[str, str, str]]:
    proc = subprocess.run(
        ['curl', '-fsSL', '--max-time', '30', '-A', UA, f'https://tatoeba.org/en/sentences/show/{sid}'],
        capture_output=True, check=False,
    )
    if proc.returncode != 0:
        return []
    return audios_from_html(proc.stdout.decode('utf-8', 'replace'), sid)


def fetch(audio_id: str) -> bytes:
    """curl, não urllib: o pool de threads deixava socket em CLOSE_WAIT e parava."""
    url = f'https://tatoeba.org/en/audio/download/{audio_id}'
    proc = subprocess.run(
        ['curl', '-fsSL', '--retry', '2', '--retry-delay', '1', '--max-time', '30',
         '-A', UA, '-o', '-', url],
        capture_output=True, check=False,
    )
    body = proc.stdout
    if proc.returncode != 0 or not is_mp3(body):
        raise RuntimeError(f'curl {proc.returncode} ({len(body)} bytes)')
    return body


def main(lang: str, csv_path: str) -> int:
    root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
    pack_path = os.path.join(root, 'src/data/lang/packs', f'{lang}.json')
    pack = json.load(open(pack_path, encoding='utf-8'))
    wanted = {row[4] for row in pack.get('tx') or [] if isinstance(row[4], int)}
    chosen = []
    skipped = defaultdict(int)
    for sid, rows in load_rows(csv_path, wanted).items():
        best = pick(rows)
        if best:
            chosen.append((sid, *best))
        else:
            skipped[rows[0][2] or '(vazia)'] += 1
    chosen.sort()
    out_dir = os.path.join(root, 'audio', lang, 'human')
    os.makedirs(out_dir, exist_ok=True)
    manifest_path = os.path.join(root, 'audio', lang, 'human.json')
    old = {}
    if os.path.exists(manifest_path):
        old = {c['id']: c for c in json.load(open(manifest_path, encoding='utf-8')).get('clips', [])}

    def one(item):
        sid, audio_id, user, lic = item
        dest = os.path.join(out_dir, f'{sid}.mp3')
        prev = old.get(sid)
        if prev and os.path.exists(dest):
            body = open(dest, 'rb').read()
            digest = hashlib.sha256(body).hexdigest()
            if not is_mp3(body) or prev.get('sha256') != digest:
                raise RuntimeError(f'{dest} existe e não confere com o manifesto; não substituo')
            return prev
        # O id do CSV não é o arquivo atual: a página é que diz qual gravação é desta frase.
        alt = pick(page_audios(sid))
        if not alt:
            raise RuntimeError('página sem licença reutilizável')
        got_id, got_user, got_lic = alt
        got_user = got_user or user
        got_lic = got_lic or lic
        body = fetch(got_id)
        part = dest + '.part'
        with open(part, 'wb') as f:
            f.write(body)
        os.replace(part, dest)
        return {
            'id': sid, 'file': f'human/{sid}.mp3', 'user': got_user, 'lic': got_lic,
            'audioId': int(got_id), 'bytes': len(body),
            'sha256': hashlib.sha256(body).hexdigest(),
        }

    clips = []
    fails = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs = {pool.submit(one, item): item for item in chosen}
        done = 0
        for fut in as_completed(futs):
            item = futs[fut]
            done += 1
            try:
                clips.append(fut.result())
            except Exception as e:
                fails.append((item[0], str(e)[:120]))
            if done % 25 == 0 or done == len(chosen):
                print(f'{done}/{len(chosen)} ok {len(clips)} falhas {len(fails)}', flush=True)
    clips.sort(key=lambda c: c['id'])
    doc = {
        'v': 1, 'lang': lang, 'source': 'tatoeba', 'built': '2026-12-03',
        'clips': clips,
    }
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(doc, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(f'frases no pacote {len(wanted)} escolhidas {len(chosen)} gravadas {len(clips)} falhas {len(fails)}')
    print('sem licença reutilizável', dict(skipped))
    if fails[:8]:
        print('falhas', fails[:8])
    return 0 if clips else 1


if __name__ == '__main__':
    lang = sys.argv[1] if len(sys.argv) > 1 else 'de'
    csv_path = sys.argv[2] if len(sys.argv) > 2 else '/tmp/tatoeba/sentences_with_audio.csv'
    if lang not in ISO3:
        raise SystemExit(f'sem mapa ISO3 para {lang}')
    raise SystemExit(main(lang, csv_path))
