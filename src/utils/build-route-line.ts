import type { MediaItem } from '../types/media-item.ts';

/**
 * GeoJSON LineString feature for the connecting line between photos.
 */
export type RouteLineFeature = {
	type: 'Feature',
	geometry: {
		type: 'LineString',
		coordinates: Array<[ number, number ]>,
	},
	properties: Record<string, never>,
};

/**
 * Builds the connecting polyline through the located items in the
 * given (capture-time) order — the caller passes the already sorted
 * filtered list. Interpolated locations are included like real ones.
 * Returns `null` when fewer than two points exist.
 */
export function buildRouteLine( items: MediaItem[] ): RouteLineFeature | null
{
	const coordinates: Array<[ number, number ]> = [];

	for ( const item of items )
	{
		if ( item.location !== undefined )
		{
			coordinates.push( [ item.location.longitude, item.location.latitude ] );
		}
	}

	if ( coordinates.length < 2 )
	{
		return null;
	}

	return {
		type: 'Feature',
		geometry: {
			type: 'LineString',
			coordinates,
		},
		properties: {},
	};
}
