import type { MediaItem } from '../types/media-item.ts';

/** Fraction of a segment (from its start photo) where the arrow sits. */
const ARROW_POSITION_FRACTION = 0.2;

/**
 * GeoJSON Point feature for one direction arrow on the route; `bearing`
 * is degrees clockwise from north, matching `icon-rotate` with
 * map-aligned rotation.
 */
export type RouteArrowFeature = {
	type: 'Feature',
	geometry: {
		type: 'Point',
		coordinates: [ number, number ],
	},
	properties: { bearing: number },
};

/**
 * GeoJSON FeatureCollection of the route direction arrows.
 */
export type RouteArrowsCollection = {
	type: 'FeatureCollection',
	features: RouteArrowFeature[],
};

/**
 * Builds one direction arrow per segment of the connecting line, placed
 * shortly after the segment's start photo, so it is visible at a glance
 * where the route continues from each photo. Takes the same (capture-time
 * ordered) items as `buildRouteLine` and skips unlocated ones identically,
 * so arrows always lie on the line's segments. Zero-length segments
 * (consecutive photos at the same spot) get no arrow. Returns `null`
 * when no arrows exist.
 *
 * Position and bearing are computed in Web Mercator space, because the
 * map draws segments as straight lines in that projection — this keeps
 * the arrow exactly on the drawn line and aligned with it at any latitude.
 */
export function buildRouteArrows( items: MediaItem[] ): RouteArrowsCollection | null
{
	const coordinates: Array<[ number, number ]> = [];

	for ( const item of items )
	{
		if ( item.location !== undefined )
		{
			coordinates.push( [ item.location.longitude, item.location.latitude ] );
		}
	}

	const features: RouteArrowFeature[] = [];
	let previous: [ number, number ] | undefined;

	for ( const coordinate of coordinates )
	{
		if ( previous !== undefined )
		{
			const feature = buildSegmentArrow( previous, coordinate );

			if ( feature !== null )
			{
				features.push( feature );
			}
		}

		previous = coordinate;
	}

	if ( features.length === 0 )
	{
		return null;
	}

	return {
		type: 'FeatureCollection',
		features,
	};
}

function buildSegmentArrow(
	start: [ number, number ],
	end: [ number, number ],
): RouteArrowFeature | null
{
	if (
		( start[ 0 ] === end[ 0 ] )
		&& ( start[ 1 ] === end[ 1 ] )
	)
	{
		return null;
	}

	const startY = latitudeToMercatorY( start[ 1 ] );
	const endY = latitudeToMercatorY( end[ 1 ] );
	const deltaX = end[ 0 ] - start[ 0 ];
	const deltaY = endY - startY;

	const bearingDegrees = ( Math.atan2( deltaX, deltaY ) * 180 ) / Math.PI;
	const bearing = ( bearingDegrees + 360 ) % 360;

	const longitude = start[ 0 ] + deltaX * ARROW_POSITION_FRACTION;
	const latitude = mercatorYToLatitude( startY + deltaY * ARROW_POSITION_FRACTION );

	return {
		type: 'Feature',
		geometry: {
			type: 'Point',
			coordinates: [ longitude, latitude ],
		},
		properties: { bearing },
	};
}

/**
 * Web Mercator y for a latitude, scaled to degrees so it is directly
 * comparable with longitude degrees (equal x/y deltas mean a 45° line
 * on screen).
 */
function latitudeToMercatorY( latitude: number ): number
{
	const latitudeRadians = ( latitude * Math.PI ) / 180;

	return ( Math.asinh( Math.tan( latitudeRadians ) ) * 180 ) / Math.PI;
}

function mercatorYToLatitude( mercatorY: number ): number
{
	const mercatorYRadians = ( mercatorY * Math.PI ) / 180;

	return ( Math.atan( Math.sinh( mercatorYRadians ) ) * 180 ) / Math.PI;
}
