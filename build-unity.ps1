$env:BINARYEN_CORES='2'
$editor='C:\Program Files\Unity\Hub\Editor\6000.6.0f1\Editor'
if(!(Test-Path "$editor\Data\PlaybackEngines\WebGLSupport")) { throw 'WebGL module missing' }
$p=Start-Process -FilePath "$editor\Unity.exe" -WindowStyle Hidden -ArgumentList "-batchmode -nographics -quit -buildTarget WebGL -projectPath $PWD\unity -executeMethod LabBuild.Build -logFile $PWD\unity-build.log" -Wait -PassThru
Get-Content unity-build.log -Tail 25
if($p.ExitCode -ne 0){ throw "Unity failed: $($p.ExitCode)" }
$html=Get-Content site/unity/index.html -Raw
$html.Replace('</head>','<link rel="icon" href="data:,"><style>canvas{outline:none;display:block;width:100vw!important;height:100vh!important}</style></head>') | Set-Content -Encoding utf8 site/unity/index.html
