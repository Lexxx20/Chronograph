"""Offline-only checks. No process may run gh during these tests."""
from argparse import Namespace
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

spec = importlib.util.spec_from_file_location('stage', Path(__file__).with_name('stage-approved.py'))
stage = importlib.util.module_from_spec(spec)
spec.loader.exec_module(stage)
SHA = 'a' * 40
DATA = b'opaque test bytes'
DIGEST = hashlib.sha256(DATA).hexdigest()


class TestStage(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.folder = self.root / 'private'
        self.folder.mkdir()
        self.args = Namespace(run=7, tag='v1.2.99', sha256=DIGEST, apk=self.root/'reviewed.apk', stage=True)
        self.args.apk.write_bytes(DATA)
        self.repo = dict(full_name=stage.REPO, permissions={'push': True})
        self.run = dict(id=7, repository=self.repo, head_repository=self.repo, head_branch='main',
                        head_sha=SHA, path=stage.WORKFLOW, actor={'login': stage.OWNER},
                        triggering_actor={'login': stage.OWNER}, event='workflow_dispatch',
                        run_attempt=1, status='completed', conclusion='success')
        self.artifact = dict(name='approved-v1.2.99-' + DIGEST, expired=False,
                             workflow_run={'id': 7, 'head_sha': SHA})
        self.asset = dict(name='chronograph.apk', state='uploaded', size=len(DATA), digest='sha256:' + DIGEST)
        self.draft = dict(id=123, tag_name=self.args.tag, draft=True, target_commitish=SHA,
                          assets=[self.asset], html_url='test')
        self.calls = 0
        self.api = {'': self.repo, '/actions/runs/7': self.run,
                    '/actions/runs/7/artifacts?per_page=100': dict(total_count=3, artifacts=[
                        {'name': 'unsigned-encrypted'}, {'name': 'owner-encrypted'}, self.artifact]),
                    '/contents/release-notes?ref='+SHA: [],
                    '/releases?per_page=100&page=1': [],
                    '/git/matching-refs/tags/v1.2.99': [],
                    '/git/ref/heads/main': {'object': {'sha': SHA}}}
        mock = patch.object(stage, 'gh', self.fake_gh)
        mock.start()
        self.addCleanup(mock.stop)

    def fake_gh(self, *args):
        if args[0] == 'api':
            self.assertEqual(args[1:5], ('--hostname', 'github.com', '--method', 'GET'))
            endpoint = args[5].removeprefix('repos/' + stage.REPO)
            return json.dumps(self.api[endpoint]).encode()
        self.assertEqual(args[:6], ('release', 'create', self.args.tag, '--repo',
                                    'github.com/' + stage.REPO, '--draft'))
        self.assertEqual(args[6:8], ('--target', SHA))
        self.args.apk.write_bytes(b'changed')
        self.assertEqual(Path(args[-1]), self.folder/'chronograph.apk')
        self.assertEqual(Path(args[-1]).read_bytes(), DATA)
        self.assertEqual(Path(args[-2]).read_text(), 'Хронограф 1.2.99\n')
        self.calls += 1
        self.api['/releases?per_page=100&page=1'] = [self.draft]

    def check(self):
        stage.prepare(self.args, self.folder)

    def test_read_only(self):
        self.args.stage = False
        self.check()
        self.assertEqual(self.calls, 0)

    def test_private_snapshot(self):
        self.check()
        self.assertEqual(self.calls, 1)

    def test_fail_closed(self):
        for obj, key, bad in [
            (self.run, 'head_branch', 'other'), (self.run, 'path', 'other'),
            (self.run, 'run_attempt', 2), (self.run, 'event', 'push'),
            (self.run, 'actor', {'login':'other'}), (self.run, 'conclusion', 'failure'),
            (self.artifact, 'expired', True), (self.artifact, 'name', 'other'),
            (self.api, '/git/ref/heads/main', {'object':{'sha':'b'*40}}),
            (self.api, '/git/matching-refs/tags/v1.2.99', [{'ref':'refs/tags/v1.2.99'}]),
            (self.api, '/releases?per_page=100&page=1', [self.draft]),
            (vars(self.args), 'sha256', 'f'*64), (vars(self.args), 'tag', '--stage')]:
            with self.subTest(key=key), patch.dict(obj, {key:bad}), self.assertRaises(ValueError):
                self.check()
        self.assertEqual(self.calls, 0)

    def test_reject_wrong_upload(self):
        self.asset['digest'] = 'sha256:' + '0'*64
        with self.assertRaises(ValueError):
            self.check()
        self.assertEqual(self.calls, 1)


if __name__ == '__main__':
    unittest.main()
