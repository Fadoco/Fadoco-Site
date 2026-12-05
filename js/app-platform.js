(() => {
    const capacitor = window.Capacitor;
    if (!capacitor || typeof capacitor.getPlatform !== 'function' || capacitor.getPlatform() !== 'android') return;

    const root = document.documentElement;
    root.classList.add('app-android');

    const readSetting = (key) => {
        try {
            return window.localStorage.getItem(key);
        } catch (error) {
            console.warn(`Não foi possível ler a preferência ${key}.`, error);
            return null;
        }
    };

    const textSize = readSetting('starhub-setting-text-size');
    root.dataset.appTextSize = ['small', 'normal', 'large'].includes(textSize) ? textSize : 'small';

    const motionMode = readSetting('starhub-setting-motion');
    const systemPrefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.dataset.appReducedMotion = String(motionMode === 'reduced' || systemPrefersReducedMotion);
    root.dataset.appMotionMode = motionMode === 'reduced' ? 'reduced' : 'system';

    const dataSaver = readSetting('starhub-setting-data-saver');
    root.dataset.appDataSaver = dataSaver === null ? 'true' : String(dataSaver === 'true');

    const contrastMode = readSetting('starhub-setting-contrast');
    root.dataset.appContrast = ['high', 'standard'].includes(contrastMode) ? contrastMode : 'standard';
})();
