/**
 * STAR HUB - LÓGICA ESPECÍFICA DA PÁGINA DE GOSTOS
 */

// --- FUNÇÕES UTILITÁRIAS ---
/**
 * Debounce function to delay function execution
 * @param {Function} func - Function to debounce
 * @param {number} wait - Delay in milliseconds
 * @returns {Function} Debounced function
 */
window.debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

// --- ARMAZENAMENTO SEGURO EM LOCALSTORAGE ---
/**
 * Safe localStorage accessor with error handling
 */
const safeStorageGostos = {
    get: (key) => {
        try { 
            const data = localStorage.getItem(key);
            return data ? JSON.parse(data) : null;
        } catch (e) { 
            console.warn(`Erro ao ler localStorage (${key}):`, e.message);
            return null;
        }
    },
    set: (key, data) => {
        try { 
            localStorage.setItem(key, JSON.stringify(data));
            return true;
        } catch (e) { 
            if (e.name === 'QuotaExceededError') {
                console.error('localStorage cheio - limpe alguns dados', e);
                alert('⚠️ Espaço de armazenamento cheio! Limpe alguns favoritos.');
            } else {
                console.warn(`Erro ao salvar localStorage (${key}):`, e.message);
            }
            return false;
        }
    }
};

// --- SEGURANÇA: SANITIZAÇÃO E VALIDAÇÃO ---
/**
 * Validar schema de dados JSON
 * @param {Object} data - Objeto a validar
 * @param {Array<string>} requiredFields - Campos obrigatórios
 * @returns {boolean} true se válido
 */
const validateJSONSchema = (data, requiredFields = []) => {
    if (!data || typeof data !== 'object') return false;
    return requiredFields.every(field => field in data && data[field] !== undefined);
};

/**
 * Sanitizar lista de tags para evitar injeção em onclick
 * @param {Array<string>} tags - Lista de tags
 * @returns {Array<string>} Tags sanitizadas
 */
const sanitizeTags = (tags) => {
    return (Array.isArray(tags) ? tags : [])
        .filter(t => typeof t === 'string' && t.length > 0 && t.length <= 50)
        .map(t => t.replace(/[^a-zA-Z0-9\s\-]/g, '').trim())
        .filter(t => t.length > 0);
};

// --- CONFIGURAÇÃO DA API DO YOUTUBE ---
// Chamada direta à API do YouTube (chave visível no código)
const YT_CONFIG = {
    KEY: 'AIzaSyDaPbh2ZDKB3Gq16K68V8xatYZ4ZTy2hlQ',
    PLAYLIST_ID: 'PLKQ_ZTvlL-M-XEn1Biw7iMalaIGxl3IBg',
    MAX_RESULTS: 50,
    API_URL: 'https://www.googleapis.com/youtube/v3/playlistItems'
};
let ytPlaylistLoaded = false;
let isFetching = false;
let youtubeNextPageToken = '';

/**
 * Filtrar cards por tag ao clicar
 * @param {string} tag - Tag para filtrar
 */
window.filterByTag = async (tag) => {
    const input = document.getElementById('search-input');
    if (input) {
        // Carrega TODAS as categorias primeiro para garantir que os cards existem
        const categories = ['animes', 'jogos', 'filmes', 'series', 'desenhos'];
        for (const cat of categories) {
            const grid = document.getElementById(`${cat}-grid`);
            if (grid && !grid.classList.contains('active')) {
                await carregarCategoriaJSON(cat);
                grid.classList.add('active');
                document.getElementById(`toggle-${cat}`)?.setAttribute('aria-expanded', 'true');
            }
        }
        
        // Agora dispara o filtro
        input.value = tag.toLowerCase();
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (typeof fecharFavoritos === 'function') fecharFavoritos();
        if (typeof fecharAmpliacao === 'function') fecharAmpliacao();
    }
};

/**
 * Carregar playlist do YouTube com paginação
 * @param {string} pageToken - Token de página para paginação
 */
window.carregarPlaylistYouTube = async function(pageToken = '') {
    const musicasGrid = document.getElementById('musicas-grid');
    const loadMoreBtn = document.getElementById('btn-carregar-mais-musicas');
    if (!musicasGrid || isFetching || (pageToken === '' && ytPlaylistLoaded)) return;
    
    isFetching = true;

    if (pageToken === '') {
        musicasGrid.innerHTML = `<p style="color:var(--primary-neon); grid-column: 1/-1; text-align:center; padding: 20px;">Sintonizando frequências do YouTube...</p>`;
    } else if (loadMoreBtn) {
        loadMoreBtn.innerHTML = '⏳ Carregando...';
        loadMoreBtn.disabled = true;
    }

    try {
        // Acesso seguro ao localStorage
        const storedFavorites = safeStorageGostos.get('user-favorites');
        const favorites = Array.isArray(storedFavorites)
            ? storedFavorites.filter((favorite) => favorite && typeof favorite.title === 'string')
            : [];

        // Chamar YouTube API diretamente
        const params = new URLSearchParams({
            key: YT_CONFIG.KEY,
            playlistId: YT_CONFIG.PLAYLIST_ID,
            part: 'snippet,contentDetails',
            maxResults: YT_CONFIG.MAX_RESULTS,
            pageToken: pageToken
        });
        
        const response = await fetch(`${YT_CONFIG.API_URL}?${params.toString()}`);
        if (!response.ok) {
            throw new Error(`Erro HTTP: ${response.status}`);
        }

        const data = await response.json();
        if (pageToken === '') musicasGrid.innerHTML = '';

        data.items?.forEach(item => {
            const snippet = item?.snippet;
            const titulo = typeof snippet?.title === 'string' ? snippet.title.trim() : '';
            if (!titulo || titulo === "Deleted video" || titulo === "Private video") return;
            const descricao = typeof snippet.description === 'string' ? snippet.description.trim() : '';
            const thumbnailCandidates = Object.values(snippet.thumbnails || {})
                .map((thumbnail) => thumbnail?.url)
                .filter((url) => typeof url === 'string');
            const capa = thumbnailCandidates.find((url) => {
                try {
                    return new URL(url).protocol === 'https:';
                } catch {
                    return false;
                }
            }) || 'img/mp3.jpg';
            const isFavorited = favorites.some(f => f.title === titulo);
            
            // Adiciona ao pool global para que o botão Random (Sorteio) funcione com músicas
            poolGlobalGostos.push({
                titulo: titulo,
                descricao,
                imagem: capa,
                tags: ['YouTube', 'Música'],
                categoriaPai: 'musicas'
            });

            const card = document.createElement('div');
            card.className = `gostos-card card-musicas reveal-section ${isFavorited ? 'is-favorite' : ''}`;
            card.setAttribute('data-search', `${titulo} ${descricao} youtube musica`.toLowerCase());
            card.setAttribute('data-tooltip', 'Ver Detalhes');
            card.onclick = function() { ampliarCard(this); };

            const imageContainer = document.createElement('div');
            imageContainer.className = 'card-img-container';
            const image = document.createElement('img');
            image.src = capa;
            image.alt = titulo;
            image.loading = 'lazy';
            image.decoding = 'async';
            image.width = 320;
            image.height = 180;
            image.addEventListener('error', () => {
                image.src = 'img/mp3.jpg';
            }, { once: true });
            imageContainer.appendChild(image);

            const title = document.createElement('h3');
            title.textContent = titulo;
            const description = document.createElement('p');
            description.textContent = `${descricao.substring(0, 160)}${descricao.length > 160 ? '…' : ''}`;
            const tagsList = document.createElement('div');
            tagsList.className = 'tags-list';
            const favoriteButton = document.createElement('button');
            favoriteButton.type = 'button';
            favoriteButton.className = `fav-toggle ${isFavorited ? 'active' : ''}`;
            favoriteButton.dataset.tooltip = 'Favoritar';
            favoriteButton.textContent = '★';
            favoriteButton.setAttribute('aria-pressed', String(isFavorited));
            favoriteButton.setAttribute('aria-label', `${isFavorited ? 'Remover dos' : 'Adicionar aos'} favoritos: ${titulo}`);

            ['YouTube', 'Música'].forEach((tagText) => {
                const tag = document.createElement('button');
                tag.type = 'button';
                tag.className = 'tag';
                tag.dataset.tag = tagText;
                tag.textContent = tagText;
                tag.addEventListener('click', (event) => {
                    event.stopPropagation();
                    filterByTag(tagText);
                });
                tagsList.appendChild(tag);
            });
            favoriteButton.addEventListener('click', (event) => toggleFavorite(event, favoriteButton));
            card.append(imageContainer, title, description, tagsList, favoriteButton);
            musicasGrid.appendChild(card);

            // Ativa o efeito de reveal para o novo card do YouTube
            if (window.revealObserver) {
                window.revealObserver.observe(card);
            }
        });

        youtubeNextPageToken = data.nextPageToken || '';
        // Só exibe o botão se houver próxima página E a seção estiver aberta (ativa)
        if (loadMoreBtn) {
            const isGridActive = musicasGrid.classList.contains('active');
            loadMoreBtn.style.display = (youtubeNextPageToken && isGridActive) ? 'block' : 'none';
        }
        ytPlaylistLoaded = true;
        atualizarInterfaceTags();
    } catch (error) {
        console.error('Erro ao carregar playlist do YouTube:', error instanceof Error ? error.message : 'falha de rede ou resposta inválida');

        if (musicasGrid) {
            musicasGrid.querySelector('.music-load-error')?.remove();
            const errorState = document.createElement('div');
            errorState.className = 'music-load-error';
            errorState.setAttribute('role', 'status');
            errorState.style.cssText = 'grid-column:1/-1;text-align:center;padding:20px;';

            const message = document.createElement('p');
            message.textContent = navigator.onLine === false
                ? 'Sem conexão. Os outros conteúdos locais continuam disponíveis.'
                : 'Não foi possível carregar a playlist. Confira a conexão e tente novamente ou abra o link público.';
            errorState.appendChild(message);

            const retryButton = document.createElement('button');
            retryButton.type = 'button';
            retryButton.textContent = 'Tentar novamente';
            retryButton.style.cssText = 'min-height:48px;padding:10px 18px;border:1px solid var(--primary-neon);border-radius:12px;background:rgba(0,212,255,.12);color:#fff;font:inherit;';
            retryButton.addEventListener('click', () => {
                errorState.remove();
                carregarPlaylistYouTube(pageToken);
            });
            errorState.appendChild(retryButton);

            if (!ytPlaylistLoaded) {
                musicasGrid.replaceChildren(errorState);
            } else {
                musicasGrid.prepend(errorState);
            }
        }
    } finally {
        isFetching = false;
        if (loadMoreBtn) {
            loadMoreBtn.innerHTML = '📡 Carregar Mais Músicas';
            loadMoreBtn.disabled = false;
        }
    }
};

// --- CARREGAMENTO DE JSON LOCAL ---
const categoriasCarregadas = new Set();
const poolGlobalGostos = [];
const categoriasParaPrefetch = ['animes', 'jogos', 'filmes', 'series', 'desenhos'];
const categoriasPrefetchadas = new Set();

/**
 * Prefetch todos os JSONs de gostos para alimentar tags e sorteio
 */
async function prefetchGostos() {
    const tagCloud = document.getElementById('tag-cloud');
    if (tagCloud) tagCloud.innerHTML = '<p style="color:var(--primary-neon); font-size:0.7rem; text-align:center; width:100%;">Sintonizando frequências das tags...</p>';
    tagCloud?.setAttribute('aria-busy', 'true');
    const failedCategories = [];

    for (const cat of categoriasParaPrefetch) {
        if (categoriasPrefetchadas.has(cat)) continue;
        try {
            const response = await fetch(`./pagina-gostos/${cat}.json`);
            if (!response.ok) throw new Error(`Resposta HTTP ${response.status}`);
            const data = await response.json();
            if (!data || !Array.isArray(data[cat])) throw new Error(`JSON inválido para ${cat}`);
            const lista = data[cat];
            lista.forEach(item => {
                const itemCompleto = { ...item, categoriaPai: cat };
                poolGlobalGostos.push(itemCompleto);
                (Array.isArray(item.tags) ? item.tags : []).forEach((tag) => {
                    if (typeof tag === 'string' && tag.trim()) allUniqueTags.add(tag);
                });
            });
            categoriasPrefetchadas.add(cat);
        } catch (error) {
            failedCategories.push(cat);
            console.warn(`Erro no prefetch da categoria ${cat}:`, error);
        }
    }
    atualizarInterfaceTags();

    if (tagCloud) {
        tagCloud.removeAttribute('aria-busy');
        if (failedCategories.length > 0) {
            const status = document.createElement('p');
            status.setAttribute('role', 'status');
            status.textContent = 'Algumas tags não carregaram. Tente novamente.';
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'tag-cloud-item';
            retry.textContent = 'Tentar novamente';
            retry.addEventListener('click', prefetchGostos);
            tagCloud.append(status, retry);
        } else if (allUniqueTags.size === 0) {
            tagCloud.textContent = 'Ainda não há tags disponíveis.';
            tagCloud.setAttribute('role', 'status');
        }
    }
}

/**
 * Carregar dados de categoria em JSON
 * @param {string} categoria - Nome da categoria (animes, jogos, filmes, series, desenhos)
 */
/**
 * Carregar dados de categoria em JSON
 * @param {string} categoria - Nome da categoria (animes, jogos, filmes, series, desenhos)
 */
window.carregarCategoriaJSON = async function(categoria) {
    const gridId = `${categoria}-grid`;
    const grid = document.getElementById(gridId);
    if (!grid || categoriasCarregadas.has(categoria)) return;

    const loadingMsg = document.createElement('p');
    loadingMsg.style.cssText = "color:var(--primary-neon); grid-column: 1/-1; text-align:center; padding: 20px;";
    loadingMsg.innerText = `Sincronizando dados de ${categoria}...`;
    grid.appendChild(loadingMsg);

    try {
        const response = await fetch(`./pagina-gostos/${categoria}.json`);
        if (!response.ok) throw new Error(`Erro ao carregar pagina gostos/${categoria}.json`);
        const data = await response.json();
        
        // VALIDAÇÃO DE SCHEMA
        if (!validateJSONSchema(data, [categoria])) {
            throw new Error(`Schema inválido: arquivo deve conter propriedade '${categoria}'`);
        }
        
        const lista = data[categoria] || [];
        if (!Array.isArray(lista)) {
            throw new Error(`Schema inválido: '${categoria}' deve ser um array`);
        }
        
        // Validar cada item tem os campos obrigatórios
        const listaNormalizada = lista.filter(item => {
            return validateJSONSchema(item, ['titulo', 'descricao', 'imagem', 'tags']);
        });
        
        renderizarCategoria(listaNormalizada.map(item => ({...item, categoriaPai: categoria})), gridId);
        categoriasCarregadas.add(categoria);
        atualizarInterfaceTags();
    } catch (error) {
        console.error(`Erro detalhado na categoria [${categoria}]:`, error);
        
        let mensagemCustom = "Erro ao carregar dados.";
        if (window.location.protocol === 'file:') {
            mensagemCustom = "O navegador bloqueia arquivos locais por segurança. Use a extensão 'Live Server' no VS Code para abrir o site.";
        } else if (error instanceof SyntaxError) {
            mensagemCustom = `Erro de digitação no arquivo pagina-gostos/${categoria}.json (verifique vírgulas ou aspas).`;
        }

        grid.innerHTML = '';
        const errorDiv = document.createElement('div');
        errorDiv.style.cssText = "color:#ff4b2b; grid-column: 1/-1; text-align:center; padding: 30px; background: rgba(255,0,0,0.05); border-radius: 15px; border: 1px dashed #ff4b2b; margin: 20px 0;";
        const errorMessage = document.createElement('p');
        errorMessage.setAttribute('role', 'status');
        errorMessage.style.fontFamily = "'Orbitron', sans-serif";
        errorMessage.textContent = mensagemCustom;
        const retryButton = document.createElement('button');
        retryButton.type = 'button';
        retryButton.textContent = 'Tentar novamente';
        retryButton.style.cssText = 'min-height:48px;padding:10px 18px;border:1px solid var(--primary-neon);border-radius:12px;background:rgba(0,212,255,.12);color:#fff;font:inherit;';
        retryButton.addEventListener('click', () => carregarCategoriaJSON(categoria));
        errorDiv.append(errorMessage, retryButton);
        grid.appendChild(errorDiv);
    }
};

function renderizarCategoria(lista, gridId) {
    /**
     * Renderizar itens de uma categoria no grid
     * @param {Array} lista - Lista de itens da categoria
     * @param {string} gridId - ID do elemento grid para renderizar
     */
    const grid = document.getElementById(gridId);
    
    const storedFavorites = safeStorageGostos.get('user-favorites');
    const favorites = Array.isArray(storedFavorites)
        ? storedFavorites.filter((favorite) => favorite && typeof favorite.title === 'string')
        : [];

    grid.innerHTML = '';
    
    lista.forEach(item => {
        // SANITIZAR DADOS ANTES DE USAR
        const titulo = sanitizeHTML(item.titulo || 'Sem título');
        const descricao = sanitizeHTML(item.descricao || 'Sem descrição');
        const imagem = (typeof item.imagem === 'string' && item.imagem.length > 0) ? item.imagem : 'img/logo-app.jpg';
        const validTags = sanitizeTags(item.tags);
        
        const isFavorited = Array.isArray(favorites) && favorites.some(f => f.title === item.titulo);
        const searchStr = `${item.titulo || ''} ${item.descricao || ''} ${validTags.join(' ')} ${item.categoriaPai || ''}`.toLowerCase();
        
        // Coleta tags para a nuvem global
        validTags.forEach(t => allUniqueTags.add(t));

        // Criar elementos SEM innerHTML para evitar XSS
        const card = document.createElement('div');
        card.className = `gostos-card reveal-section card-${item.categoriaPai || ''} ${isFavorited ? 'is-favorite' : ''}`;
        card.setAttribute('data-search', searchStr);
        card.setAttribute('data-tooltip', 'Ver Detalhes');
        card.onclick = function() { ampliarCard(this); };
        
        // Imagem
        const imgContainer = document.createElement('div');
        imgContainer.className = 'card-img-container';
        const img = document.createElement('img');
        img.src = imagem;
        img.alt = '';
        img.loading = 'lazy';
        img.decoding = 'async';
        img.width = 180;
        img.height = 220;
        imgContainer.appendChild(img);
        card.appendChild(imgContainer);
        
        // Título
        const h3 = document.createElement('h3');
        h3.textContent = titulo;
        card.appendChild(h3);
        
        // Descrição
        const p = document.createElement('p');
        p.textContent = descricao;
        card.appendChild(p);
        
        // Tags
        const tagsList = document.createElement('div');
        tagsList.className = 'tags-list';
        validTags.forEach(t => {
            const tagButton = document.createElement('button');
            tagButton.type = 'button';
            tagButton.className = 'tag';
            tagButton.textContent = t;
            tagButton.addEventListener('click', (event) => {
                event.stopPropagation();
                filterByTag(t);
            });
            tagsList.appendChild(tagButton);
        });
        card.appendChild(tagsList);
        
        // Favorito tag (se existir)
        if (item.favorito && item.favorito.texto && item.favorito.imagem) {
            const favTag = document.createElement('div');
            favTag.className = 'favorito-tag';
            favTag.onclick = (e) => { e.stopPropagation(); ampliarImagem(favTag.querySelector('.mini-img')); };
            
            const favSpan = document.createElement('span');
            favSpan.textContent = `Favorito: ${item.favorito.texto}`;
            favTag.appendChild(favSpan);
            
            const favImg = document.createElement('img');
            favImg.src = item.favorito.imagem;
            favImg.className = 'mini-img';
            favImg.loading = 'lazy';
            favImg.decoding = 'async';
            favImg.width = 80;
            favImg.height = 80;
            favImg.onclick = (e) => { e.stopPropagation(); ampliarImagem(favImg); };
            favTag.appendChild(favImg);
            
            card.appendChild(favTag);
        }
        
        // Toggle favorito
        const favToggle = document.createElement('button');
        favToggle.type = 'button';
        favToggle.className = `fav-toggle ${isFavorited ? 'active' : ''}`;
        favToggle.textContent = '★';
        favToggle.setAttribute('aria-pressed', String(isFavorited));
        favToggle.setAttribute('aria-label', `${isFavorited ? 'Remover dos' : 'Adicionar aos'} favoritos: ${titulo}`);
        favToggle.onclick = (e) => toggleFavorite(e, favToggle);
        card.appendChild(favToggle);
        
        grid.appendChild(card);
        
        // Observar para scroll reveal
        if (window.revealObserver) {
            window.revealObserver.observe(card);
        }
    });

    if (lista.length === 0) {
        const emptyMessage = document.createElement('p');
        emptyMessage.className = 'category-empty-message';
        emptyMessage.setAttribute('role', 'status');
        emptyMessage.textContent = 'Ainda não há itens nesta categoria.';
        grid.appendChild(emptyMessage);
    }

    // Atualiza a interface da nuvem de tags
    atualizarInterfaceTags();
}

const allUniqueTags = new Set(); // Conjunto global para todas as tags

/**
 * Atualizar interface de nuvem de tags com todas as tags únicas
 */
function atualizarInterfaceTags() {
    const tagCloudContainer = document.getElementById('tag-cloud');
    if (!tagCloudContainer || allUniqueTags.size === 0) return;

    const fragment = document.createDocumentFragment();
    Array.from(allUniqueTags).sort().forEach(tag => {
        const tagEl = document.createElement('button');
        tagEl.type = 'button';
        tagEl.className = 'tag-cloud-item';
        tagEl.innerText = tag;
        tagEl.addEventListener('click', () => filterByTag(tag));
        fragment.appendChild(tagEl);
    });
    
    tagCloudContainer.innerHTML = '';
    tagCloudContainer.appendChild(fragment);
}

// --- SISTEMA DE FILTROS E BUSCA ---
const inicializarEventosGostos = () => {
    const searchInput = document.getElementById('search-input');
    
    // --- 1. LÓGICA DE EXPANSÃO DE CATEGORIAS ---
    document.querySelectorAll('.toggle-bar').forEach(bar => {
        bar.addEventListener('click', () => {
            const categoria = bar.id.replace('toggle-', '');
            const grid = document.getElementById(`${categoria}-grid`);
            const seta = bar.querySelector('.seta');
            const loadMoreBtn = document.getElementById('btn-carregar-mais-musicas');
            const playlistLink = document.querySelector('.playlist-link-container');
            
            if (!grid) return;

            const isOpening = !grid.classList.contains('active');
            bar.setAttribute('aria-expanded', String(isOpening));
            
            if (isOpening) {
                grid.classList.add('active');
                if (seta) seta.style.transform = 'rotate(180deg)';
                
                // Carrega os dados se ainda não foram carregados
                if (categoria === 'musicas') {
                    if (playlistLink) playlistLink.classList.add('active');
                    carregarPlaylistYouTube();
                    // Se já estiver carregado e houver próxima página, garante que o botão apareça
                    if (ytPlaylistLoaded && youtubeNextPageToken && loadMoreBtn) {
                        loadMoreBtn.style.display = 'block';
                    }
                } else {
                    carregarCategoriaJSON(categoria);
                }
            } else {
                grid.classList.remove('active');
                if (seta) seta.style.transform = 'rotate(0deg)';
                // Esconde o botão ao fechar a categoria
                if (categoria === 'musicas') {
                    if (playlistLink) playlistLink.classList.remove('active');
                    if (loadMoreBtn) loadMoreBtn.style.display = 'none';
                }
            }
        });
    });

    // --- 2. LÓGICA DO BOTÃO RANDOM (SORTEIO) ---
    const btnRandom = document.getElementById('btn-random');
    if (btnRandom) {
        btnRandom.addEventListener('click', () => {
            if (poolGlobalGostos.length > 0) {
                const randomItem = poolGlobalGostos[Math.floor(Math.random() * poolGlobalGostos.length)];
                
                // Cria um elemento temporário para o ampliarCard processar
                const tempCard = document.createElement('div');
                tempCard.className = `gostos-card card-${randomItem.categoriaPai}`;
                const title = document.createElement('h3');
                title.textContent = typeof randomItem.titulo === 'string' ? randomItem.titulo : 'Sem título';
                const description = document.createElement('p');
                description.textContent = typeof randomItem.descricao === 'string' ? randomItem.descricao : 'Sem descrição';
                const imageContainer = document.createElement('div');
                imageContainer.className = 'card-img-container';
                const image = document.createElement('img');
                image.src = typeof randomItem.imagem === 'string' && randomItem.imagem.length > 0
                    ? randomItem.imagem
                    : 'img/logo-app.jpg';
                image.alt = title.textContent;
                imageContainer.appendChild(image);
                const tagsList = document.createElement('div');
                tagsList.className = 'tags-list';
                const validTags = (Array.isArray(randomItem.tags) ? randomItem.tags : [])
                    .filter((tag) => typeof tag === 'string' && tag.trim() !== '');
                validTags.forEach((tagText) => {
                    const tag = document.createElement('span');
                    tag.className = 'tag';
                    tag.textContent = tagText;
                    tagsList.appendChild(tag);
                });
                tempCard.append(imageContainer, title, description, tagsList);
                
                // Adiciona informações de favorito se existirem para o modal expandido
                if (randomItem.favorito) {
                    const favTag = document.createElement('div');
                    favTag.className = 'favorito-tag';
                    favTag.style.display = 'flex';
                    const favoriteText = document.createElement('span');
                    favoriteText.textContent = `Favorito: ${typeof randomItem.favorito.texto === 'string' ? randomItem.favorito.texto : ''}`;
                    const favoriteImage = document.createElement('img');
                    favoriteImage.src = typeof randomItem.favorito.imagem === 'string'
                        && randomItem.favorito.imagem.length > 0
                        ? randomItem.favorito.imagem
                        : 'img/logo-app.jpg';
                    favoriteImage.alt = `Imagem favorita de ${title.textContent}`;
                    favoriteImage.className = 'mini-img';
                    favoriteImage.addEventListener('click', (event) => {
                        event.stopPropagation();
                        ampliarImagem(favoriteImage);
                    });
                    favTag.addEventListener('click', (event) => {
                        event.stopPropagation();
                        ampliarImagem(favoriteImage);
                    });
                    favTag.append(favoriteText, favoriteImage);
                    tempCard.appendChild(favTag);
                }

                ampliarCard(tempCard);
            } else {
                showNotification("Aguarde a sincronização dos dados estelares...");
            }
        });
    }

    // --- 3. LÓGICA DE EXIBIR/ESCONDER NUVEM DE TAGS ---
    const btnTags = document.getElementById('btn-tags-toggle');
    const tagCloud = document.getElementById('tag-cloud');
    if (btnTags && tagCloud) {
        btnTags.addEventListener('click', () => {
            tagCloud.classList.toggle('active');
            btnTags.classList.toggle('active');
            btnTags.setAttribute('aria-expanded', String(tagCloud.classList.contains('active')));
        });
    }

    // --- 4. LÓGICA DO BOTÃO CARREGAR MAIS (YOUTUBE) ---
    const loadMoreBtn = document.getElementById('btn-carregar-mais-musicas');
    if (loadMoreBtn) {
        loadMoreBtn.addEventListener('click', () => {
            if (youtubeNextPageToken && !isFetching) {
                carregarPlaylistYouTube(youtubeNextPageToken);
            }
        });
    }

    let searchLoadPromise = null;
    const applyFilters = async () => {
        let term = searchInput?.value.toLowerCase().trim() || '';
        if (term && categoriasParaPrefetch.some((categoria) => !categoriasCarregadas.has(categoria))) {
            searchInput?.setAttribute('aria-busy', 'true');
            if (!searchLoadPromise) {
                searchLoadPromise = Promise.all(categoriasParaPrefetch.map((categoria) => carregarCategoriaJSON(categoria)))
                    .finally(() => {
                        searchLoadPromise = null;
                        searchInput?.removeAttribute('aria-busy');
                    });
            }
            await searchLoadPromise;
            term = searchInput?.value.toLowerCase().trim() || '';
        }
        let globalVisibleCount = 0;

        // Filtra todos os cards
        document.querySelectorAll('.gostos-card').forEach(card => {
            const matches = term === '' || (card.getAttribute('data-search') || '').includes(term);
            card.style.display = matches ? '' : 'none';
            if (matches) globalVisibleCount++;
        });

        // Atualiza visibilidade dos containers
        document.querySelectorAll('.toggle-container').forEach(container => {
            const grid = container.querySelector('.gostos-grid');
            const hasVisible = Array.from(grid?.querySelectorAll('.gostos-card') || []).some(c => c.style.display !== 'none');
            
            if (term !== '') {
                // Se há um termo de busca, mostra apenas se tiver resultados
                container.style.display = hasVisible ? 'block' : 'none';
                if (hasVisible && grid) {
                    grid.classList.add('active');
                    container.querySelector('.toggle-bar')?.setAttribute('aria-expanded', 'true');
                }
            } else {
                // Se não há termo, mostra o container normalmente
                container.style.display = 'block';
                // Mantém o estado aberto/fechado da grid (não força)
            }
        });

        // Gerencia a mensagem de "Nenhum resultado"
        let emptyMsg = document.getElementById('search-empty-msg');
        if (globalVisibleCount === 0 && term !== '') {
            if (!emptyMsg) {
                emptyMsg = document.createElement('p');
                emptyMsg.id = 'search-empty-msg';
                emptyMsg.className = 'search-empty-msg';
                emptyMsg.setAttribute('role', 'status');
                emptyMsg.setAttribute('aria-live', 'polite');
                emptyMsg.innerText = 'Nenhum tesouro encontrado nestas coordenadas.';
                document.querySelector('.gostos-secao').appendChild(emptyMsg);
            }
        } else if (emptyMsg) {
            emptyMsg.remove();
        }
        
        console.log(`🔍 Filtro: "${term}" | Resultados: ${globalVisibleCount}`);
    };

    searchInput?.addEventListener('input', debounce(() => {
        applyFilters().catch((error) => console.error('Não foi possível filtrar os gostos.', error));
    }, 300));

    // Inicia a coleta de dados de todos os JSONs para alimentar as tags e o sorteio
    prefetchGostos();
    
    // Carrega automaticamente a primeira categoria (Jogos) para melhor UX
    setTimeout(() => {
        carregarCategoriaJSON('jogos');
        const jogosGrid = document.getElementById('jogos-grid');
        if (jogosGrid) jogosGrid.classList.add('active');
        const toggleJogos = document.getElementById('toggle-jogos');
        if (toggleJogos) {
            const seta = toggleJogos.querySelector('.seta');
            if (seta) seta.style.transform = 'rotate(180deg)';
            toggleJogos.setAttribute('aria-expanded', 'true');
        }
    }, 500);
};

document.addEventListener('DOMContentLoaded', inicializarEventosGostos);