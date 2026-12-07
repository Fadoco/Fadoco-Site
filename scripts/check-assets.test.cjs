const assert = require('node:assert/strict');
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { checkAssets } = require('./check-assets.cjs');

function createFixture() {
    const root = mkdtempSync(path.join(os.tmpdir(), 'star-hub-assets-'));
    mkdirSync(path.join(root, 'css'), { recursive: true });
    mkdirSync(path.join(root, 'img'), { recursive: true });
    writeFileSync(path.join(root, 'img', 'cover.webp'), 'asset');
    return root;
}

test('accepts existing HTML, CSS, and JSON local references', () => {
    const root = createFixture();
    try {
        writeFileSync(
            path.join(root, 'index.html'),
            '<link href="css/site.css"><img src="img/cover.webp"><img src="/img/cover.webp"><a href="https://example.com">External</a>'
        );
        writeFileSync(path.join(root, 'css', 'site.css'), '.card { background: url("../img/cover.webp"); }');
        writeFileSync(path.join(root, 'items.json'), JSON.stringify({ image: 'img/cover.webp' }));

        const result = checkAssets(root);
        assert.deepEqual(result.errors, []);
        assert.equal(result.checkedReferences, 5);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test('reports missing assets and paths outside the build root', () => {
    const root = createFixture();
    try {
        writeFileSync(path.join(root, 'index.html'), '<img src="img/missing.webp"><img src="../outside.png">');

        const result = checkAssets(root);
        assert.equal(result.errors.length, 2);
        assert.match(result.errors.join('\n'), /img\/missing\.webp/);
        assert.match(result.errors.join('\n'), /sai da pasta do build/);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

test('reports file-name case mismatches on case-insensitive file systems', () => {
    const root = createFixture();
    try {
        writeFileSync(path.join(root, 'index.html'), '<img src="img/Cover.webp">');

        const result = checkAssets(root);
        assert.equal(result.errors.length, 1);
        assert.match(result.errors[0], /img\/Cover\.webp/);
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
