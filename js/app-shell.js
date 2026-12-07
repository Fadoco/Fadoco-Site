(() => {
    const capacitor = window.Capacitor;
    const isAndroid = capacitor && typeof capacitor.getPlatform === 'function' && capacitor.getPlatform() === 'android';

    document.querySelectorAll('iframe[data-src]').forEach((frame) => {
        if (!isAndroid) {
            frame.src = frame.dataset.src;
            frame.removeAttribute('data-src');
            return;
        }

        const container = frame.closest('.video-preview-container') || frame.parentElement;
        if (!container) return;

        frame.dataset.appEmbedState = 'idle';
        const loadButton = document.createElement('button');
        loadButton.className = 'app-media-load';
        loadButton.type = 'button';
        loadButton.textContent = 'Carregar vídeo externo';
        const mediaStatus = document.createElement('p');
        mediaStatus.className = 'app-media-status';
        mediaStatus.setAttribute('role', 'status');
        mediaStatus.setAttribute('aria-live', 'polite');
        container.appendChild(mediaStatus);
        loadButton.addEventListener('click', () => {
            if (!navigator.onLine) {
                mediaStatus.textContent = 'Sem conexão. Conecte-se à internet e tente novamente.';
                return;
            }
            const source = new URL(frame.dataset.src, window.location.href);
            source.searchParams.set('autoplay', '0');
            source.searchParams.set('controls', '1');
            frame.dataset.appEmbedState = 'loading';
            mediaStatus.textContent = 'Carregando vídeo externo…';
            frame.src = source.toString();
            frame.removeAttribute('data-src');
            frame.setAttribute('title', frame.title || 'Vídeo externo');
            frame.addEventListener('load', () => {
                mediaStatus.textContent = 'Vídeo externo carregado. As legendas dependem do conteúdo do YouTube.';
            }, { once: true });
            loadButton.remove();
        });
        container.appendChild(loadButton);
    });

    if (!isAndroid) return;

    document.documentElement.classList.add('app-android');

    const currentPath = decodeURIComponent(window.location.pathname).toLowerCase();
    const isLightNovel = currentPath.includes('/light novel/');
    const isReadingChapter = currentPath.endsWith('/leitura.html');
    const isHomePage = currentPath.endsWith('/index.html') || currentPath.endsWith('/');
    const prefix = isLightNovel ? '../' : './';
    const navigationItems = [
        { label: 'Início', icon: '⌂', path: 'index.html' },
        { label: 'Lore', icon: '✦', path: 'lore.html' },
        { label: 'Gostos', icon: '🎮', path: 'gostos.html' },
        { label: 'Configurações', icon: '⚙', path: 'configuracoes.html' },
    ];
    const isSettingsPage = currentPath.endsWith('/configuracoes.html');

    const createElement = (tagName, className, text) => {
        const element = document.createElement(tagName);
        if (className) element.className = className;
        if (text) element.textContent = text;
        return element;
    };

    const appBar = createElement('header', 'app-topbar');
    const appBrand = createElement('a', 'app-topbar-brand');
    appBrand.href = isReadingChapter ? 'personagem.html' : `${prefix}index.html`;
    appBrand.setAttribute('aria-label', isReadingChapter ? 'Voltar para a Light Novel' : 'Ir para o início');

    if (isHomePage) {
        appBrand.classList.add('app-topbar-brand--home');
        appBrand.append(createElement('span', 'app-topbar-home-title', 'FREQUÊNCIA FADOCO'));
    } else {
        const brandIcon = createElement('span', 'app-topbar-icon', isReadingChapter ? '←' : '✦');
        brandIcon.setAttribute('aria-hidden', 'true');
        const brandText = createElement('span', 'app-topbar-copy');
        brandText.append(
            createElement('span', 'app-topbar-name', isReadingChapter ? 'VOLTAR' : 'STAR HUB'),
            createElement('span', 'app-topbar-page', isReadingChapter ? 'Light Novel' : document.title.split('|')[0].trim())
        );
        appBrand.append(brandIcon, brandText);
    }
    appBar.append(appBrand);

    const navigation = createElement('nav', 'app-bottom-nav');
    navigation.setAttribute('aria-label', 'Navegação do aplicativo');
    navigationItems.forEach((destination) => {
        const link = createElement('a', 'app-nav-item');
        link.href = `${prefix}${destination.path}`;
        link.setAttribute('aria-label', destination.label);

        const icon = createElement('span', 'app-nav-icon', destination.icon);
        icon.setAttribute('aria-hidden', 'true');
        link.append(icon, createElement('span', 'app-nav-label', destination.label));

        const isCurrentPage = currentPath.endsWith(`/${destination.path.toLowerCase()}`)
            || (destination.label === 'Início' && currentPath.endsWith('/'));
        if (isCurrentPage) {
            link.setAttribute('aria-current', 'page');
        }
        navigation.append(link);
    });

    document.body.prepend(appBar);
    document.body.append(navigation);

    document.querySelectorAll('.historia-personagem').forEach((card) => {
        card.classList.add('revealed');
    });

    const networkStatus = createElement('div', 'app-network-status');
    networkStatus.setAttribute('role', 'status');
    networkStatus.setAttribute('aria-live', 'polite');
    networkStatus.hidden = true;
    document.body.append(networkStatus);

    const updateNetworkStatus = () => {
        if (navigator.onLine) {
            networkStatus.hidden = true;
            return;
        }
        networkStatus.hidden = false;
        networkStatus.textContent = 'Sem internet: Lore, capítulos e recursos locais continuam disponíveis. YouTube, redes sociais e atualizações podem não carregar.';
    };
    window.addEventListener('online', updateNetworkStatus);
    window.addEventListener('offline', updateNetworkStatus);
    updateNetworkStatus();

    const main = document.querySelector('main');
    if (main && main.querySelector('.app-dashboard')) {
        main.classList.add('app-dashboard-active');
    }

    if (isSettingsPage) {
        const settingsContent = document.querySelector('[data-app-settings]');
        const settingsFallback = document.querySelector('[data-settings-fallback]');
        const updateButton = document.getElementById('app-check-updates');
        const versionLabel = document.getElementById('app-version-label');
        const textSizeControl = document.getElementById('app-text-size');
        const motionControl = document.getElementById('app-motion-mode');
        const dataSaverControl = document.getElementById('app-data-saver');
        const contrastControl = document.getElementById('app-contrast-mode');
        const layoutControl = document.getElementById('app-layout-mode');
        const readingSpacingControl = document.getElementById('app-reading-spacing');
        const readingWidthControl = document.getElementById('app-reading-width');
        const exportButton = document.getElementById('app-export-backup');
        const importInput = document.getElementById('app-import-backup');
        const backupStatus = document.getElementById('app-backup-status');
        if (settingsContent) settingsContent.hidden = false;
        if (settingsFallback) settingsFallback.hidden = true;

        const saveSetting = (key, value) => {
            try {
                window.localStorage.setItem(key, value);
                return true;
            } catch (error) {
                console.error(`Não foi possível salvar a preferência ${key}.`, error);
                return false;
            }
        };

        if (textSizeControl) {
            textSizeControl.value = document.documentElement.dataset.appTextSize || 'small';
            textSizeControl.addEventListener('change', () => {
                if (!['tiny', 'smaller', 'small', 'normal', 'large'].includes(textSizeControl.value)) return;
                document.documentElement.dataset.appTextSize = textSizeControl.value;
                saveSetting('starhub-setting-text-size', textSizeControl.value);
            });
        }

        if (layoutControl) {
            layoutControl.value = document.documentElement.dataset.appLayout || 'standard';
            layoutControl.addEventListener('change', () => {
                if (!['standard', 'compact'].includes(layoutControl.value)) return;
                document.documentElement.dataset.appLayout = layoutControl.value;
                saveSetting('starhub-setting-layout', layoutControl.value);
            });
        }

        if (readingSpacingControl) {
            readingSpacingControl.value = document.documentElement.dataset.appReadingSpacing || 'normal';
            readingSpacingControl.addEventListener('change', () => {
                if (!['compact', 'normal', 'relaxed'].includes(readingSpacingControl.value)) return;
                document.documentElement.dataset.appReadingSpacing = readingSpacingControl.value;
                saveSetting('starhub-setting-reading-spacing', readingSpacingControl.value);
            });
        }

        if (readingWidthControl) {
            readingWidthControl.value = document.documentElement.dataset.appReadingWidth || 'standard';
            readingWidthControl.addEventListener('change', () => {
                if (!['narrow', 'standard'].includes(readingWidthControl.value)) return;
                document.documentElement.dataset.appReadingWidth = readingWidthControl.value;
                saveSetting('starhub-setting-reading-width', readingWidthControl.value);
            });
        }

        if (motionControl) {
            motionControl.value = document.documentElement.dataset.appMotionMode || 'system';
            motionControl.addEventListener('change', () => {
                if (!['system', 'reduced'].includes(motionControl.value)) return;
                const mode = motionControl.value;
                const systemPrefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
                document.documentElement.dataset.appMotionMode = mode;
                document.documentElement.dataset.appReducedMotion = String(
                    mode === 'reduced' || (mode === 'system' && systemPrefersReducedMotion)
                );
                saveSetting('starhub-setting-motion', mode);
            });
        }

        if (dataSaverControl) {
            dataSaverControl.checked = document.documentElement.dataset.appDataSaver !== 'false';
            dataSaverControl.addEventListener('change', () => {
                document.documentElement.dataset.appDataSaver = String(dataSaverControl.checked);
                saveSetting('starhub-setting-data-saver', String(dataSaverControl.checked));
            });
        }

        if (contrastControl) {
            contrastControl.value = document.documentElement.dataset.appContrast || 'standard';
            contrastControl.addEventListener('change', () => {
                if (!['standard', 'high'].includes(contrastControl.value)) return;
                document.documentElement.dataset.appContrast = contrastControl.value;
                saveSetting('starhub-setting-contrast', contrastControl.value);
            });
        }

        const knownChapterIds = async () => {
            try {
                const response = await fetch('light novel/capitulos/lista_capitulos.json');
                if (!response.ok) throw new Error('Lista de capítulos indisponível.');
                const data = await response.json();
                return Array.isArray(data.capitulos)
                    ? data.capitulos.map((chapter) => String(chapter.id))
                    : [];
            } catch (error) {
                console.warn('Não foi possível carregar IDs conhecidos dos capítulos.', error);
                return ['0', '1', '2'];
            }
        };

        const setBackupStatus = (message, isError = false) => {
            if (!backupStatus) return;
            backupStatus.textContent = message;
            backupStatus.dataset.state = isError ? 'error' : 'success';
        };

        if (exportButton) {
            exportButton.addEventListener('click', async () => {
                try {
                    const ids = await knownChapterIds();
                    const backup = window.StarHubBackup.collectBackup(ids);
                    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8' });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = 'star-hub-backup.json';
                    document.body.appendChild(link);
                    link.click();
                    link.remove();
                    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    setBackupStatus('Exportação concluída. O arquivo foi criado neste dispositivo.');
                } catch (error) {
                    setBackupStatus(error instanceof Error ? error.message : 'Não foi possível exportar os dados.', true);
                }
            });
        }

        if (importInput) {
            importInput.addEventListener('change', async () => {
                const file = importInput.files && importInput.files[0];
                if (!file) return;
                try {
                    if (file.size > window.StarHubBackup.MAX_FILE_SIZE) {
                        throw new Error('O arquivo excede o tamanho máximo permitido de 2 MB.');
                    }
                    const text = await file.text();
                    const ids = await knownChapterIds();
                    const backup = window.StarHubBackup.validateBackup(text, ids);
                    if (!window.confirm('Importar este arquivo mesclará os favoritos e o progresso encontrados. Os dados atuais não serão apagados. Deseja continuar?')) {
                        setBackupStatus('Importação cancelada. Nenhum dado foi alterado.');
                        return;
                    }
                    window.StarHubBackup.mergeBackup(backup);
                    setBackupStatus('Importação concluída. Favoritos duplicados foram evitados.');
                    window.dispatchEvent(new Event('starhub:backup-imported'));
                } catch (error) {
                    setBackupStatus(error instanceof Error ? error.message : 'Não foi possível importar o arquivo.', true);
                } finally {
                    importInput.value = '';
                }
            });
        }

        if (updateButton) {
            updateButton.addEventListener('click', () => {
                window.dispatchEvent(new Event('starhub:check-update'));
            });
        }

        const plugin = capacitor.Plugins && capacitor.Plugins.AppUpdate;
        if (versionLabel && plugin && typeof plugin.getAppVersion === 'function') {
            plugin.getAppVersion()
                .then((appVersion) => {
                    versionLabel.textContent = `Versão instalada: ${appVersion.versionName}`;
                })
                .catch((error) => {
                    console.error('Não foi possível consultar a versão do Star Hub.', error);
                    versionLabel.textContent = 'Não foi possível consultar a versão instalada.';
                });
        } else if (versionLabel) {
            versionLabel.textContent = 'Informações de versão indisponíveis.';
        }
    }

    const registerBackButton = (appPlugin) => {
        if (!appPlugin || typeof appPlugin.addListener !== 'function') {
            console.error('O recurso do botão Voltar não está disponível: plugin App não encontrado.');
            return;
        }

        appPlugin.addListener('backButton', ({ canGoBack }) => {
            const openDialog = document.querySelector('dialog[open]');
            if (openDialog) {
                openDialog.close();
                return;
            }

            if (typeof window.closeActiveOverlay === 'function' && window.closeActiveOverlay()) return;

            if (canGoBack && window.history.length > 1) {
                window.history.back();
            } else if (!isHomePage) {
                window.location.href = `${prefix}index.html`;
            } else if (typeof appPlugin.exitApp === 'function') {
                appPlugin.exitApp().catch((error) => {
                    console.error('Não foi possível fechar o aplicativo pelo botão Voltar.', error);
                });
            } else {
                console.error('O plugin App não oferece suporte para fechar o aplicativo.');
            }
        }).catch((error) => {
            console.error('Não foi possível registrar o botão Voltar do Android.', error);
        });
    };

    const registeredAppPlugin = capacitor.Plugins && capacitor.Plugins.App;
    const appPlugin = registeredAppPlugin || (
        typeof capacitor.registerPlugin === 'function' ? capacitor.registerPlugin('App') : null
    );
    registerBackButton(appPlugin);
})();
