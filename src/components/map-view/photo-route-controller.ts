import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { RouteLineFeature } from '../../utils/build-route-line.ts';

const routeSourceId = 'photo-route';
const routeLayerId = 'photo-route-line';

const routeColor = '#0d7490';

const emptyCollection = {
	type: 'FeatureCollection' as const,
	features: [],
};

/**
 * The connecting-line layer controller: an optional polyline through
 * the filtered, located photos in capture-time order, making the
 * shooting sequence visible. Sits below the photo markers.
 */
export type PhotoRouteController = {
	/** Adds the source and layer; `beforeLayerId` keeps it under the markers. */
	attach: ( map: MapLibreMap, beforeLayerId?: string ) => void,
	setData: ( map: MapLibreMap, feature: RouteLineFeature | null ) => void,
};

/**
 * Creates the photo-route controller.
 */
export function createPhotoRouteController(): PhotoRouteController
{
	return {
		attach( map: MapLibreMap, beforeLayerId?: string ): void
		{
			map.addSource( routeSourceId, {
				type: 'geojson',
				data: emptyCollection,
			} );
			map.addLayer(
				{
					id: routeLayerId,
					type: 'line',
					source: routeSourceId,
					layout: {
						'line-cap': 'round',
						'line-join': 'round',
					},
					paint: {
						'line-color': routeColor,
						'line-width': 2,
						'line-opacity': 0.7,
					},
				},
				beforeLayerId,
			);
		},

		setData( map: MapLibreMap, feature: RouteLineFeature | null ): void
		{
			const source = map.getSource( routeSourceId ) as GeoJSONSource | undefined;

			source?.setData( ( feature === null ) ? emptyCollection : feature );
		},
	};
}
