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
    root.dataset.appTextSize = ['tiny', 'smaller', 'small', 'normal', 'large'].includes(textSize) ? textSize : 'small';

    const layoutMode = readSetting('starhub-setting-layout');
    root.dataset.appLayout = ['compact', 'standard'].includes(layoutMode) ? layoutMode : 'standard';

    const readingSpacing = readSetting('starhub-setting-reading-spacing');
    root.dataset.appReadingSpacing = ['compact', 'normal', 'relaxed'].includes(readingSpacing)
        ? readingSpacing
        : 'normal';

    const readingWidth = readSetting('starhub-setting-reading-width');
    root.dataset.appReadingWidth = ['narrow', 'standard'].includes(readingWidth)
        ? readingWidth
        : 'standard';

    const motionMode = readSetting('starhub-setting-motion');
    const systemPrefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.dataset.appReducedMotion = String(motionMode === 'reduced' || systemPrefersReducedMotion);
    root.dataset.appMotionMode = motionMode === 'reduced' ? 'reduced' : 'system';

    const dataSaver = readSetting('starhub-setting-data-saver');
    root.dataset.appDataSaver = dataSaver === null ? 'true' : String(dataSaver === 'true');

    const contrastMode = readSetting('starhub-setting-contrast');
    root.dataset.appContrast = ['high', 'standard'].includes(contrastMode) ? contrastMode : 'standard';
})();
