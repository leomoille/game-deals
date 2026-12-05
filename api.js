const DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';
const STORES_URL = 'https://www.cheapshark.com/api/1.0/stores';
const DEAL_REDIRECT_URL = 'https://www.cheapshark.com/redirect?dealID=';
const DEFAULT_PAGE_SIZE = 60;

// Sur l'API CheapShark, desc=0 applique l'ordre naturel du critère :
// - Savings et Metacritic : décroissant par défaut (desc=0)
// - Price et Title : croissant par défaut (desc=0)
const DESCENDING_BY_DEFAULT_SORTS = new Set(['Savings', 'Metacritic']);

const ALLOWED_STORES = {
    'steam': { id: '1', label: 'Steam', names: ['steam'] },
    'gog': { id: '7', label: 'GOG', names: ['gog'] },
    'ea-app': { id: '8', label: 'EA App', names: ['origin', 'ea app', 'ea'] },
    'ubisoft-store': { id: '13', label: 'Ubisoft Store', names: ['uplay', 'ubisoft store', 'ubisoft connect'] },
    'epic-games-store': { id: '25', label: 'Epic Games Store', names: ['epic games store'] }
};

let storesPromise = null;

function resolveStoreId(slug, name, allStores) {
    const config = ALLOWED_STORES[slug];
    const candidateNames = new Set([
        ...(config?.names ?? []),
        ...(name ? [name.toLowerCase()] : [])
    ]);

    const match = allStores.find(
        store => candidateNames.has(store.storeName.toLowerCase())
    );

    return match?.storeID ?? config?.id ?? null;
}

function resolveStoreIds(selectedStores, allStores) {
    const targets = selectedStores.length > 0
        ? selectedStores
        : Object.keys(ALLOWED_STORES).map(slug => ({ slug, name: '' }));

    return [...new Set(
        targets
            .map(({ slug, name }) => resolveStoreId(slug, name, allStores))
            .filter(Boolean)
    )];
}

function getStoreDisplayName(storeID, allStores) {
    const store = allStores.find(s => s.storeID === storeID);
    const apiName = store?.storeName?.toLowerCase();

    const allowed = Object.values(ALLOWED_STORES).find(
        config => config.id === storeID || (apiName && config.names.includes(apiName))
    );

    return allowed?.label ?? store?.storeName ?? 'AUCUN ID TROUVÉ';
}

function resolveDescParam(sortBy, isDescending) {
    const isDefaultDesc = DESCENDING_BY_DEFAULT_SORTS.has(sortBy);
    return isDefaultDesc ? (isDescending ? '0' : '1') : (isDescending ? '1' : '0');
}

function buildDealUrl(dealID) {
    if (typeof dealID !== 'string' || dealID.trim() === '') {
        return null;
    }

    // CheapShark renvoie généralement un dealID déjà encodé (%2F, %3D...)
    const normalizedId = /%[0-9A-Fa-f]{2}/.test(dealID)
        ? dealID
        : encodeURIComponent(dealID);

    return `${DEAL_REDIRECT_URL}${normalizedId}`;
}

export async function fetchAllGameData({
    pageNumber = 0,
    pageSize = DEFAULT_PAGE_SIZE,
    search = '',
    stores = [],
    minPrice = null,
    maxPrice = null,
    minMetacritic = 0,
    sortBy = 'Savings',
    isDescending = true,
    signal
} = {}) {
    const allStores = await fetchStores();

    const dealsUrl = new URL(DEALS_URL);
    dealsUrl.searchParams.set('onSale', '1');
    dealsUrl.searchParams.set('pageNumber', String(pageNumber));
    dealsUrl.searchParams.set('pageSize', String(pageSize));
    dealsUrl.searchParams.set('sortBy', sortBy);
    dealsUrl.searchParams.set('desc', resolveDescParam(sortBy, isDescending));

    const storeIds = resolveStoreIds(stores, allStores);
    dealsUrl.searchParams.set('storeID', storeIds.join(','));

    if (search) {
        dealsUrl.searchParams.set('title', search);
    }

    if (minPrice !== null && minPrice > 0) {
        dealsUrl.searchParams.set('lowerPrice', String(minPrice));
    }

    if (maxPrice !== null && Number.isFinite(maxPrice)) {
        dealsUrl.searchParams.set('upperPrice', String(maxPrice));
    }

    if (minMetacritic > 0) {
        dealsUrl.searchParams.set('metacritic', String(minMetacritic));
    }

    const gamesResponse = await fetch(dealsUrl, { signal });

    if (!gamesResponse.ok) {
        throw new Error(`Erreur jeux : ${gamesResponse.status}`);
    }

    const totalPagesHeader = gamesResponse.headers.get('X-Total-Page-Count');
    const parsedTotalPages = totalPagesHeader !== null ? parseInt(totalPagesHeader, 10) : NaN;
    const totalPages = Number.isInteger(parsedTotalPages) && parsedTotalPages > 0
        ? parsedTotalPages
        : null;

    const games = await gamesResponse.json();

    const mappedGames = games.map(game => ({
        title: game.title,
        storeName: getStoreDisplayName(game.storeID, allStores),
        gameID: game.gameID,
        dealID: game.dealID,
        dealUrl: buildDealUrl(game.dealID),
        salePrice: game.salePrice,
        normalPrice: game.normalPrice,
        savings: game.savings,
        metacriticScore: game.metacriticScore,
        releaseDate: game.releaseDate,
        dealRating: game.dealRating,
        thumb: game.thumb
    }));

    const hasNextPage = mappedGames.length === 0
        ? false
        : totalPages !== null
            ? pageNumber + 1 < totalPages
            : mappedGames.length >= pageSize;

    return {
        games: mappedGames,
        pageNumber,
        totalPages,
        hasNextPage
    };
}

async function fetchStores() {
    if (!storesPromise) {
        storesPromise = fetch(STORES_URL)
            .then(response => {
                if (!response.ok) {
                    throw new Error(`Erreur stores : ${response.status}`);
                }
                return response.json();
            })
            .catch(error => {
                storesPromise = null;
                throw error;
            });
    }

    return storesPromise;
}
