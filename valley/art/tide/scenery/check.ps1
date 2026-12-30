$ErrorActionPreference = 'Stop'
$valley = (Get-Item -LiteralPath "$PSScriptRoot/../../..").FullName
$project = (Get-Item -LiteralPath "$valley/../Tide").FullName
$data = "$valley/node_modules/.tide/U6/Editor/Data"
$work = "$valley/node_modules/.tide/vista"
$env:DOTNET_PROCESSOR_COUNT = 2
$env:DOTNET_CLI_HOME = $work
$env:DOTNET_CLI_TELEMETRY_OPTOUT = 1
$env:DOTNET_NOLOGO = 1
$refs = Get-ChildItem -Path "$project/Library/Bee/artifacts" -Recurse -Filter 'Unity.TextMeshPro.Editor.rsp' | Select-Object -First 1
if (!$refs) { throw "Unity reference list missing" }
$paths = Get-Content -LiteralPath $refs.FullName | Where-Object { $_ -match '^-r:".*/(UnityReferenceAssemblies|Managed/UnityEngine)/' }
$paths | Set-Content -Encoding utf8 "$work/refs.rsp"
& "$data/NetCoreRuntime/dotnet.exe" "$data/DotNetSdkRoslyn/csc.dll" /nologo /nostdlib /noconfig /target:library /parallel- "/out:$work/VistasOffline.dll" "@$work/refs.rsp" "$project/Assets/Tide/Runtime/TideVista.cs" "$project/Assets/Tide/Editor/TideVistaImporter.cs"
if ($LASTEXITCODE -ne 0) { throw 'C# compile failed' }
Write-Output 'Vista runtime + editor import compiled against the local project references.'
