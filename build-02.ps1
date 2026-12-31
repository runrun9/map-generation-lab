param([ValidateSet('both','unity','threejs')] [string]$Engine='both')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    if ($Engine -ne 'unity') {
        npm.cmd --prefix threejs run build:02
        if ($LASTEXITCODE) { throw "Three.js build failed" }
    }
    if ($Engine -ne 'threejs') {
        $env:BINARYEN_CORES='2'
        $editor='C:\Program Files\Unity\Hub\Editor\6000.6.0f1\Editor\Unity.exe'
        $flags="-batchmode -nographics -quit -buildTarget WebGL -projectPath `"$PWD\unity`" -executeMethod WarehouseBuild.Build -logFile `"$PWD\warehouse-build.log`""
        $job=Start-Process -FilePath $editor -WindowStyle Hidden -ArgumentList $flags -PassThru
        $job.WaitForExit()
        if ($job.ExitCode -ne 0) {
            Get-Content warehouse-build.log -Tail 25
            throw "Unity failed ($($job.ExitCode))"
        }
        Copy-Item unity/WarehousePage.html site/02/unity/index.html
    }
} finally { Pop-Location }
