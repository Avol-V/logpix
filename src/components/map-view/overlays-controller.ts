import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import type { OverlayFeatureCollections } from '../../utils/build-overlay-features.ts';
import { createOverlayIconImages } from './overlay-icons.ts';

const pointsSourceId = 'overlay-points';
const linesSourceId = 'overlay-lines';
const linesLayerId = 'overlay-track-lines';
const circlesLayerId = 'overlay-waypoint-circles';
const iconsLayerId = 'overlay-waypoint-icons';

const emptyCollection = {
	type: 'FeatureCollection' as const,
	features: [],
};

/**
 * What the map view learns when a waypoint marker is clicked.
 */
export type OverlayWaypointClick = {
	name: string,
	description: string,
	coordinates: [ number, number ],
};

/**
 * Callbacks the overlays controller sends back to the map view.
 */
export type OverlaysCallbacks = {
	onWaypointClick: ( click: OverlayWaypointClick ) => void,
};

/**
 * The overlays layer controller: colored track lines plus waypoint
 * markers (colored circle + white built-in icon), fed from the loaded
 * overlay documents. Sits below the photo layers.
 */
export type OverlaysController = {
	attach: ( map: MapLibreMap ) => void,
	detach: ( map: MapLibreMap ) => void,
	setData: ( map: MapLibreMap, collections: OverlayFeatureCollections ) => void,
};

/**
 * Creates the overlays controller.
 */
export function createOverlaysController( callbacks: OverlaysCallbacks ): OverlaysController
{
	const handleWaypointClick = ( event: MapLayerMouseEvent ): void =>
	{
		const feature = event.features?.[0];

		if ( feature === undefined || feature.geometry.type !== 'Point' )
		{
			return;
		}

		callbacks.onWaypointClick( {
			name: String( feature.properties?.['name'] ?? '' ),
			description: String( feature.properties?.['description'] ?? '' ),
			coordinates: feature.geometry.coordinates as [ number, number ],
		} );
	};

	const showPointer = ( event: MapLayerMouseEvent ): void =>
	{
		event.target.getCanvas().style.cursor = 'pointer';
	};

	const hidePointer = ( event: MapLayerMouseEvent ): void =>
	{
		event.target.getCanvas().style.cursor = '';
	};

	return {
		attach( map: MapLibreMap ): void
		{
			for ( const [ name, image ] of createOverlayIconImages() )
			{
				const imageId = `overlay-icon-${name}`;

				if ( !map.hasImage( imageId ) )
				{
					map.addImage( imageId, image, { pixelRatio: 2 } );
				}
			}

			map.addSource( pointsSourceId, {
				type: 'geojson',
				data: emptyCollection,
			} );
			map.addSource( linesSourceId, {
				type: 'geojson',
				data: emptyCollection,
			} );

			map.addLayer( {
				id: linesLayerId,
				type: 'line',
				source: linesSourceId,
				layout: {
					'line-cap': 'round',
					'line-join': 'round',
				},
				paint: {
					'line-color': [ 'get', 'color' ],
					'line-width': 3,
					'line-opacity': 0.8,
				},
			} );
			map.addLayer( {
				id: circlesLayerId,
				type: 'circle',
				source: pointsSourceId,
				paint: {
					'circle-color': [ 'get', 'color' ],
					'circle-radius': 10,
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff',
				},
			} );
			map.addLayer( {
				id: iconsLayerId,
				type: 'symbol',
				source: pointsSourceId,
				layout: {
					'icon-image': [ 'concat', 'overlay-icon-', [ 'get', 'icon' ] ],
					'icon-size': 0.9,
					'icon-allow-overlap': true,
				},
			} );

			map.on( 'click', circlesLayerId, handleWaypointClick );
			map.on( 'mouseenter', circlesLayerId, showPointer );
			map.on( 'mouseleave', circlesLayerId, hidePointer );
		},

		detach( map: MapLibreMap ): void
		{
			map.off( 'click', circlesLayerId, handleWaypointClick );
			map.off( 'mouseenter', circlesLayerId, showPointer );
			map.off( 'mouseleave', circlesLayerId, hidePointer );
		},

		setData( map: MapLibreMap, collections: OverlayFeatureCollections ): void
		{
			const points = map.getSource( pointsSourceId ) as GeoJSONSource | undefined;
			const lines = map.getSource( linesSourceId ) as GeoJSONSource | undefined;

			points?.setData( collections.points );
			lines?.setData( collections.lines );
		},
	};
}
