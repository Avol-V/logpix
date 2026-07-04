/**
 * Cache usage of one opened root directory.
 */
export type RootCacheInfo = {
	rootPath: string,
	metadataBytes: number,
	thumbnailBytes: number,
};

/**
 * Overall cache usage reported by the core for the settings screen.
 */
export type CacheInfo = {
	metadataBytes: number,
	thumbnailBytes: number,
	roots: RootCacheInfo[],
};
