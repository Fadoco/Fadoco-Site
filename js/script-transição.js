/**
 * STAR HUB - SISTEMA DE CARREGAMENTO, TRANSIÇÃO E CORE UI
 * v1.0.1 - Bug fixes
 */

// --- 1. GESTÃO DE OVERLAY E LIGHTBOX (CORE UI) ---
let lastOverlayTrigger = null;
const overlayFocusableSelector = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

window.openAccessibleOverlay = function(overlay, trigger = document.activeElement) {
    if (!overlay) return;
    lastOverlayTrigger = trigger;
    overlay.style.display = 'flex';
    overlay.setAttribute('aria-hidden', 'false');
    overlay.setAttribute('aria-modal', 'true');
    const focusTarget = overlay.querySelector('.close-overlay') || overlay.querySelector(overlayFocusableSelector);
    (focusTarget || overlay).focus();
};

window.closeAccessibleOverlay = function(overlay) {
    if (!overlay) return;
    overlay.style.display = 'none';
    overlay.setAttribute('aria-hidden', 'true');
    if (lastOverlayTrigger && lastOverlayTrigger.isConnected && typeof lastOverlayTrigger.focus === 'function') {
        lastOverlayTrigger.focus();
    }
    lastOverlayTrigger = null;
};

/**
 * Ampliar imagem ou vídeo em overlay expandido
 * @param {Element} elemento - Elemento (img, video, ou button com expand-btn)
 */
window.ampliarImagem = function(elemento) {
    if (!elemento) return;
    const overlay = document.getElementById('overlay');
    const conteudo = document.getElementById('conteudo-expandido');
    conteudo.innerHTML = '';

    let midiaOriginal = elemento.classList.contains('expand-btn') 
        ? elemento.parentElement.querySelector('img, video') 
        : (elemento.tagName === 'IMG' || elemento.tagName === 'VIDEO' ? elemento : null);

    if (midiaOriginal) {
        const clone = midiaOriginal.cloneNode(true);
        clone.style.display = 'block';
        clone.classList.remove('mini-img');

        // Esconde a mídia e remove o brilho inicial
        clone.style.opacity = '0';
        clone.style.transition = 'opacity 0.3s ease-in-out';

        if (clone.tagName === 'VIDEO') {
            const isApp = document.documentElement.classList.contains('app-android');
            clone.autoplay = !isApp;
            clone.controls = true;
            if (isApp) clone.removeAttribute('autoplay');
            // Só revela o vídeo e o neon quando o primeiro frame for carregado
            clone.onloadeddata = () => {
                clone.style.opacity = '1';
            };
        } else {
            // Para imagens, verifica se já está no cache ou aguarda o load
            if (clone.complete) {
                clone.style.opacity = '1';
            } else {
                clone.onload = () => { clone.style.opacity = '1'; };
            }
        }

        conteudo.appendChild(clone);
        const trigger = elemento.matches?.('button, a, [tabindex]') ? elemento : elemento.closest?.('.arte-card, .gostos-card')?.querySelector('.expand-btn, .fav-toggle');
        openAccessibleOverlay(overlay, trigger || document.activeElement);
    }
};

/**
 * Ampliar card de gosstos em overlay
 * @param {Element} elemento - Card element
 */
window.ampliarCard = function(elemento) {
    const overlay = document.getElementById('overlay');
    const conteudo = document.getElementById('conteudo-expandido');
    conteudo.innerHTML = '';
    const card = elemento.closest('.gostos-card');
    const title = card.querySelector('h3')?.innerText.trim() || "";

    if (title === "Boku no Pico") {
        const video = document.createElement('video');
        video.src = 'img/esqueleto.mp4';
        const isApp = document.documentElement.classList.contains('app-android');
        video.autoplay = !isApp;
        video.loop = !isApp;
        video.controls = true;
        if (isApp) video.removeAttribute('autoplay');
        video.className = 'boku-video';
        const text = document.createElement('div');
        text.className = 'shaking-text';
        text.innerText = 'Porque você clicou?';
        conteudo.append(video, text);
        conteudo.style.width = '100vw'; conteudo.style.height = '100vh';
        openAccessibleOverlay(overlay, elemento.querySelector?.('.expand-btn') || document.activeElement);
        return;
    }

    const clone = card.cloneNode(true);
    clone.removeAttribute('onclick');
    const imgContainer = clone.querySelector('.card-img-container');
    if (imgContainer) {
        imgContainer.style.cursor = 'zoom-in';
        imgContainer.onclick = (e) => { e.stopPropagation(); analisarImagem(imgContainer); };
    }
    conteudo.append(clone);
    conteudo.style.width = conteudo.style.height = '';
    openAccessibleOverlay(overlay, elemento.querySelector?.('.expand-btn, .fav-toggle') || document.activeElement);
};

/**
 * Analisar imagem em modo zoom
 * @param {Element} imageContainer - Container com a imagem
 */
window.analisarImagem = function(imageContainer) {
    const conteudo = document.getElementById('conteudo-expandido');
    const originalImg = imageContainer.querySelector('img');
    if (!originalImg) return;
    const clone = originalImg.cloneNode(true);
    clone.className = 'img-analise';
    conteudo.innerHTML = '';
    conteudo.appendChild(clone);
};

/**
 * Fechar overlay de ampliação
 */
window.fecharAmpliacao = function() {
    const overlay = document.getElementById('overlay');
    const conteudo = document.getElementById('conteudo-expandido');
    document.body.classList.remove('no-scroll');
    if (conteudo) {
        conteudo.style.width = conteudo.style.height = '';
        conteudo.innerHTML = '';
    }
    closeAccessibleOverlay(overlay);
};

/**
 * Fechar overlay de favoritos
 */
window.fecharFavoritos = function() {
    const favOverlay = document.getElementById('favorites-overlay');
    if (favOverlay) closeAccessibleOverlay(favOverlay);
    document.body.classList.remove('no-scroll');
    window.dispatchEvent(new Event('scroll')); // Atualiza botão back-to-top
};

window.closeActiveOverlay = function() {
    const expandedOverlay = document.getElementById('overlay');
    const favoritesOverlay = document.getElementById('favorites-overlay');
    if (expandedOverlay?.getAttribute('aria-hidden') === 'false') {
        fecharAmpliacao();
        return true;
    }
    if (favoritesOverlay?.getAttribute('aria-hidden') === 'false') {
        fecharFavoritos();
        return true;
    }
    return false;
};

document.addEventListener('keydown', (event) => {
    const expandedOverlay = document.getElementById('overlay');
    const favoritesOverlay = document.getElementById('favorites-overlay');
    const overlay = expandedOverlay?.getAttribute('aria-hidden') === 'false'
        ? expandedOverlay
        : favoritesOverlay?.getAttribute('aria-hidden') === 'false' ? favoritesOverlay : null;
    if (!overlay) return;

    if (event.key === 'Escape') {
        event.preventDefault();
        window.closeActiveOverlay();
        return;
    }

    if (event.key !== 'Tab') return;
    const focusable = Array.from(overlay.querySelectorAll(overlayFocusableSelector))
        .filter((element) => element.getClientRects().length > 0);
    if (focusable.length === 0) {
        event.preventDefault();
        overlay.focus();
        return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
});

document.addEventListener('DOMContentLoaded', () => {
    let revealCheckScheduled = false;
    const revealVisibleSections = () => {
        if (!document.body.classList.contains('site-loaded')) return;
        document.querySelectorAll('.reveal-section:not(.revealed)').forEach((section) => {
            const rect = section.getBoundingClientRect();
            if (rect.bottom > 0 && rect.top < window.innerHeight) {
                section.classList.add('revealed');
                window.revealObserver?.unobserve(section);
            }
        });
    };
    const scheduleRevealCheck = () => {
        if (revealCheckScheduled) return;
        revealCheckScheduled = true;
        window.requestAnimationFrame(() => {
            revealCheckScheduled = false;
            revealVisibleSections();
        });
    };
    window.addEventListener('scroll', scheduleRevealCheck, { passive: true });
    window.addEventListener('resize', scheduleRevealCheck);

    if (document.documentElement.classList.contains('app-android')) {
        const root = document.documentElement;
        const motionMode = root.dataset.appMotionMode || 'system';
        const prefersReducedMotion = motionMode === 'reduced'
            || (motionMode === 'system' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        const transitionOverlay = document.getElementById('hyperspace');
        const loadingVideo = transitionOverlay?.querySelector('.loading-video');
        const disableVideo = (video) => {
            if (!video) return;
            video.pause();
            video.hidden = true;
            video.removeAttribute('autoplay');
            video.removeAttribute('loop');
            video.querySelectorAll('source').forEach((source) => {
                source.removeAttribute('src');
                source.removeAttribute('data-src');
            });
            video.removeAttribute('src');
            video.load();
        };

        document.querySelectorAll('video.background').forEach(disableVideo);
        document.querySelectorAll('video:not(.background):not(.loading-video)').forEach((video) => {
            video.pause();
            video.autoplay = false;
            video.removeAttribute('autoplay');
            video.controls = true;
            if (root.dataset.appDataSaver === 'true') video.preload = 'none';
        });

        if (loadingVideo && !prefersReducedMotion) {
            loadingVideo.hidden = false;
            let hasDeferredSource = false;
            loadingVideo.querySelectorAll('source[data-src]').forEach((source) => {
                source.src = source.dataset.src;
                source.removeAttribute('data-src');
                hasDeferredSource = true;
            });
            if (hasDeferredSource || loadingVideo.querySelector('source[src]') || loadingVideo.getAttribute('src')) {
                loadingVideo.load();
                loadingVideo.play().catch((error) => {
                    console.warn('Não foi possível iniciar o vídeo da tela de carregamento:', error);
                });
            }
        } else {
            disableVideo(loadingVideo);
        }

        window.revealObserver = typeof IntersectionObserver === 'function'
            ? new IntersectionObserver((entries) => {
                if (!document.body.classList.contains('site-loaded')) return;
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('revealed');
                        window.revealObserver.unobserve(entry.target);
                    }
                });
            }, { rootMargin: '0px 0px 160px 0px', threshold: 0 })
            : null;

        document.querySelectorAll('.reveal-section').forEach((section) => {
            if (window.revealObserver) window.revealObserver.observe(section);
        });

        const loadingDelay = prefersReducedMotion ? 0 : 1200;
        window.setTimeout(() => {
            transitionOverlay?.classList.add('finished');
            window.setTimeout(() => {
                document.body.classList.add('site-loaded');
                revealVisibleSections();
            }, 100);
            window.setTimeout(() => disableVideo(loadingVideo), 600);
        }, loadingDelay);
        return;
    }

    // --- 1. GESTÃO DA TELA DE LOADING ---
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
        document.querySelectorAll('video[autoplay]').forEach((video) => {
            video.pause();
            video.removeAttribute('autoplay');
            if (video.matches('.loading-video, .background')) {
                video.removeAttribute('loop');
                video.querySelectorAll('source').forEach((source) => {
                    source.removeAttribute('src');
                    source.removeAttribute('data-src');
                });
                video.removeAttribute('src');
                video.load();
            }
        });
    } else {
        document.querySelectorAll('.loading-video, video.background').forEach((video) => {
            let hasDeferredSource = false;
            video.querySelectorAll('source[data-src]').forEach((source) => {
                source.src = source.dataset.src;
                source.removeAttribute('data-src');
                hasDeferredSource = true;
            });
            if (hasDeferredSource) video.load();
        });
    }

    const loadingDelay = prefersReducedMotion ? 0 : 1200;
    let transitionOverlay = document.getElementById('hyperspace');
    
    // Detecta se a página está na pasta 'capitulos'
    const path = window.location.pathname.toLowerCase();
    const isInSubfolder = path.includes('/light-novel/') || path.includes('\\light-novel\\');

    // O vídeo de carregamento está sempre na pasta img na raiz do site
    const videoSrc = isInSubfolder ? '../img/personagem-carregamento.mp4' : 'img/personagem-carregamento.mp4';

    if (!transitionOverlay) {
        transitionOverlay = document.createElement('div');
        transitionOverlay.id = 'hyperspace';
        transitionOverlay.className = 'hyperspace-overlay';
        transitionOverlay.innerHTML = `
            <video class="loading-video" autoplay loop muted playsinline style="background: #000; display: block;">
                <source ${prefersReducedMotion ? 'data-src' : 'src'}="${videoSrc}" type="video/mp4">
            </video>
            <div class="loading-content">
                <p class="loading-text">Sintonizando com o universo</p>
                <div class="dots-container"><span class="dots"></span></div>
            </div>
        `;
        document.body.prepend(transitionOverlay);
    } else {
        // Se já existir, apenas atualiza o vídeo se necessário, sem apagar scanlines/noise
        const existingVideo = transitionOverlay.querySelector('video source');
        if (existingVideo && !prefersReducedMotion && !(existingVideo.getAttribute('src') || existingVideo.dataset.src || '').includes(videoSrc)) {
            existingVideo.src = videoSrc;
            const videoTag = transitionOverlay.querySelector('video');
            if (videoTag) videoTag.load();
        }
    }

    // Garante que o vídeo tente tocar e carregar corretamente
    const vid = transitionOverlay.querySelector('video');
    if (vid) {
        if (prefersReducedMotion) {
            vid.pause();
            vid.removeAttribute('autoplay');
            vid.removeAttribute('loop');
            vid.querySelectorAll('source').forEach((source) => {
                source.removeAttribute('src');
                source.removeAttribute('data-src');
            });
            vid.removeAttribute('src');
            vid.load();
        } else {
            vid.load();
            vid.play().catch(e => console.warn("Autoplay bloqueado ou erro no vídeo:", e));
        }
    }

    if (prefersReducedMotion) {
        document.querySelectorAll('iframe[src*="autoplay=1"]').forEach((frame) => {
            const source = new URL(frame.src);
            source.searchParams.set('autoplay', '0');
            frame.src = source.toString();
        });
    }

    // --- CRIAR ESTRELAS NO LOADING ---
    const isMobile = window.innerWidth <= 768;
    const starCount = isMobile || prefersReducedMotion ? 0 : 50; // Sem estrelas no mobile
    const fragment = document.createDocumentFragment();

    for (let i = 0; i < starCount; i++) {
        const star = document.createElement('div');
        star.className = 'loading-star';
        
        const size = Math.random() * 3 + 'px';
        star.style.width = size;
        star.style.height = size;
        star.style.top = Math.random() * 100 + 'vh';
        star.style.left = Math.random() * 100 + 'vw';
        star.style.animationDuration = (Math.random() * 2 + 2) + 's';
        star.style.animationDelay = (Math.random() * 1) + 's'; 
        
        fragment.appendChild(star);
    }
    transitionOverlay.appendChild(fragment);

    // --- 2. LÓGICA DE LOADING AUTOMÁTICO (SIMPLES E ROBUSTO) ---
    const fecharLoading = () => {
        transitionOverlay.classList.add('finished');
        // Pequeno delay para garantir que o overlay começou a sumir antes de revelar o fundo
        setTimeout(() => {
            document.body.classList.add('site-loaded');
            // Verifica se a função existe antes de chamar para não travar o script
            if (typeof updateProgressBar === 'function') updateProgressBar(); 
            revealVisibleSections();
        }, 100);
    };

    // Fecha o loading automaticamente após 1.2 segundos (sem depender de eventos)
    setTimeout(() => {
        console.log('✅ Fechando loading após 1.2s (automático)');
        fecharLoading();
    }, loadingDelay);

    // --- 4. SISTEMA DE SCROLL REVEAL ---
    window.revealObserver = typeof IntersectionObserver === 'function'
        ? new IntersectionObserver((entries) => {
            if (!document.body.classList.contains('site-loaded')) return;
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('revealed');
                    window.revealObserver.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px 160px 0px', threshold: 0 })
        : null;

    document.querySelectorAll('.reveal-section').forEach(section => {
        if (window.revealObserver) window.revealObserver.observe(section);
    });

    // --- 5. HUD DYNAMIC TOOLTIPS ---
    const tooltip = document.createElement('div');
    tooltip.className = 'hud-tooltip';
    document.body.appendChild(tooltip);

    let currentElement = null;

    // Delegação de eventos para suportar elementos dinâmicos
    document.body.addEventListener('mouseover', (e) => {
        // Ignora se for um dispositivo touch para evitar balões "presos"
        if (window.matchMedia("(pointer: coarse)").matches) return;

        const el = e.target.closest('[data-tooltip]');
        if (!el) return;
        
        currentElement = el;
        tooltip.innerText = el.getAttribute('data-tooltip');
        tooltip.style.opacity = '1';
    }, true);

    document.body.addEventListener('mousemove', (e) => {
        if (tooltip.style.opacity === '0') return;
        let x = e.clientX + 15;
        let y = e.clientY - 35;

        const tooltipWidth = tooltip.offsetWidth;
        if (x + tooltipWidth > window.innerWidth - 10) {
            x = e.clientX - tooltipWidth - 15;
        }
        if (y < 10) {
            y = e.clientY + 25;
        }
        tooltip.style.left = x + 'px';
        tooltip.style.top = y + 'px';
    }, true);

    document.body.addEventListener('mouseout', (e) => {
        const el = e.target.closest('[data-tooltip]');
        if (el && currentElement === el) {
            tooltip.style.opacity = '0';
            currentElement = null;
        }
    }, true);

    // --- ATUALIZAÇÃO DO ANO NO RODAPÉ ---
    const yearEl = document.getElementById('year');
    if (yearEl) yearEl.textContent = new Date().getFullYear();

    // --- FECHAR OVERLAY AO CLICAR NO FUNDO ---
    const overlay = document.getElementById('overlay');
    if (overlay) {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) fecharAmpliacao();
        });
    }

    // --- 3. TRANSIÇÃO AO CLICAR EM LINKS ---
    document.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!prefersReducedMotion && link && link.hostname === window.location.hostname && !link.hash && link.target !== "_blank") {
            const destination = link.href;
            
            // Evita disparar se for o link da própria página ou possuir evento onclick
            if (destination !== window.location.href && !link.hasAttribute('onclick')) {
                e.preventDefault();
                transitionOverlay.classList.remove('finished');
                setTimeout(() => {
                    window.location.href = destination;
                }, 600);
            }
        }
    });

    // --- 6. HANDLER PARA BACK-FORWARD CACHE (BFCACHE) ---
    // Detecta quando a página é restaurada do cache (usar botão voltar)
    window.addEventListener('pageshow', (event) => {
        if (event.persisted) {
            console.log('📖 Página restaurada do Back-Forward Cache - reiniciando loading');
            
            // Reset do estado
            document.body.classList.remove('site-loaded');
            transitionOverlay.classList.remove('finished');
            
            // Reinicia o loading automático
            setTimeout(() => {
                console.log('✅ Fechando loading após 1.2s (restaurado do cache)');
                transitionOverlay.classList.add('finished');
                setTimeout(() => {
                    document.body.classList.add('site-loaded');
                    if (typeof updateProgressBar === 'function') updateProgressBar();
                }, 100);
            }, loadingDelay);
        }
    });
});
      