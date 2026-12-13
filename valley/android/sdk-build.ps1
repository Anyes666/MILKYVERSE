param([Parameter(Mandatory)][string]$BuildTools,[Parameter(Mandatory)][string]$Platform,[string]$WebRoot)
$ErrorActionPreference='Stop'
$src=Join-Path $PSScriptRoot 'app/src/main'
$game=Join-Path (Split-Path (Split-Path $PSScriptRoot)) 'game'
if($WebRoot){$game=$WebRoot}
$build=Join-Path $PSScriptRoot 'app/build/sdk'
$out=Join-Path $build 'work'
foreach($dir in @($out,"$out/classes","$out/dex")){ $null=New-Item -ItemType Directory -Path $dir -Force }
$manifest=[xml](Get-Content -LiteralPath "$src/AndroidManifest.xml" -Raw)
$version=Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'version.properties') | ConvertFrom-StringData
$manifest.manifest.SetAttribute('package','game.milkwa.echovalley')
$manifest.Save("$out/AndroidManifest.xml")
function invokeBuild([string]$exe,[string[]]$arguments){
    & $exe @arguments
    if($LASTEXITCODE -ne 0){throw "构建失败 $exe ($LASTEXITCODE)"}
}
$jar=Join-Path $Platform 'android.jar'
invokeBuild "$BuildTools/aapt2.exe" @('compile','--dir',"$src/res",'-o',"$out/res.zip")
invokeBuild "$BuildTools/aapt2.exe" @('link','-o',"$out/base.apk",'-I',$jar,'--manifest',"$out/AndroidManifest.xml",'--min-sdk-version','26','--target-sdk-version','35','--version-code',$version.versionCode,'--version-name',$version.versionName,"$out/res.zip")
$sources=@(Get-ChildItem -File -Recurse -LiteralPath "$src/java" -Filter '*.java' | ForEach-Object FullName)
invokeBuild 'javac' (@('--release','8','-encoding','UTF-8','-classpath',$jar,'-d',"$out/classes")+$sources)
invokeBuild 'jar' @('cf',"$out/classes.jar",'-C',"$out/classes",'.')
invokeBuild "$BuildTools/d8.bat" @('--release','--min-api','26','--lib',$jar,'--output',"$out/dex","$out/classes.jar")
$ndk=Join-Path $env:ANDROID_HOME 'ndk/27.1.12297006/toolchains/llvm/prebuilt/windows-x86_64/bin/clang++.exe'
$targets=[ordered]@{'arm64-v8a'='aarch64-linux-android';'armeabi-v7a'='armv7a-linux-androideabi';'x86_64'='x86_64-linux-android';'x86'='i686-linux-android'}
foreach($abi in $targets.Keys){
    $null=New-Item -ItemType Directory -Path "$out/lib/$abi" -Force
    invokeBuild $ndk @("--target=$($targets[$abi])26",'-std=c++17','-O2','-fPIC','-shared','-static-libstdc++','-Wl,-s,-z,max-page-size=16384,-soname,libecho_gles.so',"$src/cpp/echo_gles.cpp",'-o',"$out/lib/$abi/libecho_gles.so",'-landroid','-lEGL','-lGLESv2','-ldl')
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive=[IO.Compression.ZipFile]::Open("$out/base.apk",[IO.Compression.ZipArchiveMode]::Update)
try {
    $root=(Get-Item -LiteralPath $game).FullName
    $files=@(Get-Item -LiteralPath "$root/index.html","$root/adventure.html","$root/title.css","$root/journeyMenu.js","$root/valley.css","$root/runtime/valley.js","$root/runtime/Babylon-LICENSE.md")
    $files+=@(Get-ChildItem -File -Recurse -LiteralPath "$root/assets","$root/runtime/draco")
    foreach($f in $files){
        $entry='assets/game/'+$f.FullName.Substring($root.Length+1).Replace('\','/')
        $compression=if($f.Extension -in @('.glb','.wasm')){[IO.Compression.CompressionLevel]::NoCompression}else{[IO.Compression.CompressionLevel]::Optimal}
        $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$f.FullName,$entry,$compression)
    }
    $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$out/dex/classes.dex",'classes.dex',[IO.Compression.CompressionLevel]::Optimal)
    foreach($abi in $targets.Keys){
        $entry="lib/$abi/libecho_gles.so"
        $null=[IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,"$out/$entry",$entry,[IO.Compression.CompressionLevel]::NoCompression)
    }
}finally{$archive.Dispose()}
invokeBuild "$BuildTools/zipalign.exe" @('-f','-P','16','4',"$out/base.apk","$out/aligned.apk")
invokeBuild "$BuildTools/apksigner.bat" @('sign','--ks',$env:ECHO_SIGN_FILE,'--ks-key-alias','echo-valley','--ks-pass','env:ECHO_SIGN_PASSWORD','--key-pass','env:ECHO_SIGN_PASSWORD','--out',"$build/app-release.apk","$out/aligned.apk")
