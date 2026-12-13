# Builds only the separate test application. No device operations or new signing keys.
$ErrorActionPreference='Stop'
$work=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../../node_modules/.echo-apk-qa'))
$tools=Join-Path $env:ANDROID_HOME 'build-tools/36.0.0'
$jar=Join-Path $env:ANDROID_HOME 'platforms/android-36/android.jar'
foreach($dir in @("$work/classes","$work/dex")){ $null=New-Item -ItemType Directory -Force -Path $dir }
function Invoke-CampaignTool([string]$exe,[string[]]$arguments) {
    & $exe @arguments
    if ($LASTEXITCODE -ne 0) { throw "Campaign build failed: $exe ($LASTEXITCODE)" }
}
Invoke-CampaignTool "$tools/aapt2.exe" @('link','-o',"$work/test-base.apk",'-I',$jar,'--manifest',"$PSScriptRoot/AndroidManifest.xml",'--min-sdk-version','26','--target-sdk-version','35','--version-code','1','--version-name','1.0')
Invoke-CampaignTool 'javac' @('--release','8','-encoding','UTF-8','-classpath',$jar,'-d',"$work/classes","$PSScriptRoot/CampaignRunner.java")
Invoke-CampaignTool 'jar' @('cf',"$work/classes.jar",'-C',"$work/classes",'.')
Invoke-CampaignTool "$tools/d8.bat" @('--release','--min-api','26','--lib',$jar,'--output',"$work/dex","$work/classes.jar")
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open("$work/test-base.apk",[IO.Compression.ZipArchiveMode]::Update)
try {
    $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$work/dex/classes.dex",'classes.dex')
} finally { $archive.Dispose() }
Invoke-CampaignTool "$tools/zipalign.exe" @('-f','4',"$work/test-base.apk","$work/test-aligned.apk")
$keyDir=Join-Path $env:LOCALAPPDATA 'Milkwa/EchoValley/signing'
$keyFile=Join-Path $keyDir 'echo-valley.p12'
$passFile=Join-Path $keyDir 'echo-valley.dpapi'
if(!(Test-Path -LiteralPath $keyFile) -or !(Test-Path -LiteralPath $passFile)){ throw 'Missing project signing material' }
try {
    $secure=ConvertTo-SecureString (Get-Content -Raw -LiteralPath $passFile).Trim()
    $env:ECHO_CAMPAIGN_PASSWORD=[System.Net.NetworkCredential]::new('', $secure).Password
    Invoke-CampaignTool "$tools/apksigner.bat" @('sign','--ks',$keyFile,'--ks-key-alias','echo-valley','--ks-pass','env:ECHO_CAMPAIGN_PASSWORD','--key-pass','env:ECHO_CAMPAIGN_PASSWORD','--out',"$work/campaign.apk","$work/test-aligned.apk")
} finally {
    Remove-Item Env:ECHO_CAMPAIGN_PASSWORD -ErrorAction SilentlyContinue
}
Invoke-CampaignTool "$tools/apksigner.bat" @('verify',"$work/campaign.apk")
Get-Item -LiteralPath "$work/campaign.apk" | Select-Object FullName,Length
