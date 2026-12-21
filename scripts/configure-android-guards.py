#!/usr/bin/env python3
"""Inspect release protections. Use --apply only as sole administrator making changes.

GitHub has no atomic create-only operation for environments or Actions secrets.
Recheck immediately before each write. Do not run concurrently with other writers.
"""
import argparse
import json
import os
import secrets
import subprocess
import sys

REPO = 'Lexxx20/Chronograph'
KEY = 'CHRONOGRAPH_TRANSFER_KEY'
ENVIRONMENTS = ('android-signing', 'android-release')
POLICY = {'protected_branches': False, 'custom_branch_policies': True}


def ruleset(name, target, ref, types, bypass=None):
    return {'name': 'Chronograph ' + name, 'target': target, 'enforcement': 'active',
            'conditions': {'ref_name': {'include': [ref], 'exclude': []}},
            'rules': [{'type': t} for t in types], 'bypass_actors': bypass or []}


RULES = (
    ruleset('protect main', 'branch', 'refs/heads/main', ['deletion', 'non_fast_forward']),
    ruleset('immutable release tags', 'tag', 'refs/tags/v*', ['deletion', 'update']),
    ruleset('release tag creation', 'tag', 'refs/tags/v*', ['creation'],
            [{'actor_type': 'RepositoryRole', 'actor_id': 5, 'bypass_mode': 'always'}]),
)


def require(ok, message):
    if not ok:
        raise ValueError(message)


def gh(*args, data=b''):
    env = {k: v for k, v in os.environ.items() if k != 'GH_DEBUG'}
    env['GH_PROMPT_DISABLED'] = '1'
    proc = subprocess.run(['gh', *args], input=data, capture_output=True, env=env, timeout=60)
    if proc.returncode:
        # Never echo request bodies or raw diagnostics from the secret command.
        code = next((str(c) for c in (401, 403, 404, 422, 429)
                     if f'HTTP {c}'.encode() in proc.stderr), 'ошибка gh')
        where = args[5] if args[0] == 'api' else KEY
        raise ValueError(f'{where} ({code}). Проверьте авторизацию gh на github.com, права '
                         'администратора, доступ к Administration, Environments и Secrets, '
                         'поддержку правил на вашем тарифе и лимиты API.')
    return proc.stdout


def api(path, method='GET', body=None):
    args = ['api', '--hostname', 'github.com', '--method', method, f'repos/{REPO}{path}']
    if body is not None:
        return json.loads(gh(*args, '--input', '-', data=json.dumps(body).encode()))
    return json.loads(gh(*args))


def pages(path, key=None):
    page = 1
    while True:
        response = api(f'{path}{"&" if "?" in path else "?"}per_page=100&page={page}')
        rows = response[key] if key else response
        require(isinstance(rows, list), 'Неожиданный ответ GitHub')
        yield from rows
        if len(rows) < 100:
            return
        page += 1


def check_rule(expected):
    name = expected['name']
    found = [r for r in pages('/rulesets?includes_parents=false') if r['name'] == name]
    if not found:
        return False
    require(len(found) == 1, f'{name} встречается несколько раз.')
    current = api('/rulesets/' + str(found[0]['id']))
    require('bypass_actors' in current, f'{name} — для проверки исключений нужны права записи правил.')
    require(all(current.get(k) == expected[k] for k in ('name', 'target', 'enforcement', 'conditions'))
            and sorted(r['type'] for r in current['rules']) == sorted(r['type'] for r in expected['rules'])
            and current['bypass_actors'] == expected['bypass_actors'],
            f'{name} уже существует с другими настройками. Автоматическая замена запрещена.')
    return True


def check_environment(name):
    if not any(e['name'].casefold() == name for e in pages('/environments', 'environments')):
        return False
    path = '/environments/' + name
    current = api(path)
    require(current.get('deployment_branch_policy') == POLICY,
            f'{name} уже существует с другой политикой. Проверьте вручную.')
    policies = list(pages(path + '/deployment-branch-policies', 'branch_policies'))
    require([(p.get('type'), p['name']) for p in policies] == [('branch', 'main')],
            f'{name} требует ровно одну разрешённую ветку main. Проверьте настройки вручную.')
    return True


def check_key():
    return any(s['name'].upper() == KEY for s in pages('/actions/secrets', 'secrets'))


def create_environment(name):
    path = '/environments/' + name
    result = api(path, 'PUT', {'deployment_branch_policy': POLICY})
    require(result.get('deployment_branch_policy') == POLICY,
            f'{name} — GitHub не подтвердил ограничение по веткам.')
    api(path + '/deployment-branch-policies', 'POST', {'name': 'main', 'type': 'branch'})


def create_key():
    gh('secret', 'set', KEY, '--repo', 'github.com/' + REPO, data=secrets.token_hex(32).encode())


def main():
    parser = argparse.ArgumentParser(description='Проверить защиту ' + REPO + '. По умолчанию только чтение.')
    parser.add_argument('--apply', action='store_true', help='Добавить отсутствующие настройки. '
                        'Не запускать одновременно с другими изменениями настроек.')
    args = parser.parse_args()
    repo = api('')
    require(repo['full_name'] == REPO and repo['default_branch'] == 'main',
            'Репозиторий или основная ветка не совпадают.')
    require(repo.get('permissions', {}).get('admin'), 'Нужны права администратора репозитория.')
    tasks = [(r['name'], lambda r=r: check_rule(r), lambda r=r: api('/rulesets', 'POST', r))
             for r in RULES]
    tasks += [(n, lambda n=n: check_environment(n), lambda n=n: create_environment(n))
              for n in ENVIRONMENTS]
    tasks.append((KEY, check_key, create_key))
    print(REPO, '— применение' if args.apply else '— только проверка')
    pending = []
    for name, check, create in tasks:
        if check():
            print('Есть', name)
        else:
            pending.append((name, check, create))
            print('Отсутствует', name)
    if not args.apply:
        return
    for name, check, create in pending:
        if not check():
            create()
            require(check(), f'GitHub не подтвердил создание {name}. Проверьте вручную.')
            print('Добавлено', name)
    for name, check, _ in tasks:
        require(check(), f'Повторная проверка не прошла для {name}.')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, KeyError, TypeError, OSError, subprocess.TimeoutExpired) as exc:
        sys.exit(f'Проверка остановлена. {exc} Перед повтором запустите без --apply.')
