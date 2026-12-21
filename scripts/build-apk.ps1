param(
    [Parameter(Mandatory)][string] $VersionTag,
    [Parameter(Mandatory)][string] $Repository,
    [string] $SdkRoot,
    [string] $BuildTools,
    [string] $PlatformJar,
    [string] $JavaBin,
    [string] $SigningFile,
    [switch] $UnsignedOnly
)

$ErrorActionPreference = 'Stop'
if ($VersionTag -cnotmatch '^v(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$') {
    throw 'Используйте номер релиза в формате v1.2.0.'
}
$version = $VersionTag.Substring(1)
$versionCode = 1000000 * [int]$Matches[1] + 1000 * [int]$Matches[2] + [int]$Matches[3]
if ($versionCode -le 1001000) { throw 'Первая версия GitHub должна быть новее 1.1.0.' }
if ($Repository -cnotmatch '^[A-Za-z0-9-]+/[A-Za-z0-9_.-]+$') {
    throw 'Укажите репозиторий в формате owner/Chronograph.'
}
if (!$UnsignedOnly -and !$env:CHRONOGRAPH_APK_SIGNING) { throw 'Отсутствует секрет CHRONOGRAPH_APK_SIGNING.' }

$root = (Resolve-Path "$PSScriptRoot/..").Path
node "$root/content/check-art.cjs"
if ($LASTEXITCODE -ne 0) { throw 'Проверка прав на иллюстрации не пройдена.' }
$android = "$root/android"
$build = New-Item -ItemType Directory -Force "$root/build"
$dist = New-Item -ItemType Directory -Force "$root/dist"
$assets = New-Item -ItemType Directory -Force "$build/assets"
$classes = New-Item -ItemType Directory -Force "$build/classes"
$dex = New-Item -ItemType Directory -Force "$build/dex"
$java = if ($JavaBin) { Join-Path $JavaBin 'java' } else { 'java' }
$javac = if ($JavaBin) { Join-Path $JavaBin 'javac' } else { 'javac' }
$jar = if ($JavaBin) { Join-Path $JavaBin 'jar' } else { 'jar' }
if (!$BuildTools) { $BuildTools = "$SdkRoot/build-tools/35.0.0" }
if (!$PlatformJar) { $PlatformJar = "$SdkRoot/platforms/android-35/android.jar" }
$extension = if ($IsWindows) { '.exe' } else { '' }
$aapt2 = "$BuildTools/aapt2$extension"
$zipalign = "$BuildTools/zipalign$extension"
$out = "$dist/chronograph.apk"

function Invoke-BuildTool([string] $Program, [string[]] $ToolArgs) {
    & $Program @ToolArgs
    if ($LASTEXITCODE -ne 0) { throw "$Program exited with code $LASTEXITCODE" }
}

if (!$UnsignedOnly -and !$SigningFile -and !$env:CHRONOGRAPH_SIGNING_P12_B64) {
    throw 'Отсутствует секрет CHRONOGRAPH_SIGNING_P12_B64.'
}
# Keep the original in source control. The WebView uses the compressed sheet.
Copy-Item "$root/web/*" $assets.FullName -Force -Exclude 'epoch-art.png'
node "$root/scripts/pack-calendar.cjs" $assets.FullName
if ($LASTEXITCODE -ne 0) { throw 'Не удалось подготовить календарь.' }
$js = (Get-Content -Raw "$assets/app.js").Replace('__RELEASE_REPOSITORY__',$Repository).Replace('__APP_VERSION__',$version)
$js -replace "(?m)^if \('serviceWorker'[^\r\n]*[\r\n]+","" | Set-Content -Encoding utf8NoBOM "$assets/app.js"
(Get-Content -Raw "$assets/style.css") -replace '(?m)^@import[^\r\n]*[\r\n]+','' | Set-Content -Encoding utf8NoBOM "$assets/style.css"
(Get-Content -Raw "$android/src/ru/chronograph/quiz/MainActivity.java").Replace('__RELEASE_REPOSITORY__',$Repository) |
    Set-Content -Encoding utf8NoBOM "$build/MainActivity.java"
(Get-Content -Raw "$android/AndroidManifest.xml").Replace('android:versionCode="2" android:versionName="1.1"', ('android:versionCode="{0}" android:versionName="{1}"' -f $versionCode,$version)) |
    Set-Content -Encoding utf8NoBOM "$build/AndroidManifest.xml"
Invoke-BuildTool $aapt2 @('compile','--dir',"$android/res",'-o',"$build/resources.zip")
Invoke-BuildTool $aapt2 @('link','-o',"$build/unsigned.apk",'-I',$PlatformJar,'--manifest',"$build/AndroidManifest.xml",'-A',$assets.FullName,"$build/resources.zip")
$androidSources = Get-ChildItem "$android/src/ru/chronograph/quiz/*.java" | Where-Object Name -ne 'MainActivity.java'
Invoke-BuildTool $javac (@('-encoding','UTF-8','--release','8','-classpath',$PlatformJar,'-d',$classes.FullName,"$build/MainActivity.java") + $androidSources.FullName)
$tests = New-Item -ItemType Directory -Force "$build/tests"
$sep = [IO.Path]::PathSeparator
Invoke-BuildTool $javac @('-encoding','UTF-8','--release','8','-classpath',($classes.FullName + $sep + $PlatformJar),'-d',$tests.FullName,"$root/scripts/ContentRequestCheck.java","$root/scripts/ReleaseDownloadCheck.java")
Invoke-BuildTool $java @('-cp',($classes.FullName + $sep + $tests.FullName),'ru.chronograph.quiz.ReleaseDownloadCheck')
Invoke-BuildTool $java @('-cp',($classes.FullName + $sep + $tests.FullName),'ru.chronograph.quiz.ContentRequestCheck',$Repository,"$assets/app.js")
Invoke-BuildTool $jar @('--create','--file',"$build/classes.jar",'-C',$classes.FullName,'.')
Invoke-BuildTool $java @('-cp',"$BuildTools/lib/d8.jar",'com.android.tools.r8.D8','--min-api','23','--lib',$PlatformJar,'--output',$dex.FullName,"$build/classes.jar")
Invoke-BuildTool $jar @('--update','--file',"$build/unsigned.apk",'-C',$dex.FullName,'classes.dex')
Invoke-BuildTool $zipalign @('-f','-P','16','4',"$build/unsigned.apk","$build/aligned.apk")

if ($UnsignedOnly) {
    Invoke-BuildTool $zipalign @('-c','-P','16','4',"$build/aligned.apk")
    return
}

$temporaryKey = !$SigningFile
if ($temporaryKey) { $SigningFile = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString() + '.p12') }
try {
    if ($temporaryKey) { [IO.File]::WriteAllBytes($SigningFile, [Convert]::FromBase64String($env:CHRONOGRAPH_SIGNING_P12_B64)) }
    Invoke-BuildTool $java @('-jar',"$BuildTools/lib/apksigner.jar",'sign','--ks',$SigningFile,'--ks-key-alias','chronograph','--ks-pass','env:CHRONOGRAPH_APK_SIGNING','--v4-signing-enabled','false','--out',$out,"$build/aligned.apk")
} finally {
    if ($temporaryKey -and (Test-Path -LiteralPath $SigningFile)) { Remove-Item -LiteralPath $SigningFile }
}
Invoke-BuildTool $zipalign @('-c','-P','16','4',$out)
$cert = Invoke-BuildTool $java @('-jar',"$BuildTools/lib/apksigner.jar",'verify','--print-certs',$out)
if ($cert -notcontains 'Signer #1 certificate SHA-256 digest: 9cde4f68e3bd3e14a17fbbeb0aabd5671099f9d25cda392049f8450006b26d84') {
    throw 'Ключ подписи отличается от предыдущих версий Хронографа.'
}
$badging = Invoke-BuildTool $aapt2 @('dump','badging',$out)
if ($badging[0] -notlike "package: name='ru.chronograph.quiz' versionCode='$versionCode' versionName='$version'*") {
    throw 'Пакет или номер версии APK отличаются от ожидаемых.'
}
Write-Host "APK $((Get-Item $out).Length) bytes"
Get-FileHash -Algorithm SHA256 $out
