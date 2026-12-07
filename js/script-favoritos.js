/**
 * STAR HUB - SISTEMA DE FAVORITOS, CONQUISTAS E NOTIFICAÇÕES
 */

document.addEventListener('DOMContentLoaded', () => {
    const btnFavoritos = document.getElementById('btn-favoritos');
    const favOverlay = document.getElementById('favorites-overlay');

    if (btnFavoritos && favOverlay) {
        btnFavoritos.addEventListener('click', () => {
            renderFavorites();
            if (typeof window.openAccessibleOverlay === 'function') {
                window.openAccessibleOverlay(favOverlay, btnFavoritos);
            } else {
                favOverlay.style.display = 'flex';
                favOverlay.setAttribute('aria-hidden', 'false');
            }
            document.body.classList.add('no-scroll');
        });
        favOverlay.addEventListener('click', (event) => {
            if (event.target === favOverlay && typeof window.fecharFavoritos === 'function') {
                window.fecharFavoritos();
            }
        });
    }
    updateFavCounter();
});

// Utilitário para localStorage seguro
const safeLocalStorage = {
    get: (key) => {
        try { return localStorage.getItem(key); } 
        catch (e) { console.warn("Acesso ao localStorage negado:", e); return null; }
    },
    set: (key, value) => {
        try { localStorage.setItem(key, value); } 
        catch (e) { console.warn("Erro ao salvar no localStorage:", e); }
    }
};

const readStoredArray = (key) => {
    const raw = safeLocalStorage.get(key);
    if (!raw) return [];
    try {
        const value = JSON.parse(raw);
        if (Array.isArray(value)) return value;
        console.warn(`O valor salvo em ${key} não é uma lista; usando lista vazia.`);
    } catch (error) {
        console.warn(`Não foi possível interpretar os dados salvos em ${key}.`, error);
    }
    return [];
};

// Sanitizar HTML - escapa tags perigosas
const sanitizeHTML = (text) => {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
};

// --- 1. NOTIFICAÇÕES (TOAST) ---
let toastTimeout;
window.showNotification = (message) => {
    let toast = document.querySelector('.toast-notification');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
    }

    clearTimeout(toastTimeout);
    toast.innerText = message;
    toast.classList.add('show');

    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
};

// --- 2. SISTEMA DE CONQUISTAS ---
window.checkAchievement = (id) => {
    let unlocked = readStoredArray('unlocked-achievements');
    if (!unlocked.includes(id)) {
        unlocked.push(id);
        safeLocalStorage.set('unlocked-achievements', JSON.stringify(unlocked));
        showNotification(`🏆 Conquista Desbloqueada!`);
        updateAchievementUI();
    }
};

window.updateAchievementUI = () => {
    const unlocked = readStoredArray('unlocked-achievements');
    unlocked.forEach(id => {
        const el = document.querySelector(`[data-achievement="${id}"]`);
        if (el) el.classList.add('unlocked');
    });
};

// --- 3. GESTÃO DE FAVORITOS ---
window.updateFavCounter = () => {
    const favorites = readStoredArray('user-favorites');
    const counter = document.getElementById('fav-counter');
    if (counter) {
        counter.innerText = favorites.length;
    }
};

window.renderFavorites = () => {
    const favGrid = document.getElementById('favorites-grid');
    if (!favGrid) return;
    
    const favorites = readStoredArray('user-favorites')
        .filter((favorite) => favorite && typeof favorite === 'object' && typeof favorite.title === 'string');
    favGrid.innerHTML = '';
    
    if (favorites.length === 0) {
        const emptyMsg = document.createElement('p');
        emptyMsg.style.cssText = 'color:white; grid-column: 1/-1; text-align:center;';
        emptyMsg.textContent = 'Você ainda não favoritou nada na sua jornada estelar.';
        favGrid.appendChild(emptyMsg);
        return;
    }

    favorites.forEach(fav => {
        const card = document.createElement('div');
        card.className = `gostos-card ${fav.categoryClass || ''}`;
        card.style.position = 'relative';

        // Criar container da imagem de forma segura
        const imgContainer = document.createElement('div');
        imgContainer.className = 'card-img-container';
        const img = document.createElement('img');
        img.src = typeof fav.img === 'string' && fav.img.length > 0 ? fav.img : 'img/logo-app.jpg';
        img.alt = typeof fav.title === 'string' ? fav.title : 'Item';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 180;
        img.height = 220;
        img.addEventListener('error', () => {
            if (img.dataset.optimizedFallback) return;
            const optimizedSource = img.src.replace(/\.(?:png|jpe?g)(?=([?#]|$))/i, '.webp');
            if (optimizedSource !== img.src) {
                img.dataset.optimizedFallback = 'true';
                img.src = optimizedSource;
            }
        });
        imgContainer.appendChild(img);
        card.appendChild(imgContainer);

        // Título de forma segura
        const title = document.createElement('h3');
        title.textContent = typeof fav.title === 'string' ? fav.title : 'Sem título';
        card.appendChild(title);

        // Descrição de forma segura
        const desc = document.createElement('p');
        desc.textContent = typeof fav.desc === 'string' ? fav.desc : 'Sem descrição';
        card.appendChild(desc);

        // Tags de forma segura
        if (Array.isArray(fav.tags) && fav.tags.length > 0) {
            const tagsList = document.createElement('div');
            tagsList.className = 'tags-list';
            tagsList.style.display = 'flex';

            fav.tags.forEach(tag => {
                if (typeof tag === 'string' && tag.length > 0) {
                    const tagButton = document.createElement('button');
                    tagButton.type = 'button';
                    tagButton.className = 'tag';
                    tagButton.textContent = tag;
                    tagButton.addEventListener('click', (event) => {
                        event.stopPropagation();
                        filterByTag(tag);
                    });
                    tagsList.appendChild(tagButton);
                }
            });

            card.appendChild(tagsList);
        }

        // Favorito tag (imagem secundária) de forma segura
        if (fav.favoritoTag && typeof fav.favoritoTag === 'string' && fav.favoritoTag.length > 0) {
            const favTagDiv = document.createElement('div');
            favTagDiv.className = 'favorito-tag';
            favTagDiv.style.display = 'flex';
            favTagDiv.textContent = fav.favoritoTag;
            favTagDiv.onclick = (e) => {
                e.stopPropagation();
                const miniImg = favTagDiv.querySelector('.mini-img');
                if (miniImg) ampliarImagem(miniImg);
            };
            card.appendChild(favTagDiv);
        }

        // Botão de remover
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'remove-fav-btn';
        removeBtn.textContent = '×';
        removeBtn.setAttribute('aria-label', `Remover ${fav.title} dos favoritos`);
        removeBtn.onclick = (e) => {
            e.stopPropagation();
            toggleFavorite(e, null, fav.title);
        };
        card.appendChild(removeBtn);
        
        card.onclick = function() { ampliarCard(this); };
        favGrid.appendChild(card);
    });

    document.querySelectorAll('.gostos-card').forEach(card => {
        const title = card.querySelector('h3')?.innerText;
        const star = card.querySelector('.fav-toggle');
        const isFavorite = favorites.some(f => f.title === title);
        if (star && isFavorite) {
            star.classList.add('active');
            card.classList.add('is-favorite');
        } else if (star) {
            star.classList.remove('active');
            card.classList.remove('is-favorite');
        }
        if (star) {
            star.setAttribute('aria-pressed', String(isFavorite));
            star.setAttribute('aria-label', `${isFavorite ? 'Remover dos' : 'Adicionar aos'} favoritos: ${title}`);
        }
    });

    updateFavCounter();
};

window.toggleFavorite = (e, btn, directTitle = null) => {
    if (e) e.stopPropagation();
    
    let title, card;
    if (directTitle) {
        title = directTitle;
        card = null;
    } else {
        card = btn ? btn.closest('.gostos-card') : null;
        title = card?.querySelector('h3')?.innerText;
    }

    if (!title) return;
    let favorites = readStoredArray('user-favorites')
        .filter((favorite) => favorite && typeof favorite === 'object' && typeof favorite.title === 'string');

    if (favorites.some(f => f.title === title)) {
        favorites = favorites.filter(f => f.title !== title);
        showNotification(`Removido: ${title}`);
        if (btn) {
            btn.classList.remove('active');
            btn.setAttribute('aria-pressed', 'false');
            btn.setAttribute('aria-label', `Adicionar aos favoritos: ${title}`);
        }
        if (card) card.classList.remove('is-favorite');
    } else {
        if (!card) return; // Segurança: só adiciona se houver contexto do card
        
        const favData = {
            title: title,
            desc: card.querySelector('p')?.innerText || '',
            img: card.querySelector('.card-img-container img')?.src || '',
            tags: Array.from(card.querySelectorAll('.tag')).map(t => t.innerText),
            categoryClass: Array.from(card.classList).find(c => c.startsWith('card-')),
            favoritoTag: card.querySelector('.favorito-tag')?.textContent.trim() || null
        };

        favorites.push(favData);
        showNotification(`Adicionado aos Tesouros: ${title}`);
        if (btn) {
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            btn.setAttribute('aria-label', `Remover dos favoritos: ${title}`);
        }
        if (card) card.classList.add('is-favorite');
    }

    safeLocalStorage.set('user-favorites', JSON.stringify(favorites));
    updateFavCounter();
    if (document.getElementById('favorites-overlay')?.style.display === 'flex') {
        renderFavorites();
    }
};