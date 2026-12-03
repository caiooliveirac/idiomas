"""Fontes por idioma do pipeline W10. Ver docs/data/matriz.md para a matriz completa (25 × 12).

Só entram aqui as bases que o pacote realmente usa (GP §6.7: nada de baixar tudo).
- freq: wordfreq 3.1.1 (código interno do wordfreq) ou FrequencyWords (hermitdave) quando o wordfreq não cobre.
- ud: treebanks Universal Dependencies (lemas em contexto + frases exemplo). Licença conferida no README de cada um.
- unimorph: paradigma flexional (forma -> lema). Alguns repositórios vêm divididos em partes.
"""

WORDFREQ_VER = '3.1.1'
UD_RAW = 'https://raw.githubusercontent.com/UniversalDependencies'
UM_RAW = 'https://raw.githubusercontent.com/unimorph'
FW_RAW = 'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018'

# ud: (repositório, prefixo do arquivo, licença). Preferimos CC BY-SA; NC quando é a única opção boa (uso pessoal).
LANGS: dict[str, dict] = {
    'de': {'freq': ('wordfreq', 'de'), 'ud': [('UD_German-GSD', 'de_gsd', 'CC BY-SA 4.0')], 'unimorph': ['deu']},
    'en': {'freq': ('wordfreq', 'en'), 'ud': [('UD_English-EWT', 'en_ewt', 'CC BY-SA 4.0')], 'unimorph': ['eng']},
    'es': {'freq': ('wordfreq', 'es'), 'ud': [('UD_Spanish-GSD', 'es_gsd', 'CC BY-SA 4.0')], 'unimorph': ['spa']},
    'fr': {'freq': ('wordfreq', 'fr'), 'ud': [('UD_French-GSD', 'fr_gsd', 'CC BY-SA 4.0')], 'unimorph': ['fra']},
    'it': {'freq': ('wordfreq', 'it'), 'ud': [('UD_Italian-ISDT', 'it_isdt', 'CC BY-NC-SA 3.0')], 'unimorph': ['ita']},
    'zh': {'latin': False, 'freq': ('wordfreq', 'zh'), 'ud': [('UD_Chinese-GSDSimp', 'zh_gsdsimp', 'CC BY-SA 4.0')], 'unimorph': []},
    'ja': {'latin': False, 'freq': ('wordfreq', 'ja'), 'ud': [('UD_Japanese-GSD', 'ja_gsd', 'CC BY-SA 4.0')], 'unimorph': ['jpn']},
    'ko': {'latin': False, 'freq': ('wordfreq', 'ko'), 'ud': [('UD_Korean-GSD', 'ko_gsd', 'CC BY-SA 4.0')], 'unimorph': ['kor']},
    'ar': {'latin': False, 'freq': ('wordfreq', 'ar'), 'ud': [('UD_Arabic-PADT', 'ar_padt', 'CC BY-NC-SA 3.0')], 'unimorph': ['ara']},
    'ru': {'latin': False, 'freq': ('wordfreq', 'ru'), 'ud': [('UD_Russian-GSD', 'ru_gsd', 'CC BY-SA 4.0')], 'unimorph': ['rus']},
    'nl': {'freq': ('wordfreq', 'nl'), 'ud': [('UD_Dutch-Alpino', 'nl_alpino', 'CC BY-SA 4.0')], 'unimorph': ['nld']},
    'sv': {'freq': ('wordfreq', 'sv'), 'ud': [('UD_Swedish-Talbanken', 'sv_talbanken', 'CC BY-SA 4.0')], 'unimorph': ['swe']},
    'no': {'freq': ('wordfreq', 'nb'), 'ud': [('UD_Norwegian-Bokmaal', 'no_bokmaal', 'CC BY-SA 4.0')], 'unimorph': ['nob']},
    'da': {'freq': ('wordfreq', 'da'), 'ud': [('UD_Danish-DDT', 'da_ddt', 'CC BY-SA 4.0')], 'unimorph': ['dan']},
    'fi': {'freq': ('wordfreq', 'fi'), 'ud': [('UD_Finnish-TDT', 'fi_tdt', 'CC BY-SA 4.0')], 'unimorph': ['fin']},
    'sr': {'freq': ('wordfreq', 'sh'), 'ud': [('UD_Serbian-SET', 'sr_set', 'CC BY-SA 4.0')], 'unimorph': ['hbs']},
    'hu': {'freq': ('wordfreq', 'hu'), 'ud': [('UD_Hungarian-Szeged', 'hu_szeged', 'CC BY-NC-SA 3.0')], 'unimorph': ['hun']},
    'cs': {'freq': ('wordfreq', 'cs'), 'ud': [('UD_Czech-CAC', 'cs_cac', 'CC BY-SA 4.0')], 'unimorph': ['ces']},
    'pl': {'freq': ('wordfreq', 'pl'), 'ud': [('UD_Polish-PDB', 'pl_pdb', 'CC BY-NC-SA 4.0')], 'unimorph': ['pol']},
    'tr': {'freq': ('wordfreq', 'tr'), 'ud': [('UD_Turkish-BOUN', 'tr_boun', 'CC BY-SA 4.0')], 'unimorph': ['tur']},
    'el': {'latin': False, 'freq': ('wordfreq', 'el'), 'ud': [('UD_Greek-GUD', 'el_gud', 'CC BY-SA 4.0')], 'unimorph': ['ell']},
    'he': {'latin': False, 'freq': ('wordfreq', 'he'), 'ud': [('UD_Hebrew-IAHLTwiki', 'he_iahltwiki', 'CC BY-SA 4.0')], 'unimorph': ['heb']},
    'id': {'freq': ('wordfreq', 'id'), 'ud': [('UD_Indonesian-GSD', 'id_gsd', 'CC BY-SA 4.0')], 'unimorph': ['ind']},
    'vi': {'freq': ('wordfreq', 'vi'), 'ud': [('UD_Vietnamese-VTB', 'vi_vtb', 'CC BY-SA 4.0')], 'unimorph': []},
    'th': {'latin': False, 'top': 15000, 'freq': ('tnc', 'th'), 'ud': [('UD_Thai-TUD', 'th_tud', 'CC BY-SA 4.0')], 'unimorph': []},
}

WORDFREQ_SRC = {'id': 'wordfreq', 'name': f'wordfreq {WORDFREQ_VER} (Robyn Speer; Wikipedia, legendas OPUS/SUBTLEX, notícias, livros, web)',
                'url': 'https://github.com/rspeer/wordfreq', 'license': 'CC BY-SA 4.0 (dados) / Apache-2.0 (código)', 'use': 'frequência'}
FW_SRC = {'id': 'frequencywords', 'name': 'FrequencyWords 2018 (Hermit Dave; OpenSubtitles 2018)',
          'url': 'https://github.com/hermitdave/FrequencyWords', 'license': 'CC BY-SA 4.0 (dados) / MIT (código)', 'use': 'frequência'}


def ud_src(repo: str, lic: str) -> dict:
    return {'id': 'ud', 'name': f'Universal Dependencies {repo[3:]}', 'url': f'https://github.com/UniversalDependencies/{repo}',
            'license': lic, 'use': 'lemas em contexto e frases exemplo'}


def um_src(code: str) -> dict:
    return {'id': 'unimorph', 'name': f'UniMorph {code}', 'url': f'https://github.com/unimorph/{code}',
            'license': 'CC BY-SA 3.0', 'use': 'formas flexionadas → lema'}

TNC_SRC = {'id': 'tnc', 'name': 'Thai National Corpus, frequência de palavras (via PyThaiNLP 5.4.0)',
           'url': 'https://github.com/PyThaiNLP/pythainlp/blob/dev/pythainlp/corpus/tnc_freq.txt',
           'license': 'Apache-2.0 (PyThaiNLP); lista TNC distribuída pelo projeto, uso de pesquisa', 'use': 'frequência'}
PYTHAINLP_VER = '5.4.0'
