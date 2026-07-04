import type { MediaItem } from '../types/media-item.ts';

/**
 * Bounds as [[west, south], [east, north]] — the shape MapLibre's
 * `fitBounds` accepts directly.
 */
export type GeoBounds = [ [ number, number ], [ number, number ] ];

/**
 * Computes the bounding box of all located items, or `null` when none
 * of them has a location. Used by the map's fit-to-photos action.
 */
export function computeGeoBounds( items: MediaItem[] ): GeoBounds | null
{
	let west = Number.POSITIVE_INFINITY;
	let south = Number.POSITIVE_INFINITY;
	let east = Number.NEGATIVE_INFINITY;
	let north = Number.NEGATIVE_INFINITY;
	let found = false;

	for ( const item of items )
	{
		if ( item.location === undefined )
		{
			continue;
		}

		found = true;
		west = Math.min( west, item.location.longitude );
		east = Math.max( east, item.location.longitude );
		south = Math.min( south, item.location.latitude );
		north = Math.max( north, item.location.latitude );
	}

	if ( !found )
	{
		return null;
	}

	return [ [ west, south ], [ east, north ] ];
}
