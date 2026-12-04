$ErrorActionPreference = 'Stop'

$projectRoot = Resolve-Path (Join-Path $PSScriptRoot '..')
$androidDirectory = Join-Path $projectRoot 'android'
$keystorePath = Join-Path $androidDirectory 'release-signing.jks'
$propertiesPath = Join-Path $androidDirectory 'release-signing.properties'

if (Test-Path $keystorePath) {
    throw "A chave de publicação já existe em $keystorePath. Não a substitua."
}
if (Test-Path $propertiesPath) {
    throw "A configuração de assinatura já existe em $propertiesPath. Verifique os arquivos antes de continuar."
}

$keytool = if ($env:JAVA_HOME) { Join-Path $env:JAVA_HOME 'bin\keytool.exe' } else { $null }
if (-not $keytool -or -not (Test-Path $keytool)) {
    $resolvedKeytool = Get-Command keytool.exe -ErrorAction SilentlyContinue
    if (-not $resolvedKeytool) {
        throw 'keytool.exe não foi encontrado. Instale o Java 21 ou defina JAVA_HOME.'
    }
    $keytool = $resolvedKeytool.Source
}

$randomBytes = New-Object byte[] 32
$randomGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$randomGenerator.GetBytes($randomBytes)
$password = [Convert]::ToBase64String($randomBytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
[Array]::Clear($randomBytes, 0, $randomBytes.Length)
$randomGenerator.Dispose()

$passwordFile = Join-Path $env:TEMP ("star-hub-signing-" + [Guid]::NewGuid().ToString('N') + '.txt')
[System.IO.File]::WriteAllText($passwordFile, $password, [System.Text.Encoding]::ASCII)

try {
    $keytoolArguments = @(
        '-genkeypair',
        '-keystore', $keystorePath,
        '-storetype', 'JKS',
        '-alias', 'fadoco-starhub',
        '-keyalg', 'RSA',
        '-keysize', '3072',
        '-validity', '10000',
        '-dname', 'CN=Fadoco Star Hub, O=Fadoco, C=BR',
        '-storepass:file', $passwordFile,
        '-keypass:file', $passwordFile
    )

    & $keytool @keytoolArguments
    if ($LASTEXITCODE -ne 0) {
        throw 'Não foi possível gerar a chave de publicação.'
    }

    $properties = @(
        'storeFile=release-signing.jks',
        "storePassword=$password",
        'keyAlias=fadoco-starhub',
        "keyPassword=$password"
    )
    [System.IO.File]::WriteAllLines($propertiesPath, $properties, [System.Text.Encoding]::ASCII)
} catch {
    Remove-Item -LiteralPath $keystorePath -ErrorAction SilentlyContinue
    throw
} finally {
    Remove-Item -LiteralPath $passwordFile -ErrorAction SilentlyContinue
    $password = $null
}

Write-Output 'Chave exclusiva do Star Hub criada. Os arquivos ficam neste computador e são ignorados pelo Git.'
Write-Output 'Faça cópias seguras da keystore e das propriedades em armazenamento criptografado. Sem esses arquivos, o Android recusará futuras atualizações.'
