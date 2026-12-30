# Local, unsigned APK only. Consume game/ as built. No Gradle or release script.
# pwsh -NoProfile -File valley/android/candidate.ps1 [-OutputDir <empty directory>] [-GameRoot <built game>]
param(
    [string]$OutputDir = (Join-Path $PSScriptRoot '../node_modules/.starfall/voyage-android-candidate'),
    [string]$GameRoot = (Join-Path $PSScriptRoot '../../game')
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Invoke-CandidateTool([string]$Program, [string[]]$Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}

$builtGame = (Resolve-Path -LiteralPath $GameRoot).ProviderPath
if (!(Test-Path -LiteralPath (Join-Path $builtGame 'adventure.html') -PathType Leaf)) { throw 'Build game/ before packaging.' }
$sdk = $env:ANDROID_HOME
if (!$sdk) { $sdk = $env:ANDROID_SDK_ROOT }
if (!$sdk) { throw 'Set ANDROID_HOME to the existing SDK.' }
$tools = Join-Path $sdk 'build-tools/36.0.0'
$jar = Join-Path $sdk 'platforms/android-36/android.jar'
$clang = Join-Path $sdk 'ndk/27.1.12297006/toolchains/llvm/prebuilt/windows-x86_64/bin/clang++.exe'
$jdk = Split-Path (Get-Command javac.exe -CommandType Application | Select-Object -First 1).Source
$python = (Get-Command python.exe -CommandType Application | Select-Object -First 1).Source
$check = Join-Path $PSScriptRoot '../tests/android_candidate.py'
$src = Join-Path $PSScriptRoot 'app/src/main'
foreach ($file in @("$tools/aapt2.exe", "$tools/aapt.exe", "$tools/lib/d8.jar", "$tools/zipalign.exe",
                     $jar, $clang, "$jdk/java.exe", "$jdk/jar.exe", $check)) {
    if (!(Test-Path -LiteralPath $file -PathType Leaf)) { throw "Missing build input: $file" }
}
$output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDir)
if (Test-Path -LiteralPath $output) {
    if (Get-ChildItem -LiteralPath $output -Force) { throw "Choose an empty output directory: $output" }
} else {
    $null = New-Item -ItemType Directory -Path $output
}
$work = Join-Path $output ('work-' + [guid]::NewGuid().ToString('N'))
foreach ($dir in @($work, "$work/classes", "$work/dex")) { $null = New-Item -ItemType Directory -Path $dir }
$manifest = [xml](Get-Content -LiteralPath "$src/AndroidManifest.xml" -Raw -Encoding utf8)
$manifest.manifest.SetAttribute('package', 'game.milkwa.echovalley')
$manifest.Save("$work/AndroidManifest.xml")
Invoke-CandidateTool "$tools/aapt2.exe" @('compile', '--no-crunch', '--dir', "$src/res", '-o', "$work/res.zip")
Invoke-CandidateTool "$tools/aapt2.exe" @('link', '-o', "$work/base.apk", '-I', $jar, '--manifest',
    "$work/AndroidManifest.xml", '--min-sdk-version', '26', '--target-sdk-version', '35',
    '--version-code', '18', '--version-name', '4.1.0', "$work/res.zip")

# The player activity has no dependency on the development display probes.
Invoke-CandidateTool "$jdk/javac.exe" @('--release', '8', '-encoding', 'UTF-8', '-classpath', $jar,
    '-d', "$work/classes", "$src/java/game/milkwa/echovalley/ValleyActivity.java")
Invoke-CandidateTool "$jdk/jar.exe" @('cf', "$work/classes.jar", '-C', "$work/classes", '.')
Invoke-CandidateTool "$jdk/java.exe" @('-cp', "$tools/lib/d8.jar", 'com.android.tools.r8.D8',
    '--release', '--min-api', '26', '--lib', $jar, '--output', "$work/dex", "$work/classes.jar")
$targets = [ordered]@{
    'arm64-v8a' = 'aarch64-linux-android'
    'armeabi-v7a' = 'armv7a-linux-androideabi'
    'x86_64' = 'x86_64-linux-android'
    'x86' = 'i686-linux-android'
}
foreach ($abi in $targets.Keys) {
    $null = New-Item -ItemType Directory -Path "$work/lib/$abi"
    Invoke-CandidateTool $clang @("--target=$($targets[$abi])26", '-std=c++17', '-O2', '-fPIC',
        '-shared', '-static-libstdc++', '-Wl,-s,-z,max-page-size=16384,-soname,libecho_gles.so',
        "$src/cpp/echo_gles.cpp", '-o', "$work/lib/$abi/libecho_gles.so", '-landroid', '-lEGL', '-lGLESv2', '-ldl')
}
Invoke-CandidateTool $python @('-B', $check, 'pack', $work, '--game-root', $builtGame)
$name = 'EchoValley-4.1.0-unsigned.apk'
Invoke-CandidateTool "$tools/zipalign.exe" @('-P', '16', '4', "$work/bundle.apk", "$work/$name")
Invoke-CandidateTool $python @('-B', $check, 'verify', "$work/$name", '--game-root', $builtGame, '--report', "$work/inspection.json")
Move-Item -LiteralPath "$work/$name", "$work/inspection.json" -Destination $output
# Only the unique staging directory created by this invocation can be removed.
if ((Split-Path $work -Parent) -eq $output -and (Split-Path $work -Leaf) -match '^work-[0-9a-f]{32}$') {
    Remove-Item -LiteralPath $work -Recurse -Force
}
Write-Output (Join-Path $output $name)
