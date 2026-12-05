const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'www');
const contentDirectories = ['css', 'fonts', 'img', 'js', 'light novel', 'pagina-gostos'];
const textExtensions = new Set(['.html', '.css', '.js', '.json']);
const largeAssetLimit = 1024 * 1024;
const sourceFiles = [
    ...fs.readdirSync(root)
        .filter((name) => name.endsWith('.html'))
        .map((name) => path.join(root, name)),
    ...contentDirectories
        .filter((name) => name !== 'img')
        .flatMap((name) => collectFiles(path.join(root, name)))
].filter((file) => textExtensions.has(path.extname(file).toLowerCase()));
const sourceText = sourceFiles
    .map((file) => fs.readFileSync(file, 'utf8'))
    .join('\n');

function collectFiles(directory) {
    if (!fs.existsSync(directory)) return [];

    return fs.readdirSync(directory, { withFileTypes: true })
        .flatMap((entry) => {
            const entryPath = path.join(directory, entry.name);
            return entry.isDirectory() ? collectFiles(entryPath) : [entryPath];
        });
}

function copyDirectory(source, destination, relativeDirectory = '') {
    fs.mkdirSync(destination, { recursive: true });

    for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
        const sourcePath = path.join(source, entry.name);
        const relativePath = path.join(relativeDirectory, entry.name);
        const destinationPath = path.join(destination, entry.name);

        if (entry.isDirectory()) {
            copyDirectory(sourcePath, destinationPath, relativePath);
            continue;
        }

        const isImageAsset = relativeDirectory === 'img' || relativeDirectory.startsWith(`img${path.sep}`);
        const isLargeUnreferencedAsset = isImageAsset
            && fs.statSync(sourcePath).size >= largeAssetLimit
            && !sourceText.includes(entry.name);

        if (isLargeUnreferencedAsset) {
            excludedAssets.push({
                name: relativePath,
                size: fs.statSync(sourcePath).size
            });
            continue;
        }

        fs.copyFileSync(sourcePath, destinationPath);
        copiedFiles += 1;
    }
}

let copiedFiles = 0;
const excludedAssets = [];
fs.mkdirSync(output, { recursive: true });
for (const entry of fs.readdirSync(output)) {
    fs.rmSync(path.join(output, entry), { recursive: true, force: true });
}

for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.html')) {
        fs.copyFileSync(path.join(root, entry.name), path.join(output, entry.name));
        copiedFiles += 1;
    }
}

for (const directory of contentDirectories) {
    const source = path.join(root, directory);
    if (fs.existsSync(source)) {
        copyDirectory(source, path.join(output, directory), directory);
    }
}

const excludedSize = excludedAssets.reduce((total, asset) => total + asset.size, 0);
console.log(`Copiados ${copiedFiles} arquivos para www/.`);
if (excludedAssets.length > 0) {
    console.log(`Omitidos ${excludedAssets.length} arquivos grandes sem referência (${(excludedSize / 1024 / 1024).toFixed(1)} MB):`);
    excludedAssets.forEach(({ name }) => console.log(`- ${name}`));
}
