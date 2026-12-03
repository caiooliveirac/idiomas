"""Corpus Engine (W20, D-78): peças comuns dos importadores.

Um importador lê uma fonte e escreve um *lote* (bundle) numa pasta:
  <out>/manifest.json            fonte, idioma, versão, parâmetros, contagens, id da importação
  <out>/sentences.jsonl          frases de estudo (com proveniência e traduções)
  <out>/eval.jsonl               frases de avaliação (tabela separada no banco)
  <out>/recordings.jsonl         gravações (de frase ou de palavra)
  <out>/media/<object_key>       arquivos de áudio, pelo mesmo caminho que terão no armazenamento
O carregador (scripts/corpus/load.mjs) põe o lote no Postgres e copia a mídia para IDIOMAS_MEDIA_DIR.
Nada disso entra no git. Rodar de novo com os mesmos parâmetros dá o mesmo lote (ids estáveis, sha256 do arquivo).
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import unicodedata
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, 'scripts', 'data'))
from packlib import norm_form  # noqa: E402

CACHE = os.environ.get('IDIOMAS_DATA_CACHE', os.path.expanduser('~/.cache/idiomas-data'))
UA = 'idiomas-corpus/1.0 (uso pessoal de estudo; https://github.com/caiooliveirac/idiomas)'


def sources() -> dict[str, dict]:
    with open(os.path.join(ROOT, 'src', 'lib', 'corpus', 'sources.json'), encoding='utf-8') as f:
        return {s['id']: s for s in json.load(f)['sources']}


# ---------- ids estáveis ----------
def norm_text(text: str) -> str:
    """Chave de deduplicação: NFC, minúsculas, sem pontuação nem símbolo, espaço único. Marcas combinantes
    (vogais e tons do tailandês, sinais do hindi, acentos decompostos) ficam: \\w do Python as descartaria."""
    t = unicodedata.normalize('NFC', text).casefold()
    t = ''.join(' ' if unicodedata.category(ch)[0] in 'PSZC' and ch not in "'’-" else ch for ch in t)
    return ' '.join(t.split())


def sentence_id(lang: str, text: str) -> str:
    return f"{lang}:{hashlib.sha1(norm_text(text).encode('utf-8')).hexdigest()[:16]}"


def translation_id(sid: str, lang: str, text: str) -> str:
    return f"{sid}>{lang}:{hashlib.sha1(text.strip().encode('utf-8')).hexdigest()[:12]}"


def sha256_file(path: str) -> str:
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()


def object_key(lang: str, source: str, sha: str, ext: str) -> str:
    return f'corpus/{lang}/{source}/{sha[:2]}/{sha}.{ext}'


# ---------- enriquecimento pelo pacote do W10 ----------
_WORD = re.compile(r"[\w'’-]+", re.U)


class Pack:
    """Formas, lemas e ranks do pacote do idioma (src/data/lang/packs/<lang>.json)."""

    def __init__(self, lang: str):
        self.lang = lang
        with open(os.path.join(ROOT, 'src', 'data', 'lang', 'packs', f'{lang}.json'), encoding='utf-8') as f:
            p = json.load(f)
        self.lemmas = p['lemmas']
        self.pos = p['pos']
        lidx: dict[str, int] = {}
        for i, l in enumerate(self.lemmas):
            lidx.setdefault(norm_form(l, lang), i)
        self.lidx = lidx
        self.form_lemma: dict[str, int] = {}
        for f, li in zip(p['forms'], p['fl']):
            x = li if li >= 0 else lidx.get(f)
            if x is not None:
                self.form_lemma[f] = x

    def lemma_of(self, word: str) -> int | None:
        k = norm_form(word, self.lang)
        li = self.form_lemma.get(k)
        return li if li is not None else self.lidx.get(k)

    def words(self, text: str) -> list[str]:
        """Palavras da frase. ko/th/vi pelo analisador (seg.py), zh/ja (e th sem analisador) por maior casamento
        com as formas do pacote, o resto por espaço."""
        if self.lang in ('ko', 'th', 'vi'):
            if not hasattr(self, '_an'):
                from seg import analyzer_for
                self._an = analyzer_for(self.lang)
            toks = self._an(text) if self._an else None
            if toks is not None:
                return [t.lemma for t in toks if t.content]
            # o analisador recusa frase com nome próprio (None): a análise cai no caminho sem analisador,
            # nunca numa lista vazia que faria a frase parecer ter 0 palavras
        if self.lang in ('zh', 'ja', 'th'):
            from extras import segment
            forms = self.form_lemma
            out = []
            for run in _WORD.findall(text):
                seg = segment(norm_form(run, self.lang), forms)
                out.extend(seg if seg else [run])
            return out
        return [w for w in _WORD.findall(text) if not w.isdigit()]

    def analyze(self, text: str) -> dict:
        """Lemas do pacote na frase, rank do mais raro e palavras desconhecidas."""
        words = self.words(text)
        lis, unknown = [], 0
        for w in words:
            li = self.lemma_of(w)
            if li is None:
                unknown += 1
            else:
                lis.append(li)
        lemmas = []
        for li in lis:
            if self.lemmas[li] not in lemmas:
                lemmas.append(self.lemmas[li])
        return {'n_words': len(words), 'lemmas': lemmas, 'max_rank': (max(lis) + 1) if lis else None, 'unknown': unknown}


def difficulty(a: dict) -> tuple[float, str]:
    """Estimativa grosseira (0..1 e CEFR) pelo tamanho, rank do lema mais raro e palavras desconhecidas.
    É um palpite marcado como estimativa: o diretor (W09) e o W13 corrigem pelo desempenho."""
    n, mr, unk = a['n_words'], a['max_rank'] or 20000, a['unknown']
    d = min(1.0, 0.35 * min(n / 25, 1) + 0.45 * min(mr / 10000, 1) + 0.2 * min(unk / max(n, 1) * 4, 1))
    cefr = 'A1' if d < 0.2 else 'A2' if d < 0.35 else 'B1' if d < 0.5 else 'B2' if d < 0.65 else 'C1'
    return round(d, 3), cefr


# Estruturas gramaticais por regra (derivado, não verdade). Só alemão por enquanto; o resto entra pelo W20.
_ZU = r'\bzu\s+(?!den\b|dem\b|der\b|einem\b|einer\b|hause\b|ende\b)\w+en\b'
GRAMMAR = {
    'de': [
        ('sub:weil', r'\bweil\b'), ('sub:dass', r'\bdass\b'), ('sub:obwohl', r'\bobwohl\b'), ('sub:wenn', r'\bwenn\b'),
        ('sub:ob', r'\bob\b'), ('rel:der-die-das', r',\s*(der|die|das|dem|den|deren|dessen)\b'),
        ('perfekt', r'\b(habe|hast|hat|haben|habt|bin|bist|ist|sind|seid)\b.*\b(?!gegen\b|genug\b)ge\w+(t|en)\b'
                    r'|\b(?!gegen\b|genug\b)ge\w+(t|en)\s+(habe|hast|hat|haben|habt|bin|bist|ist|sind|seid)\b'),
        ('praeteritum:war-hatte', r'\b(war|waren|warst|hatte|hatten)\b'),
        ('passiv', r'\b(wird|werden|wurde|wurden)\b.*\b(ge\w+(t|en)|\w+iert)\b'),
        ('konjunktiv2', r'\b(würde|würden|könnte|könnten|hätte|hätten|wäre|wären|müsste|sollte)\b'),
        ('modal', r'\b(kann|kannst|können|muss|musst|müssen|soll|sollen|will|wollen|darf|dürfen|möchte|möchten)\b'),
        ('zu-infinitiv', _ZU), ('um-zu', r'\bum\b.*' + _ZU),
        ('frage', r'\?\s*$'),
    ],
}


def grammar_tags(lang: str, text: str) -> list[str]:
    t = text.lower()
    return [tag for tag, rx in GRAMMAR.get(lang, []) if re.search(rx, t)]


# ---------- rede e áudio ----------
def fetch(url: str, dest: str, quiet: bool = False) -> str:
    """Baixa para o cache uma vez (retoma com curl se houver)."""
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    if os.path.exists(dest) and os.path.getsize(dest) > 0:
        return dest
    tmp = dest + '.part'
    if shutil.which('curl'):
        subprocess.run(['curl', '-fL', '--retry', '4', '-C', '-', '-A', UA, '-o', tmp, url] + (['-s'] if quiet else []), check=True)
    else:
        req = urllib.request.Request(url, headers={'User-Agent': UA})
        with urllib.request.urlopen(req, timeout=120) as r, open(tmp, 'wb') as f:
            shutil.copyfileobj(r, f)
    os.replace(tmp, dest)
    return dest


def get_json(url: str) -> dict:
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def to_mp3(src: str, dest: str, kbps: int = 64) -> bool:
    """wav -> mp3 mono (ffmpeg). Só para fonte que permite obra derivada (CC BY, CC BY-SA, CC0).
    False se não houver ffmpeg: o chamador guarda o original."""
    if not shutil.which('ffmpeg'):
        return False
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', src, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact',
                    '-ac', '1', '-b:a', f'{kbps}k', dest], check=True)
    return True


def place_media(out: str, lang: str, source: str, path: str, ext: str) -> dict:
    """Copia o arquivo para <out>/media/<object_key> e devolve sha, bytes, chave e mime."""
    sha = sha256_file(path)
    key = object_key(lang, source, sha, ext)
    dest = os.path.join(out, 'media', key)
    if not os.path.exists(dest):
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copyfile(path, dest)
    mime = {'mp3': 'audio/mpeg', 'ogg': 'audio/ogg', 'wav': 'audio/wav', 'opus': 'audio/ogg'}[ext]
    return {'id': sha, 'bytes': os.path.getsize(dest), 'object_key': key, 'mime': mime}


class Bundle:
    def __init__(self, out: str, source: str, lang: str, version: str, params: dict):
        self.out, self.source, self.lang, self.version, self.params = out, source, lang, version, params
        os.makedirs(out, exist_ok=True)
        ph = hashlib.sha1(json.dumps(params, sort_keys=True).encode()).hexdigest()[:8]
        self.import_id = f'{source}-{lang}-{version}-{ph}'
        self.files = {k: open(os.path.join(out, f'{k}.jsonl'), 'w', encoding='utf-8') for k in ('sentences', 'eval', 'recordings')}
        self.counts = {'sentences': 0, 'eval': 0, 'recordings': 0, 'translations': 0, 'audio_ms': 0, 'audio_bytes': 0}

    def write(self, kind: str, row: dict):
        self.files[kind].write(json.dumps(row, ensure_ascii=False, sort_keys=True) + '\n')
        self.counts[kind] += 1
        if kind == 'sentences':
            self.counts['translations'] += len(row.get('translations', []))
        if kind == 'recordings':
            self.counts['audio_ms'] += row.get('duration_ms') or 0
            self.counts['audio_bytes'] += row.get('bytes') or 0

    def close(self):
        for f in self.files.values():
            f.close()
        man = {'v': 1, 'source': self.source, 'lang': self.lang, 'version': self.version, 'params': self.params,
               'import_id': self.import_id, 'counts': self.counts}
        with open(os.path.join(self.out, 'manifest.json'), 'w', encoding='utf-8') as f:
            json.dump(man, f, ensure_ascii=False, indent=1)
        return man
