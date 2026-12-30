# Only the isolated local TideQA AVD. Never reuse another device's data.
param([string]$Sdk = $env:ANDROID_HOME, [switch]$Stop)
$ErrorActionPreference = 'Stop'
if (!$Sdk) { $Sdk = $env:ANDROID_SDK_ROOT }
$adb = Join-Path $Sdk 'platform-tools/adb.exe'
$emulator = Join-Path $Sdk 'emulator/emulator.exe'
$work = [IO.Path]::GetFullPath("$PSScriptRoot/../node_modules/.tide/android")
$name = 'EchoTideQA'
$serial = 'emulator-5584'
if ((& $adb devices) -match "^$serial\s") {
    $identity = & $adb -s $serial emu avd name
    if ($LASTEXITCODE -ne 0 -or $identity[0] -ne $name) { throw "$serial is unavailable or belongs to a different AVD" }
    if ($Stop) { & $adb -s $serial emu kill }
    else { Write-Output "$name is already running on $serial" }
    exit $LASTEXITCODE
}
if ($Stop) { return }
if (!(Test-Path -LiteralPath "$Sdk/system-images/android-36/google_apis/x86_64/system.img")) {
    throw 'Missing Android 36 Google APIs x86_64 image'
}
$avd = "$work\avd\$name.avd"
$paths = @{
    ANDROID_AVD_HOME = "$work\avd"
    ANDROID_EMULATOR_HOME = "$work\emulator"
    ANDROID_USER_HOME = "$work\user"
    ANDROID_SDK_HOME = "$work\legacy"
}
New-Item -ItemType Directory -Force -Path (@($paths.Values) + $avd) | Out-Null
$ini = "$work\avd\$name.ini"
[IO.File]::WriteAllText($ini, "avd.ini.encoding=UTF-8`npath=$avd`npath.rel=avd\$name.avd`ntarget=android-36`n")
if (!(Test-Path -LiteralPath "$avd\config.ini")) {
    [IO.File]::WriteAllText("$avd\config.ini", @'
AvdId=EchoTideQA
PlayStore.enabled=false
abi.type=x86_64
avd.ini.displayname=Echo Tide QA
avd.ini.encoding=UTF-8
disk.dataPartition.size=6G
fastboot.forceColdBoot=yes
hw.accelerometer=yes
hw.arc=false
hw.cpu.arch=x86_64
hw.cpu.ncore=2
hw.device.name=pixel_6
hw.gpu.enabled=yes
hw.gpu.mode=host
hw.initialOrientation=landscape
hw.keyboard=no
hw.lcd.density=420
hw.lcd.height=2400
hw.lcd.width=1080
hw.mainKeys=no
hw.ramSize=2560
image.sysdir.1=system-images\android-36\google_apis\x86_64\
runtime.network.latency=none
runtime.network.speed=full
showDeviceFrame=no
tag.display=Google APIs
tag.id=google_apis
vm.heapSize=256
'@ + "`n")
}
$paths.ANDROID_HOME = $Sdk
$paths.ANDROID_SDK_ROOT = $Sdk
$proc = Start-Process -FilePath $emulator -WindowStyle Hidden -PassThru -Environment $paths `
    -ArgumentList "-avd $name -port 5584 -gpu host -no-window -no-snapshot -no-audio -no-boot-anim -memory 2560 -cores 2" `
    -RedirectStandardOutput "$work/emulator.stdout.txt" -RedirectStandardError "$work/emulator.stderr.txt"
Write-Output "$name starting on $serial (pid $($proc.Id))"
