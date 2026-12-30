$ErrorActionPreference='Stop'
Push-Location -LiteralPath $PSScriptRoot
try {
    & cl.exe /nologo /LD /O2 /std:c++17 /Zl /GS- /Oi /fp:fast study.cpp /Fe:study.dll /link /NODEFAULTLIB /NOENTRY
    if($LASTEXITCODE -ne 0){throw 'build failed'}
} finally { Pop-Location }
