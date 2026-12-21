"""Run the exact publish step offline. No commands or GitHub writes allowed."""
import hashlib
import json
import os
from pathlib import Path
import textwrap
import unittest
from unittest.mock import patch

root = Path(__file__).resolve().parents[1]
workflow = (root / '.github/workflows/release-android.yml').read_text()
code = compile(textwrap.dedent(workflow.split('        run: |\n')[1]), 'publish', 'exec')
apk = b'fixture'
sha = hashlib.sha256(apk).hexdigest()
commit = 'f' * 40
env = dict(TAG='v1.2.100', RUN_ID='13', DRAFT_ID='123', EXPECTED=sha, GITHUB_SHA=commit)


class Publish(unittest.TestCase):
    def execute(self, fault=None):
        self.writes = []
        self.reads = 0

        def gh(args):
            self.assertEqual(args[:2], ['gh', 'api'])
            key = args[2].removeprefix('repos/Lexxx20/Chronograph/')
            if '-X' in args:
                self.writes.append(args)
                self.assertEqual(args[3:], ['-X','PATCH','-F','draft=false','-f','make_latest=true'])
                self.assertEqual(key, 'releases/123')
            owner = dict(login='Lexxx20')
            if key == 'branches/main':
                result = dict(protected=fault != 'main')
            elif key.startswith('rulesets?'):
                result = [dict(name='Chronograph '+name, target=target, enforcement='active')
                          for name,target in [('protect main','branch'), ('immutable release tags','tag'),
                                             ('release tag creation','tag')]] if fault != 'rules' else []
            elif key in ('git/ref/tags/v1.2.100','git/ref/heads/main'):
                result = dict(object=dict(type='commit',sha='' if fault == key.split('/')[2] else commit))
            elif key == 'actions/runs/13':
                result = dict(path='.github/workflows/private-check.yml', head_branch='main', head_sha=commit,
                              event='workflow_dispatch', actor=owner, triggering_actor=owner,
                              run_attempt=2 if fault == 'rerun' else 1, conclusion='success')
            elif key == 'actions/runs/13/artifacts?per_page=100':
                result = dict(artifacts=[dict(name='approved-v1.2.100-'+sha,expired=fault=='expired')])
            elif key == 'releases/123':
                self.reads += 1
                asset = dict(id=45 if fault == 'race' and self.reads > 1 else 44,
                             name='chronograph.apk', state='uploaded', digest='sha256:'+sha, size=len(apk) + int(fault == 'size'))
                result = dict(tag_name=env['TAG'], target_commitish=commit, html_url='test', prerelease=False,
                              draft=not self.writes and fault!='public', assets=[asset]*(2 if fault=='extra' else 1))
            elif key == 'releases/assets/44':
                return b'X' + apk[1:] if fault=='bytes' else apk
            else:
                self.fail(key)
            return json.dumps(result).encode()

        with patch.dict(os.environ,env), patch('subprocess.check_output',gh):
            exec(code,{})

    def test_exact(self):
        self.execute()
        self.assertEqual(len(self.writes),1)

    def test_large_apk(self):
        data = bytes(24 * 1024 * 1024)
        digest = hashlib.sha256(data).hexdigest()
        with patch.dict(globals(), apk=data, sha=digest, env=dict(env, EXPECTED=digest)):
            self.execute()
            self.assertEqual(len(self.writes), 1)

    def test_private_size_checks(self):
        for name in ('private-check.yml', 'private-86.yml'):
            with self.subTest(workflow=name):
                source = (root / '.github/workflows' / name).read_text()
                checks = source.split('stat -c "APK %s bytes" "$apk"', 1)[1].split('version=${TAG#v}', 1)[0]
                self.assertEqual(checks.strip(), 'test -s "$apk"')

    def test_refuse(self):
        for fault in ('main','rules','tags','heads','rerun','expired','public','extra','bytes','race','size'):
            with self.subTest(fault=fault):
                with self.assertRaises(SystemExit):
                    self.execute(fault)
                self.assertFalse(self.writes)


if __name__ == '__main__':
    unittest.main()
