const DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';
const STORES_URL = 'https://www.cheapshark.com/api/1.0/stores';
const DEFAULT_PAGE_SIZE = 60;

const DEFAULT_STORE_IDS = {
    'steam': '1',
    'gog': '7',
    'ubisoft-store': '13',
    'epic-games-store': '25'
};

let storesPromise = null;

function resolveStoreIds(selectedStores, allStores) {
    return selectedStores
        .map(({ slug, name }) => {
            const match = allStores.find(
                store => store.storeName.toLowerCase() === name.toLowerCase()
            );
            return match?.storeID ?? DEFAULT_STORE_IDS[slug] ?? null;
        })
        .filter(Boolean);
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
    dealsUrl.searchParams.set('onSale', "1");
    dealsUrl.searchParams.set('pageNumber', String(pageNumber));
    dealsUrl.searchParams.set('pageSize', String(pageSize));
    dealsUrl.searchParams.set('sortBy', sortBy);
    dealsUrl.searchParams.set('desc', isDescending ? '1' : '0');

    if (search) {
        dealsUrl.searchParams.set('title', search);
    }

    const storeIds = resolveStoreIds(stores, allStores);
    if (storeIds.length > 0) {
        dealsUrl.searchParams.set('storeID', storeIds.join(','));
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

    const mappedGames = games.map(game => {
        const store = allStores.find(s => s.storeID === game.storeID);

        return {
            title: game.title,
            storeName: store?.storeName ?? 'AUCUN ID TROUVÉ',
            gameID: game.gameID,
            salePrice: game.salePrice,
            normalPrice: game.normalPrice,
            savings: game.savings,
            metacriticScore: game.metacriticScore,
            releaseDate: game.releaseDate,
            dealRating: game.dealRating,
            thumb: game.thumb
        };
    });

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
