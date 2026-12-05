import { fetchAllGameData } from "./api.js";

// DOM ELEMENTS
const dealsContainer = document.querySelector('#deals-grid');

// HELPER
function createGameCard(game) {
    const dealCard = document.createElement('article');
    dealCard.classList.add('deal-card');
    dealCard.dataset.storeId = game.storeID;
}


const games = await fetchAllGameData();
console.log(games);
