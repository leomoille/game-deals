import { fetchAllGameData } from "./api.js";

// DOM ELEMENTS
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

// RESET FILTERS BUTTON
const resetFiltersButton = document.querySelector('#reset-filters');

const dealsContainer = document.querySelector('#deals-grid');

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

sortOrder.addEventListener('change', () => {
    // Trigger the sortBy change event to re-sort the games
    sortBy.dispatchEvent(new Event('change'));
});

const games = await fetchAllGameData();
console.log(games);

// UPDATE RESULTS COUNT
resultsCount.textContent = `${games.length} offres trouvées`;

// CLEAR PREVIOUS RESULTS
dealsContainer.innerHTML = '';

// RENDER GAMES SORTED BY DISCOUNT
games.sort((a, b) => parseFloat(b.savings) - parseFloat(a.savings));
games.forEach(game => {
    const gameCard = createGameCard(game);
    dealsContainer.appendChild(gameCard);
});

// SORTING FUNCTIONALITY
sortBy.addEventListener('change', () => {
    const selectedValue = sortBy.value;
    const isDescending = parseInt(sortOrder.value) === 1;

    games.sort((a, b) => {
        let valueA, valueB;

        switch (selectedValue) {
            case 'Savings':
                valueA = parseFloat(a.savings);
                valueB = parseFloat(b.savings);
                break;
            case 'Price':
                valueA = parseFloat(a.salePrice);
                valueB = parseFloat(b.salePrice);
                break;
            case 'Title':
                return isDescending
                    ? b.title.localeCompare(a.title)
                    : a.title.localeCompare(b.title);
            case 'Metacritic':
                valueA = parseFloat(a.metacriticScore);
                valueB = parseFloat(b.metacriticScore);
                break;
            default:
                return 0;
        }

        if (isDescending) {
            return valueB - valueA;
        } else {
            return valueA - valueB;
        }
    });

    // Re-render the games
    dealsContainer.innerHTML = '';
    games.forEach(game => {
        const gameCard = createGameCard(game);
        dealsContainer.appendChild(gameCard);
    });
});

// FILTERING FUNCTIONALITY
filtersForm.addEventListener('change', () => {
    const selectedStores = Array.from(storeOptions)
        .filter(option => option.checked)
        .map(option => option.dataset.storeName);

    const minPrice = parseFloat(priceMinInput.value) || 0;
    const maxPrice = parseFloat(priceMaxInput.value) || Infinity;
    const minMetacritic = parseFloat(metacriticMinInput.value) || 0;

    const filteredGames = games.filter(game => {
        const isStoreMatch = selectedStores.length === 0 || selectedStores.includes(game.storeName);
        const isPriceMatch = game.salePrice >= minPrice && game.salePrice <= maxPrice;
        const isMetacriticMatch = game.metacriticScore >= minMetacritic;

        return isStoreMatch && isPriceMatch && isMetacriticMatch;
    });

    // Update results count
    resultsCount.textContent = `${filteredGames.length} offres trouvées`;

    // Clear previous results
    dealsContainer.innerHTML = '';

    // Render filtered games
    filteredGames.forEach(game => {
        const gameCard = createGameCard(game);
        dealsContainer.appendChild(gameCard);
    });
});

// RESET FILTERS FUNCTIONALITY
resetFiltersButton.addEventListener('click', () => {
    // Reset all filters
    storeOptions.forEach(option => option.checked = false);
    priceMinInput.value = '';
    priceMaxInput.value = '';
    metacriticMinInput.value = '';

    // Trigger the change event to re-render all games
    filtersForm.dispatchEvent(new Event('change'));
});

// SEARCH FUNCTIONALITY
searchInput.addEventListener('input', () => {
    const searchTerm = searchInput.value.toLowerCase();
    const searchedGames = games.filter(game => game.title.toLowerCase().includes(searchTerm));

    // Update results count
    resultsCount.textContent = `${searchedGames.length} offres trouvées`;

    // Clear previous results
    dealsContainer.innerHTML = '';

    // Render searched games
    searchedGames.forEach(game => {
        const gameCard = createGameCard(game);
        dealsContainer.appendChild(gameCard);
    });
});
