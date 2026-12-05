"""Playtest independente da revisão t8 (#384) via UI real no Chromium local.
Joga 3 sementes × 7 dias (costura-5 B1, ponte A0, janela B1 mobile), valida
todas as correções da t8 (bloqueio humanizado, retomada após abandono, fontes
atualizadas no Almanaque/origem, resiliência a JSON corrompido no localStorage),
regressões (Diário estático, Bolsa, Pessoas, Cidade) e gera capturas em
docs/evidencias/issue-384/ e docs/evidencias/issue-342/.

Uso (contra Vite local; qualquer URL externa é bloqueada pelo Chromium):
  npm run dev -- --host 127.0.0.1 --port 5189 --strictPort
  PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers uv run --with playwright python docs/evidencias/issue-384/captura.py
"""
from collections import deque
from datetime import datetime, timedelta
from pathlib import Path
from shutil import copy2
from urllib.parse import urlsplit
import json
import os
import re

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parent
MISSION_DIR = ROOT.parent / 'issue-342'
BASE = os.environ.get('IDIOMAS_TEST_URL', 'http://127.0.0.1:5189')
errors: list[str] = []


def dt(day: str) -> datetime:
    return datetime.fromisoformat(day + 'T10:00:00+00:00')


def add_days(day: str, n: int) -> str:
    return (datetime.fromisoformat(day) + timedelta(days=n)).strftime('%Y-%m-%d')


def init(browser, seed: str, level: str, day: str, width=1160, height=925, seed_due_card=False):
    ctx = browser.new_context(
        viewport={'width': width, 'height': height},
        color_scheme='light',
        timezone_id='UTC',
        reduced_motion='reduce',
    )

    def local_only(route):
        u = urlsplit(route.request.url)
        if u.netloc == urlsplit(BASE).netloc or u.scheme in ('blob', 'data'):
            route.continue_()
        else:
            route.abort()

    ctx.route('**/*', local_only)
    pg = ctx.new_page()
    pg.on('pageerror', lambda e: errors.append(f'{seed}: {e}'))
    pg.clock.install(time=dt(day))
    # Contêiner sem vozes TTS em alemão: simula apenas o mecanismo de síntese.
    pg.add_init_script("""
      Object.defineProperty(window, 'speechSynthesis', { value: {
        getVoices: () => [], cancel: () => {},
        speak: u => { u.onstart?.(); setTimeout(() => u.onend?.(), 25); }
      }});
    """)
    due_ts = int(dt(day).timestamp() * 1000) - 60_000
    card_init = ''
    if seed_due_card:
        card_json = json.dumps({
            'id': 'c-zusammen-t8',
            'word': 'zusammen',
            'lemma': 'zusammen',
            'front': 'zusammen',
            'created': due_ts - 86_400_000,
            'state': 'review',
            'due': due_ts,
            'reps': 3,
            'S': 3,
            'D': 4,
        })
        card_init = f"""
      if (!localStorage.getItem('id:local/l-de/cards/c-zusammen-t8'))
        localStorage.setItem('id:local/l-de/cards/c-zusammen-t8', {json.dumps(card_json)});
        """
    pg.add_init_script(f"""
      if (!localStorage.getItem('id:local/rpg/diretor/estado'))
        localStorage.setItem('id:local/rpg/diretor/estado', JSON.stringify({{v:1,semente:{json.dumps(seed)},visita:null,meses:[]}}));
      if (!localStorage.getItem('id:local/global'))
        localStorage.setItem('id:local/global', JSON.stringify({{current:'de',langs:{{de:{{status:'focus',level:{json.dumps(level)}}}}}}}));
      {card_init}
    """)
    return ctx, pg


def docs(pg):
    return pg.evaluate(r"""() => Object.keys(localStorage)
      .filter(k => /^id:local\/rpg\/diretor\/\d{4}-\d{2}\/dir-/.test(k))
      .map(k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } })
      .filter(x => x && x.id && x.def)""")


def read(pg, key: str):
    return pg.evaluate("(k) => JSON.parse(localStorage.getItem('id:local/' + k) || 'null')", key)


def doc(pg, inst_id: str):
    return next(x for x in docs(pg) if x['id'] == inst_id)


def wait_save(pg):
    expect(pg.get_by_role('button', name='Aventuras', exact=True)).to_be_enabled(timeout=60000)
    expect(pg.get_by_role('alert').filter(has_text='Não foi possível salvar')).to_have_count(0)


def open_world(pg):
    pg.goto(BASE + '/#campanha', wait_until='domcontentloaded', timeout=120000)
    switch = pg.get_by_role('button', name='Cidade 2.5D', exact=True)
    expect(switch).to_be_visible(timeout=90000)
    if switch.get_attribute('aria-pressed') != 'true':
        switch.click(force=True)
    pg.get_by_role('button', name='Jogar', exact=True).first.click(timeout=90000)


def open_cidade(pg, wait_signal=True):
    pg.get_by_role('button', name='Menu do jogo', exact=True).click(timeout=60000)
    pg.get_by_role('button', name='Cidade', exact=True).click()
    expect(pg.get_by_role('heading', name='Onde está cada um agora')).to_be_visible(timeout=60000)
    if wait_signal:
        expect(pg.locator('[data-encontro-id]').first).to_be_visible(timeout=60000)
    wait_save(pg)


def open_tab(pg, label: str):
    pg.get_by_role('button', name=label, exact=True).click()
    wait_save(pg)


def card(pg, inst_id: str):
    return pg.locator(f'article[data-aventura-id="{inst_id}"]')


def shot(pg, name: str, loc=None, element=False):
    if loc is not None:
        loc.scroll_into_view_if_needed(timeout=30000)
    pg.wait_for_timeout(150)
    out = ROOT / f'{name}.png'
    if element and loc is not None:
        loc.screenshot(path=str(out), animations='disabled', timeout=60000)
    else:
        pg.screenshot(path=str(out), animations='disabled')
    size = out.stat().st_size
    assert size < 500_000, f'Captura {name}.png excedeu 500 KB ({size} bytes)'
    copy2(out, MISSION_DIR / f'{name}.png')
    return size


def check_budget(pg, day: str):
    all_docs = docs(pg)
    ofertas_hoje = sum(1 for x in all_docs if x['momento']['dia'] == day)
    abertas = sum(1 for x in all_docs if x['estado'] in ('oferecida', 'aceita'))
    assert ofertas_hoje <= 2, f'{day}: ofertas_hoje={ofertas_hoje}'
    assert abertas <= 3, f'{day}: abertas={abertas}'
    return ofertas_hoje, abertas


def find_path(inst: dict, target_end: str, inv: dict, skills: dict) -> list[str] | None:
    nodes = {n['id']: n for n in inst['def']['nos']}
    start = inst['run']['no']
    flags0 = tuple(sorted(inst['run'].get('flags', [])))
    items = inv.get('items', {}) if inv else {}
    q = deque([(start, flags0, [])])
    seen = set()
    while q:
        no, fl, path = q.popleft()
        if no == target_end:
            return path
        key = (no, fl)
        if key in seen:
            continue
        seen.add(key)
        fl_set = set(fl)
        for e in nodes[no]['saidas']:
            if e.get('assistida'):
                continue
            if e.get('umaVez') and e['id'] in fl_set:
                continue
            req = e.get('requer')
            if req:
                if any(f not in fl_set for f in req.get('flags', [])):
                    continue
                if any(items.get(k, 0) < v for k, v in req.get('itens', {}).items()):
                    continue
                if req.get('skill') and (skills or {}).get(req['skill']['id'], 0) < req['skill']['nivel']:
                    continue
            if e.get('dar') and any(items.get(k, 0) < v for k, v in e['dar'].items()):
                continue
            new_fl = set(fl_set)
            if e.get('umaVez'):
                new_fl.add(e['id'])
            for f in e.get('marca', []):
                new_fl.add(f)
            q.append((e['para'], tuple(sorted(new_fl)), path + [e['id']]))
    return None


def act(pg, inst_id: str, edge_id: str, band: str, assist=False, shot_name=None):
    cur = doc(pg, inst_id)
    node = next(n for n in cur['def']['nos'] if n['id'] == cur['run']['no'])
    edge = next(e for e in node['saidas'] if e['id'] == edge_id)
    btn = pg.get_by_role('button', name=edge['texto'], exact=True)
    btn.scroll_into_view_if_needed(timeout=30000)
    btn.click()
    if edge.get('desafio'):
        line = next(l for l in cur['falas'] if l['id'] == edge_id)
        var = line['nivel'][band]
        answer = var['opcoes'][var['certa']]
        if line['modalidade'] == 'escrever':
            pg.get_by_role('textbox', name='Sua etiqueta em alemão').fill(answer)
            pg.get_by_role('button', name='Conferir etiqueta', exact=True).click()
            expect(pg.get_by_text('Etiqueta pronta.', exact=True)).to_be_visible(timeout=30000)
            if shot_name:
                shot(pg, shot_name)
        else:
            if assist:
                tr = pg.get_by_role('button', name='Mostrar tradução', exact=True)
                if tr.is_visible():
                    tr.click()
                    expect(pg.get_by_text(var['glosa'], exact=True)).to_be_visible(timeout=15000)
            if shot_name:
                shot(pg, shot_name, pg.get_by_text(var['pergunta'], exact=True))
            pg.get_by_role('button', name=answer, exact=not bool(assist and var.get('opcoesGlosa'))).click()
            expect(pg.get_by_text('Certo.', exact=True)).to_be_visible(timeout=30000)
        pg.get_by_role('button', name='Continuar', exact=True).click()
    wait_save(pg)
    assert doc(pg, inst_id)['run']['no'] == edge['para'], (edge_id, doc(pg, inst_id)['run']['no'])


def play_instance(pg, inst: dict, band: str, prefer_fail=False, alt_idx=0, assist_first=False, shot_challenge=None, abandon_mid=False):
    inst_id = inst['id']
    inv = read(pg, 'rpg/inv') or {'items': {}}
    skills = {}
    targets = []
    if prefer_fail:
        targets = [k for k, v in inst['desfechos'].items() if v['estado'] == 'falhou']
    else:
        alts = list(inst['alternativas'])
        if alts:
            rotated = alts[alt_idx % len(alts):] + alts[:alt_idx % len(alts)]
            targets = rotated
    chosen_path = None
    chosen_end = None
    for end in targets:
        p = find_path(inst, end, inv, skills)
        if p:
            chosen_path = p
            chosen_end = end
            break
    if not chosen_path:
        # fallback para qualquer desfecho alcançável
        for end in inst['desfechos'].keys():
            p = find_path(inst, end, inv, skills)
            if p:
                chosen_path = p
                chosen_end = end
                break
    assert chosen_path, f'Sem caminho jogável em {inst["familia"]} ({inst_id})'

    c = card(pg, inst_id)
    if doc(pg, inst_id)['estado'] == 'oferecida':
        c.get_by_role('button', name='Aceitar', exact=True).click()
        wait_save(pg)
    c.get_by_role('button', name='Jogar', exact=True).click()
    expect(pg.get_by_role('heading', name=inst['def']['titulo'], exact=True)).to_be_visible(timeout=30000)

    did_abandon = False
    for idx, edge_id in enumerate(chosen_path):
        act(pg, inst_id, edge_id, band, assist=(assist_first and idx == 0), shot_name=(shot_challenge if idx == 0 else None))
        if abandon_mid and not did_abandon and idx == 0 and len(chosen_path) > 1 and doc(pg, inst_id)['estado'] == 'aceita':
            did_abandon = True
            pg.get_by_role('button', name='← Diário de Aventuras', exact=True).click()
            wait_save(pg)
            c = card(pg, inst_id)
            c.get_by_role('button', name='Abandonar', exact=True).click()
            c.get_by_role('button', name='Confirmar abandono', exact=True).click()
            wait_save(pg)
            assert doc(pg, inst_id)['estado'] == 'abandonada'
            c.get_by_role('button', name='Retomar', exact=True).click()
            wait_save(pg)
            assert doc(pg, inst_id)['estado'] == 'aceita'
            # Verifica correção da t8: após retomar abandono, rótulo é "Da última pausa:"
            expect(c.get_by_text('Da última pausa:', exact=True)).to_be_visible(timeout=15000)
            c.get_by_role('button', name='Jogar', exact=True).click()
            expect(pg.get_by_role('heading', name=inst['def']['titulo'], exact=True)).to_be_visible(timeout=30000)
    end_doc = doc(pg, inst_id)
    assert end_doc['estado'] in ('concluida', 'falhou'), (inst_id, end_doc['estado'])
    return end_doc, chosen_end, did_abandon


def run():
    summary = {
        'sementes': [],
        'naturezas': set(),
        'premios': set(),
        'recusas': 0,
        'falhas': 0,
        'concluidas': 0,
        'ganchos_ativados': 0,
        'abandono_retomada_ok': False,
        'bloqueio_humanizado_ok': False,
        'glosa_a0_ok': False,
        'srs_integrado_ok': False,
        'corrupcao_recuperada_ok': False,
        'mobile_sem_overflow_ok': False,
        'regressoes_ok': False,
        'capturas': {},
    }

    with sync_playwright() as p:
        b = p.chromium.launch(args=['--no-sandbox', '--disable-gpu'])

        # ------------------------------------------------------------------
        # SEMENTE 1: costura-5 (B1, 7 dias: 2026-12-07..13)
        # ------------------------------------------------------------------
        seed1_days = [add_days('2026-12-07', d) for d in range(7)]
        ctx, pg = init(b, 'costura-5', 'B1', seed1_days[0])
        seed1_log = []
        for d_idx, day in enumerate(seed1_days):
            if d_idx > 0:
                pg.clock.set_fixed_time(dt(day))
            open_world(pg)
            open_cidade(pg, wait_signal=(d_idx == 0))
            of_hoje, abertas = check_budget(pg, day)

            if d_idx == 0:
                expo = next(x for x in docs(pg) if x['familia'] == 'dir-historia-exposicao' and x['estado'] == 'oferecida')
                sig = pg.locator(f'[data-encontro-id="{expo["id"]}"]')
                expect(sig).to_be_visible(timeout=30000)
                summary['capturas']['t8-01-cidade-encontro.png'] = shot(pg, 't8-01-cidade-encontro', sig)
                sig.click()
                wait_save(pg)
                expect(card(pg, expo['id'])).to_be_focused()
                # Arquiva outra oferta do dia 1 para manter foco limpo
                for q in docs(pg):
                    if q['estado'] == 'oferecida' and q['id'] != expo['id']:
                        card(pg, q['id']).get_by_role('button', name='Arquivar', exact=True).click()
                        wait_save(pg)
                # Joga rota 1 (etiqueta escrita B1)
                c = card(pg, expo['id'])
                c.get_by_role('button', name='Aceitar', exact=True).click()
                wait_save(pg)
                c.get_by_role('button', name='Jogar', exact=True).click()
                expect(pg.get_by_role('heading', name=expo['def']['titulo'], exact=True)).to_be_visible(timeout=30000)
                for edge_id in ['expo-referencia', 'expo-ficha', 'expo-legenda']:
                    act(pg, expo['id'], edge_id, 'B1')
                end_expo = doc(pg, expo['id'])
                assert end_expo['estado'] == 'concluida' and end_expo['run']['no'] == 'legenda'
                inv1 = read(pg, 'rpg/inv')
                assert inv1['items']['euro'] == 3
                summary['naturezas'].add(end_expo['natureza'])
                summary['premios'].add('euro')
                summary['concluidas'] += 1

                # Abre "De onde veio esta aventura" (verifica links válidos pós-t8)
                card(pg, expo['id']).get_by_text('De onde veio esta aventura', exact=True).click()
                expect(card(pg, expo['id']).locator('[data-fato-id="fato-fr-universidade-aulas"]')).to_be_visible(timeout=15000)
                hrefs = card(pg, expo['id']).locator('a[href]').evaluate_all("(els) => els.map(e => e.getAttribute('href'))")
                assert all(h.startswith('https://') and 'schule-bw.de' not in h and 'dualshockers' not in h for h in hrefs), hrefs
                summary['capturas']['t8-02-de-onde-veio.png'] = shot(pg, 't8-02-de-onde-veio', card(pg, expo['id']), True)

                # Abre Almanaque (verifica nota atualizada 214/215 da t8)
                open_tab(pg, 'Aprendi')
                expect(pg.get_by_role('heading', name='Almanaque de Freiburg')).to_be_visible(timeout=30000)
                entry = pg.locator('article[data-fato-id="fato-fr-universidade-aulas"]')
                expect(entry).to_be_visible(timeout=15000)
                expect(entry.get_by_text('Uniseum', exact=False).first).to_be_visible()
                expect(entry.get_by_text('214', exact=False).first).to_be_visible()
                summary['capturas']['t8-03-almanaque-fontes.png'] = shot(pg, 't8-03-almanaque-fontes', entry)

                # Regressões: Bolsa, Pessoas e Diário estático (stories.ts)
                open_tab(pg, 'Bolsa')
                expect(pg.get_by_text('€ 3', exact=False).first).to_be_visible(timeout=15000)
                pg.get_by_role('button', name=re.compile(r'^Pessoas')).click()
                expect(pg.get_by_text('Unser Muster ist jetzt gut beschriftet.', exact=True).first).to_be_visible(timeout=30000)
                open_tab(pg, 'Diário')
                expect(pg.get_by_text('Objetivo:', exact=False).first).to_be_visible(timeout=15000)
                summary['capturas']['t8-04-regressao-diario-bolsa.png'] = shot(pg, 't8-04-regressao-diario-bolsa')
                summary['regressoes_ok'] = True
                seed1_log.append((day, expo['familia'], 'concluida:legenda'))
            else:
                open_tab(pg, 'Aventuras')
                of_list = [x for x in docs(pg) if x['estado'] == 'oferecida']
                for j_idx, q in enumerate(of_list):
                    summary['naturezas'].add(q['natureza'])
                    if q.get('ganchoDe'):
                        summary['ganchos_ativados'] += 1
                    if d_idx == 2 and q['familia'] == 'dir-walz':
                        jc = card(pg, q['id'])
                        expect(jc.get_by_text('A curadora contou a história da vitrine.', exact=False)).to_be_visible(timeout=15000)
                        summary['capturas']['t8-05-consequencia-futura.png'] = shot(pg, 't8-05-consequencia-futura', jc, True)
                        end_q, rota, did_ab = play_instance(pg, q, 'B1', alt_idx=0, abandon_mid=True)
                        if did_ab:
                            summary['abandono_retomada_ok'] = True
                        summary['concluidas'] += 1
                        rec = end_q['desfechos'][rota].get('recompensa') or {}
                        if rec.get('itens', {}).get('euro'):
                            summary['premios'].add('euro')
                        if any(k != 'euro' for k in rec.get('itens', {})):
                            summary['premios'].add('item')
                        if rec.get('skills'):
                            summary['premios'].add('skill')
                        if rec.get('acessos'):
                            summary['premios'].add('acesso')
                        if rec.get('conhecimentos'):
                            summary['premios'].add('conhecimento')
                        seed1_log.append((day, q['familia'], f'{end_q["estado"]}:{rota}'))
                    elif d_idx == 1 and j_idx == 0:
                        # Recusa digna
                        euro_before = (read(pg, 'rpg/inv') or {'items': {}}).get('items', {}).get('euro', 0)
                        card(pg, q['id']).get_by_role('button', name='Agora não', exact=True).click()
                        wait_save(pg)
                        assert doc(pg, q['id'])['estado'] == 'recusada'
                        assert (read(pg, 'rpg/inv') or {'items': {}}).get('items', {}).get('euro', 0) == euro_before
                        summary['recusas'] += 1
                        seed1_log.append((day, q['familia'], 'recusada'))
                    elif d_idx == 3 and j_idx == 0:
                        # Falha com consequência ("Outro caminho")
                        euro_before = (read(pg, 'rpg/inv') or {'items': {}}).get('items', {}).get('euro', 0)
                        end_q, rota, _ = play_instance(pg, q, 'B1', prefer_fail=True)
                        assert end_q['estado'] == 'falhou'
                        assert (read(pg, 'rpg/inv') or {'items': {}}).get('items', {}).get('euro', 0) == euro_before
                        summary['falhas'] += 1
                        seed1_log.append((day, q['familia'], f'falhou:{rota}'))
                    elif j_idx == 0:
                        end_q, rota, did_ab = play_instance(pg, q, 'B1', alt_idx=d_idx, abandon_mid=(not summary['abandono_retomada_ok']))
                        if did_ab:
                            summary['abandono_retomada_ok'] = True
                        if end_q['estado'] == 'concluida':
                            summary['concluidas'] += 1
                        else:
                            summary['falhas'] += 1
                        rec = end_q['desfechos'][rota].get('recompensa') or {}
                        if rec.get('itens', {}).get('euro'):
                            summary['premios'].add('euro')
                        if any(k != 'euro' for k in rec.get('itens', {})):
                            summary['premios'].add('item')
                        if rec.get('skills'):
                            summary['premios'].add('skill')
                        if rec.get('acessos'):
                            summary['premios'].add('acesso')
                        if rec.get('conhecimentos'):
                            summary['premios'].add('conhecimento')
                        seed1_log.append((day, q['familia'], f'{end_q["estado"]}:{rota}'))
                    else:
                        card(pg, q['id']).get_by_role('button', name='Arquivar', exact=True).click()
                        wait_save(pg)
                        seed1_log.append((day, q['familia'], 'arquivada'))
            check_budget(pg, day)
        summary['sementes'].append({'semente': 'costura-5', 'nivel': 'B1', 'dias': len(seed1_days), 'acoes': seed1_log})
        print('seed 1 (costura-5) OK', flush=True)
        ctx.close()

        # ------------------------------------------------------------------
        # SEMENTE 2: ponte (A0, 7 dias: 2026-12-05..11) + card SRS vencido
        # ------------------------------------------------------------------
        seed2_days = [add_days('2026-12-05', d) for d in range(7)]
        ctx, pg = init(b, 'ponte', 'A0', seed2_days[0], seed_due_card=True)
        seed2_log = []
        for d_idx, day in enumerate(seed2_days):
            if d_idx > 0:
                pg.clock.set_fixed_time(dt(day))
            open_world(pg)
            open_cidade(pg, wait_signal=(d_idx == 0))
            check_budget(pg, day)
            open_tab(pg, 'Aventuras')
            of_list = [x for x in docs(pg) if x['estado'] == 'oferecida']
            for j_idx, q in enumerate(of_list):
                summary['naturezas'].add(q['natureza'])
                if q.get('ganchoDe'):
                    summary['ganchos_ativados'] += 1
                if q.get('pedagogia', {}).get('alvos'):
                    if any(a.get('tipo') == 'vencido' for a in q['pedagogia']['alvos']):
                        summary['srs_integrado_ok'] = True

                if q['familia'] == 'dir-historia-lenda' and not summary['bloqueio_humanizado_ok']:
                    # Entra na aventura: passo 1 mostra glosa A0, passo 2 chega ao nó 'rascunho'
                    # com o bloqueio humanizado ("precisa de Avaliação 1 ..."), depois conclui!
                    c = card(pg, q['id'])
                    c.get_by_role('button', name='Aceitar', exact=True).click()
                    wait_save(pg)
                    c.get_by_role('button', name='Jogar', exact=True).click()
                    expect(pg.get_by_role('heading', name=q['def']['titulo'], exact=True)).to_be_visible(timeout=30000)
                    act(pg, q['id'], 'lenda-documento', 'A0', assist=True, shot_name='t8-07-glosa-a0')
                    summary['glosa_a0_ok'] = True
                    summary['capturas']['t8-07-glosa-a0.png'] = (ROOT / 't8-07-glosa-a0.png').stat().st_size
                    act(pg, q['id'], 'lenda-texto', 'A0')
                    lock_txt = pg.get_by_text('precisa de Avaliação 1 (sobe fazendo ações desse tipo)', exact=True)
                    expect(lock_txt).to_be_visible(timeout=15000)
                    summary['bloqueio_humanizado_ok'] = True
                    summary['capturas']['t8-06-bloqueio-humanizado.png'] = shot(pg, 't8-06-bloqueio-humanizado', lock_txt)
                    act(pg, q['id'], 'lenda-rascunho', 'A0')
                    act(pg, q['id'], 'lenda-contar', 'A0')
                    end_q = doc(pg, q['id'])
                    assert end_q['estado'] == 'concluida' and end_q['run']['no'] == 'passeio'
                    rota = 'passeio'
                    summary['concluidas'] += 1
                    rec = end_q['desfechos'][rota].get('recompensa') or {}
                    if rec.get('itens', {}).get('euro'):
                        summary['premios'].add('euro')
                    if any(k != 'euro' for k in rec.get('itens', {})):
                        summary['premios'].add('item')
                    if rec.get('skills'):
                        summary['premios'].add('skill')
                    if rec.get('acessos'):
                        summary['premios'].add('acesso')
                    if rec.get('conhecimentos'):
                        summary['premios'].add('conhecimento')
                    seed2_log.append((day, q['familia'], f'{end_q["estado"]}:{rota}'))
                elif j_idx == 1 and d_idx % 2 == 0:
                    card(pg, q['id']).get_by_role('button', name='Agora não', exact=True).click()
                    wait_save(pg)
                    summary['recusas'] += 1
                    seed2_log.append((day, q['familia'], 'recusada'))
                elif j_idx == 0:
                    prefer_fail = (d_idx == 4)
                    end_q, rota, _ = play_instance(pg, q, 'A0', prefer_fail=prefer_fail, alt_idx=d_idx + 1, assist_first=(d_idx == 0))
                    if end_q['estado'] == 'concluida':
                        summary['concluidas'] += 1
                    else:
                        summary['falhas'] += 1
                    rec = end_q['desfechos'][rota].get('recompensa') or {}
                    if rec.get('itens', {}).get('euro'):
                        summary['premios'].add('euro')
                    if any(k != 'euro' for k in rec.get('itens', {})):
                        summary['premios'].add('item')
                    if rec.get('skills'):
                        summary['premios'].add('skill')
                    if rec.get('acessos'):
                        summary['premios'].add('acesso')
                    if rec.get('conhecimentos'):
                        summary['premios'].add('conhecimento')
                    seed2_log.append((day, q['familia'], f'{end_q["estado"]}:{rota}'))
                else:
                    card(pg, q['id']).get_by_role('button', name='Arquivar', exact=True).click()
                    wait_save(pg)
                    seed2_log.append((day, q['familia'], 'arquivada'))
            check_budget(pg, day)
        # Card FSRS nunca é alterado pelo Diretor!
        due_after = read(pg, 'l-de/cards/c-zusammen-t8')
        assert due_after and due_after['reps'] == 3, due_after
        summary['sementes'].append({'semente': 'ponte', 'nivel': 'A0', 'dias': len(seed2_days), 'acoes': seed2_log})
        print('seed 2 (ponte A0) OK', flush=True)
        ctx.close()

        # ------------------------------------------------------------------
        # SEMENTE 3: janela (B1, 7 dias: 2026-12-05..11, mobile 390×844) + corrupção
        # ------------------------------------------------------------------
        seed3_days = [add_days('2026-12-05', d) for d in range(7)]
        ctx, pg = init(b, 'janela', 'B1', seed3_days[0], width=390, height=844)
        seed3_log = []
        for d_idx, day in enumerate(seed3_days):
            if d_idx > 0:
                pg.clock.set_fixed_time(dt(day))
            open_world(pg)
            open_cidade(pg, wait_signal=(d_idx == 0))
            check_budget(pg, day)
            open_tab(pg, 'Aventuras')
            if d_idx == 0:
                assert pg.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), 'Overflow horizontal no mobile'
                summary['mobile_sem_overflow_ok'] = True
                summary['capturas']['t8-08-mobile-diario.png'] = shot(pg, 't8-08-mobile-diario')
            of_list = [x for x in docs(pg) if x['estado'] == 'oferecida']
            for j_idx, q in enumerate(of_list):
                summary['naturezas'].add(q['natureza'])
                if q.get('ganchoDe'):
                    summary['ganchos_ativados'] += 1
                if j_idx == 0:
                    end_q, rota, _ = play_instance(pg, q, 'B1', prefer_fail=(d_idx == 2), alt_idx=d_idx)
                    if end_q['estado'] == 'concluida':
                        summary['concluidas'] += 1
                    else:
                        summary['falhas'] += 1
                    rec = end_q['desfechos'][rota].get('recompensa') or {}
                    if rec.get('itens', {}).get('euro'):
                        summary['premios'].add('euro')
                    if any(k != 'euro' for k in rec.get('itens', {})):
                        summary['premios'].add('item')
                    if rec.get('skills'):
                        summary['premios'].add('skill')
                    if rec.get('acessos'):
                        summary['premios'].add('acesso')
                    if rec.get('conhecimentos'):
                        summary['premios'].add('conhecimento')
                    seed3_log.append((day, q['familia'], f'{end_q["estado"]}:{rota}'))
                elif d_idx % 2 == 1:
                    card(pg, q['id']).get_by_role('button', name='Agora não', exact=True).click()
                    wait_save(pg)
                    summary['recusas'] += 1
                    seed3_log.append((day, q['familia'], 'recusada'))
                else:
                    card(pg, q['id']).get_by_role('button', name='Arquivar', exact=True).click()
                    wait_save(pg)
                    seed3_log.append((day, q['familia'], 'arquivada'))
            check_budget(pg, day)

        # Teste real de corrupção no navegador: injeta JSON quebrado na coleção mensal e recarrega!
        antes_corrupcao = sorted(x['id'] for x in docs(pg))
        pg.evaluate("""() => {
          localStorage.setItem('id:local/rpg/diretor/2026-12/dir-corrompido-t8', '{json quebrado');
          localStorage.setItem('id:local/rpg/diretor/estado', '{meta quebrada');
        }""")
        open_world(pg)
        open_cidade(pg, wait_signal=False)
        open_tab(pg, 'Aventuras')
        expect(pg.get_by_role('heading', name='Hoje em Freiburg')).to_be_visible(timeout=30000)
        depois_corrupcao = sorted(x['id'] for x in docs(pg))
        assert set(antes_corrupcao).issubset(set(depois_corrupcao)), (antes_corrupcao, depois_corrupcao)
        summary['corrupcao_recuperada_ok'] = True
        summary['sementes'].append({'semente': 'janela', 'nivel': 'B1-mobile', 'dias': len(seed3_days), 'acoes': seed3_log})
        print('seed 3 (janela B1 mobile + corrupção) OK', flush=True)
        ctx.close()
        b.close()

    assert not errors, f'Erros JS no navegador: {errors}'
    assert summary['naturezas'] == {'ajuda', 'misterio', 'encontro'}, summary['naturezas']
    assert summary['recusas'] >= 2, summary['recusas']
    assert summary['falhas'] >= 2, summary['falhas']
    assert summary['abandono_retomada_ok']
    assert summary['bloqueio_humanizado_ok']
    assert summary['glosa_a0_ok']
    assert summary['corrupcao_recuperada_ok']
    assert summary['mobile_sem_overflow_ok']
    assert summary['regressoes_ok']

    out = {
        **summary,
        'naturezas': sorted(summary['naturezas']),
        'premios': sorted(summary['premios']),
        'erros_js': errors,
    }
    (ROOT / 'resultado.json').write_text(json.dumps(out, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('ALL PLAYTEST CHECKS PASSED:', json.dumps({k: v for k, v in out.items() if k != 'sementes'}, ensure_ascii=False), flush=True)


if __name__ == '__main__':
    run()
