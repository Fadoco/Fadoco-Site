const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function loadBackupModule() {
    const context = {
        globalThis: null,
        window: null,
        console,
        Date,
        Blob,
        URL
    };
    context.globalThis = context;
    context.window = context;
    vm.runInNewContext(
        fs.readFileSync('js/starhub-backup.js', 'utf8'),
        context
    );
    return context;
}

function storageFixture(initial = {}) {
    const values = new Map(Object.entries(initial));
    return {
        getItem(key) { return values.has(key) ? values.get(key) : null; },
        setItem(key, value) { values.set(key, String(value)); },
        removeItem(key) { values.delete(key); },
        values
    };
}

function validBackup() {
    return {
        schema: 'starhub-backup',
        version: 1,
        exportedAt: '2026-12-05T12:00:00.000Z',
        favorites: {
            items: [{ title: 'Teste', desc: 'Descrição', tags: ['Tag'], img: null, favoritoTag: null }]
        },
        reading: {
            lastChapter: '1',
            chapters: [{ id: '1', progress: 0.25 }]
        }
    };
}

test('exporta favoritos e progresso no esquema versionado', () => {
    const context = loadBackupModule();
    context.localStorage = storageFixture({
        'user-favorites': JSON.stringify([{ title: 'Original', tags: [] }]),
        'starhub_last_chapter': '1',
        'starhub_reading_progress_1': '0.5'
    });
    context.window.localStorage = context.localStorage;
    const backup = context.StarHubBackup.collectBackup(['0', '1', '2']);
    assert.equal(backup.schema, 'starhub-backup');
    assert.equal(backup.version, 1);
    assert.equal(backup.favorites.items[0].title, 'Original');
    assert.deepEqual(
        JSON.parse(JSON.stringify(backup.reading.chapters)),
        [{ id: '1', progress: 0.5 }]
    );
});

test('aceita importação válida', () => {
    const context = loadBackupModule();
    const backup = context.StarHubBackup.validateBackup(JSON.stringify(validBackup()), ['0', '1', '2']);
    assert.equal(backup.favorites.items[0].title, 'Teste');
    assert.equal(backup.reading.chapters[0].progress, 0.25);
});

test('rejeita JSON inválido sem alterar dados', () => {
    const context = loadBackupModule();
    context.localStorage = storageFixture({ 'user-favorites': '[{"title":"Original"}]' });
    context.window.localStorage = context.localStorage;
    assert.throws(
        () => context.StarHubBackup.validateBackup('{bad', ['0', '1', '2']),
        /JSON válido/
    );
    assert.equal(context.localStorage.getItem('user-favorites'), '[{"title":"Original"}]');
});

test('rejeita versão desconhecida', () => {
    const context = loadBackupModule();
    const backup = validBackup();
    backup.version = 999;
    assert.throws(
        () => context.StarHubBackup.validateBackup(JSON.stringify(backup), ['0', '1', '2']),
        /não é compatível/
    );
});

test('rejeita favoritos duplicados no arquivo', () => {
    const context = loadBackupModule();
    const backup = validBackup();
    backup.favorites.items.push({ title: 'Teste' });
    assert.throws(
        () => context.StarHubBackup.validateBackup(JSON.stringify(backup), ['0', '1', '2']),
        /duplicados/
    );
});

test('mescla favoritos sem perder os atuais nem duplicar títulos', () => {
    const context = loadBackupModule();
    context.localStorage = storageFixture({
        'user-favorites': JSON.stringify([{ title: 'Original', tags: [] }])
    });
    context.window.localStorage = context.localStorage;
    const backup = context.StarHubBackup.validateBackup(JSON.stringify(validBackup()), ['0', '1', '2']);
    context.StarHubBackup.mergeBackup(backup);
    const merged = JSON.parse(context.localStorage.getItem('user-favorites'));
    assert.deepEqual(merged.map((item) => item.title), ['Original', 'Teste']);
});

test('falha de armazenamento preserva os dados atuais', () => {
    const context = loadBackupModule();
    const original = '[{"title":"Original","tags":[]}]';
    const storage = storageFixture({ 'user-favorites': original });
    storage.setItem = function () {
        throw new Error('Armazenamento cheio');
    };
    context.localStorage = storage;
    context.window.localStorage = storage;
    const backup = context.StarHubBackup.validateBackup(JSON.stringify(validBackup()), ['0', '1', '2']);
    assert.throws(
        () => context.StarHubBackup.mergeBackup(backup),
        /armazenamento/
    );
});
