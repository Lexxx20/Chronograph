#!/usr/bin/env python3
"""Check an owner's already reviewed APK. Only --stage creates a GitHub draft."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import subprocess
import tempfile

REPO = 'Lexxx20/Chronograph'
OWNER = 'Lexxx20'
WORKFLOW = '.github/workflows/private-check.yml'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def gh(*args):
    return subprocess.run(['gh', *args], check=True, stdout=subprocess.PIPE,
                          timeout=300).stdout


def api(endpoint):
    return json.loads(gh('api', '--hostname', 'github.com', '--method', 'GET',
                         'repos/' + REPO + endpoint))


def releases(tag):
    page = 1
    matches = []
    while True:
        rows = api(f'/releases?per_page=100&page={page}')
        require(isinstance(rows, list), 'Не удалось прочитать список выпусков')
        matches.extend(row for row in rows if row['tag_name'] == tag)
        if len(rows) < 100:
            return matches
        page += 1


def prepare(args, folder):
    require(re.fullmatch(r'v(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)\.(?:0|[1-9][0-9]*)', args.tag),
            'Ожидается тег vX.Y.Z')
    require(args.run > 0 and re.fullmatch('[a-f0-9]{64}', args.sha256), 'Проверьте run и SHA-256')
    # Only this private snapshot will be passed to gh, even if the input is replaced.
    apk = folder / 'chronograph.apk'
    data = args.apk.read_bytes()
    require(data and hashlib.sha256(data).hexdigest() == args.sha256, 'SHA-256 локального APK не совпадает')
    apk.write_bytes(data)
    repo = api('')
    require(repo['full_name'] == REPO and repo['permissions']['push'] is True,
            'Нужны права записи для проверки существующих черновиков')
    endpoint = f'/actions/runs/{args.run}'
    run = api(endpoint)
    sha = run['head_sha']
    require(run['id'] == args.run and run['repository']['full_name'] == REPO
            and run['head_repository']['full_name'] == REPO and run['head_branch'] == 'main'
            and re.fullmatch('[a-f0-9]{40}', sha) and run['path'] == WORKFLOW
            and run['actor']['login'] == OWNER and run['triggering_actor']['login'] == OWNER
            and run['event'] == 'workflow_dispatch' and run['run_attempt'] == 1
            and run['status'] == 'completed' and run['conclusion'] == 'success',
            'Не подтверждены источник, владелец или успешная первая сборка')
    artifacts = api(endpoint + '/artifacts?per_page=100')
    name = f'approved-{args.tag}-{args.sha256}'
    receipts = [a for a in artifacts['artifacts'] if a['name'].startswith('approved-')]
    require(artifacts['total_count'] == len(artifacts['artifacts']) and len(receipts) == 1,
            'Ожидалась одна квитанция закрытой сборки')
    artifact = receipts[0]
    # The receipt ZIP digest is not the signed APK digest.
    # The run-scoped endpoint may omit the nested workflow_run object.
    origin = artifact.get('workflow_run')
    require(artifact['name'] == name and artifact['expired'] is False
            and (origin is None or (origin['id'] == args.run and origin['head_sha'] == sha)),
            'Отсутствует актуальный артефакт с подтверждённым тегом и SHA-256')
    note = folder / 'notes.md'
    path = f'release-notes/{args.tag}.md'
    entries = api('/contents/release-notes?ref=' + sha)
    if any(entry['path'] == path for entry in entries):
        item = api('/contents/' + path + '?ref=' + sha)
        require(item['type'] == 'file' and item['encoding'] == 'base64', 'Не удалось проверить описание')
        notes = base64.b64decode(''.join(item['content'].split()), validate=True).decode('utf-8')
        require(notes.strip(), 'Пустое описание выпуска')
    else:
        notes = 'Хронограф ' + args.tag[1:] + '\n'
    note.write_text(notes, encoding='utf-8')
    require(not releases(args.tag), 'Уже есть выпуск или черновик с таким тегом')
    refs = api('/git/matching-refs/tags/' + args.tag)
    require(isinstance(refs, list) and all(ref['ref'] != 'refs/tags/' + args.tag for ref in refs),
            'Тег уже существует')
    require(api('/git/ref/heads/main')['object']['sha'] == sha, 'Ветка main изменилась')
    print(args.tag, sha, args.sha256, flush=True)
    if not args.stage:
        print('Проверка завершена. На GitHub ничего не изменено.')
        return
    gh('release', 'create', args.tag, '--repo', 'github.com/' + REPO, '--draft',
       '--target', sha, '--title', 'Хронограф ' + args.tag[1:], '--notes-file', str(note), str(apk))
    drafts = releases(args.tag)
    require(len(drafts) == 1 and drafts[0]['draft'] is True and drafts[0]['target_commitish'] == sha,
            'Не подтверждён единственный черновик для согласованного коммита')
    assets = drafts[0]['assets']
    require(len(assets) == 1 and assets[0]['name'] == apk.name and assets[0]['state'] == 'uploaded'
            and assets[0]['size'] == len(data) and assets[0]['digest'] == 'sha256:' + args.sha256,
            'Размер, имя или SHA-256 файла в черновике не подтверждены')
    print('Проверен черновик', drafts[0]['id'], drafts[0]['html_url'])


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument('--run', type=int, required=True)
    parser.add_argument('--tag', required=True)
    parser.add_argument('--sha256', type=str.lower, required=True)
    parser.add_argument('--apk', type=Path, required=True)
    parser.add_argument('--stage', action='store_true', help='Создать только черновик с проверенным APK')
    args = parser.parse_args()
    try:
        with tempfile.TemporaryDirectory() as tmp:
            prepare(args, Path(tmp))
    except (OSError, ValueError, TypeError, KeyError, subprocess.SubprocessError) as error:
        parser.exit(1, f'Проверка не завершена. {error}\n' +
                    ('Перед повтором проверьте черновики GitHub.\n' if args.stage else ''))


if __name__ == '__main__':
    main()
