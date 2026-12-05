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
        loadButton.addEventListener('click', () => {
            const source = new URL(frame.dataset.src, window.location.href);
            source.searchParams.set('autoplay', '0');
            source.searchParams.set('controls', '1');
            frame.dataset.appEmbedState = 'loading';
            frame.src = source.toString();
            frame.removeAttribute('data-src');
            frame.setAttribute('title', frame.title || 'Vídeo externo');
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
                if (!['small', 'normal', 'large'].includes(textSizeControl.value)) return;
                document.documentElement.dataset.appTextSize = textSizeControl.value;
                saveSetting('starhub-setting-text-size', textSizeControl.value);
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
