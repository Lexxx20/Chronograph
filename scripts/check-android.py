"""Local Android smoke build, no credentials or signing.

python3 scripts/check-android.py --java-bin "$JAVA_HOME/bin" \
    --tools "$ANDROID_HOME/build-tools/35.0.0" \
    --platform "$ANDROID_HOME/platforms/android-35/android.jar"
"""
from pathlib import Path
import argparse
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
import xml.etree.ElementTree as ET


def run(*args):
    subprocess.run(args, check=True)


def check_backup_rules(resources):
    legacy = {'root', 'file', 'database', 'sharedpref', 'external'}
    modern = legacy | {'device_root', 'device_file', 'device_database', 'device_sharedpref'}

    def exclusions(node, domains):
        if (len(node) != len(domains) or {e.get('domain') for e in node} != domains or
                any(e.tag != 'exclude' or e.get('path') != '.' for e in node)):
            raise ValueError(f'Incomplete backup exclusions for {node.tag}')

    full = ET.parse(resources / 'xml/backup_rules.xml').getroot()
    if full.tag != 'full-backup-content':
        raise ValueError('Missing legacy backup rules')
    exclusions(full, legacy)
    rules = ET.parse(resources / 'xml/data_extraction_rules.xml').getroot()
    if (rules.tag != 'data-extraction-rules' or
            sorted(section.tag for section in rules) != ['cloud-backup', 'device-transfer']):
        raise ValueError('Expected cloud backup and device transfer rules')
    for section in rules:
        exclusions(section, modern)


def check_manifest(manifest, resources):
    document = ET.parse(manifest)
    a = '{http://schemas.android.com/apk/res/android}'
    app = document.find('application')
    if app is None or app.get(a+'usesCleartextTraffic') != 'false':
        raise ValueError('Cleartext HTTP must stay disabled')
    if app.get(a+'debuggable', 'false') != 'false':
        raise ValueError('Debug build flag in release manifest')
    if (app.get(a+'allowBackup') != 'false' or app.get(a+'fullBackupContent') != '@xml/backup_rules'
            or app.get(a+'dataExtractionRules') != '@xml/data_extraction_rules' or a+'backupAgent' in app.attrib):
        raise ValueError('Automatic backup and migration must remain disabled')
    check_backup_rules(resources)
    permissions = [p.get(a+'name') for p in document.getroot() if p.tag.startswith('uses-permission')]
    if permissions != ['android.permission.INTERNET', 'android.permission.REQUEST_INSTALL_PACKAGES']:
        raise ValueError(f'Unexpected permission list: {permissions}')
    if [p.get(a+'name') for p in app.findall('provider')] != ['.ResultImageProvider', '.VerifiedApkProvider']:
        raise ValueError('Unexpected provider')
    provider = app.find("provider[@" + a + "name='.VerifiedApkProvider']")
    if (provider.get(a+'authorities') != 'ru.chronograph.quiz.update'
            or provider.get(a+'grantUriPermissions') != 'true'):
        raise ValueError('Missing private update URI grant')
    for component in app:
        if component.tag not in {'provider', 'receiver', 'activity', 'activity-alias', 'service'}:
            continue
        name = component.get(a+'name')
        launcher = component.tag == 'activity' and name == '.MainActivity'
        if component.get(a+'exported') != ('true' if launcher else 'false'):
            raise ValueError(f'Unexpected component exposure: {name}')
    print('Manifest, backup and migration exclusions, cleartext, debug and component flags OK')


def check(work, tools, platform, java_bin):
    root = Path(__file__).resolve().parents[1]
    android = root / 'android'
    package = android / 'src/ru/chronograph/quiz'
    exe = '.exe' if os.name == 'nt' else ''
    java, javac, jar = (java_bin / (name + exe) for name in ['java', 'javac', 'jar'])
    aapt, align = (tools / (name + exe) for name in ['aapt2', 'zipalign'])
    classes, tests, dex = (work / name for name in ['classes', 'tests', 'dex'])
    for folder in (classes, tests, dex):
        folder.mkdir()
    assets = work / 'assets'
    shutil.copytree(root / 'web', assets)
    run('node', root / 'scripts/pack-calendar.cjs', assets)
    main = work / 'MainActivity.java'
    manifest = work / 'AndroidManifest.xml'
    shutil.copyfile(package / main.name, main)
    shutil.copyfile(android / manifest.name, manifest)

    # Mirror the transformations in build-apk.ps1 in an isolated directory.
    for path in [main, manifest, assets/'app.js', assets/'style.css']:
        text = path.read_text(encoding='utf-8')
        text = text.replace('__RELEASE_REPOSITORY__', 'example/Chronograph')
        text = text.replace('__APP_VERSION__', '1.2.0')
        text = text.replace('android:versionCode="2" android:versionName="1.1"',
                            'android:versionCode="1002000" android:versionName="1.2.0"')
        text = re.sub(r"(?m)^(?:if \('serviceWorker'|@import)[^\r\n]*[\r\n]+", "", text)
        path.write_text(text, encoding='utf-8')

    check_manifest(manifest, android / 'res')
    sources = [main] + sorted(p for p in package.glob('*.java') if p.name != main.name)
    build = [javac, '-encoding', 'UTF-8', '--release', '8']
    run(*build, '-classpath', platform, '-d', classes, *sources)
    run(*build, '-classpath', os.pathsep.join(map(str, [classes, platform])), '-d', tests,
        root/'scripts/ProfileDocumentCheck.java', root/'scripts/ContentRequestCheck.java',
        root/'scripts/ReleaseDownloadCheck.java')
    run(java, '-cp', os.pathsep.join(map(str, [classes, tests])),
        'ru.chronograph.quiz.ReleaseDownloadCheck')
    run(java, '-cp', os.pathsep.join(map(str, [classes, tests])),
        'ru.chronograph.quiz.ContentRequestCheck', 'example/Chronograph', assets/'app.js')
    run(java, '-ea', '-cp', os.pathsep.join(map(str, [classes, tests])),
        'ru.chronograph.quiz.ProfileDocumentCheck')

    archive, resources = work/'classes.jar', work/'resources.zip'
    unsigned, aligned = work/'unsigned.apk', work/'aligned.apk'
    run(aapt, 'compile', '--dir', android/'res', '-o', resources)
    run(aapt, 'link', '-o', unsigned, '-I', platform, '--manifest', manifest, '-A', assets, resources)
    run(jar, '--create', '--file', archive, '-C', classes, '.')
    run(java, '-cp', tools/'lib/d8.jar', 'com.android.tools.r8.D8', '--min-api', '23',
        '--lib', platform, '--output', dex, archive)
    run(jar, '--update', '--file', unsigned, '-C', dex, 'classes.dex')
    run(align, '-f', '-P', '16', '4', unsigned, aligned)
    run(align, '-c', '-P', '16', '4', aligned)
    with zipfile.ZipFile(aligned) as apk:
        if apk.testzip() is not None:
            raise ValueError('APK checksum error')
        bytecode = apk.read('classes.dex')
        for symbol in [b'chronograph-v1', b'ProfileDocument;', b'ProfileTransfer;',
                       b'exportProfile', b'importProfile', b'profile:',
                       b'AppUpdate;', b'VerifiedApkProvider;', b'ReleaseDownload;',
                       b'android.intent.action.INSTALL_PACKAGE', b'application/vnd.android.package-archive']:
            if symbol not in bytecode:
                raise ValueError('Missing DEX symbol: ' + symbol.decode())
        for symbol in [b'addJavascriptInterface', b'UpdateInstaller', b'installRelease',
                       b'ContentRequestCheck', b'ReleaseDownloadCheck', b'DexClassLoader']:
            if symbol in bytecode:
                raise ValueError('Unexpected DEX symbol: ' + symbol.decode())
        if b'ProfileDocumentCheck' in bytecode or b'__RELEASE_REPOSITORY__' in bytecode:
            raise ValueError('Unexpected test code or placeholder in APK')
        for src in assets.rglob('*'):
            if src.is_file() and src.read_bytes() != apk.read(src.relative_to(work).as_posix()):
                raise ValueError('Asset mismatch: ' + src.name)
    print('Unsigned APK, DEX profile bridge, assets and alignment OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest-only', action='store_true', help='Check Android policy without the SDK')
    for name in ('--tools', '--platform', '--java-bin'):
        parser.add_argument(name, type=Path)
    args = parser.parse_args()
    if args.manifest_only:
        android = Path(__file__).resolve().parents[1] / 'android'
        check_manifest(android / 'AndroidManifest.xml', android / 'res')
        raise SystemExit(0)
    if not (args.tools and args.platform and args.java_bin):
        parser.error('Full build requires --tools, --platform and --java-bin')
    with tempfile.TemporaryDirectory(prefix='chronograph-') as tmp:
        check(Path(tmp), args.tools.resolve(), args.platform.resolve(), args.java_bin.resolve())
