import { fetchAllGameData } from "./api.js";
import type { MappedGame, SelectedStore } from "./types.js";

type UIState = 'loading' | 'error' | 'empty' | 'ready';

type PaginationState = {
    currentPage: number;
    totalPages: number | null;
    hasNextPage: boolean;
};

type QueryState = {
    search: string;
    stores: SelectedStore[];
    minPrice: number | null;
    maxPrice: number | null;
    minMetacritic: number;
    sortBy: string;
    isDescending: boolean;
};

function getRequiredElement<T extends Element>(selector: string, errorMessage: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(errorMessage);
    }
    return element;
}

// DOM ELEMENTS
const searchForm = getRequiredElement<HTMLFormElement>('#search-form', 'Formulaire de recherche introuvable dans le DOM.');
const searchInput = getRequiredElement<HTMLInputElement>('#search-input', 'Champ de recherche introuvable dans le DOM.');
const resultsCount = getRequiredElement<HTMLParagraphElement>('#results-count', 'Compteur de résultats introuvable dans le DOM.');
const sortBy = getRequiredElement<HTMLSelectElement>('#sort-by', 'Sélection de tri introuvable dans le DOM.');
const sortOrder = getRequiredElement<HTMLSelectElement>('#sort-order', 'Ordre de tri introuvable dans le DOM.');

// FILTER STORES
const filtersForm = getRequiredElement<HTMLFormElement>('#filters-form', 'Formulaire de filtres introuvable dans le DOM.');
const storeOptions = document.querySelectorAll<HTMLInputElement>('input[name="storeID"]');
if (storeOptions.length === 0) {
    throw new Error('Options de magasins introuvables dans le DOM.');
}

// FILTER PRICE RANGE
const priceMinInput = getRequiredElement<HTMLInputElement>('#filter-price-min', 'Champ de prix minimum introuvable dans le DOM.');
const priceMaxInput = getRequiredElement<HTMLInputElement>('#filter-price-max', 'Champ de prix maximum introuvable dans le DOM.');

// FILTER METACRITIC VALUE SELECTOR
const metacriticMinInput = getRequiredElement<HTMLSelectElement>('#filter-metacritic', 'Champ de score Metacritic introuvable dans le DOM.');

// STATUS STATES, GRID & PAGINATION
const loadingState = getRequiredElement<HTMLDivElement>('#loading-state', 'État de chargement introuvable dans le DOM.');
const errorState = getRequiredElement<HTMLDivElement>('#error-state', 'État d\'erreur introuvable dans le DOM.');
const errorMessage = getRequiredElement<HTMLParagraphElement>('#error-message', 'Message d\'erreur introuvable dans le DOM.');
const emptyState = getRequiredElement<HTMLDivElement>('#empty-state', 'État vide introuvable dans le DOM.');
const dealsContainer = getRequiredElement<HTMLDivElement>('#deals-grid', 'Conteneur de promotions introuvable dans le DOM.');
const pagination = getRequiredElement<HTMLElement>('#pagination', 'Pagination introuvable dans le DOM.');
const prevPageButton = getRequiredElement<HTMLButtonElement>('#prev-page', 'Bouton de page précédente introuvable dans le DOM.');
const nextPageButton = getRequiredElement<HTMLButtonElement>('#next-page', 'Bouton de page suivante introuvable dans le DOM.');
const pageInfo = getRequiredElement<HTMLSpanElement>('#page-info', 'Info de page introuvable dans le DOM.');

const INPUT_DEBOUNCE_MS = 350;

let isLoading = false;
let latestRequestId = 0;
let activeController: AbortController | null = null;
let debounceTimerId: ReturnType<typeof setTimeout> | null = null;

const paginationState: PaginationState = {
    currentPage: 0,
    totalPages: null,
    hasNextPage: false
};

// UNIFIED QUERY STATE (search + filters + sort -> sent to CheapShark API)
const state: QueryState = {
    search: '',
    stores: [],
    minPrice: null,
    maxPrice: null,
    minMetacritic: 0,
    sortBy: sortBy.value,
    isDescending: parseInt(sortOrder.value, 10) === 1
};

// HELPER
function createGameCard(game: MappedGame): HTMLElement {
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
    dealBadgeDiscount.textContent = `-${Math.trunc(game.savings)}%`;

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
    dealCardMetacritic.textContent = `Metacritic: ${game.metacriticScore === 0 ? 'N/A' : game.metacriticScore}`;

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
    dealCardNormalPrice.textContent = `$${game.normalPrice.toFixed(2)}`;

    const dealCardSalePrice = document.createElement('span');
    dealCardSalePrice.classList.add('price-block__sale');
    dealCardSalePrice.textContent = game.salePrice === 0 ? 'FREE' : `$${game.salePrice.toFixed(2)}`;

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
function setUIState(uiState: UIState, message = '') {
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

function renderGames(gamesList: MappedGame[]) {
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

function parseNumberInput<T extends number | null>(value: string, fallback: T): number | T {
    if (value.trim() === '') return fallback;
    const parsed = parseFloat(value);
    return Number.isNaN(parsed) ? fallback : parsed;
}

function getSelectedStores(): SelectedStore[] {
    return Array.from(storeOptions)
        .filter(option => option.checked)
        .map(option => ({
            slug: option.value,
            name: option.dataset.storeName ?? ''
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
        if ((error instanceof Error && error.name === 'AbortError') || requestId !== latestRequestId) {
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
