# Star Hub

Site pessoal multipágina de Fadoco, publicado a partir dos arquivos na raiz do repositório. O app Android usa Capacitor e mantém essas páginas e seus caminhos relativos.

## Executar no Android

Requisitos: Node.js 24 ou superior, Java 21 ou superior e Android SDK configurado
(incluindo a plataforma Android 37 usada por este projeto).

```sh
npm ci
npm run cap:sync
npx cap open android
```

No Android Studio, selecione um emulador ou dispositivo conectado e execute o app. Também é possível usar `npm run android:run` com um dispositivo/emulador já configurado.

Para compilar um APK de depuração e copiá-lo para `apk/Fadoco-Star-Hub-debug.apk`:

```sh
npm run android:apk
```

O APK debug pode ser instalado para testes, mas não é uma versão assinada para distribuição pública.

Depois de gerar a chave descrita abaixo, `npm run android:apk:release` compila e salva uma versão release assinada em `apk/Fadoco-Star-Hub-release.apk`.

## Atualizações Android pelo GitHub

O atualizador consulta o manifesto no GitHub Pages ao abrir o app e ao voltar para primeiro plano. Ele compara a versão instalada, valida o SHA-256 do APK e só então abre o instalador do Android; a instalação sempre precisa de confirmação do usuário.

Antes do primeiro lançamento assinado:

1. Gere a chave exclusiva do Star Hub localmente com `.\scripts\setup-android-signing.ps1`. Os arquivos `android/release-signing.jks` e `android/release-signing.properties` são locais e ignorados pelo Git. Guarde cópias em armazenamento criptografado; sem a chave original, futuras atualizações não poderão ser instaladas.
2. Em **Settings → Pages**, selecione **GitHub Actions** como fonte. Isso cria uma página separada em `https://fadoco.github.io/Fadoco-Site/`; o site atual na Vercel não é alterado.
3. Em **Settings → Secrets and variables → Actions**, crie os secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` e `ANDROID_KEY_PASSWORD`. Use o conteúdo da keystore codificado em Base64 e os valores locais correspondentes do arquivo de propriedades. Nunca comite ou publique esses valores.
4. Antes de cada atualização, aumente `versionCode` e `versionName` em `android/app/build.gradle`. A versão deve seguir `X.Y.Z`, e ambos os valores precisam superar a última versão publicada.

O workflow `.github/workflows/publish-pages.yml` testa, compila e assina o APK, valida pacote, versão e continuidade do certificado, calcula SHA-256, publica o site e os arquivos em Pages e atualiza `updates/version.json`. Mudanças qualificadas enviadas à branch `main` acionam a publicação, desde que o GitHub Pages e os secrets estejam configurados.

O APK debug gerado anteriormente não pode ser atualizado pelo primeiro APK assinado, pois usa outra chave. Como ele não foi distribuído, remova essa instalação de teste antes de instalar a primeira versão assinada. Depois disso, mantenha a chave do Star Hub para todas as versões.

Para copiar os valores da keystore para os secrets sem imprimi-los no terminal, use o PowerShell local:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes('android\release-signing.jks')) | Set-Clipboard
(Get-Content 'android\release-signing.properties' | Where-Object { $_ -like 'storePassword=*' } | Select-Object -First 1) -replace '^storePassword=', '' | Set-Clipboard
```

O primeiro comando copia o Base64 para `ANDROID_KEYSTORE_BASE64`; o segundo copia a senha para `ANDROID_KEYSTORE_PASSWORD` e `ANDROID_KEY_PASSWORD`. O alias é `fadoco-starhub`.

## Conteúdo web

- `npm run build:web` copia as páginas, estilos, scripts e dados para `www/`.
- `npm run cap:sync` gera essa cópia e sincroniza os arquivos com o projeto Android.
- `www/` é gerado e ignorado pelo Git; `android/` contém o projeto nativo.
- Arquivos de imagem/vídeo acima de 1 MB sem referência nos arquivos de conteúdo são omitidos do pacote para reduzir o tamanho. Se um recurso grande for montado dinamicamente e não aparecer nas fontes, inclua uma referência explícita antes de sincronizar.
- O site publicado continua usando os arquivos da raiz; não publique `www/` no lugar deles.

As integrações externas, como a playlist do YouTube e as fontes web, continuam dependendo de conexão com a internet.

Execute `npm run test:android-updates` para validar a comparação de versões e a proteção contra troca da chave de assinatura.
