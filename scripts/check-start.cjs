'use strict';
// Local checks only. Run generators on a copy, including when started from a ZIP.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');

const args = process.argv.slice(2);
if (args.length > 1 || (args.length && args[0] !== '--full')) {
  console.error('Usage: node scripts/check-start.cjs [--full]');
  process.exit(2);
}
if (Number(process.versions.node.split('.')[0]) < 22) {
  console.error('Нужен Node.js 22 или новее.');
  process.exit(2);
}

const root = path.resolve(__dirname, '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'chronograph-start-'));
function run(...command) {
  console.log('> node', ...command);
  const result = spawnSync(process.execPath, command, {cwd: tmp, stdio: 'inherit'});
  if (result.error) throw result.error;
  if (result.status !== 0) throw Error(command.join(' ') + ' — ' + (result.signal || result.status));
}

try {
  for (const dir of ['content', 'web', 'scripts', 'feedback-worker']) {
    fs.cpSync(path.join(root, dir), path.join(tmp, dir), {recursive: true});
  }
  for (const [generator, output] of [
    ['build-epoch-bank', 'epoch-bank.js'],
    ['build-weekly', 'weekly-data.js'],
    ['build-thematic-editions', 'thematic-editions.js']
  ]) {
    const script = 'content/' + generator + '.cjs';
    run(script);
    const read = base => fs.readFileSync(path.join(base, 'web', output), 'utf8').replace(/\r\n/g, '\n');
    if (read(root) !== read(tmp)) {
      throw Error('web/' + output + ' расходится с исходниками. Выполните node ' + script + ' и проверьте изменения.');
    }
  }
  run('scripts/ui-config.cjs', 'verify', 'content/ui.json');
  run('scripts/ui-config.cjs', 'verify', 'content/ui-v2.json');
  run('content/check-h2-draft.cjs');
  run('content/check-art.cjs');
  run('content/check-classic-play.cjs', '--daily');
  run('content/check-weekly.cjs');
  run('content/check-feed.cjs');
  if (args.includes('--full')) {
    for (const test of ['levels', 'achievements', 'editorial-review', 'random-play', 'feed-build']) {
      run('content/check-' + test + '.cjs');
    }
    run('content/check-classic-play.cjs', '--all');
    run('content/audit-bank.cjs');
    run('--test', 'feedback-worker/check-feedback.mjs');
  }
  console.log('Проверки Node.js пройдены. Браузер и Android проверяются отдельно.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  fs.rmSync(tmp, {recursive: true, force: true});
}
