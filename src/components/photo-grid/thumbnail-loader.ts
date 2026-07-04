import { getThumbnail } from '../../ipc/get-thumbnail.ts';
import { libraryState } from '../../stores/library.ts';
import { settingsState } from '../../stores/settings.ts';

const MAX_CACHED_URLS = 4000;
const MAX_CONCURRENT_REQUESTS = 6;

type ThumbnailSize = 256 | 512;

type QueuedRequest = {
	key: string,
	path: string,
	size: ThumbnailSize,
	/** The requesting cell reports whether it still needs the thumbnail. */
	isActive: () => boolean,
	resolve: ( url: string | null ) => void,
	reject: ( error: unknown ) => void,
};

const cachedUrls = new Map<string, string>();
const failedKeys = new Set<string>();
const queue: QueuedRequest[] = [];
let activeRequests = 0;

function cacheKey( path: string, size: ThumbnailSize ): string
{
	return `${size}:${path}`;
}

function rememberUrl( key: string, url: string ): void
{
	// The Map keeps insertion order, so the first key is the oldest.
	if ( cachedUrls.size >= MAX_CACHED_URLS )
	{
		const oldestKey = cachedUrls.keys().next().value;

		if ( oldestKey !== undefined )
		{
			cachedUrls.delete( oldestKey );
		}
	}
	cachedUrls.set( key, url );
}

function pumpQueue(): void
{
	while ( activeRequests < MAX_CONCURRENT_REQUESTS )
	{
		// Newest requests first: they belong to cells still in view,
		// while older queued ones have likely scrolled away.
		const request = queue.pop();

		if ( request === undefined )
		{
			return;
		}

		if ( !request.isActive() )
		{
			request.resolve( null );
			continue;
		}

		const cached = cachedUrls.get( request.key );

		if ( cached !== undefined )
		{
			request.resolve( cached );
			continue;
		}

		activeRequests += 1;
		getThumbnail( request.path, request.size, {
			root: libraryState.rootPath,
			useDiskCache: settingsState.thumbnailCacheEnabled,
		} )
			.then( ( url ) =>
			{
				rememberUrl( request.key, url );
				request.resolve( url );
			} )
			.catch( ( error ) =>
			{
				failedKeys.add( request.key );
				request.reject( error );
			} )
			.finally( () =>
			{
				activeRequests -= 1;
				pumpQueue();
			} );
	}
}

/**
 * Shared thumbnail source for grid cells and map markers: an in-memory
 * LRU of asset URLs over a prioritized request queue with limited
 * concurrency. Requests whose cell has scrolled away are dropped when
 * dequeued (`isActive` returns false) instead of hitting the core.
 */
export const thumbnailLoader = {
	/**
	 * Returns the cached asset URL, or null when it was never loaded.
	 */
	getCachedUrl( path: string, size: ThumbnailSize ): string | null
	{
		const url = cachedUrls.get( cacheKey( path, size ) );

		if ( url !== undefined )
		{
			// Refresh recency so visible items stay cached.
			cachedUrls.delete( cacheKey( path, size ) );
			cachedUrls.set( cacheKey( path, size ), url );
		}

		return url ?? null;
	},

	/**
	 * Queues a thumbnail request. Resolves with the asset URL, or with
	 * `null` when the request was dropped because the cell became
	 * inactive. Rejects when generation failed (corrupt file); failed
	 * paths are not retried.
	 */
	request( path: string, size: ThumbnailSize, isActive: () => boolean ): Promise<string | null>
	{
		const key = cacheKey( path, size );
		const cached = cachedUrls.get( key );

		if ( cached !== undefined )
		{
			return Promise.resolve( cached );
		}

		if ( failedKeys.has( key ) )
		{
			return Promise.reject( new Error( 'Thumbnail generation already failed' ) );
		}

		return new Promise<string | null>( ( resolve, reject ) =>
		{
			queue.push( {
				key,
				path,
				size,
				isActive,
				resolve,
				reject,
			} );
			pumpQueue();
		} );
	},
};
