param(
    [switch]$Install,
    [switch]$ConfigureOnly,
    [switch]$SkipDependencyInstall,
    [ValidateSet('debug', 'release')]
    [string]$BuildType = 'release',
    [string]$Architectures = 'armeabi-v7a,arm64-v8a,x86,x86_64',
    [string]$ApiBaseUrl = ''
)

$ErrorActionPreference = 'Stop'
$architectureArgument = [string]$Architectures
$selectedArchitectures = @()
foreach ($architectureToken in [regex]::Split($architectureArgument, '[,\s]+')) {
    $architectureToken = $architectureToken.Trim()
    if (-not [string]::IsNullOrWhiteSpace($architectureToken)) { $selectedArchitectures += $architectureToken }
}
$validArchitectures = @('armeabi-v7a', 'arm64-v8a', 'x86', 'x86_64')
$invalidArchitectures = @()
foreach ($architecture in $selectedArchitectures) {
    if ($validArchitectures -notcontains $architecture) { $invalidArchitectures += $architecture }
}
if ($invalidArchitectures) { throw "Unsupported Android architecture(s): $($invalidArchitectures -join ', ')." }
if (-not $selectedArchitectures) { throw 'At least one Android architecture is required.' }
$normalizedApiBaseUrl = ''
if (-not [string]::IsNullOrWhiteSpace($ApiBaseUrl)) {
    $parsedApiBaseUrl = $null
    if (-not [Uri]::TryCreate($ApiBaseUrl.Trim(), [UriKind]::Absolute, [ref]$parsedApiBaseUrl) -or
        $parsedApiBaseUrl.Scheme -ne 'https' -or
        $parsedApiBaseUrl.AbsolutePath -ne '/' -or
        $parsedApiBaseUrl.Query -or
        $parsedApiBaseUrl.Fragment) {
        throw 'ApiBaseUrl must be an HTTPS origin without path, query, or fragment.'
    }
    $normalizedApiBaseUrl = $parsedApiBaseUrl.GetLeftPart([UriPartial]::Authority).TrimEnd('/')
}
$sourceRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$buildRoot = 'C:\t\m'
$markerFile = Join-Path $buildRoot '.estoque-mobile-build-root'
if (-not (Test-Path 'C:\t')) { throw 'The short Windows build directory C:\t is not available.' }
if ($ConfigureOnly -and $Install) { throw 'ConfigureOnly cannot be combined with Install.' }

if (Test-Path $buildRoot) {
    $resolvedBuildRoot = (Resolve-Path -LiteralPath $buildRoot).Path.TrimEnd('\')
    if ($resolvedBuildRoot -ine 'C:\t\m' -or -not (Test-Path -LiteralPath $markerFile)) {
        throw "Refusing to reuse $buildRoot because it is not marked as this script's build directory."
    }
} else {
    New-Item -ItemType Directory -Path $buildRoot | Out-Null
    Set-Content -LiteralPath $markerFile -Value 'Estoque Mais mobile build copy' -Encoding utf8
}

$nodeCommand = Get-Command node -ErrorAction SilentlyContinue
$nodeExe = if ($nodeCommand) { $nodeCommand.Source } else { $null }
if ($nodeExe) {
    $nodeVersion = (& $nodeExe --version).Trim().TrimStart('v')
    if ([version]$nodeVersion -lt [version]'26.0') { $nodeExe = $null }
}
if (-not $nodeExe) {
    $nodeExe = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'npm-cache\_npx') -Filter node.exe -Recurse -ErrorAction SilentlyContinue |
        Where-Object { $_.FullName -match '\\node_modules\\node\\bin\\node\.exe$' } |
        Sort-Object LastWriteTime -Descending |
        Select-Object -First 1 -ExpandProperty FullName
}
if (-not $nodeExe) {
    throw 'Node.js 26 or later is required. Install it and make node available on PATH.'
}
$nodeVersion = (& $nodeExe --version).Trim().TrimStart('v')
if ([version]$nodeVersion -lt [version]'26.0') {
    throw "Node.js 26 or later is required; found $nodeVersion."
}
$env:PATH = "$(Split-Path $nodeExe);$env:PATH"
$npmCandidates = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'npm-cache\_npx') -Filter npm-cli.js -Recurse -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -match '\\node_modules\\npm\\bin\\npm-cli\.js$' } |
    ForEach-Object {
        $packageFile = Join-Path $_.Directory.Parent.FullName 'package.json'
        if (Test-Path $packageFile) {
            $version = [version](Get-Content $packageFile -Raw | ConvertFrom-Json).version
            if ($version -ge [version]'10.0') { [PSCustomObject]@{ Cli = $_.FullName; Version = $version } }
        }
    } | Sort-Object Version -Descending
if (-not $npmCandidates) {
    $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if ($npmCommand) {
        $fallbackCli = Join-Path (Split-Path $npmCommand.Source) 'node_modules\npm\bin\npm-cli.js'
        if (Test-Path $fallbackCli) {
            $fallbackVersion = [version](& $nodeExe $fallbackCli --version)
            if ($fallbackVersion -ge [version]'10.0') { $npmCandidates = @([PSCustomObject]@{ Cli = $fallbackCli; Version = $fallbackVersion }) }
        }
    }
}
if (-not $npmCandidates) { throw 'npm 10 or later is required. Install it or cache the npm package under the local npm cache.' }
$npmCli = $npmCandidates[0].Cli
if (-not $env:GRADLE_USER_HOME) {
    $env:GRADLE_USER_HOME = Join-Path $env:USERPROFILE '.gradle'
}

if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (-not (Test-Path (Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'))) {
    throw "Android SDK platform-tools not found under $env:ANDROID_HOME."
}

try {
    $excluded = @('node_modules', 'android', '.expo', 'cxx', 'dist', 'build') | ForEach-Object { Join-Path $sourceRoot $_ }
    & robocopy.exe $sourceRoot $buildRoot /E /COPY:DAT /R:2 /W:1 /NFL /NDL /NJH /NJS /NP /XD $excluded /XF (Join-Path $sourceRoot '.env')
    if ($LASTEXITCODE -gt 7) { throw "Could not stage the mobile project (robocopy exit $LASTEXITCODE)." }
    Copy-Item (Join-Path $sourceRoot '.env.example') (Join-Path $buildRoot '.env') -Force
    if ($normalizedApiBaseUrl) {
        $stagedEnvPath = Join-Path $buildRoot '.env'
        $stagedEnv = [IO.File]::ReadAllText($stagedEnvPath)
        $stagedEnv = [regex]::Replace($stagedEnv, '(?m)^EXPO_PUBLIC_API_BASE_URL=.*$', "EXPO_PUBLIC_API_BASE_URL=$normalizedApiBaseUrl")
        $stagedEnv = [regex]::Replace($stagedEnv, '(?m)^ESTOQUE_DEMO_HTTP=.*$', 'ESTOQUE_DEMO_HTTP=false')
        [IO.File]::WriteAllText($stagedEnvPath, $stagedEnv, [Text.UTF8Encoding]::new($false))
        $env:EXPO_PUBLIC_API_BASE_URL = $normalizedApiBaseUrl
        $env:ESTOQUE_DEMO_HTTP = 'false'
    }

    $cmakeRoot = Join-Path $buildRoot 'cxx'
    if (Test-Path -LiteralPath $cmakeRoot) {
        $resolvedCmakeRoot = (Resolve-Path -LiteralPath $cmakeRoot).Path.TrimEnd('\')
        if ($resolvedCmakeRoot -ine (Join-Path $buildRoot 'cxx')) {
            throw "Refusing to clear unexpected CMake staging path: $resolvedCmakeRoot"
        }
        Remove-Item -LiteralPath $resolvedCmakeRoot -Recurse -Force
    }

    Set-Location $buildRoot
    if ($SkipDependencyInstall) {
        if (-not (Test-Path (Join-Path $buildRoot 'node_modules\expo\package.json'))) {
            throw 'Cannot skip npm ci because the staged Expo dependency is missing.'
        }
    } else {
        & $nodeExe $npmCli ci
        if ($LASTEXITCODE -ne 0) { throw 'npm ci failed.' }
    }

    & $nodeExe $npmCli exec -- expo prebuild --platform android --clean
    if ($LASTEXITCODE -ne 0) { throw 'Expo Android prebuild failed.' }
    if ($normalizedApiBaseUrl) {
        $appManifestRoot = Join-Path $buildRoot 'android\app\src'
        $androidNamespace = 'http://schemas.android.com/apk/res/android'
        $toolsNamespace = 'http://schemas.android.com/tools'
        foreach ($manifestPath in (Get-ChildItem -LiteralPath $appManifestRoot -Filter AndroidManifest.xml -Recurse)) {
            $manifestDocument = [Xml.XmlDocument]::new()
            $manifestDocument.PreserveWhitespace = $true
            $manifestDocument.Load($manifestPath.FullName)
            $applicationNode = $manifestDocument.SelectSingleNode('/manifest/application')
            if (-not $applicationNode) { continue }
            $applicationNode.RemoveAttribute('usesCleartextTraffic', $androidNamespace)
            if ($applicationNode.GetAttribute('replace', $toolsNamespace) -eq 'android:usesCleartextTraffic') {
                $applicationNode.RemoveAttribute('replace', $toolsNamespace)
            }
            $manifestDocument.Save($manifestPath.FullName)
        }
        $cleartextManifest = Get-ChildItem -LiteralPath $appManifestRoot -Filter AndroidManifest.xml -Recurse |
            Select-String -Pattern 'android:usesCleartextTraffic\s*=\s*"true"' |
            Select-Object -First 1
        if ($cleartextManifest) { throw 'HTTPS demo builds must not enable Android cleartext traffic.' }
    }

    $appGradle = Join-Path $buildRoot 'android\app\build.gradle'
    $gradleText = [IO.File]::ReadAllText($appGradle)
    if (-not $gradleText.Contains('buildStagingDirectory file("../../cxx")') -or
        -not $gradleText.Contains('arguments "-DCMAKE_OBJECT_PATH_MAX=240"') -or
        -not $gradleText.Contains("pickFirsts += ['**/libworklets.so']")) {
        throw 'The Expo config plugin did not add the CMake path and Worklets packaging workarounds.'
    }

    $codegenSource = Join-Path $buildRoot 'node_modules\@react-native\gradle-plugin\react-native-gradle-plugin\src\main\kotlin\com\facebook\react\tasks\GenerateAutolinkingNewArchitecturesFileTask.kt'
    $codegenText = [IO.File]::ReadAllText($codegenSource)
    $libraryLine = '          val libraryName = dep.libraryName'
    $libraryReplacement = @'
          val libraryName = dep.libraryName
          val cmakeBuildDir = when (libraryName) {
            "rngesturehandler_codegen" -> "gh"
            "safeareacontext" -> "sac"
            "rnreanimated" -> "rea"
            "rnworklets" -> "wk"
            "rnscreens" -> "scr"
            else -> "${libraryName}_autolinked_build"
          }
'@
    $longDirectory = 'add_subdirectory("$nativeFolderPath" ${libraryName}_autolinked_build)'
    if ($codegenText.Contains($libraryLine) -and $codegenText.Contains($longDirectory)) {
        $codegenText = $codegenText.Replace($libraryLine, $libraryReplacement).Replace($longDirectory, 'add_subdirectory("$nativeFolderPath" $cmakeBuildDir)')
        [IO.File]::WriteAllText($codegenSource, $codegenText)
    } elseif (-not $codegenText.Contains('"safeareacontext" -> "sac"')) {
        throw 'Could not apply the checked Gesture Handler codegen path workaround.'
    }

    Set-Location (Join-Path $buildRoot 'android')
    $architectureList = $selectedArchitectures -join ','
    $gradleLog = Join-Path $buildRoot $(if ($ConfigureOnly) { 'gradle-configure.log' } else { 'gradle-build.log' })
    if ($ConfigureOnly) {
        Remove-Item -LiteralPath $gradleLog -Force -ErrorAction SilentlyContinue
        $previousErrorActionPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            foreach ($abi in $selectedArchitectures) {
                $task = ":app:configureCMakeDebug[$abi]"
                $excludeTask = ":react-native-worklets:buildCMakeDebug[$abi][worklets]"
                $gradleArgs = @($task, "-PreactNativeArchitectures=$abi", '--exclude-task', $excludeTask, '--warning-mode', 'summary', '--continue', '--console=plain')
                Write-Output "Gradle task arguments: $task (excluding $excludeTask)"
                & .\gradlew.bat @gradleArgs 2>&1 | Tee-Object -FilePath $gradleLog -Append
                $gradleExitCode = $LASTEXITCODE
                if ($gradleExitCode -ne 0) { throw "Gradle CMake configuration failed for $abi; see $gradleLog." }
            }
        } finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
    } else {
        $gradleTask = ":app:assemble$($BuildType.Substring(0, 1).ToUpperInvariant())$($BuildType.Substring(1))"
        $gradleArgs = @($gradleTask, "-PreactNativeArchitectures=$architectureList", '--warning-mode', 'summary', '--continue', '--console=plain')
        Write-Output "Gradle task arguments: $gradleTask"
        $previousErrorActionPreference = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & .\gradlew.bat @gradleArgs 2>&1 | Tee-Object -FilePath $gradleLog
            $gradleExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousErrorActionPreference
        }
        if ($gradleExitCode -ne 0) { throw "Gradle $gradleTask failed; see $gradleLog." }
    }

    if ($ConfigureOnly) {
        $cacheFiles = Get-ChildItem -LiteralPath $cmakeRoot -Recurse -File -Filter CMakeCache.txt |
            Where-Object { $_.Directory.Name -in $selectedArchitectures -and $_.FullName -notmatch '\\CMakeFiles\\_CMakeLTOTest-' }
        foreach ($abi in $selectedArchitectures) {
            $abiCache = $cacheFiles | Where-Object { $_.Directory.Name -eq $abi } | Select-Object -First 1
            if (-not $abiCache) { throw "CMakeCache.txt was not produced for $abi." }
            $cacheContent = [IO.File]::ReadAllText($abiCache.FullName)
            if ($cacheContent -notmatch 'CMAKE_OBJECT_PATH_MAX:[^=]+=240') {
                throw "CMAKE_OBJECT_PATH_MAX=240 was not received by CMake for $abi; see $($abiCache.FullName)."
            }

            $ninjaFile = Join-Path $abiCache.Directory.FullName 'build.ninja'
            if (-not (Test-Path $ninjaFile)) { throw "build.ninja was not produced for $abi." }
            $longestObjectPath = 0
            $longestPath = ''
            foreach ($line in Get-Content -LiteralPath $ninjaFile) {
                if ($line -match '^build .+\.o:') {
                    $relativeObject = (($line -split ':', 2)[0]).Substring(6).Replace('/', '\')
                    $absoluteObject = Join-Path $abiCache.Directory.FullName $relativeObject
                    if ($absoluteObject.Length -gt $longestObjectPath) {
                        $longestObjectPath = $absoluteObject.Length
                        $longestPath = $absoluteObject
                    }
                }
            }
            Write-Output "${abi}: longest generated object file path is $longestObjectPath characters: $longestPath"
            if ($longestObjectPath -ge 260) { throw "$abi still has a Ninja object file path at or above MAX_PATH; see $ninjaFile." }
        }
        Write-Output "CMake-only configuration passed; no C++ compilation was run. Log: $gradleLog"
        return
    }

    $apk = Join-Path $buildRoot "android\app\build\outputs\apk\$BuildType\app-$BuildType.apk"
    Write-Output "APK built successfully: $apk"
    if ($Install) {
        $adb = Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
        & $adb install -r $apk
        if ($LASTEXITCODE -ne 0) { throw 'ADB installation failed.' }
    }
} finally {
    Set-Location $sourceRoot
}
