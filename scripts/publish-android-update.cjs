const { createHash, randomUUID } = require('node:crypto');
const { createReadStream, existsSync } = require('node:fs');
const { copyFileSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const expectedPackage = 'com.fadoco.starhub';
const maxApkBytes = 300 * 1024 * 1024;
const publicBaseUrl = 'https://fadoco.github.io/Fadoco-Site/updates';

function parseVersion(value) {
    if (typeof value !== 'string' || !/^\d+\.\d+\.\d+$/.test(value)) {
        throw new Error('A versão deve seguir o formato X.Y.Z.');
    }

    const parts = value.split('.').map(Number);
    if (!parts.every(Number.isSafeInteger)) {
        throw new Error('Os componentes da versão excedem o limite permitido.');
    }
    return parts;
}

function compareVersions(candidate, current) {
    const next = parseVersion(candidate);
    const previous = parseVersion(current);

    for (let index = 0; index < next.length; index += 1) {
        if (next[index] !== previous[index]) return next[index] > previous[index] ? 1 : -1;
    }
    return 0;
}

function validateCandidate(candidate, published) {
    if (!Number.isSafeInteger(candidate.versionCode)
        || candidate.versionCode < 1
        || candidate.versionCode > 2147483647
        || !/^[a-f0-9]{64}$/.test(candidate.certificateSha256)) {
        throw new Error('O APK candidato contém metadados de versão ou assinatura inválidos.');
    }
    parseVersion(candidate.version);

    if (!published) return;

    if (typeof published.version !== 'string'
        || !Number.isSafeInteger(published.versionCode)
        || published.versionCode < 1
        || typeof published.sha256 !== 'string'
        || !/^[a-f0-9]{64}$/i.test(published.sha256)
        || typeof published.certificateSha256 !== 'string'
        || !/^[a-f0-9]{64}$/i.test(published.certificateSha256)
        || published.url !== `${publicBaseUrl}/Fadoco-Star-Hub.apk?v=${published.versionCode}`) {
        throw new Error('O manifesto publicado está inválido; a atualização foi interrompida.');
    }

    const versionComparison = compareVersions(candidate.version, published.version);
    if (candidate.versionCode <= published.versionCode || versionComparison <= 0) {
        throw new Error(
            `A versão candidata ${candidate.version} (versionCode ${candidate.versionCode}) `
            + `deve superar ${published.version} (versionCode ${published.versionCode}).`
        );
    }
    if (candidate.certificateSha256 !== published.certificateSha256.toLowerCase()) {
        throw new Error('A assinatura do APK candidato não corresponde à chave permanente do Star Hub.');
    }
}

function runTool(command, args, description) {
    const result = spawnSync(command, args, {
        encoding: 'utf8',
        maxBuffer: 1024 * 1024,
    });

    if (result.error) {
        throw new Error(`Não foi possível executar ${description}: ${result.error.message}`);
    }
    if (result.status !== 0) {
        const detail = (result.stderr || result.stdout || '').trim();
        throw new Error(`${description} falhou${detail ? `: ${detail}` : '.'}`);
    }
    return result.stdout;
}

function inspectApk(apkPath, sdkRoot) {
    if (!existsSync(apkPath)) throw new Error(`APK candidato não encontrado: ${apkPath}`);
    const { size } = statSync(apkPath);
    if (size <= 0 || size > maxApkBytes) {
        throw new Error('O APK candidato está vazio ou excede o limite de 300 MB.');
    }

    const buildToolsPath = path.join(sdkRoot, 'build-tools', '36.0.0');
    const aapt = path.join(buildToolsPath, process.platform === 'win32' ? 'aapt.exe' : 'aapt');
    let apkForTools = apkPath;
    if (process.platform === 'win32' && /[^\x00-\x7f]/.test(apkPath)) {
        apkForTools = path.join(tmpdir(), `star-hub-${randomUUID()}.apk`);
        copyFileSync(apkPath, apkForTools);
    }

    try {
        const aaptOutput = runTool(aapt, ['dump', 'badging', apkForTools], 'Leitura dos metadados do APK');
        const packageInfo = aaptOutput.match(/^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'/m);
        if (!packageInfo || packageInfo[1] !== expectedPackage) {
            throw new Error('O APK candidato não pertence ao pacote com.fadoco.starhub.');
        }

        const versionCode = Number(packageInfo[2]);
        if (!Number.isSafeInteger(versionCode) || versionCode < 1 || versionCode > 2147483647) {
            throw new Error('O APK candidato tem um versionCode inválido.');
        }

        const java = process.env.JAVA_HOME
            ? path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'java.exe' : 'java')
            : 'java';
        const apksignerJar = path.join(buildToolsPath, 'lib', 'apksigner.jar');
        const signatureOutput = runTool(
            java,
            ['-jar', apksignerJar, 'verify', '--verbose', '--print-certs', apkForTools],
            'Verificação da assinatura do APK'
        );
        const certificates = [...signatureOutput.matchAll(/certificate\s+SHA-256\s+digest:\s*([a-f0-9]{64})/gi)]
            .map((match) => match[1].toLowerCase());
        if (certificates.length !== 1) {
            throw new Error('O APK deve ter exatamente um certificado de assinatura verificável.');
        }

        return {
            version: packageInfo[3],
            versionCode,
            certificateSha256: certificates[0],
        };
    } finally {
        if (apkForTools !== apkPath && existsSync(apkForTools)) {
            unlinkSync(apkForTools);
        }
    }
}

async function hashFile(filePath) {
    const hash = createHash('sha256');
    for await (const chunk of createReadStream(filePath)) hash.update(chunk);
    return hash.digest('hex');
}

async function publishUpdate(candidatePath, publishedManifestPath, outputDirectory, sdkRoot) {
    const candidateApk = path.resolve(candidatePath);
    const manifestPath = path.resolve(publishedManifestPath);
    const publicDirectory = path.resolve(outputDirectory);
    const candidate = inspectApk(candidateApk, sdkRoot);
    const published = existsSync(manifestPath)
        ? JSON.parse(readFileSync(manifestPath, 'utf8'))
        : null;

    validateCandidate(candidate, published);

    const manifest = {
        version: candidate.version,
        versionCode: candidate.versionCode,
        url: `${publicBaseUrl}/Fadoco-Star-Hub.apk?v=${candidate.versionCode}`,
        sha256: await hashFile(candidateApk),
        certificateSha256: candidate.certificateSha256,
        notes: process.env.ANDROID_UPDATE_NOTES || 'Nova versão do Fadoco Star Hub.',
    };

    mkdirSync(publicDirectory, { recursive: true });
    mkdirSync(path.dirname(manifestPath), { recursive: true });
    copyFileSync(candidateApk, path.join(publicDirectory, 'Fadoco-Star-Hub.apk'));

    const serializedManifest = `${JSON.stringify(manifest, null, 2)}\n`;
    writeFileSync(path.join(publicDirectory, 'version.json'), serializedManifest, 'utf8');
    writeFileSync(manifestPath, serializedManifest, 'utf8');

    console.log(`APK ${manifest.version} (versionCode ${manifest.versionCode}) validado para publicação.`);
}

module.exports = {
    compareVersions,
    parseVersion,
    publishUpdate,
    validateCandidate,
};

if (require.main === module) {
    const [, , candidatePath, publishedManifestPath, outputDirectory] = process.argv;
    const sdkRoot = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;

    if (!candidatePath || !publishedManifestPath || !outputDirectory) {
        console.error(
            'Uso: node scripts/publish-android-update.cjs <APK candidato> <manifesto publicado> <pasta pública>'
        );
        process.exitCode = 1;
    } else if (!sdkRoot) {
        console.error('ANDROID_HOME ou ANDROID_SDK_ROOT não está configurado.');
        process.exitCode = 1;
    } else {
        publishUpdate(candidatePath, publishedManifestPath, outputDirectory, sdkRoot)
            .catch((error) => {
                console.error(error instanceof Error ? error.message : 'Falha ao preparar a atualização.');
                process.exitCode = 1;
            });
    }
}
