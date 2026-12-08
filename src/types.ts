export type AllowedStore = {
    id: string;
    label: string;
    names: string[];
}

export type CheapSharkDeal = {
    title: string;
    storeID: string;
    gameID: string;
    dealID: string;
    salePrice: string;
    normalPrice: string;
    savings: string;
    metacriticScore: string;
    releaseDate: number;
    dealRating: string;
    thumb: string;
};

export type CheapSharkStore = {
    storeID: string;
    storeName: string;
    isActive: number;
    images: Record<string, string>;
}

export type SelectedStore = {
    slug: string;
    name: string;
}

export type FetchAllGameDataOptions = {
    pageNumber?: number;
    pageSize?: number;
    search?: string;
    stores?: SelectedStore[];
    minPrice?: number | null;
    maxPrice?: number | null;
    minMetacritic?: number;
    sortBy?: string;
    isDescending?: boolean;
    signal?: AbortSignal | null;
}

export type MappedGame = {
    title: string;
    storeName: string;
    gameID: string;
    dealID: string;
    dealUrl: string | null;
    salePrice: number;
    normalPrice: number;
    savings: number;
    metacriticScore: number;
    releaseDate: Date | null;
    dealRating: number;
    thumb: string;
}

export type FetchAllGameDataResult = {
    games: MappedGame[];
    pageNumber: number;
    totalPages: number | null;
    hasNextPage: boolean;
};