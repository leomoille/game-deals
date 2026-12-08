# Game Deals - Promotions Jeux Vidéo

Application web front-end permettant de parcourir, rechercher, filtrer et trier les promotions de jeux vidéo PC en temps réel grâce à l'API publique **CheapShark**.

Développée en **HTML5, CSS3 et TypeScript**, compilé en JavaScript natif (ES Modules), sans framework ni dépendance d'exécution.

🌐 **Site en ligne :** [https://game-deals.leomoille.com](https://game-deals.leomoille.com)

![Aperçu de l'application Game Deals](./assets/preview.png)

## Fonctionnalités

- **Récupération en temps réel** des offres et des boutiques depuis l'API CheapShark (`fetch` + `AbortController`).
- **Cartes de promotions** affichant :
  - la miniature du jeu (`loading="lazy"`),
  - le pourcentage de réduction,
  - le badge de la boutique,
  - le score Metacritic (avec code couleur selon le palier, ou `N/A` si indisponible),
  - le prix normal barré et le prix soldé (ou `FREE` pour les jeux gratuits),
  - le bouton **« Voir l'offre »** redirigeant vers la page du jeu sur la boutique correspondante.
- **Recherche instantanée** par titre de jeu, combinée en temps réel avec les filtres et le tri actifs.
- **Filtres combinables** :
  - par boutique (*Steam*, *GOG*, *Epic Games Store*, *Ubisoft Store*, *EA App*),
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
| **Logique**            | TypeScript strict, JavaScript ES Modules (`type="module"`), `top-level await`, Fetch API |
| **Données**            | [API CheapShark v1.0](https://apidocs.cheapshark.com/) (publique, sans clé API) |
| **Serveur & Sécurité** | Apache `.htaccess`                                                              |

## Structure du projet

```text
game-deals/
├── assets/
│   └── preview.png  # Capture d'écran de l'interface pour le README
├── index.html       # Structure de l'interface (header, filtres, états, grille, pagination, footer)
├── styles.css       # Feuille de styles complète (thème sombre, composants, responsive)
├── src/
│   ├── main.ts      # Logique applicative et rendu DOM
│   ├── api.ts       # Appels à l'API CheapShark et normalisation des données
│   └── types.ts     # Types partagés
├── scripts/         # Copie des fichiers statiques pour le build
├── tests/           # Vérification du contenu du build
├── dist/            # Site généré, prêt à être déployé (non suivi par Git)
├── .htaccess        # Configuration sécurité, HTTPS canonique, CSP, cache et Gzip (o2switch)
├── tsconfig.json    # Configuration TypeScript stricte
└── README.md        # Documentation du projet
```

## Lancer le projet en local

> **Important :** les sources TypeScript doivent être compilées avant de lancer le site. Les ES Modules nécessitent un serveur HTTP ; l'ouverture de `index.html` via `file://` ne convient pas.

1. **Cloner le dépôt :**

```bash
git clone https://github.com/leomoille/game-deals.git
cd game-deals
```

2. **Installer les dépendances et construire le site** avec Node.js et la version de pnpm indiquée dans `package.json` :

```bash
pnpm install --frozen-lockfile
pnpm build
```

3. **Démarrer un serveur local depuis `dist`** (au choix) :

```bash
# Avec Python 3
python3 -m http.server 8000 --directory dist

# Ou avec Node.js
npx serve dist

# Ou avec PHP
php -S localhost:8000 -t dist
```

4. **Ouvrir dans le navigateur :** [http://localhost:8000](http://localhost:8000)

Après un premier build, `pnpm watch` recompile les modifications TypeScript ; relancer `pnpm build` après une modification de HTML, CSS ou `.htaccess`.

## Vérification et déploiement

- `pnpm typecheck` vérifie le typage strict sans générer de fichiers, notamment les variables et paramètres inutilisés.
- `pnpm test` reconstruit le site et vérifie le contenu et les références du dossier de déploiement.
- `pnpm build` efface l'ancien `dist`, compile le TypeScript sans source maps et copie les fichiers statiques nécessaires.

Pour déployer manuellement, transférer **le contenu** de `dist` à la racine du site Apache, y compris le fichier caché `.htaccess` ; ne pas transférer les sources ni `node_modules`. Le serveur doit autoriser les directives `.htaccess` utilisées et les modules Apache correspondants. Les redirections de ce fichier ciblent le domaine `game-deals.leomoille.com` : les adapter avant un déploiement sur un autre domaine. Vérifier le site et les requêtes vers l'API après le transfert.

## Fonctionnement de l'API

Le module `src/api.ts` interroge deux endpoints de l'API publique **CheapShark** :

- `GET https://www.cheapshark.com/api/1.0/deals` - recherche, filtrage, tri et pagination **côté API** sur l'ensemble du catalogue grâce aux paramètres :
  - `pageNumber` (0-indexé) et `pageSize=60` (nombre total de pages lu depuis l'en-tête `X-Total-Page-Count`),
  - `title` (recherche par titre),
  - `storeID` (limité par défaut aux 5 boutiques autorisées : Steam `1`, GOG `7`, EA App `8`, Ubisoft Store `13`, Epic Games Store `25`, ou restreint aux boutiques cochées),
  - `lowerPrice` / `upperPrice` (fourchette de prix en dollars),
  - `metacritic` (score minimal),
  - `sortBy` (`Savings`, `Price`, `Title`, `Metacritic`) et `desc` (adapté automatiquement à l'ordre par défaut de CheapShark selon le critère).
  - Exemple pour la **page 2** filtrée sur Steam : `GET https://www.cheapshark.com/api/1.0/deals?onSale=1&pageNumber=1&pageSize=60&sortBy=Savings&desc=0&storeID=1`
- `GET https://www.cheapshark.com/api/1.0/stores` - récupère la liste des boutiques (mise en cache en mémoire après le premier appel) pour associer chaque `storeID` à son nom.

La fonction `fetchAllGameData(options)` (avec support `AbortController` pour annuler les requêtes obsolètes) retourne un objet contenant :

- `games` : tableau d'offres normalisées (`title`, `storeName`, `gameID`, `dealID`, `dealUrl`, `salePrice`, `normalPrice`, `savings`, `metacriticScore`, `releaseDate`, `dealRating`, `thumb`),
- `pageNumber` : index de la page courante (à partir de `0`),
- `totalPages` : nombre total de pages retourné par `X-Total-Page-Count` (ou `null` si indisponible),
- `hasNextPage` : booléen indiquant si une page suivante est disponible.

## Auteur

**Léo Moille** - [GitHub](https://github.com/leomoille) · [game-deals.leomoille.com](https://game-deals.leomoille.com)
