import { fetchAllGameData } from "./api.js";

// DOM ELEMENTS
const searchForm = document.querySelector('#search-form');
const searchInput = document.querySelector('#search-input');

const resultsCount = document.querySelector('#results-count');

const sortBy = document.querySelector('#sort-by');
const sortOrder = document.querySelector('#sort-order');

// FILTER STORES
const filtersForm = document.querySelector('#filters-form');
const storeOptions = document.querySelectorAll('input[name="storeID"]');

// FITLER PRICE RANGE
const priceMinInput = document.querySelector('#filter-price-min');
const priceMaxInput = document.querySelector('#filter-price-max');

// FILTER METACRITIC VALUE SELECTOR
const metacriticMinInput = document.querySelector('#filter-metacritic');

// STATUS STATES, GRID & PAGINATION
const loadingState = document.querySelector('#loading-state');
const errorState = document.querySelector('#error-state');
const errorMessage = document.querySelector('#error-message');
const emptyState = document.querySelector('#empty-state');
const dealsContainer = document.querySelector('#deals-grid');
const pagination = document.querySelector('#pagination');
const prevPageButton = document.querySelector('#prev-page');
const nextPageButton = document.querySelector('#next-page');
const pageInfo = document.querySelector('#page-info');

let games = [];
let isLoading = false;
let hasLoadError = false;
let latestRequestId = 0;

const paginationState = {
    currentPage: 0,
    totalPages: null,
    hasNextPage: false
};

// UNIFIED VIEW STATE (search + filters + sort)
const state = {
    search: '',
    stores: [],
    minPrice: 0,
    maxPrice: Infinity,
    minMetacritic: 0,
    sortBy: sortBy.value,
    isDescending: parseInt(sortOrder.value, 10) === 1
};

// HELPER
function createGameCard(game) {
    const dealCard = document.createElement('article');

    // ==== HEADER/MEDIA ====

    dealCard.classList.add('deal-card');
    dealCard.dataset.store = game.storeName.toLowerCase().replace(/\s+/g, '-');

    const dealCardMedia = document.createElement('div');
    dealCardMedia.classList.add('deal-card__media');

    const dealCardImage = document.createElement('img');
    dealCardImage.classList.add('deal-card__thumb');
    dealCardImage.src = game.thumb;
    dealCardImage.alt = game.title;
    dealCardImage.loading = 'lazy';

    const dealBadgeDiscount = document.createElement('span');
    dealBadgeDiscount.classList.add('badge-discount');
    dealBadgeDiscount.textContent = `-${parseInt(game.savings, 10)}%`;

    const dealBadgeStore = document.createElement('span');
    dealBadgeStore.classList.add('badge-store', `badge-store--${game.storeName.toLowerCase().replace(/\s+/g, '-')}`);
    dealBadgeStore.textContent = game.storeName;

    dealCardMedia.appendChild(dealCardImage);
    dealCardMedia.appendChild(dealBadgeDiscount);
    dealCardMedia.appendChild(dealBadgeStore);
    dealCard.appendChild(dealCardMedia);

    // ==== BODY ====

    const dealCardBody = document.createElement('div');
    dealCardBody.classList.add('deal-card__body');

    const dealCardTitle = document.createElement('h3');
    dealCardTitle.classList.add('deal-card__title');
    dealCardTitle.textContent = game.title;

    const dealCardRatingsContainer = document.createElement('div');
    dealCardRatingsContainer.classList.add('deal-card__ratings');

    const dealCardMetacritic = document.createElement('span');
    dealCardMetacritic.classList.add('score-badge', `score-badge--${game.metacriticScore >= 75 ? 'high' : game.metacriticScore >= 50 ? 'mid' : 'low'}`);
    dealCardMetacritic.textContent = `Metacritic: ${game.metacriticScore === '0' ? 'N/A' : game.metacriticScore}`;

    dealCardBody.appendChild(dealCardTitle);
    dealCardRatingsContainer.appendChild(dealCardMetacritic);
    dealCardBody.appendChild(dealCardRatingsContainer);
    dealCard.appendChild(dealCardBody);

    // ==== FOOTER ====

    const dealCardFooter = document.createElement('div');
    dealCardFooter.classList.add('deal-card__footer');

    const dealCardPriceBlock = document.createElement('div');
    dealCardPriceBlock.classList.add('price-block');

    const dealCardNormalPrice = document.createElement('span');
    dealCardNormalPrice.classList.add('price-block__normal');
    dealCardNormalPrice.textContent = `$${game.normalPrice}`;

    const dealCardSalePrice = document.createElement('span');
    dealCardSalePrice.classList.add('price-block__sale');
    dealCardSalePrice.textContent = parseFloat(game.salePrice) === 0.00 ? 'FREE' : `$${game.salePrice}`;

    const dealCardShowOfferButton = document.createElement('a');
    dealCardShowOfferButton.classList.add('btn', 'btn--outline', 'deal-card__cta');
    dealCardShowOfferButton.href = '#';
    dealCardShowOfferButton.target = '_blank';
    dealCardShowOfferButton.rel = 'noopener noreferrer';
    dealCardShowOfferButton.textContent = 'Voir l\'offre';

    dealCardPriceBlock.appendChild(dealCardNormalPrice);
    dealCardPriceBlock.appendChild(dealCardSalePrice);
    dealCardFooter.appendChild(dealCardPriceBlock);
    dealCardFooter.appendChild(dealCardShowOfferButton);
    dealCardBody.appendChild(dealCardFooter);

    return dealCard;
}

// UI STATE HELPERS
function setUIState(uiState, message = '') {
    loadingState.hidden = uiState !== 'loading';
    errorState.hidden = uiState !== 'error';
    emptyState.hidden = uiState !== 'empty';
    dealsContainer.hidden = uiState !== 'ready';
    pagination.hidden = uiState === 'loading' || uiState === 'error';

    if (uiState === 'loading') {
        resultsCount.textContent = 'Chargement des promotions...';
    } else if (uiState === 'error') {
        resultsCount.textContent = 'Erreur de chargement';
        errorMessage.textContent = message || 'Une erreur est survenue lors de la communication avec l\'API CheapShark.';
    }
}

function updatePaginationUI() {
    const currentDisplayPage = paginationState.currentPage + 1;
    pageInfo.textContent = paginationState.totalPages !== null
        ? `Page ${currentDisplayPage} / ${paginationState.totalPages}`
        : `Page ${currentDisplayPage}`;

    prevPageButton.disabled = isLoading || paginationState.currentPage <= 0;
    nextPageButton.disabled = isLoading || !paginationState.hasNextPage;
}

function renderGames(gamesList) {
    const count = gamesList.length;
    const pageLabel = paginationState.totalPages !== null
        ? `Page ${paginationState.currentPage + 1} / ${paginationState.totalPages}`
        : `Page ${paginationState.currentPage + 1}`;
    resultsCount.textContent = `${count} ${count > 1 ? 'offres trouvées' : 'offre trouvée'} · ${pageLabel}`;

    dealsContainer.innerHTML = '';

    if (count === 0) {
        setUIState('empty');
        return;
    }

    const fragment = document.createDocumentFragment();
    gamesList.forEach(game => {
        fragment.appendChild(createGameCard(game));
    });
    dealsContainer.appendChild(fragment);
    setUIState('ready');
}

function parseNumberInput(value, fallback) {
    if (value.trim() === '') return fallback;
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? fallback : parsed;
}

function syncFiltersFromDOM() {
    state.stores = Array.from(storeOptions)
        .filter(option => option.checked)
        .map(option => option.dataset.storeName);

    state.minPrice = parseNumberInput(priceMinInput.value, 0);
    state.maxPrice = parseNumberInput(priceMaxInput.value, Infinity);
    state.minMetacritic = parseNumberInput(metacriticMinInput.value, 0);
}

function syncStateFromDOM() {
    state.search = searchInput.value.trim().toLowerCase();
    syncFiltersFromDOM();
    state.sortBy = sortBy.value;
    state.isDescending = parseInt(sortOrder.value, 10) === 1;
}

function compareGames(a, b) {
    let valueA, valueB;

    switch (state.sortBy) {
        case 'Savings':
            valueA = parseFloat(a.savings);
            valueB = parseFloat(b.savings);
            break;
        case 'Price':
            valueA = parseFloat(a.salePrice);
            valueB = parseFloat(b.salePrice);
            break;
        case 'Title':
            return state.isDescending
                ? b.title.localeCompare(a.title)
                : a.title.localeCompare(b.title);
        case 'Metacritic':
            valueA = parseFloat(a.metacriticScore);
            valueB = parseFloat(b.metacriticScore);
            break;
        default:
            return 0;
    }

    return state.isDescending ? valueB - valueA : valueA - valueB;
}

function applyFiltersAndSort() {
    if (isLoading || hasLoadError) return;

    const visibleGames = games
        .filter(game => {
            const salePrice = parseFloat(game.salePrice);
            const metacriticScore = parseFloat(game.metacriticScore);

            const isSearchMatch = state.search === '' || game.title.toLowerCase().includes(state.search);
            const isStoreMatch = state.stores.length === 0 || state.stores.includes(game.storeName);
            const isPriceMatch = salePrice >= state.minPrice && salePrice <= state.maxPrice;
            const isMetacriticMatch = metacriticScore >= state.minMetacritic;

            return isSearchMatch && isStoreMatch && isPriceMatch && isMetacriticMatch;
        })
        .sort(compareGames);

    renderGames(visibleGames);
}

// DATA LOAD (WITH API PAGINATION)
async function loadGames(pageNumber = 0) {
    const targetPage = Math.max(0, pageNumber);
    const requestId = ++latestRequestId;

    isLoading = true;
    hasLoadError = false;
    setUIState('loading');
    updatePaginationUI();

    try {
        const result = await fetchAllGameData(targetPage);
        if (requestId !== latestRequestId) return;

        games = result.games;
        paginationState.currentPage = result.pageNumber;
        paginationState.totalPages = result.totalPages;
        paginationState.hasNextPage = result.hasNextPage;

        isLoading = false;
        syncStateFromDOM();
        applyFiltersAndSort();
        updatePaginationUI();
    } catch (error) {
        if (requestId !== latestRequestId) return;

        hasLoadError = true;
        isLoading = false;
        console.error('Erreur lors du chargement des promotions :', error);
        const detail = error instanceof Error && error.message ? ` (${error.message})` : '';
        setUIState('error', `Une erreur est survenue lors de la communication avec l'API CheapShark${detail}.`);
        updatePaginationUI();
    }
}

// SEARCH EVENTS
searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
});

searchInput.addEventListener('input', () => {
    state.search = searchInput.value.trim().toLowerCase();
    applyFiltersAndSort();
});

// SORT EVENTS
sortBy.addEventListener('change', () => {
    state.sortBy = sortBy.value;
    applyFiltersAndSort();
});

sortOrder.addEventListener('change', () => {
    state.isDescending = parseInt(sortOrder.value, 10) === 1;
    applyFiltersAndSort();
});

// FILTER EVENTS
filtersForm.addEventListener('change', () => {
    syncFiltersFromDOM();
    applyFiltersAndSort();
});

priceMinInput.addEventListener('input', () => {
    state.minPrice = parseNumberInput(priceMinInput.value, 0);
    applyFiltersAndSort();
});

priceMaxInput.addEventListener('input', () => {
    state.maxPrice = parseNumberInput(priceMaxInput.value, Infinity);
    applyFiltersAndSort();
});

filtersForm.addEventListener('reset', () => {
    state.stores = [];
    state.minPrice = 0;
    state.maxPrice = Infinity;
    state.minMetacritic = 0;
    applyFiltersAndSort();
});

// PAGINATION EVENTS
prevPageButton.addEventListener('click', () => {
    if (isLoading || paginationState.currentPage <= 0) return;
    loadGames(paginationState.currentPage - 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

nextPageButton.addEventListener('click', () => {
    if (isLoading || !paginationState.hasNextPage) return;
    loadGames(paginationState.currentPage + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
});

await loadGames(0);
