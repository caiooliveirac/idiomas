#!/usr/bin/env python3
"""Continuidade do RPG de Idiomas. Somente --apply pode cadastrar uma rodada."""
import argparse
import fcntl
import json
import os
import re
import subprocess
import sys
import unicodedata
from pathlib import Path
from functools import lru_cache

OWNER = 'caiooliveirac'
REPO = 'repos/caiooliveirac/idiomas'
PLAN = 'docs/program-state.json'
ORCHESTRAS = Path('/dados/agente/estado/orquestras')
STATE = Path.home() / '.local/state/idiomas-rpg'
MARK = re.compile(r'^<!-- idiomas-rpg:([a-z0-9-]+) -->$', re.MULTILINE)


def api(path, data=None, raw=False):
    cmd = ['/usr/bin/gh', 'api', '--hostname', 'github.com', path]
    if raw:
        cmd += ['-H', 'Accept: application/vnd.github.raw+json']
    if data is not None:
        cmd += ['-X', 'POST', '--input', '-']
    proc = subprocess.run(cmd, input=json.dumps(data) if data is not None else None,
                          text=True, capture_output=True, timeout=75)
    if proc.returncode:
        # Falhas em rede/autorização nunca viram uma fila vazia.
        raise RuntimeError(f'GitHub recusou {cmd[1]} {path.split("?")[0]} (saída {proc.returncode})')
    return json.loads(proc.stdout)


@lru_cache(maxsize=64)
def pull(number):
    query = """
      query($n:Int!) {
        repository(owner:"caiooliveirac", name:"idiomas") {
          pullRequest(number:$n) {
            number state isDraft baseRefName headRefName headRefOid mergeable reviewDecision
            reviewThreads(first:100) { pageInfo { hasNextPage } nodes { isResolved isOutdated } }
            commits(last:1) {
              nodes {
                commit {
                  statusCheckRollup {
                    state
                    contexts(first:100) { nodes { ... on CheckRun { name status conclusion } } }
                  }
                }
              }
            }
          }
        }
      }
    """
    data = api('graphql', {'query': query, 'variables': {'n': number}})
    pr = data['data']['repository']['pullRequest']
    if not pr:
        raise ValueError(f'PR #{number} ausente')
    return pr


def readiness(issue, orchestra, get_pr):
    """Confirma o DAG e o PR correspondente. Uma issue fechada por si só não basta."""
    num = issue['number']
    if not orchestra:
        return 'active', f'#{num} aguarda o primeiro plano do Mission'
    state = orchestra['estado']
    if state in ('cancelado', 'pausado', 'pausada', 'proposta'):
        return 'stop', f'#{num} está em {state}'
    tasks = orchestra['tarefas']
    pending = [t for t in tasks if t['estado'] not in ('ok', 'descartado')]
    if pending or not tasks:
        steps = ', '.join(f"{t['id']}={t['estado']}" for t in pending)
        return 'active', f'#{num} {state}: {steps or "sem DAG"}'

    work = [t for t in tasks if t['tipo'] in ('implementacao', 'prototipo') and t['estado'] == 'ok']
    authors = {t.get('ia_final') for t in work}
    work_ids = {t['id'] for t in work}
    independent = any(t['tipo'] == 'revisao' and t['estado'] == 'ok' and t.get('ia_final')
                      and t['ia_final'] not in authors and work_ids <= set(t.get('depende_de', [])) for t in tasks)
    if not authors or None in authors or not independent:
        return 'stop', f'#{num} aguarda revisão registrada de todas as implementações por outro fornecedor'
    final = orchestra.get('final') or {}
    pr_num = (final.get('prs') or {}).get('idiomas')
    if not pr_num:
        return 'active', f'#{num} aguarda PR final do workspace'
    pr = get_pr(pr_num)
    if pr['baseRefName'] != 'main' or pr['headRefName'] != f'mission/{num}':
        return 'stop', f'#{num} exige conferência das branches do PR #{pr_num}'
    if not orchestra.get('integrated_sha') or orchestra['integrated_sha'] != pr['headRefOid']:
        return 'active', f'#{num} aguarda confirmação do SHA integrado pelo Mission no PR #{pr_num}'
    commit = pr['commits']['nodes'][-1]['commit']
    rollup = commit['statusCheckRollup'] or {}
    runs = rollup.get('contexts', {}).get('nodes', [])
    green = rollup.get('state') == 'SUCCESS' and any(
        r.get('name') == 'check' and r.get('status') == 'COMPLETED' and r.get('conclusion') == 'SUCCESS' for r in runs)
    if green and pr['state'] == 'MERGED':
        return 'merged', f'#{num} integrado no PR #{pr_num}'
    threads = pr['reviewThreads']
    clear = not threads['pageInfo']['hasNextPage'] and all(t['isResolved'] or t['isOutdated'] for t in threads['nodes'])
    if (green and clear and final.get('estado') == 'aguardando' and pr['state'] == 'OPEN'
            and not pr['isDraft'] and pr['mergeable'] == 'MERGEABLE' and pr['reviewDecision'] != 'CHANGES_REQUESTED'):
        return 'ready', f'#{num} desenvolvido, revisado e verde no PR #{pr_num}, aguardando publicação'
    return 'active', f'#{num} aguarda revisão, resolução ou CI do PR #{pr_num}'


def list_issues():
    issues, page = [], 1
    while True:
        batch = api(f'{REPO}/issues?state=all&per_page=100&sort=created&direction=desc&page={page}')
        issues.extend(batch)
        if len(batch) < 100:
            return issues
        page += 1


def normalize(title):
    return ''.join(c for c in unicodedata.normalize('NFD', title.casefold()) if not unicodedata.combining(c))


def overlap(row, issues):
    for issue in issues:
        title = normalize(issue['title'])
        if any(all(normalize(term) in title for term in terms) for terms in row['overlap']):
            # Uma frente fora do programa não é prova de entrega. Somente o PR revisado
            # que mantém o programa pode registrar que esse trabalho cobre o requisito.
            if issue['state'] == 'open' or (issue.get('pull_request') or {}).get('merged_at'):
                return issue['number']
    return None


def validate_row(row, seen):
    allowed = {'id', 'requirements', 'title', 'afterMerged', 'overlap', 'acceptance', 'proposedBy'}
    if set(row) - allowed:
        raise ValueError('Campo desconhecido na proposta de rodada')
    reqs = row['requirements']
    if (not re.fullmatch('[a-z0-9-]{1,70}', row['id']) or row['id'] in seen
        or not set(row['afterMerged']) <= seen or not reqs
        or not all(re.fullmatch(r'RPG-(0[1-9]|[12][0-9]|3[01])', k) for k in reqs)
        or not 1 <= len(row['title']) <= 120 or not 1 <= len(row['acceptance']) <= 3500
        or not row['overlap'] or not all(g and all(s.strip() for s in g) for g in row['overlap'])):
        raise ValueError(f"Rodada inválida: {row['id']}")


def select(plan, issues, tracking, get_orchestra, get_pr, read_head=None):
    known = tracking['issues']
    checkpoints = tracking['checkpoints']
    proposals = tracking['proposals']
    rows = list(plan['rounds'])
    seen = {'seed'}
    for row in rows:
        validate_row(row, seen)
        seen.add(row['id'])
    for source, proposal in proposals.items():
        row = proposal['row']
        if proposal['sha'] != checkpoints[source]['sha'] or row.get('proposedBy') != source:
            raise ValueError(f'Origem divergente para {row["id"]}')
        if row['id'] not in seen:
            validate_row(row, seen)
            rows.append(row)
            seen.add(row['id'])
    ids = [r['id'] for r in rows]

    by_number = {i['number']: i for i in issues if 'pull_request' not in i}
    markers = {}
    for issue in by_number.values():
        if issue['user']['login'] == OWNER:
            match = MARK.search(issue.get('body') or '')
            if match:
                markers.setdefault(match[1], []).append(issue)
    merged, pending, reports = set(), {}, []
    queue = ['seed', *ids]
    for key in queue:
        num = plan['seed'] if key == 'seed' else known.get(key)
        copies = sorted(markers.get(key, []), key=lambda i: i['number'])
        active = [i for i in copies if 'agente' in {l['name'] for l in i['labels']}]
        if len(active) > 1:
            return 'wait', None, [f'Mais de uma missão já ativada para {key}']
        if num:
            issue = by_number[num]  # lista incompleta é erro, nunca inicia outra
            if issue['user']['login'] != OWNER or (key != 'seed' and issue not in copies):
                raise ValueError(f'Autor ou marcador inesperado na issue #{num}')
            if active and active[0]['number'] != num:
                return 'wait', None, [f'Conflito entre a rodada registrada e a ativa para {key}']
        elif copies:
            issue = (active or copies)[0]
        else:
            continue
        labels = {l['name'] for l in issue['labels']}
        if key != 'seed' and issue['state'] == 'open' and 'agente' not in labels and not any(l.startswith(('agente:', 'status:')) for l in labels):
            pending[key] = issue['number']
            continue
        saved = checkpoints.get(key)
        if saved:
            if saved['issue'] != issue['number']:
                raise ValueError(f'Issue divergente do checkpoint de {key}')
            kind = 'merged' if saved['merged'] else 'ready'
            if kind == 'ready' and any(key in r['afterMerged'] for r in rows):
                pr = get_pr(saved['pr'])
                if (pr['state'] == 'MERGED' and pr['baseRefName'] == 'main'
                    and pr['headRefName'] == f"mission/{issue['number']}"):
                    same_head = pr['headRefOid'] == saved['sha']
                    if same_head or readiness(issue, get_orchestra(issue['number']), get_pr)[0] == 'merged':
                        saved['merged'] = True
                        saved['merged_sha'] = pr['headRefOid']
                        kind = 'merged'
            reports.append(f"#{issue['number']} {kind}, checkpoint #{saved['pr']}@{saved['sha'][:8]}")
        else:
            native = get_orchestra(issue['number'])
            kind, detail = readiness(issue, native, get_pr)
            reports.append(detail)
            if kind in ('active', 'stop'):
                return 'wait', None, reports
            pr_num = native['final']['prs']['idiomas']
            sha = get_pr(pr_num)['headRefOid']
            if not re.fullmatch('[0-9a-f]{40}', sha):
                raise ValueError('SHA final inválido')
            saved = {'pr': pr_num, 'sha': sha, 'issue': issue['number'], 'merged': kind == 'merged'}
            if key != 'seed' and kind == 'ready' and read_head:
                # Leitura de dados no SHA efetivamente revisado. Nunca executa o conteúdo da branch.
                candidate = read_head(sha).get('rpgContinuity', {})
                notes = candidate.get('waiting', [])
                saved['waiting'] = [n for n in notes if isinstance(n, str) and 0 < len(n) <= 500][:10]
                additions = [r for r in candidate.get('rounds', []) if r.get('proposedBy') == key and r['id'] not in seen]
                if len(additions) > 1:
                    raise ValueError(f'PR #{pr_num} propõe mais de uma nova rodada')
                if additions:
                    row = additions[0]
                    validate_row(row, seen)
                    proposals[key] = {'sha': sha, 'row': row}
                    rows.append(row)
                    seen.add(row['id'])
                    queue.append(row['id'])
                    reports.append(f"Próxima lacuna {row['id']}: registro revisado em #{pr_num}@{sha[:8]}")
            checkpoints[key] = saved
        if kind == 'merged':
            merged.add(key)
        pending[key] = None
    if set(known) - seen:
        raise ValueError('Rodada registrada ausente da main e dos candidatos revisados. Conferir sua origem.')

    for row in rows:
        key = row['id']
        if key in pending and pending[key] is None:
            continue
        if not set(row['afterMerged']) <= merged:
            reports.append(f'{key} aguarda integração de {row["afterMerged"]}')
            continue
        candidates = [i for i in issues if i['number'] != pending.get(key) and not MARK.search(i.get('body') or '')]
        conflict = overlap(row, candidates)
        if conflict:
            reports.append(f'{key}: conferir sobreposição com #{conflict}')
            continue
        return ('arm' if key in pending else 'create'), (row, pending.get(key)), reports
    reasons = plan['waiting'] + [note for cp in checkpoints.values() for note in cp.get('waiting', [])]
    return 'idle', None, reports + list(dict.fromkeys(reasons))


def atom(path, obj):
    temp = path.with_suffix('.tmp')
    with temp.open('w') as stream:
        json.dump(obj, stream, ensure_ascii=False, indent=2)
        stream.flush()
        os.fsync(stream.fileno())
    temp.replace(path)


def brief(row):
    return f"""<!-- idiomas-rpg:{row['id']} -->
{', '.join(row['requirements'])} · {row['acceptance']}

Execute uma entrega jogável com implementação e revisão independente por outra IA no mesmo workspace. No DAG do Mission, a revisão final depende DIRETAMENTE de todas as partes de implementação e protótipo. Reserve ao revisor um fornecedor diferente dos implementadores efetivos. Antes de alterar código, confira a main, os PRs abertos, o mapa de execução e as pesquisas de #168. Se outra frente já cobriu parte do aceite, aproveite-a e ataque a lacuna restante. Não refaça a pesquisa. Verifique pelo ponto de entrada do jogador, com interação, consequência persistente, retomada e evidência de navegador. Inclua o vínculo às evidências e aos requisitos no mapa existente. Antes do PR final, reconcilie os requisitos RPG-01 a RPG-31 com código utilizável, PRs e pendências de validação. Se esta for a última rodada cadastrada e restar uma lacuna de gameplay da direção já aprovada demonstrável na main, acrescente uma próxima entrega pequena a rpgContinuity.rounds em docs/program-state.json no mesmo PR, com ID estável, proposedBy igual a {row['id']}, evidência da lacuna, aceite jogável, termos de sobreposição e dependências reais. Se todos os próximos passos exigirem evidência humana, uma decisão criativa nova ou uma entrega em outra frente, atualize rpgContinuity.waiting com a condição de retomada e o vínculo. Não cadastre trabalho novo só para manter a fila em movimento. Preserve o checkpoint de publicação do PR final. C3 com pessoas permanece registrado separadamente."""


def load_program(tracking, preview):
    if preview:
        return json.loads(preview.read_text())['rpgContinuity']
    main = api(f'{REPO}/contents/{PLAN}?ref=main', raw=True)
    if 'rpgContinuity' in main:
        tracking['main_seen'] = True
        return main['rpgContinuity']
    # Instalação transitória pelo operador: somente dados revisados de um commit imutável.
    # Após a primeira leitura da main, retirada do programa é uma pausa explícita.
    pin = STATE / 'bootstrap.sha'
    if tracking.get('main_seen') or not pin.is_file():
        raise RuntimeError(f'{PLAN} na main ainda não tem continuidade ativa')
    sha = pin.read_text().strip()
    if not re.fullmatch('[a-f0-9]{40}', sha):
        raise ValueError('O bootstrap operacional exige um SHA completo revisado')
    print(f'Registro inicial revisado em {sha}')
    return api(f'{REPO}/contents/{PLAN}?ref={sha}', raw=True)['rpgContinuity']


def run(apply, preview=None):
    if api('user')['login'] != OWNER:
        raise RuntimeError('A identidade GitHub não é a autora autorizada pelo Mission')
    state = STATE / 'programa.json'
    tracking = json.loads(state.read_text()) if state.exists() else {'issues': {}, 'checkpoints': {}, 'proposals': {}}
    before = json.dumps(tracking, sort_keys=True)
    plan = load_program(tracking, preview)
    if apply and not json.loads(before).get('main_seen') and tracking.get('main_seen'):
        atom(state, tracking)
    issues = list_issues()

    def orchestra(n):
        path = ORCHESTRAS / f'idiomas-{int(n)}.json'
        if not path.exists():
            return None
        native = json.loads(path.read_text())
        if native.get('final'):
            pushes = json.loads((ORCHESTRAS.parent / 'pushes.json').read_text())
            native['integrated_sha'] = pushes.get('idiomas', {}).get(f'mission/{n}')
        return native

    action, choice, reports = select(plan, issues, tracking, orchestra, pull,
                                     lambda sha: api(f'{REPO}/contents/{PLAN}?ref={sha}', raw=True))
    for reason in reports:
        print(reason)
    print(f'{action}: {choice[0]["id"] if choice else "nenhuma nova missão"}')
    if apply and json.dumps(tracking, sort_keys=True) != before:
        atom(state, tracking)
    if not apply or choice is None:
        return
    row, number = choice
    if number is None:
        # O título neutro não aciona o Mission. Se a resposta do POST se perder,
        # o próximo tick recupera o marcador antes de armar qualquer issue.
        issue = api(f'{REPO}/issues', {'title': 'RPG · ' + row['title'], 'body': brief(row), 'labels': ['sem-merge']})
        number = issue['number']
    tracking['issues'][row['id']] = number
    atom(state, tracking)
    api(f'{REPO}/issues/{int(number)}/labels', {'labels': ['sem-merge', 'agente']})
    print(f"Missão de {row['id']} sinalizada: https://github.com/caiooliveirac/idiomas/issues/{number}")


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true')
    parser.add_argument('--plan', type=Path, help='somente simulação: arquivo program-state.json local')
    args = parser.parse_args()
    if args.apply and args.plan:
        parser.error('--apply sempre usa o programa revisado da main')
    try:
        if args.apply:
            STATE.mkdir(mode=0o700, parents=True, exist_ok=True)
            with (STATE / 'lock').open('a') as lock:
                fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
                run(True)
        else:
            run(False, args.plan)
    except (OSError, RuntimeError, ValueError, KeyError, IndexError, subprocess.SubprocessError) as error:
        sys.exit(f'Continuidade em espera: {error}')
