param(
    [string]$Sdk = $env:ANDROID_HOME,
    [switch]$Stop
)

$ErrorActionPreference = 'Stop'
$serial = 'emulator-5574'
$name = 'EchoValleyQA'
if (!$Sdk) { throw '请设置 ANDROID_HOME 或传入 -Sdk。' }
$adb = Join-Path $Sdk 'platform-tools/adb.exe'
$emulator = Join-Path $Sdk 'emulator/emulator.exe'
$scratch = Join-Path $PSScriptRoot '../node_modules/.local-android'
$scratch = [System.IO.Path]::GetFullPath($scratch)
if (!(Test-Path -LiteralPath $adb)) { throw "找不到 adb，检查 Android SDK 路径 $Sdk" }

$transport = (& $adb devices) -match '^emulator-5574\s'
if ($transport) {
    $identity = & $adb -s $serial emu avd name
    if ($LASTEXITCODE -ne 0 -or $identity[0] -ne $name) {
        throw "$serial 尚未就绪或不属于《回响谷》测试。"
    }
    if ($Stop) { & $adb -s $serial emu kill }
    else { Write-Output "$name 已在 $serial 运行。" }
    exit $LASTEXITCODE
}
if ($Stop) { return }

$image = Join-Path $Sdk 'system-images/android-36/google_apis/x86_64'
if (!(Test-Path -LiteralPath (Join-Path $image 'system.img')) -or !(Test-Path -LiteralPath $emulator)) {
    throw '需要已有的 Android 36 Google APIs x86_64 系统镜像和 Android Emulator。'
}
$variables = @{
    ANDROID_HOME = $Sdk
    ANDROID_SDK_ROOT = $Sdk
    ANDROID_AVD_HOME = (Join-Path $scratch 'avd')
    ANDROID_EMULATOR_HOME = (Join-Path $scratch 'emulator')
    ANDROID_USER_HOME = (Join-Path $scratch 'user')
    ANDROID_SDK_HOME = (Join-Path $scratch 'legacy')
}
$original = @{}
try {
    foreach ($variable in $variables.Keys) {
        $original[$variable] = [Environment]::GetEnvironmentVariable($variable, 'Process')
        [Environment]::SetEnvironmentVariable($variable, $variables[$variable], 'Process')
    }
    New-Item -ItemType Directory -Force $variables.ANDROID_AVD_HOME, $variables.ANDROID_EMULATOR_HOME,
        $variables.ANDROID_USER_HOME, $variables.ANDROID_SDK_HOME | Out-Null
    $avd = Join-Path $variables.ANDROID_AVD_HOME "$name.avd"
    $ini = Join-Path $variables.ANDROID_AVD_HOME "$name.ini"
    $config = Join-Path $avd 'config.ini'
    New-Item -ItemType Directory -Force $avd | Out-Null
    if (!(Test-Path -LiteralPath $ini)) {
        [System.IO.File]::WriteAllText($ini, @"
avd.ini.encoding=UTF-8
path=$avd
path.rel=avd\$name.avd
target=android-36
"@ + "`n")
    }
    if (!(Test-Path -LiteralPath $config)) {
        [System.IO.File]::WriteAllText($config, @'
AvdId=EchoValleyQA
PlayStore.enabled=false
abi.type=x86_64
avd.ini.displayname=Echo Valley QA
avd.ini.encoding=UTF-8
disk.dataPartition.size=4G
fastboot.forceColdBoot=yes
hw.accelerometer=yes
hw.arc=false
hw.cpu.arch=x86_64
hw.cpu.ncore=4
hw.device.name=pixel_6
hw.gpu.enabled=yes
hw.gpu.mode=host
hw.initialOrientation=landscape
hw.keyboard=no
hw.lcd.density=420
hw.lcd.height=2400
hw.lcd.width=1080
hw.mainKeys=no
hw.ramSize=3072
image.sysdir.1=system-images\android-36\google_apis\x86_64\
runtime.network.latency=none
runtime.network.speed=full
showDeviceFrame=no
tag.display=Google APIs
tag.id=google_apis
vm.heapSize=256
'@ + "`n")
    }
    $process = Start-Process -FilePath $emulator -WindowStyle Hidden -PassThru `
        -ArgumentList '-avd EchoValleyQA -port 5574 -gpu host -no-window -no-snapshot -no-audio -no-boot-anim -memory 3072 -cores 4' `
        -RedirectStandardOutput (Join-Path $scratch 'emulator.stdout.txt') `
        -RedirectStandardError (Join-Path $scratch 'emulator.stderr.txt')
    Write-Output "$name 启动进程 $($process.Id)。启动完成后由 adb 连接 $serial。"
}
finally {
    foreach ($variable in $original.Keys) {
        [Environment]::SetEnvironmentVariable($variable, $original[$variable], 'Process')
    }
}
