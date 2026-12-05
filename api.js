const DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';
const STORES_URL = 'https://www.cheapshark.com/api/1.0/stores?storeID=1,7,13,25';
const DEFAULT_PAGE_SIZE = 60;

let storesCache = null;

export async function fetchAllGameData(pageNumber = 0, pageSize = DEFAULT_PAGE_SIZE) {
    const dealsUrl = new URL(DEALS_URL);
    dealsUrl.searchParams.set('pageNumber', String(pageNumber));
    dealsUrl.searchParams.set('pageSize', String(pageSize));

    const [gamesResponse, stores] = await Promise.all([
        fetch(dealsUrl),
        fetchStores()
    ]);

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
        const store = stores.find(s => s.storeID === game.storeID);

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
    if (storesCache) {
        return storesCache;
    }

    const response = await fetch(STORES_URL);
    if (!response.ok) {
        throw new Error(`Erreur stores : ${response.status}`);
    }

    storesCache = await response.json();
    return storesCache;
}
