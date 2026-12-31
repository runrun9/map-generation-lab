param([ValidateSet('both','unity','threejs')] [string]$Engine='both')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    if ($Engine -ne 'unity') {
        npm.cmd --prefix threejs run build:01
        if ($LASTEXITCODE) { throw "Three.js build failed" }
    }
    if ($Engine -ne 'threejs') {
        $env:BINARYEN_CORES='2'
        $editor='C:\Program Files\Unity\Hub\Editor\6000.6.0f1\Editor\Unity.exe'
        $flags="-batchmode -nographics -quit -buildTarget WebGL -projectPath `"$PWD\unity`" -executeMethod ApartmentBuild.Build -logFile `"$PWD\apartment-build.log`""
        $job=Start-Process -FilePath $editor -WindowStyle Hidden -ArgumentList $flags -PassThru
        $job.WaitForExit()
        if ($job.ExitCode -ne 0) {
            Get-Content apartment-build.log -Tail 25
            throw "Unity failed ($($job.ExitCode))"
        }
        Copy-Item unity/ApartmentPage.html site/01/unity/index.html
    }
} finally { Pop-Location }
