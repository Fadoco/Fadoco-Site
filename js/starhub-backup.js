(function () {
    'use strict';

    const SCHEMA = 'starhub-backup';
    const VERSION = 1;
    const MAX_FILE_SIZE = 2 * 1024 * 1024;
    const MAX_FAVORITES = 1000;

    function isPlainObject(value) {
        return value !== null && typeof value === 'object' && !Array.isArray(value);
    }

    function readText(key) {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            throw new Error('Não foi possível acessar os dados deste dispositivo.');
        }
    }

    function writeText(key, value) {
        try {
            window.localStorage.setItem(key, value);
            return true;
        } catch (error) {
            throw new Error('O armazenamento está cheio ou não permitiu salvar os dados.');
        }
    }

    function sanitizeFavorite(value) {
        if (!isPlainObject(value) || typeof value.title !== 'string' || value.title.trim() === '') {
            throw new Error('Há um favorito com título ausente ou inválido.');
        }
        const allowed = ['title', 'desc', 'img', 'tags', 'categoryClass', 'favoritoTag'];
        Object.keys(value).forEach((key) => {
            if (!allowed.includes(key)) throw new Error('Há um campo inesperado em um favorito.');
        });
        const favorite = {};
        allowed.forEach((key) => {
            if (!Object.prototype.hasOwnProperty.call(value, key)) return;
            const item = value[key];
            if (key === 'title' || key === 'desc' || key === 'img' || key === 'categoryClass' || key === 'favoritoTag') {
                if (item !== null && typeof item !== 'string') {
                    throw new Error(`O campo "${key}" de um favorito tem tipo inválido.`);
                }
                favorite[key] = item;
            } else if (key === 'tags') {
                if (!Array.isArray(item) || item.length > 100 || item.some((tag) => typeof tag !== 'string')) {
                    throw new Error('As tags de um favorito têm formato inválido.');
                }
                favorite[key] = item;
            }
        });
        favorite.title = favorite.title.trim();
        if (favorite.title.length > 200) throw new Error('Um título de favorito é muito longo.');
        return favorite;
    }

    function validateBackup(text, knownChapterIds) {
        if (typeof text !== 'string') throw new Error('O arquivo selecionado não contém texto JSON.');
        if (text.length > MAX_FILE_SIZE) throw new Error('O arquivo excede o tamanho máximo permitido de 2 MB.');

        let data;
        try {
            data = JSON.parse(text);
        } catch (error) {
            throw new Error('O arquivo não contém JSON válido.');
        }

        if (!isPlainObject(data)) throw new Error('O conteúdo principal do arquivo é inválido.');
        Object.keys(data).forEach((key) => {
            if (!['schema', 'version', 'exportedAt', 'favorites', 'reading'].includes(key)) {
                throw new Error('O arquivo contém estruturas inesperadas.');
            }
        });
        if (data.schema !== SCHEMA) throw new Error('Este não é um arquivo de backup do Star Hub.');
        if (data.version !== VERSION) throw new Error('A versão deste arquivo de backup não é compatível.');
        if (data.exportedAt !== undefined && typeof data.exportedAt !== 'string') {
            throw new Error('A data de exportação tem formato inválido.');
        }
        if (!isPlainObject(data.favorites) || !Array.isArray(data.favorites.items)
            || !isPlainObject(data.reading) || !Array.isArray(data.reading.chapters)) {
            throw new Error('A estrutura de favoritos ou leitura está incompleta.');
        }
        Object.keys(data.favorites).forEach((key) => {
            if (key !== 'items') throw new Error('Há uma estrutura inesperada em favoritos.');
        });
        Object.keys(data.reading).forEach((key) => {
            if (!['lastChapter', 'chapters'].includes(key)) throw new Error('Há uma estrutura inesperada em leitura.');
        });
        if (data.favorites.items.length > MAX_FAVORITES) throw new Error('O arquivo contém favoritos demais.');

        const favorites = data.favorites.items.map(sanitizeFavorite);
        const seen = new Set();
        favorites.forEach((favorite) => {
            if (seen.has(favorite.title)) throw new Error('O arquivo contém favoritos duplicados.');
            seen.add(favorite.title);
        });

        if (data.reading.chapters.length > 100) throw new Error('O arquivo contém progresso demais.');
        const known = new Set((knownChapterIds || []).map(String));
        const chapters = [];
        const seenIds = new Set();
        data.reading.chapters.forEach((entry) => {
            if (!isPlainObject(entry) || typeof entry.id !== 'string' || typeof entry.progress !== 'number'
                || !Number.isFinite(entry.progress) || entry.progress < 0 || entry.progress > 1) {
                throw new Error('Há uma posição de leitura com formato inválido.');
            }
            Object.keys(entry).forEach((key) => {
                if (!['id', 'progress'].includes(key)) throw new Error('Há uma estrutura inesperada no progresso de leitura.');
            });
            if (known.size > 0 && !known.has(entry.id)) throw new Error(`O capítulo "${entry.id}" não pertence ao Star Hub.`);
            if (seenIds.has(entry.id)) throw new Error('O arquivo contém capítulos duplicados.');
            seenIds.add(entry.id);
            chapters.push({ id: entry.id, progress: entry.progress });
        });

        if (data.reading.lastChapter !== null && (typeof data.reading.lastChapter !== 'string'
            || (known.size > 0 && !known.has(data.reading.lastChapter)))) {
            throw new Error('O último capítulo informado é inválido.');
        }

        return {
            schema: SCHEMA,
            version: VERSION,
            favorites: { items: favorites },
            reading: { lastChapter: data.reading.lastChapter, chapters }
        };
    }

    function collectBackup(knownChapterIds) {
        let currentFavorites = [];
        try {
            const parsed = JSON.parse(readText('user-favorites') || '[]');
            if (Array.isArray(parsed)) currentFavorites = parsed;
        } catch (error) {
            throw new Error('Não foi possível ler os favoritos salvos. Nenhum dado foi alterado.');
        }

        const sanitized = [];
        currentFavorites.forEach((favorite) => {
            if (isPlainObject(favorite) && typeof favorite.title === 'string') {
                try {
                    sanitized.push(sanitizeFavorite(favorite));
                } catch (error) {
                    // Ignore only malformed legacy favorites while exporting known valid entries.
                }
            }
        });

        const chapters = [];
        (knownChapterIds || []).forEach((id) => {
            const raw = readText(`starhub_reading_progress_${id}`);
            if (raw !== null) {
                const progress = Number(raw);
                if (Number.isFinite(progress) && progress >= 0 && progress <= 1) {
                    chapters.push({ id: String(id), progress });
                }
            }
        });
        const lastChapter = readText('starhub_last_chapter');

        return {
            schema: SCHEMA,
            version: VERSION,
            exportedAt: new Date().toISOString(),
            favorites: { items: sanitized },
            reading: { lastChapter: lastChapter || null, chapters }
        };
    }

    function mergeFavorites(currentText, incoming) {
        let current = [];
        try {
            const parsed = JSON.parse(currentText || '[]');
            if (Array.isArray(parsed)) current = parsed;
        } catch (error) {
            throw new Error('Os favoritos atuais estão corrompidos. Faça uma cópia antes de tentar importar.');
        }
        const merged = current.slice();
        incoming.forEach((favorite) => {
            if (!merged.some((item) => isPlainObject(item) && item.title === favorite.title)) {
                merged.push(favorite);
            }
        });
        return merged;
    }

    function mergeBackup(incoming, knownChapterIds) {
        const keys = ['user-favorites', 'starhub_last_chapter'];
        incoming.reading.chapters.forEach((entry) => keys.push(`starhub_reading_progress_${entry.id}`));
        const snapshot = new Map();
        keys.forEach((key) => snapshot.set(key, readText(key)));

        const restore = () => {
            snapshot.forEach((value, key) => {
                try {
                    if (value === null) window.localStorage.removeItem(key);
                    else window.localStorage.setItem(key, value);
                } catch (error) {
                    console.error(`Não foi possível restaurar o dado "${key}" após uma falha de importação.`, error);
                }
            });
        };

        try {
            const currentFavoritesText = readText('user-favorites');
            const favorites = mergeFavorites(currentFavoritesText, incoming.favorites.items);
            writeText('user-favorites', JSON.stringify(favorites));

            incoming.reading.chapters.forEach((entry) => {
                writeText(`starhub_reading_progress_${entry.id}`, String(entry.progress));
            });
            if (incoming.reading.lastChapter) {
                writeText('starhub_last_chapter', incoming.reading.lastChapter);
            }
        } catch (error) {
            restore();
            throw error instanceof Error ? error : new Error('Falha ao importar e restaurar os dados.');
        }
        return true;
    }

    globalThis.StarHubBackup = {
        SCHEMA,
        VERSION,
        MAX_FILE_SIZE,
        validateBackup,
        collectBackup,
        mergeBackup
    };
})();
