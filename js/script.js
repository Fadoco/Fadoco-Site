/**
 * STAR HUB - LÓGICA DE DADOS, PESQUISA E FAVORITOS
 */

document.addEventListener('DOMContentLoaded', () => {
    // --- 0. PREENCHIMENTO DINÂMICO ---
    const yearElement = document.getElementById('year');
    if (yearElement) {
        yearElement.textContent = new Date().getFullYear();
    }
    
    // --- 1. GESTÃO DO MENU LATERAL (SIDEBAR) ---
    const btnMenu = document.getElementById('btn-menu');
    const btnFechar = document.getElementById('btn-fechar');
    const sideMenu = document.getElementById('side-menu');

    const fecharMenu = (restaurarFoco) => {
        if (!sideMenu) return;
        sideMenu.classList.remove('active');
        document.body.classList.remove('no-scroll');
        if (btnMenu) {
            btnMenu.setAttribute('aria-expanded', 'false');
            if (restaurarFoco) btnMenu.focus();
        }
    };

    if (btnMenu && sideMenu) {
        btnMenu.addEventListener('click', () => {
            sideMenu.classList.add('active');
            document.body.classList.add('no-scroll');
            btnMenu.setAttribute('aria-expanded', 'true');
        });
    }

    if (btnFechar && sideMenu) {
        btnFechar.addEventListener('click', () => {
            fecharMenu(true);
        });
    }

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && sideMenu?.classList.contains('active')) {
            fecharMenu(true);
        }
    });

    // Fechar ao clicar fora do menu sem roubar o foco do elemento escolhido.
    document.addEventListener('click', (e) => {
        if (sideMenu && sideMenu.classList.contains('active')) {
            if (!sideMenu.contains(e.target) && btnMenu && !btnMenu.contains(e.target)) {
                fecharMenu(false);
            }
        }
    });

    // --- 2. BOTÃO VOLTAR AO TOPO (BACK TO TOP) ---
    const backToTop = document.getElementById('back-to-top');
    if (backToTop) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTop.classList.add('show');
            } else {
                backToTop.classList.remove('show');
            }
        });

        backToTop.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // --- 3. BARRA DE PROGRESSO DE LEITURA ---
    window.updateProgressBar = () => {
        const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
        const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrolled = (winScroll / height) * 100;
        const bar = document.querySelector(".progress-bar");
        if (bar) bar.style.width = scrolled + "%";
    };

    window.addEventListener('scroll', updateProgressBar);
});

// --- UTILITÁRIOS ---
// A função debounce foi movida para o script-gostos.js para evitar duplicidade.
// Este arquivo agora pode ser usado para lógicas globais compartilhadas.