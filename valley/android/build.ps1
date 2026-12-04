param([string]$Gradle,[string]$Output,[switch]$Offline,[switch]$UseBuiltGame,[string]$WebRoot)
$ErrorActionPreference='Stop'
$androidProject=$PSScriptRoot
$valleyDir=Split-Path $androidProject
$projectDir=Split-Path $valleyDir
if(-not $env:ANDROID_HOME){throw '请将 ANDROID_HOME 指向已安装的 Android SDK。'}
if(-not $UseBuiltGame){
    Push-Location $valleyDir
    try { & npm.cmd run build; if($LASTEXITCODE){throw '网页构建失败'} } finally { Pop-Location }
}
if(-not $env:ECHO_SIGN_FILE){
    $keyDir=Join-Path $env:LOCALAPPDATA 'Milkwa/EchoValley/signing'
    $null=New-Item -ItemType Directory -Path $keyDir -Force
    $keyFile=Join-Path $keyDir 'echo-valley.p12'
    $passFile=Join-Path $keyDir 'echo-valley.dpapi'
    if((Test-Path $keyFile) -ne (Test-Path $passFile)){throw '现有签名材料不完整，请恢复配套的密钥和密码文件。'}
    if(-not(Test-Path $keyFile)){
        $bytes=New-Object byte[] 36
        $rng=[Security.Cryptography.RandomNumberGenerator]::Create()
        try{$rng.GetBytes($bytes)}finally{$rng.Dispose()}
        $env:ECHO_SIGN_PASSWORD=[Convert]::ToBase64String($bytes)
        $protected=ConvertTo-SecureString $env:ECHO_SIGN_PASSWORD -AsPlainText -Force
        & keytool -genkeypair -keystore $keyFile -storetype PKCS12 -storepass:env ECHO_SIGN_PASSWORD -keypass:env ECHO_SIGN_PASSWORD -alias echo-valley -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=Echo Valley Game, O=Milkwa' -noprompt
        if($LASTEXITCODE){throw '游戏签名密钥生成失败'}
        ConvertFrom-SecureString $protected | Set-Content -Encoding Ascii -LiteralPath $passFile
    }else{
        $secure=ConvertTo-SecureString (Get-Content -Raw -LiteralPath $passFile).Trim()
        $env:ECHO_SIGN_PASSWORD=[System.Net.NetworkCredential]::new('', $secure).Password
    }
    $env:ECHO_SIGN_FILE=$keyFile
}
if(-not $env:ECHO_SIGN_PASSWORD){throw '请设置配套的 ECHO_SIGN_PASSWORD'}
$arguments=@('--console=plain',':app:assembleRelease')
if($Offline){$arguments+='--offline'}
$tool=Get-Item -LiteralPath (Join-Path $env:ANDROID_HOME 'build-tools/36.0.0')
Push-Location $androidProject
try{
    if($Gradle){
        & $Gradle @arguments
        if($LASTEXITCODE){throw 'Android 构建失败'}
        $apk=Join-Path $androidProject 'app/build/outputs/apk/release/app-release.apk'
    }else{
        & (Join-Path $PSScriptRoot 'sdk-build.ps1') -BuildTools $tool.FullName -Platform (Join-Path $env:ANDROID_HOME 'platforms/android-36') -WebRoot $WebRoot
        $apk=Join-Path $androidProject 'app/build/sdk/app-release.apk'
    }
}finally{
    Pop-Location
    Remove-Item Env:ECHO_SIGN_PASSWORD -ErrorAction SilentlyContinue
}
& (Join-Path $tool.FullName 'apksigner.bat') verify --verbose $apk
if($LASTEXITCODE){throw 'APK 签名验证失败'}
if($Output){Copy-Item -LiteralPath $apk -Destination $Output -Force}
else{
    $dist=Join-Path $projectDir '交付'
    $null=New-Item -ItemType Directory -Force -Path $dist
    $Output=Join-Path $dist '奶家物语：回响谷-安卓版.apk'
    Copy-Item -LiteralPath $apk -Destination $Output -Force
    $share=Join-Path $projectDir 'game/download'
    $null=New-Item -ItemType Directory -Path $share -Force
    $staging=Join-Path $share 'EchoValley.apk.new'
    Copy-Item -LiteralPath $apk -Destination $staging -Force
    [IO.File]::Move($staging,(Join-Path $share 'EchoValley.apk'),$true)
}
Get-Item -LiteralPath $Output | Select-Object FullName,Length
