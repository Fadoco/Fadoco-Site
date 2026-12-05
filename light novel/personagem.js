// Gerenciamento da página do personagem e lista de capítulos
let listaCapitulos = [];

document.addEventListener('DOMContentLoaded', () => {
    carregarListaCapitulos();
});

async function carregarListaCapitulos() {
    const menu = document.getElementById('capitulos-menu');
    if (!menu) return;

    try {
        const response = await fetch('capitulos/lista_capitulos.json');
        if (!response.ok) throw new Error(`Resposta HTTP ${response.status}`);
        const data = await response.json();
        if (!data || !Array.isArray(data.capitulos)) {
            throw new Error('A lista de capítulos tem um formato inválido.');
        }

        listaCapitulos = data.capitulos.filter((capitulo) => (
            capitulo
            && (typeof capitulo.id === 'number' || typeof capitulo.id === 'string')
            && String(capitulo.id).trim() !== ''
            && typeof capitulo.titulo === 'string'
        ));
        
        renderizarResume();
        renderizarCapitulos();
    } catch (error) {
        console.error('Erro ao carregar lista de capítulos:', error);
        mostrarErroListaCapitulos(menu);
    }
}

function mostrarErroListaCapitulos(menu) {
    menu.replaceChildren();
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    message.textContent = 'Não foi possível carregar os capítulos salvos no app. Tente novamente.';

    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'btn-voltar';
    retry.textContent = 'Tentar novamente';
    retry.addEventListener('click', carregarListaCapitulos);
    menu.append(message, retry);
}

function renderizarResume() {
    const container = document.getElementById('resume-container');
    if (!container) return;
    let lastCapId = null;
    try {
        lastCapId = localStorage.getItem('starhub_last_chapter');
    } catch (error) {
        console.warn('Não foi possível ler o último capítulo salvo.', error);
    }
    
    container.replaceChildren();
    if (lastCapId === null) return;
    const capitulo = listaCapitulos.find((item) => String(item.id) === lastCapId);
    if (!capitulo) return;

    const resumeLink = document.createElement('a');
    resumeLink.href = `leitura.html?id=${encodeURIComponent(capitulo.id)}`;
    resumeLink.className = 'btn-voltar';
    resumeLink.style.borderColor = 'var(--secondary-neon)';
    resumeLink.style.color = 'var(--secondary-neon)';
    resumeLink.style.background = 'rgba(138, 43, 226, 0.05)';
    resumeLink.textContent = `▶ RETOMAR SESSÃO: ${capitulo.titulo.toUpperCase()}`;

    try {
        const progress = Number(localStorage.getItem(`starhub_reading_progress_${capitulo.id}`));
        if (Number.isFinite(progress) && progress > 0 && progress < 1) {
            resumeLink.textContent += ` • ${Math.round(progress * 100)}%`;
        }
    } catch (error) {
        console.warn('Não foi possível ler o progresso salvo da leitura.', error);
    }
    container.appendChild(resumeLink);
}

function renderizarCapitulos() {
    const menu = document.getElementById('capitulos-menu');
    if (!menu) return;

    menu.replaceChildren();
    if (listaCapitulos.length === 0) {
        const emptyMessage = document.createElement('p');
        emptyMessage.setAttribute('role', 'status');
        emptyMessage.textContent = 'Ainda não há capítulos disponíveis.';
        menu.appendChild(emptyMessage);
        return;
    }

    listaCapitulos.forEach((capitulo) => {
        const link = document.createElement('a');
        link.href = `leitura.html?id=${encodeURIComponent(capitulo.id)}`;
        link.className = 'btn-capitulo';
        link.setAttribute('data-tooltip', 'Acessar Dados');

        const info = document.createElement('div');
        info.className = 'cap-info';
        const number = document.createElement('span');
        number.className = 'cap-numero';
        number.textContent = `REGISTRO #${capitulo.id}`;
        const title = document.createElement('span');
        title.className = 'cap-titulo';
        title.textContent = capitulo.titulo;
        info.append(number, title);
        link.appendChild(info);
        menu.appendChild(link);
    });
}