"""Sem rede, senha, fila ou gravações reais do Mission."""
import copy
import json
import tempfile
import unittest
from pathlib import Path
from contextlib import redirect_stdout
from io import StringIO
from unittest.mock import patch

import continuar as c

SHA = 'b' * 40


def new_row(key, after=None):
    return {'id': key, 'requirements': ['RPG-04'], 'title': 'Padaria e ' + key,
            'afterMerged': after or [], 'overlap': [['forno', key]], 'acceptance': 'Chegar à feira e fechar a encomenda.'}


def issue(number, key=None):
    return {'number': number, 'body': f'<!-- idiomas-rpg:{key} -->' if key else '', 'title': 'Rodada',
            'state': 'open', 'user': {'login': c.OWNER}, 'labels': [{'name': 'agente'}, {'name': 'sem-merge'}]}


def native(num=287):
    return {'estado': 'relatado', 'final': {'estado': 'aguardando', 'prs': {'idiomas': num + 100}},
            'integrated_sha': SHA, 'tarefas': [
                {'id': 'fazer', 'tipo': 'implementacao', 'estado': 'ok', 'ia_final': 'codex'},
                {'id': 'jogar', 'tipo': 'revisao', 'estado': 'ok', 'ia_final': 'gemini', 'depende_de': ['fazer']}]}


def pull(num=387):
    return {'state': 'OPEN', 'isDraft': False, 'baseRefName': 'main', 'headRefName': f'mission/{num-100}',
            'headRefOid': SHA, 'mergeable': 'MERGEABLE', 'reviewDecision': '',
            'reviewThreads': {'nodes': [], 'pageInfo': {'hasNextPage': False}},
            'commits': {'nodes': [{'commit': {'statusCheckRollup': {'state': 'SUCCESS', 'contexts': {'nodes':
                [{'name': 'check', 'status': 'COMPLETED', 'conclusion': 'SUCCESS'}]}}}}]}}


class Programa(unittest.TestCase):
    def setUp(self):
        self.plan = {'seed': 287, 'rounds': [new_row('pao')], 'waiting': ['C3 #272']}
        self.issues = [issue(287)]
        self.tracking = {'issues': {}, 'checkpoints': {}, 'proposals': {}}

    def select(self, orchestra=native, pr=pull, head=None):
        return c.select(self.plan, self.issues, self.tracking, orchestra, pr, head)

    def test_running_paused_failed_and_closed_without_technical_proof_wait(self):
        for phase in ['proposta', 'pausada', 'cancelado', 'acompanhando', 'fechado']:
            with self.subTest(phase=phase):
                self.issues[0]['state'] = 'closed'
                state = native()
                state['estado'] = phase
                state['tarefas'][0]['estado'] = 'falhou'
                self.assertEqual('wait', self.select(lambda n: state)[0])
        self.assertEqual('wait', self.select(lambda n: None)[0])

    def test_gate_verifies_actual_authors_and_all_implementations(self):
        state = native()
        state['tarefas'][1]['ia_final'] = 'codex'
        self.assertEqual('wait', self.select(lambda n: state)[0])
        state = native()
        state['tarefas'].append({'id': 'mais', 'tipo': 'implementacao', 'estado': 'ok', 'ia_final': 'claude'})
        self.assertEqual('wait', self.select(lambda n: state)[0])
        state['tarefas'][1]['depende_de'].append('mais')
        self.assertEqual('create', self.select(lambda n: state)[0])

    def test_foreign_sha_branch_checks_threads_and_draft(self):
        for mod in ({'headRefOid': 'a'*40}, {'headRefName':'other'}, {'baseRefName':'else'}, {'isDraft':True},
                    {'mergeable':'CONFLICTING'}, {'reviewDecision':'CHANGES_REQUESTED'},
                    {'reviewThreads':{'pageInfo':{'hasNextPage':False},'nodes':[{'isOutdated':False,'isResolved':False}]}},
                    {'commits':{'nodes':[{'commit':{'statusCheckRollup':{'state':'SUCCESS','contexts':{'nodes':[
                        {'name':'Other', 'status':'COMPLETED', 'conclusion':'SUCCESS'}]}}}}]}}):
            self.assertEqual('wait', self.select(pr=lambda n: {**pull(n), **mod})[0])

    def test_pending_publication_only_blocks_data_dependencies(self):
        self.plan['rounds'] = [new_row('pao',['seed']), new_row('cortejo')]
        self.assertEqual('cortejo', self.select()[1][0]['id'])
        self.assertEqual('pao', self.select(pr=lambda n: {**pull(n), 'state':'MERGED'})[1][0]['id'])

    def test_changed_merge_must_match_native_head_for_after_merged(self):
        self.plan['rounds'] = [new_row('pao',['seed']), new_row('cortejo')]
        self.assertEqual('cortejo', self.select()[1][0]['id'])
        def changed(n): return {**pull(n), 'state':'MERGED', 'headRefOid':'c'*40}
        self.assertEqual('cortejo',self.select(pr=changed)[1][0]['id'])
        self.assertEqual('pao',self.select(pr=changed, orchestra=lambda n:{**native(n),'integrated_sha':'c'*40})[1][0]['id'])
        self.assertEqual(SHA,self.tracking['checkpoints']['seed']['sha'])

    def test_inert_duplicate_and_lost_response_only_arm_one_owner_issue(self):
        a,b = issue(502, 'pao'),issue(503, 'pao')
        a['labels'] = []
        b['labels'] = []
        foreign = {**a, 'number': 501, 'user': {'login': 'github-actions[bot]'}}
        self.issues.extend([b, foreign, a])
        act, (row, num), _ = self.select()
        self.assertEqual((act,num),('arm',502))
        self.tracking['issues'][row['id']] = num
        a['labels'] = [{'name':'agente'}]
        self.assertEqual('wait', self.select(lambda n: None)[0])
        b['labels'] = [{'name':'agente'}]
        self.assertIn('Mais de uma', self.select()[2][-1])

    def test_overlap_and_exhaustion_are_reported_without_creating_work(self):
        self.issues.append({**issue(47), 'title':'Forno de pão', 'pull_request':{'merged_at':'data'}, 'state':'closed'})
        self.assertEqual('idle', self.select()[0])
        self.assertIn('#47', ' '.join(self.select()[2]))
        self.assertIn('C3 #272', self.select()[2])

    def test_reviewed_extension_only_reads_one_new_row_and_survives_branch_changes(self):
        self.issues.append(issue(511, 'pao'))
        new = dict(new_row('cortejo'), proposedBy='pao')
        tampered = {**new_row('pao'), 'afterMerged':['pao'], 'acceptance':'alteração'}
        def head(sha):
            self.assertEqual(SHA, sha)
            return {'rpgContinuity': {'seed':37, 'waiting':[], 'rounds':[tampered, new]}}
        self.assertEqual('cortejo', self.select(head=head)[1][0]['id'])
        self.assertEqual('cortejo', self.select(pr=lambda n: self.fail('checkpoint não depende de PR mutável'))[1][0]['id'])
        self.assertNotEqual('alteração',self.plan['rounds'][0]['acceptance'])
        self.assertEqual('cortejo', self.tracking['proposals']['pao']['row']['id'])

    def test_invalid_extensions_and_undeclared_removed_round(self):
        self.issues.append(issue(511, 'pao'))
        for extras in ([dict(new_row('x'), proposedBy='pao', requirements=['RPG-99'])],
                       [dict(new_row('x'),proposedBy='pao'), dict(new_row('y'),proposedBy='pao')],
                       [dict(new_row('x'),proposedBy='pao', afterMerged=['ausente'])]):
            with self.assertRaises(ValueError):
                self.select(head=lambda sha: {'rpgContinuity': {'rounds':extras}})
        self.tracking['issues']['sumiu'] = 777
        with self.assertRaises(ValueError): self.select()

    def test_bootstrap_only_before_first_canonical_main_and_with_fixed_sha(self):
        with tempfile.TemporaryDirectory() as temp, patch.object(c,'STATE',Path(temp)):
            with patch.object(c,'api',return_value={}):
                with self.assertRaises(RuntimeError): c.load_program(self.tracking,None)
                pin = Path(temp)/'bootstrap.sha'
                pin.write_text('rpg/branch')
                with self.assertRaises(ValueError): c.load_program(self.tracking,None)
            pin.write_text(SHA)
            def read(path, **args):
                return {} if path.endswith('=main') else {'rpgContinuity':self.plan} if path.endswith(SHA) else None
            with patch.object(c,'api',read), redirect_stdout(StringIO()):
                self.assertEqual(self.plan,c.load_program(self.tracking,None))
            with patch.object(c,'api',return_value={'rpgContinuity':self.plan}):
                self.assertEqual(self.plan,c.load_program(self.tracking,None))
            with patch.object(c,'api',read):
                with self.assertRaises(RuntimeError): c.load_program(self.tracking,None)

    def test_activation_retries_without_new_issue(self):
        all_issues = [issue(287)]
        writes = []
        def remote(path, data=None, **_):
            if path == 'user': return {'login': c.OWNER}
            if '/contents/' in path: return {'rpgContinuity':self.plan}
            if '?state=all' in path: return copy.deepcopy(all_issues)
            writes.append((path, data))
            if path.endswith('/issues'):
                saved = {**issue(599, 'pao'), **data, 'labels':[{'name':'sem-merge'}]}
                all_issues.append(saved)
                return saved
            if path.endswith('/599/labels') and len(writes) == 2:
                raise RuntimeError('rede indisponível')
            self.assertEqual(data['labels'],['sem-merge','agente'])
            all_issues[1]['labels'].append({'name':'agente'})
            return {}
        with tempfile.TemporaryDirectory() as temp:
            d = Path(temp)
            orqs = d/'orquestras'; orqs.mkdir()
            (orqs/'idiomas-287.json').write_text(json.dumps(native()))
            (d/'pushes.json').write_text(json.dumps({'idiomas':{'mission/287':SHA}}))
            with redirect_stdout(StringIO()), patch.object(c, 'STATE',d), patch.object(c,'ORCHESTRAS',orqs), patch.object(c,'api',remote), patch.object(c,'pull',pull):
                with self.assertRaises(RuntimeError): c.run(True)
                c.run(True)
                c.run(True)
            self.assertEqual(sum(p.endswith('/issues') for p,_ in writes),1)
            self.assertEqual(len(writes),3)
            self.assertEqual(json.loads((d/'programa.json').read_text())['issues'],{'pao':599})


if __name__ == '__main__':
    unittest.main()
