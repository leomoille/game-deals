const DEALS_URL = 'https://www.cheapshark.com/api/1.0/deals';
const STORES_URL = 'https://www.cheapshark.com/api/1.0/stores?storeID=1,7,13,25';

export async function fetchAllGameData() {
    const [gamesResponse, stores] = await Promise.all([
        fetch(DEALS_URL),
        fetchStores()
    ]);

    if (!gamesResponse.ok) {
        throw new Error(`Erreur jeux : ${gamesResponse.status}`);
    }

    const games = await gamesResponse.json();

    return games
        .map(game => {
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
}

async function fetchStores() {
    const response = await fetch(STORES_URL);
    if (!response.ok) {
        throw new Error(`Erreur stores : ${response.status}`);
    }
    return response.json();
}
