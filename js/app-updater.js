(() => {
    const capacitor = window.Capacitor;
    if (!capacitor || capacitor.getPlatform() !== 'android') return;

    document.documentElement.classList.add('app-android');

    const plugin = capacitor.Plugins && capacitor.Plugins.AppUpdate;
    if (!plugin) {
        console.error('O plugin nativo de atualização do Star Hub não está disponível.');
        return;
    }

    const manifestUrl = 'https://fadoco.github.io/Fadoco-Site/updates/version.json';
    const apkHost = 'fadoco.github.io';
    const apkPath = '/Fadoco-Site/updates/Fadoco-Star-Hub.apk';
    const checkInterval = 15 * 60 * 1000;
    const checkStorageKey = 'star-hub-update-last-check';
    let activeUpdate = null;
    let downloaded = false;
    let checking = false;

    const updateButton = document.createElement('button');
    updateButton.className = 'app-update-check';
    updateButton.type = 'button';
    updateButton.textContent = 'Verificar atualizações';
    updateButton.setAttribute('aria-describedby', 'app-update-status');

    const liveStatus = document.createElement('span');
    liveStatus.id = 'app-update-status';
    liveStatus.className = 'app-update-visually-hidden';
    liveStatus.setAttribute('role', 'status');
    liveStatus.setAttribute('aria-live', 'polite');

    const dialog = document.createElement('dialog');
    dialog.className = 'app-update-dialog';
    dialog.setAttribute('aria-labelledby', 'app-update-title');

    const title = document.createElement('h2');
    title.id = 'app-update-title';
    title.textContent = 'Atualização do Star Hub';

    const versionLabel = document.createElement('p');
    versionLabel.className = 'app-update-version';

    const notes = document.createElement('p');
    notes.className = 'app-update-notes';

    const progress = document.createElement('progress');
    progress.className = 'app-update-progress';
    progress.max = 100;
    progress.hidden = true;
    progress.setAttribute('aria-label', 'Progresso do download');

    const dialogStatus = document.createElement('p');
    dialogStatus.className = 'app-update-message';
    dialogStatus.setAttribute('role', 'status');
    dialogStatus.setAttribute('aria-live', 'polite');

    const actions = document.createElement('div');
    actions.className = 'app-update-actions';

    const primaryButton = document.createElement('button');
    primaryButton.className = 'app-update-primary';
    primaryButton.type = 'button';

    const dismissButton = document.createElement('button');
    dismissButton.className = 'app-update-dismiss';
    dismissButton.type = 'button';
    dismissButton.textContent = 'Agora não';

    actions.append(primaryButton, dismissButton);
    dialog.append(title, versionLabel, notes, progress, dialogStatus, actions);
    document.body.append(updateButton, liveStatus, dialog);

    const parseVersion = (value) => {
        if (typeof value !== 'string' || !/^\d+\.\d+\.\d+$/.test(value)) return null;
        const parts = value.split('.').map(Number);
        return parts.every(Number.isSafeInteger) ? parts : null;
    };

    const compareVersions = (candidate, current) => {
        const next = parseVersion(candidate);
        const installed = parseVersion(current);
        if (!next || !installed) {
            throw new Error('A versão instalada ou publicada não segue o formato X.Y.Z.');
        }

        for (let index = 0; index < next.length; index += 1) {
            if (next[index] !== installed[index]) return next[index] > installed[index] ? 1 : -1;
        }
        return 0;
    };

    const getUpdate = async () => {
        const installed = await plugin.getAppVersion();
        if (typeof installed.versionName !== 'string' || !Number.isSafeInteger(installed.versionCode)) {
            throw new Error('Não foi possível ler a versão instalada do aplicativo.');
        }

        let response;
        try {
            response = await fetch(`${manifestUrl}?t=${Date.now()}`, { cache: 'no-store' });
        } catch (error) {
            throw new Error('Não foi possível consultar atualizações. Verifique a conexão com a internet.', { cause: error });
        }

        if (response.status === 404) return null;
        if (!response.ok) {
            throw new Error(`O servidor de atualizações respondeu com erro ${response.status}.`);
        }

        let manifest;
        try {
            manifest = await response.json();
        } catch (error) {
            throw new Error('O manifesto de atualização não contém JSON válido.', { cause: error });
        }

        const publishedVersion = parseVersion(manifest.version);
        if (!publishedVersion
            || !Number.isSafeInteger(manifest.versionCode)
            || manifest.versionCode < 1
            || typeof manifest.url !== 'string'
            || typeof manifest.sha256 !== 'string'
            || !/^[a-f0-9]{64}$/i.test(manifest.sha256)
            || typeof manifest.notes !== 'string') {
            throw new Error('O manifesto de atualização contém informações inválidas.');
        }

        const url = new URL(manifest.url);
        if (url.protocol !== 'https:'
            || url.hostname !== apkHost
            || url.pathname !== apkPath
            || url.searchParams.get('v') !== String(manifest.versionCode)
            || [...url.searchParams.keys()].length !== 1
            || url.hash) {
            throw new Error('O link do APK no manifesto não é válido.');
        }

        const versionComparison = compareVersions(manifest.version, installed.versionName);
        const codeIsNewer = manifest.versionCode > installed.versionCode;
        if ((versionComparison > 0) !== codeIsNewer) {
            throw new Error('A versão e o código de versão publicados são inconsistentes.');
        }
        if (!codeIsNewer) return null;

        return {
            version: manifest.version,
            versionCode: manifest.versionCode,
            url: url.toString(),
            sha256: manifest.sha256,
            notes: manifest.notes,
        };
    };

    const openDialog = () => {
        if (!dialog.open) dialog.showModal();
        primaryButton.focus();
    };

    const showMessage = (message) => {
        liveStatus.textContent = message;
        dialogStatus.textContent = message;
    };

    const showUpdate = (update) => {
        const alreadyDownloaded = activeUpdate
            && activeUpdate.versionCode === update.versionCode
            && downloaded;
        activeUpdate = update;
        downloaded = Boolean(alreadyDownloaded);
        dialog.classList.add('app-update-dialog--available');
        title.textContent = 'Nova atualização disponível';
        versionLabel.textContent = `Versão ${update.version}`;
        notes.textContent = update.notes || 'Uma nova versão do Star Hub está pronta.';
        progress.hidden = true;
        progress.removeAttribute('value');
        primaryButton.hidden = false;
        primaryButton.textContent = downloaded ? 'Instalar atualização' : 'Atualizar agora';
        primaryButton.disabled = false;
        dismissButton.hidden = false;
        dismissButton.textContent = 'Agora não';
        showMessage(downloaded
            ? 'A atualização já foi baixada e verificada.'
            : 'O Android pedirá confirmação antes de instalar.');
        openDialog();
    };

    const showDialogMessage = (heading, message) => {
        activeUpdate = null;
        dialog.classList.remove('app-update-dialog--available');
        title.textContent = heading;
        versionLabel.textContent = '';
        notes.textContent = '';
        progress.hidden = true;
        primaryButton.hidden = true;
        dismissButton.textContent = 'Fechar';
        showMessage(message);
        openDialog();
    };

    const readLastCheck = () => {
        try {
            return Number(localStorage.getItem(checkStorageKey)) || 0;
        } catch (error) {
            console.warn('Não foi possível ler a frequência de verificação de atualizações.', error);
            return 0;
        }
    };

    const saveLastCheck = () => {
        try {
            localStorage.setItem(checkStorageKey, String(Date.now()));
        } catch (error) {
            console.warn('Não foi possível salvar a frequência de verificação de atualizações.', error);
        }
    };

    const checkForUpdate = async (manual = false) => {
        if (checking) return;
        if (!manual && Date.now() - readLastCheck() < checkInterval) return;

        checking = true;
        saveLastCheck();
        if (manual) {
            updateButton.disabled = true;
            liveStatus.textContent = 'Consultando atualizações.';
        }

        try {
            const update = await getUpdate();
            if (update) {
                showUpdate(update);
            } else if (manual) {
                showDialogMessage('Star Hub atualizado', 'Você já está usando a versão mais recente.');
            }
        } catch (error) {
            console.error('Falha ao verificar atualizações do Star Hub:', error);
            if (manual) {
                showDialogMessage('Não foi possível verificar', error.message);
            }
        } finally {
            checking = false;
            updateButton.disabled = false;
        }
    };

    const installUpdate = async () => {
        if (!activeUpdate) return;
        primaryButton.disabled = true;

        try {
            if (!downloaded) {
                progress.hidden = false;
                progress.removeAttribute('value');
                showMessage('Baixando e verificando a atualização…');
                await plugin.downloadUpdate({ url: activeUpdate.url, sha256: activeUpdate.sha256 });
                downloaded = true;
            }

            const result = await plugin.installDownloadedUpdate();
            if (result.status === 'permission_required') {
                showMessage('Permita a instalação nesta tela de configurações. Depois, volte ao Star Hub e toque em Instalar atualização.');
                primaryButton.textContent = 'Instalar atualização';
                primaryButton.disabled = false;
                return;
            }

            showMessage('Confirme a instalação na janela do Android.');
            primaryButton.hidden = true;
        } catch (error) {
            console.error('Falha ao instalar atualização do Star Hub:', error);
            showMessage(error.message || 'Não foi possível instalar a atualização.');
            primaryButton.disabled = false;
        }
    };

    updateButton.addEventListener('click', () => checkForUpdate(true));
    primaryButton.addEventListener('click', installUpdate);
    dismissButton.addEventListener('click', () => dialog.close());

    if (typeof plugin.addListener === 'function') {
        plugin.addListener('downloadProgress', ({ downloaded: received, total }) => {
            if (total > 0) {
                progress.value = Math.min(100, Math.round((received / total) * 100));
                showMessage(`Baixando atualização: ${progress.value}%`);
            } else {
                progress.removeAttribute('value');
                showMessage('Baixando atualização…');
            }
        }).catch((error) => console.error('Não foi possível acompanhar o download da atualização:', error));

        plugin.addListener('appResumed', () => checkForUpdate(false))
            .catch((error) => console.error('Não foi possível acompanhar o retorno ao Star Hub:', error));
    }

    checkForUpdate(false);
})();
