const test = require('node:test');
const assert = require('node:assert/strict');
const {
    compareVersions,
    parseVersion,
    validateCandidate,
} = require('./publish-android-update.cjs');

const certificateSha256 = 'a'.repeat(64);

test('parses and compares Android versions semantically', () => {
    assert.deepEqual(parseVersion('1.10.0'), [1, 10, 0]);
    assert.equal(compareVersions('1.10.0', '1.9.9'), 1);
    assert.equal(compareVersions('1.0.0', '1.0.0'), 0);
    assert.equal(compareVersions('1.0.0', '1.0.1'), -1);
});

test('rejects malformed Android versions', () => {
    assert.throws(() => parseVersion('1.0'), /X\.Y\.Z/);
    assert.throws(() => parseVersion('1.x.0'), /X\.Y\.Z/);
});

test('accepts a signed first release when no baseline exists', () => {
    assert.doesNotThrow(() => validateCandidate({
        version: '1.0.0',
        versionCode: 1,
        certificateSha256,
    }, null));
});

test('requires both the semantic version and versionCode to increase', () => {
    const published = {
        version: '1.0.0',
        versionCode: 1,
        url: 'https://fadoco.github.io/Fadoco-Site/updates/Fadoco-Star-Hub.apk?v=1',
        sha256: 'b'.repeat(64),
        certificateSha256,
    };

    assert.doesNotThrow(() => validateCandidate({
        version: '1.1.0',
        versionCode: 2,
        certificateSha256,
    }, published));
    assert.throws(() => validateCandidate({
        version: '1.0.0',
        versionCode: 2,
        certificateSha256,
    }, published), /deve superar/);
    assert.throws(() => validateCandidate({
        version: '1.1.0',
        versionCode: 1,
        certificateSha256,
    }, published), /deve superar/);
});

test('rejects an APK signed with a different release key', () => {
    const published = {
        version: '1.0.0',
        versionCode: 1,
        url: 'https://fadoco.github.io/Fadoco-Site/updates/Fadoco-Star-Hub.apk?v=1',
        sha256: 'b'.repeat(64),
        certificateSha256,
    };

    assert.throws(() => validateCandidate({
        version: '1.1.0',
        versionCode: 2,
        certificateSha256: 'c'.repeat(64),
    }, published), /não corresponde à chave permanente/);
});
