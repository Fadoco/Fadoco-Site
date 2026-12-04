const { spawnSync } = require('node:child_process');
const { copyFileSync, existsSync, mkdirSync } = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const androidRoot = path.join(projectRoot, 'android');
const variant = process.argv[2] || 'debug';
if (!['debug', 'release'].includes(variant)) {
  console.error('Informe a variante debug ou release.');
  process.exit(1);
}

if (variant === 'release' && !existsSync(path.join(androidRoot, 'release-signing.properties'))) {
  console.error('A configuração local de assinatura não foi encontrada. Execute scripts/setup-android-signing.ps1.');
  process.exit(1);
}

const isWindows = process.platform === 'win32';
const gradleCommand = isWindows ? process.env.ComSpec || 'cmd.exe' : './gradlew';
const task = `assemble${variant[0].toUpperCase()}${variant.slice(1)}`;
const gradleArgs = isWindows
  ? ['/d', '/s', '/c', `gradlew.bat ${task} --no-daemon`]
  : [task, '--no-daemon'];

const result = spawnSync(gradleCommand, gradleArgs, {
  cwd: androidRoot,
  stdio: 'inherit',
});

if (result.error) {
  console.error(`Não foi possível iniciar o Gradle: ${result.error.message}`);
  process.exit(1);
}

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const source = path.join(androidRoot, 'app', 'build', 'outputs', 'apk', variant, `app-${variant}.apk`);
const outputDirectory = path.join(projectRoot, 'apk');
const output = path.join(outputDirectory, `Fadoco-Star-Hub-${variant}.apk`);

mkdirSync(outputDirectory, { recursive: true });
copyFileSync(source, output);
console.log(`APK de depuração salvo em: ${output}`);
