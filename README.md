# Game Deals - Promotions Jeux Vidéo

Application web front-end permettant de parcourir, rechercher, filtrer et trier les promotions de jeux vidéo PC en temps réel grâce à l'API publique **CheapShark**.

Développée en **HTML5, CSS3 et JavaScript natif (ES Modules)**, sans framework ni dépendance externe.

🌐 **Site en ligne :** [https://game-deals.leomoille.com](https://game-deals.leomoille.com)

## Fonctionnalités

- **Récupération en temps réel** des offres et des boutiques depuis l'API CheapShark (`fetch` + `Promise.all`).
- **Cartes de promotions** affichant :
  - la miniature du jeu (`loading="lazy"`),
  - le pourcentage de réduction,
  - le badge de la boutique,
  - le score Metacritic (avec code couleur selon le palier, ou `N/A` si indisponible),
  - le prix normal barré et le prix soldé (ou `FREE` pour les jeux gratuits).
- **Recherche instantanée** par titre de jeu, combinée en temps réel avec les filtres et le tri actifs.
- **Filtres combinables** :
  - par boutique (*Steam*, *GOG*, *Epic Games Store*, *Ubisoft Store*),
  - par fourchette de prix en dollars (min / max),
  - par score Metacritic minimal (`50+`, `60+`, `70+`, `80+`, `90+`),
  - bouton de réinitialisation rapide des filtres.
- **Tri dynamique** (ordre croissant ou décroissant) par :
  - montant de la remise (`%`),
  - prix soldé,
  - titre (ordre alphabétique),
  - score Metacritic.
- **Pagination côté API** (`pageNumber` / `pageSize`) avec boutons *Précédent* / *Suivant*, affichage du numéro de page (`X-Total-Page-Count`) et mise en cache locale des boutiques.
- **États d'interface dynamiques** : affichage dédié pendant le chargement (`#loading-state`), en cas d'erreur réseau/API (`#error-state`) ou lorsqu'aucun jeu ne correspond à la recherche ou aux filtres (`#empty-state`).
- **Design responsive** adapté aux écrans desktop, tablettes et mobiles (thème sombre aux accents rouges).

## Stack technique

| Catégorie              | Technologies                                                                    |
| :--------------------- | :------------------------------------------------------------------------------ |
| **Structure**          | HTML5 sémantique, attributs ARIA et classes d'accessibilité (`.sr-only`)        |
| **Styles**             | CSS3 natif (variables CSS, Grid, Flexbox, `:has()`, `backdrop-filter`)          |
| **Logique**            | JavaScript ES Modules (`type="module"`), `top-level await`, Fetch API           |
| **Données**            | [API CheapShark v1.0](https://apidocs.cheapshark.com/) (publique, sans clé API) |
| **Serveur & Sécurité** | Apache `.htaccess`                                                              |

## Structure du projet

```text
game-deals/
├── index.html   # Structure de l'interface (header, filtres, états, grille, pagination, footer)
├── styles.css   # Feuille de styles complète (thème sombre, composants, responsive)
├── app.js       # Logique applicative (état unifié, rendu DOM, recherche, filtres, tri, pagination)
├── api.js       # Appels paginés à l'API CheapShark, cache des boutiques et normalisation des données
├── .htaccess    # Configuration sécurité, HTTPS canonique, CSP, cache et Gzip (o2switch)
└── README.md    # Documentation du projet
```

## Lancer le projet en local

> **Important :** le projet utilise des **ES Modules** (`<script type="module" src="./app.js">`). L'ouverture directe de `index.html` via le protocole `file://` est bloquée par la politique CORS des navigateurs ; il faut utiliser un serveur HTTP local.

1. **Cloner le dépôt :**

```bash
git clone https://github.com/leomoille/game-deals.git
cd game-deals
```

2. **Démarrer un serveur local** (au choix) :

```bash
# Avec Python 3
python3 -m http.server 8000

# Ou avec Node.js
npx serve .

# Ou avec PHP
php -S localhost:8000
```

3. **Ouvrir dans le navigateur :** [http://localhost:8000](http://localhost:8000)

*(Alternativement, l'extension **Live Server** de VS Code fonctionne directement.)*

## Fonctionnement de l'API

Le module `api.js` interroge en parallèle deux endpoints de l'API publique **CheapShark** :

- `GET https://www.cheapshark.com/api/1.0/deals?pageNumber=<n>&pageSize=60` - récupère une page de promotions (pagination 0-indexée, nombre total de pages lu depuis l'en-tête `X-Total-Page-Count`).
  - Exemple pour la **page 1** : `GET https://www.cheapshark.com/api/1.0/deals?pageNumber=0&pageSize=60`
  - Exemple pour la **page 2** : `GET https://www.cheapshark.com/api/1.0/deals?pageNumber=1&pageSize=60`
- `GET https://www.cheapshark.com/api/1.0/stores?storeID=1,7,13,25` - récupère les informations des boutiques correspondantes (mises en cache en mémoire après le premier appel).

La fonction `fetchAllGameData(pageNumber = 0, pageSize = 60)` associe chaque jeu au nom de sa boutique et retourne un objet contenant :

- `games` : tableau d'offres normalisées (`title`, `storeName`, `gameID`, `salePrice`, `normalPrice`, `savings`, `metacriticScore`, `releaseDate`, `dealRating`, `thumb`),
- `pageNumber` : index de la page courante (à partir de `0`),
- `totalPages` : nombre total de pages retourné par `X-Total-Page-Count` (ou `null` si indisponible),
- `hasNextPage` : booléen indiquant si une page suivante est disponible.

## Auteur

**Léo Moille** - [GitHub](https://github.com/leomoille) · [game-deals.leomoille.com](https://game-deals.leomoille.com)
