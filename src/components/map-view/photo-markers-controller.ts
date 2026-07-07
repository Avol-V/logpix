import type { GeoJSONSource, Map as MapLibreMap, MapLayerMouseEvent } from 'maplibre-gl';
import type { PhotoFeature, PhotoFeatureCollection } from '../../utils/build-photo-features.ts';

const markersSourceId = 'photo-markers';
const highlightSourceId = 'photo-highlight';
const clustersLayerId = 'photo-clusters';
const clusterCountLayerId = 'photo-cluster-count';
const pointLayerId = 'photo-point';
const highlightLayerId = 'photo-highlight-point';

const markerColor = '#0d7490';
const highlightColor = '#f59e0b';

const emptyCollection: PhotoFeatureCollection = {
	type: 'FeatureCollection',
	features: [],
};

/**
 * Notifications the controller sends back to the map view.
 */
export type PhotoMarkersCallbacks = {
	onItemClick: ( itemId: string, coordinates: [ number, number ] ) => void,
	onClusterSelect: ( itemIds: string[] ) => void,
};

/**
 * The photo-markers layer controller: a clustered GeoJSON source of the
 * filtered, located items plus a highlight layer for the current item.
 *
 * All layer controllers share this shape (attach/detach + imperative
 * updates), so the post-v1 POI layer can plug in without refactoring.
 */
export type PhotoMarkersController = {
	attach: ( map: MapLibreMap ) => void,
	detach: ( map: MapLibreMap ) => void,
	setData: ( map: MapLibreMap, collection: PhotoFeatureCollection ) => void,
	setHighlight: ( map: MapLibreMap, feature: PhotoFeature | null ) => void,
};

/**
 * Creates the photo-markers controller.
 */
export function createPhotoMarkersController(
	callbacks: PhotoMarkersCallbacks,
): PhotoMarkersController
{
	const handleClusterClick = ( event: MapLayerMouseEvent ): void =>
	{
		const map = event.target;
		const feature = event.features?.[0];

		if ( feature === undefined || feature.geometry.type !== 'Point' )
		{
			return;
		}

		const clusterId = feature.properties?.['cluster_id'] as number | undefined;
		const pointCount = feature.properties?.['point_count'] as number | undefined;
		const source = map.getSource( markersSourceId ) as GeoJSONSource | undefined;

		if ( clusterId === undefined || source === undefined )
		{
			return;
		}

		const center = feature.geometry.coordinates as [ number, number ];

		void Promise.all( [
			source.getClusterExpansionZoom( clusterId ),
			source.getClusterLeaves( clusterId, pointCount ?? 1, 0 ),
		] ).then( ( [ zoom, leaves ] ) =>
		{
			const itemIds = leaves
				.map( ( leaf ) => leaf.properties?.['id'] )
				.filter( ( id ): id is string => typeof id === 'string' );

			// Select first: any pan the selection triggers is issued
			// against the pre-animation viewport, and the expansion
			// easeTo below overrides it anyway.
			callbacks.onClusterSelect( itemIds );

			map.easeTo( {
				center,
				zoom,
			} );
		} );
	};

	const handlePointClick = ( event: MapLayerMouseEvent ): void =>
	{
		const feature = event.features?.[0];

		if ( feature === undefined || feature.geometry.type !== 'Point' )
		{
			return;
		}

		const itemId = feature.properties?.['id'];

		if ( typeof itemId === 'string' )
		{
			callbacks.onItemClick( itemId, feature.geometry.coordinates as [ number, number ] );
		}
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
			map.addSource( markersSourceId, {
				type: 'geojson',
				data: emptyCollection,
				cluster: true,
				clusterMaxZoom: 14,
				clusterRadius: 50,
			} );
			map.addSource( highlightSourceId, {
				type: 'geojson',
				data: emptyCollection,
			} );

			map.addLayer( {
				id: clustersLayerId,
				type: 'circle',
				source: markersSourceId,
				filter: [ 'has', 'point_count' ],
				paint: {
					'circle-color': markerColor,
					'circle-opacity': 0.85,
					'circle-radius': [
						'step',
						[ 'get', 'point_count' ],
						14,
						100,
						20,
						1000,
						26,
					],
					'circle-stroke-width': 2,
					'circle-stroke-color': '#ffffff',
				},
			} );
			map.addLayer( {
				id: clusterCountLayerId,
				type: 'symbol',
				source: markersSourceId,
				filter: [ 'has', 'point_count' ],
				layout: {
					'text-field': [ 'get', 'point_count_abbreviated' ],
					'text-font': [ 'Noto Sans Regular' ],
					'text-size': 12,
				},
				paint: {
					'text-color': '#ffffff',
				},
			} );
			map.addLayer( {
				id: pointLayerId,
				type: 'circle',
				source: markersSourceId,
				filter: [ '!', [ 'has', 'point_count' ] ],
				paint: {
					// Interpolated (approximate) locations render hollow.
					'circle-color': [
						'case',
						[ '==', [ 'get', 'locationSource' ], 'interpolated' ],
						'#ffffff',
						markerColor,
					],
					'circle-radius': 7,
					'circle-stroke-width': 2,
					'circle-stroke-color': [
						'case',
						[ '==', [ 'get', 'locationSource' ], 'interpolated' ],
						markerColor,
						'#ffffff',
					],
				},
			} );
			map.addLayer( {
				id: highlightLayerId,
				type: 'circle',
				source: highlightSourceId,
				paint: {
					'circle-color': highlightColor,
					'circle-radius': 11,
					'circle-stroke-width': 3,
					'circle-stroke-color': '#ffffff',
				},
			} );

			map.on( 'click', clustersLayerId, handleClusterClick );
			map.on( 'click', pointLayerId, handlePointClick );
			map.on( 'mouseenter', clustersLayerId, showPointer );
			map.on( 'mouseleave', clustersLayerId, hidePointer );
			map.on( 'mouseenter', pointLayerId, showPointer );
			map.on( 'mouseleave', pointLayerId, hidePointer );
		},

		detach( map: MapLibreMap ): void
		{
			map.off( 'click', clustersLayerId, handleClusterClick );
			map.off( 'click', pointLayerId, handlePointClick );
			map.off( 'mouseenter', clustersLayerId, showPointer );
			map.off( 'mouseleave', clustersLayerId, hidePointer );
			map.off( 'mouseenter', pointLayerId, showPointer );
			map.off( 'mouseleave', pointLayerId, hidePointer );
		},

		setData( map: MapLibreMap, collection: PhotoFeatureCollection ): void
		{
			const source = map.getSource( markersSourceId ) as GeoJSONSource | undefined;

			source?.setData( collection );
		},

		setHighlight( map: MapLibreMap, feature: PhotoFeature | null ): void
		{
			const source = map.getSource( highlightSourceId ) as GeoJSONSource | undefined;

			source?.setData( ( feature === null )
				? emptyCollection
				: {
					type: 'FeatureCollection',
					features: [ feature ],
				} );
		},
	};
}
