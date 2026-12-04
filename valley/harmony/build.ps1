param([string]$DevEco='D:/HarmonyOS/DevEco Studio',[switch]$UseBuiltGame)
$ErrorActionPreference='Stop'
$valley=Split-Path $PSScriptRoot
$web=Join-Path (Split-Path $valley) 'game'
if(-not $UseBuiltGame){
    Push-Location $valley
    try{& npm.cmd run build;if($LASTEXITCODE){throw '网页构建失败'}}finally{Pop-Location}
}
$dst=Join-Path $PSScriptRoot 'entry/src/main/resources/rawfile/game'
foreach($folder in @($dst,"$dst/runtime",(Join-Path $PSScriptRoot 'AppScope/resources/base/media'))){$null=New-Item -ItemType Directory -Force -Path $folder}
Copy-Item -LiteralPath "$web/index.html","$web/valley.css","$web/assets" -Destination $dst -Recurse -Force
Copy-Item -LiteralPath "$web/runtime/valley.js","$web/runtime/draco","$web/runtime/Babylon-LICENSE.md" -Destination "$dst/runtime" -Recurse -Force
Copy-Item -LiteralPath (Join-Path $valley 'android/app/src/main/res/drawable-nodpi/launcher.png') -Destination (Join-Path $PSScriptRoot 'AppScope/resources/base/media/launcher.png') -Force
$env:DEVECO_SDK_HOME=Join-Path $DevEco 'sdk'
$env:JAVA_HOME=Join-Path $DevEco 'jbr'
$env:PATH=(Join-Path $DevEco 'tools/node')+';'+$env:PATH
Push-Location $PSScriptRoot
try{
    & (Join-Path $DevEco 'tools/hvigor/bin/hvigorw.bat') --mode module -p product=default -p 'module=entry@default' -p buildMode=debug assembleHap --no-daemon
    if($LASTEXITCODE){throw '鸿蒙 HAP 构建失败'}
}finally{Pop-Location}
