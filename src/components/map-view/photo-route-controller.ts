import type { GeoJSONSource, Map as MapLibreMap } from 'maplibre-gl';
import type { RouteArrowsCollection } from '../../utils/build-route-arrows.ts';
import type { RouteLineFeature } from '../../utils/build-route-line.ts';

const routeSourceId = 'photo-route';
const routeLayerId = 'photo-route-line';
const arrowsSourceId = 'photo-route-arrows';
const arrowsLayerId = 'photo-route-arrows';
const arrowImageId = 'route-arrow';

const routeColor = '#0d7490';

/** Canvas size of the arrow glyph; rendered at half size (pixelRatio 2). */
const ARROW_IMAGE_SIZE = 24;

const emptyCollection = {
	type: 'FeatureCollection' as const,
	features: [],
};

/**
 * The connecting-line layer controller: an optional polyline through
 * the filtered, located photos in capture-time order, making the
 * shooting sequence visible, plus one direction arrow per segment
 * placed shortly after the departure photo. Sits below the photo
 * markers.
 */
export type PhotoRouteController = {
	/** Adds the sources and layers; `beforeLayerId` keeps them under the markers. */
	attach: ( map: MapLibreMap, beforeLayerId?: string ) => void,
	setData: (
		map: MapLibreMap,
		feature: RouteLineFeature | null,
		arrows: RouteArrowsCollection | null,
	) => void,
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

			if ( !map.hasImage( arrowImageId ) )
			{
				const image = createArrowImage();

				if ( image !== null )
				{
					map.addImage( arrowImageId, image, { pixelRatio: 2 } );
				}
			}

			map.addSource( arrowsSourceId, {
				type: 'geojson',
				data: emptyCollection,
			} );
			map.addLayer(
				{
					id: arrowsLayerId,
					type: 'symbol',
					source: arrowsSourceId,
					layout: {
						'icon-image': arrowImageId,
						'icon-rotate': [ 'get', 'bearing' ],
						'icon-rotation-alignment': 'map',
					},
					paint: {
						'icon-opacity': 0.9,
					},
				},
				beforeLayerId,
			);
		},

		setData(
			map: MapLibreMap,
			feature: RouteLineFeature | null,
			arrows: RouteArrowsCollection | null,
		): void
		{
			const lineSource = map.getSource( routeSourceId ) as GeoJSONSource | undefined;

			lineSource?.setData( ( feature === null ) ? emptyCollection : feature );

			const arrowsSource = map.getSource( arrowsSourceId ) as GeoJSONSource | undefined;

			arrowsSource?.setData( ( arrows === null ) ? emptyCollection : arrows );
		},
	};
}

/**
 * Draws the direction glyph: an open chevron pointing up (north), which
 * the layer rotates by the per-feature bearing. Kept as a light stroke
 * in the route color so arrows read as part of the line.
 */
function createArrowImage(): ImageData | null
{
	const canvas = document.createElement( 'canvas' );

	canvas.width = ARROW_IMAGE_SIZE;
	canvas.height = ARROW_IMAGE_SIZE;
	const context = canvas.getContext( '2d' );

	if ( context === null )
	{
		return null;
	}

	context.strokeStyle = routeColor;
	context.lineWidth = 3.5;
	context.lineCap = 'round';
	context.lineJoin = 'round';
	context.beginPath();
	context.moveTo( 5, 16.5 );
	context.lineTo( 12, 7.5 );
	context.lineTo( 19, 16.5 );
	context.stroke();

	return context.getImageData( 0, 0, ARROW_IMAGE_SIZE, ARROW_IMAGE_SIZE );
}
