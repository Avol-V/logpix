import type { MediaItem } from '../types/media-item.ts';

/**
 * GeoJSON feature for one located photo. Coordinates follow the GeoJSON
 * order: [longitude, latitude].
 */
export type PhotoFeature = {
	type: 'Feature',
	geometry: {
		type: 'Point',
		coordinates: [ number, number ],
	},
	properties: {
		id: string,
		locationSource: 'exif' | 'interpolated',
	},
};

/**
 * GeoJSON collection consumed by the map's photo-markers source.
 */
export type PhotoFeatureCollection = {
	type: 'FeatureCollection',
	features: PhotoFeature[],
};

/**
 * Builds the GeoJSON source data for photo markers from the filtered
 * item list. Items without a location are skipped.
 */
export function buildPhotoFeatures( items: MediaItem[] ): PhotoFeatureCollection
{
	const features: PhotoFeature[] = [];

	for ( const item of items )
	{
		if ( item.location === undefined )
		{
			continue;
		}

		features.push( {
			type: 'Feature',
			geometry: {
				type: 'Point',
				coordinates: [ item.location.longitude, item.location.latitude ],
			},
			properties: {
				id: item.id,
				locationSource: item.location.source,
			},
		} );
	}

	return {
		type: 'FeatureCollection',
		features,
	};
}
