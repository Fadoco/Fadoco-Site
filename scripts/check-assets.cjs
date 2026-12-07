const fs = require('node:fs');
const path = require('node:path');

const referenceDirectories = ['img', 'css', 'fonts', 'js', 'light novel', 'pagina-gostos'];
const documentExtensions = new Set(['.html', '.css', '.js', '.json']);

function collectFiles(directory) {
    return fs.readdirSync(directory, { withFileTypes: true })
        .flatMap((entry) => {
            const filePath = path.join(directory, entry.name);
            return entry.isDirectory() ? collectFiles(filePath) : [filePath];
        });
}

function isLocalReference(value) {
    return value
        && !/^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(value)
        && !value.startsWith('%23');
}

function resolveReference(root, baseDirectory, value) {
    const cleanValue = value.trim().split(/[?#]/, 1)[0];
    if (!isLocalReference(cleanValue)) return null;

    let decodedValue = cleanValue;
    try {
        decodedValue = decodeURIComponent(cleanValue);
    } catch {
        // Keep literal percent characters used by existing asset filenames.
    }

    const rootRelative = /^[\\/]/.test(decodedValue);
    const relativeValue = decodedValue.replace(/^[/\\]+/, '');
    const target = path.resolve(rootRelative ? root : baseDirectory, relativeValue);
    if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
        return { target, error: 'referência sai da pasta do build' };
    }
    return { target };
}

function existsWithExactCase(root, target) {
    const relativePath = path.relative(root, target);
    if (!relativePath) return true;

    let currentDirectory = root;
    for (const segment of relativePath.split(path.sep)) {
        if (!fs.existsSync(currentDirectory) || !fs.statSync(currentDirectory).isDirectory()) return false;
        if (!fs.readdirSync(currentDirectory).includes(segment)) return false;
        currentDirectory = path.join(currentDirectory, segment);
    }
    return fs.existsSync(currentDirectory);
}

function checkAssets(rootDirectory) {
    const root = path.resolve(rootDirectory);
    const files = collectFiles(root);
    const errors = [];
    let checkedReferences = 0;

    const checkReference = (documentPath, baseDirectory, value) => {
        const resolved = resolveReference(root, baseDirectory, value);
        if (!resolved) return;
        checkedReferences += 1;
        if (resolved.error) {
            errors.push(`${path.relative(root, documentPath)}: ${value} (${resolved.error})`);
        } else if (!existsWithExactCase(root, resolved.target)) {
            errors.push(`${path.relative(root, documentPath)}: ${value}`);
        }
    };

    for (const documentPath of files) {
        const extension = path.extname(documentPath).toLowerCase();
        if (!documentExtensions.has(extension)) continue;

        const content = fs.readFileSync(documentPath, 'utf8');
        if (extension === '.html') {
            const attributes = /(?:src|href|poster|data-src)\s*=\s*["']([^"']+)["']/gi;
            let match;
            while ((match = attributes.exec(content))) {
                checkReference(documentPath, path.dirname(documentPath), match[1]);
            }
        } else if (extension === '.css') {
            const urls = /url\(\s*["']?([^"')]+)["']?\s*\)/gi;
            let match;
            while ((match = urls.exec(content))) {
                checkReference(documentPath, path.dirname(documentPath), match[1]);
            }
        } else if (extension === '.js') {
            const strings = /(["'`])((?:img|css|fonts|js|light novel|pagina-gostos)\/[^"'`]+?)\1/g;
            let match;
            while ((match = strings.exec(content))) {
                if (!match[2].includes('${')) checkReference(documentPath, root, match[2]);
            }
        } else {
            const data = JSON.parse(content);
            const inspectValue = (value) => {
                if (typeof value === 'string'
                    && referenceDirectories.some((directory) => value.startsWith(`${directory}/`))) {
                    checkReference(documentPath, root, value);
                } else if (Array.isArray(value)) {
                    value.forEach(inspectValue);
                } else if (value && typeof value === 'object') {
                    Object.values(value).forEach(inspectValue);
                }
            };
            inspectValue(data);
        }
    }

    return { checkedReferences, documentCount: files.length, errors };
}

if (require.main === module) {
    const root = process.argv[2] || path.resolve(__dirname, '..', 'www');
    if (!fs.existsSync(root)) {
        console.error(`Pasta do build não encontrada: ${root}`);
        process.exitCode = 1;
    } else {
        const result = checkAssets(root);
        if (result.errors.length > 0) {
            console.error(`Referências locais inválidas: ${result.errors.length}`);
            result.errors.forEach((error) => console.error(`- ${error}`));
            process.exitCode = 1;
        } else {
            console.log(
                `Verificadas ${result.checkedReferences} referências locais em ${result.documentCount} arquivos.`
            );
        }
    }
}

module.exports = { checkAssets };
