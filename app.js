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

const INPUT_DEBOUNCE_MS = 350;

let isLoading = false;
let latestRequestId = 0;
let activeController = null;
let debounceTimerId = null;

const paginationState = {
    currentPage: 0,
    totalPages: null,
    hasNextPage: false
};

// UNIFIED QUERY STATE (search + filters + sort -> sent to CheapShark API)
const state = {
    search: '',
    stores: [],
    minPrice: null,
    maxPrice: null,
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
    dealCardShowOfferButton.textContent = 'Voir l\'offre';

    if (game.dealUrl) {
        dealCardShowOfferButton.href = game.dealUrl;
        dealCardShowOfferButton.target = '_blank';
        dealCardShowOfferButton.rel = 'noopener noreferrer';
        dealCardShowOfferButton.setAttribute('aria-label', `Voir l'offre pour ${game.title} sur ${game.storeName}`);
    } else {
        dealCardShowOfferButton.setAttribute('aria-disabled', 'true');
    }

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

function getSelectedStores() {
    return Array.from(storeOptions)
        .filter(option => option.checked)
        .map(option => ({
            slug: option.value,
            name: option.dataset.storeName
        }));
}

function syncFiltersFromDOM() {
    state.stores = getSelectedStores();
    state.minPrice = parseNumberInput(priceMinInput.value, null);
    state.maxPrice = parseNumberInput(priceMaxInput.value, null);
    state.minMetacritic = parseNumberInput(metacriticMinInput.value, 0);
}

function syncStateFromDOM() {
    state.search = searchInput.value.trim();
    syncFiltersFromDOM();
    state.sortBy = sortBy.value;
    state.isDescending = parseInt(sortOrder.value, 10) === 1;
}

function cancelPendingDebounce() {
    if (debounceTimerId !== null) {
        clearTimeout(debounceTimerId);
        debounceTimerId = null;
    }
}

function scheduleLoad(pageNumber = 0) {
    cancelPendingDebounce();
    debounceTimerId = setTimeout(() => {
        debounceTimerId = null;
        loadGames(pageNumber);
    }, INPUT_DEBOUNCE_MS);
}

// DATA LOAD (SERVER-SIDE SEARCH, FILTERS, SORT & PAGINATION)
async function loadGames(pageNumber = 0) {
    cancelPendingDebounce();

    const targetPage = Math.max(0, pageNumber);
    const requestId = ++latestRequestId;

    if (activeController) {
        activeController.abort();
    }
    activeController = new AbortController();

    isLoading = true;
    setUIState('loading');
    updatePaginationUI();

    try {
        const result = await fetchAllGameData({
            pageNumber: targetPage,
            search: state.search,
            stores: state.stores,
            minPrice: state.minPrice,
            maxPrice: state.maxPrice,
            minMetacritic: state.minMetacritic,
            sortBy: state.sortBy,
            isDescending: state.isDescending,
            signal: activeController.signal
        });

        if (requestId !== latestRequestId) return;

        paginationState.currentPage = result.pageNumber;
        paginationState.totalPages = result.totalPages;
        paginationState.hasNextPage = result.hasNextPage;

        isLoading = false;
        renderGames(result.games);
        updatePaginationUI();
    } catch (error) {
        if (error?.name === 'AbortError' || requestId !== latestRequestId) {
            return;
        }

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
    state.search = searchInput.value.trim();
    loadGames(0);
});

searchInput.addEventListener('input', () => {
    const nextSearch = searchInput.value.trim();
    if (nextSearch === state.search) return;
    state.search = nextSearch;
    scheduleLoad(0);
});

// SORT EVENTS
sortBy.addEventListener('change', () => {
    state.sortBy = sortBy.value;
    loadGames(0);
});

sortOrder.addEventListener('change', () => {
    state.isDescending = parseInt(sortOrder.value, 10) === 1;
    loadGames(0);
});

// FILTER EVENTS
storeOptions.forEach(option => {
    option.addEventListener('change', () => {
        state.stores = getSelectedStores();
        loadGames(0);
    });
});

metacriticMinInput.addEventListener('change', () => {
    state.minMetacritic = parseNumberInput(metacriticMinInput.value, 0);
    loadGames(0);
});

priceMinInput.addEventListener('input', () => {
    const nextMinPrice = parseNumberInput(priceMinInput.value, null);
    if (nextMinPrice === state.minPrice) return;
    state.minPrice = nextMinPrice;
    scheduleLoad(0);
});

priceMaxInput.addEventListener('input', () => {
    const nextMaxPrice = parseNumberInput(priceMaxInput.value, null);
    if (nextMaxPrice === state.maxPrice) return;
    state.maxPrice = nextMaxPrice;
    scheduleLoad(0);
});

filtersForm.addEventListener('reset', () => {
    state.stores = [];
    state.minPrice = null;
    state.maxPrice = null;
    state.minMetacritic = 0;
    loadGames(0);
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

syncStateFromDOM();
await loadGames(0);
