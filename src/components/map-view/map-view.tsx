import { Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, Popup } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { filteredItems, itemIndexById } from '../../stores/filter.ts';
import { layoutState, setLayoutMode, setViewerMode } from '../../stores/layout.ts';
import { libraryState } from '../../stores/library.ts';
import { currentItem, selectItem } from '../../stores/selection.ts';
import type { MediaItem } from '../../types/media-item.ts';
import { buildPhotoFeatures } from '../../utils/build-photo-features.ts';
import type { PhotoFeature } from '../../utils/build-photo-features.ts';
import { computeGeoBounds } from '../../utils/compute-geo-bounds.ts';
import { renderMapPopupContent } from '../map-popup/map-popup.ts';
import { createPhotoMarkersController } from './photo-markers-controller.ts';
import styles from './map-view.module.css';

const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const MARKER_DATA_DEBOUNCE_MS = 120;

/**
 * The map window: MapLibre GL with OpenFreeMap vector tiles, clustered
 * photo markers, a highlight for the current photo (with soft auto-pan),
 * fit-to-photos, and an in-map preview popup in map-only layout mode.
 */
export function MapView()
{
	let container: HTMLDivElement | undefined;
	let map: MapLibreMap | undefined;
	let popup: Popup | undefined;
	const [ mapReady, setMapReady ] = createSignal( false );
	const [ offline, setOffline ] = createSignal( false );

	const locatedItems = createMemo( () =>
		filteredItems().filter( ( item ) => item.location !== undefined ) );

	function handleItemClick( itemId: string, coordinates: [ number, number ] ): void
	{
		selectItem( itemId );

		if ( layoutState.layoutMode === 'map' )
		{
			openPhotoPopup( itemId, coordinates );
		}
	}

	const markers = createPhotoMarkersController( { onItemClick: handleItemClick } );

	function openPhotoPopup( itemId: string, coordinates: [ number, number ] ): void
	{
		const index = itemIndexById().get( itemId );
		const item = ( index === undefined ) ? undefined : filteredItems()[index];

		if ( map === undefined || item === undefined )
		{
			return;
		}

		popup?.remove();
		const content = renderMapPopupContent( item, () =>
		{
			popup?.remove();
			setLayoutMode( 'photos' );
			setViewerMode( 'single' );
		} );

		popup = new maplibregl.Popup( {
			offset: 14,
			maxWidth: '300px',
		} )
			.setLngLat( coordinates )
			.setDOMContent( content )
			.addTo( map );
	}

	function fitToPhotos(): void
	{
		const bounds = computeGeoBounds( locatedItems() );

		if ( bounds !== null && map !== undefined )
		{
			map.fitBounds( bounds, {
				padding: 56,
				maxZoom: 15,
				duration: 600,
			} );
		}
	}

	onMount( () =>
	{
		if ( !container )
		{
			return;
		}

		map = new maplibregl.Map( {
			container,
			style: MAP_STYLE_URL,
			center: [ 12, 30 ],
			zoom: 1.4,
		} );
		map.addControl( new maplibregl.NavigationControl( { visualizePitch: false } ), 'top-right' );
		map.addControl( new maplibregl.ScaleControl( {} ), 'bottom-left' );

		map.on( 'load', () =>
		{
			if ( map )
			{
				markers.attach( map );
			}
			setMapReady( true );
		} );
		map.on( 'error', () => setOffline( true ) );
		map.on( 'idle', () => setOffline( false ) );

		onCleanup( () =>
		{
			popup?.remove();
			if ( map )
			{
				markers.detach( map );
				map.remove();
			}
		} );
	} );

	// Marker data follows the filtered items (debounced: filter changes
	// can rebuild the list rapidly while paging through days).
	createEffect( () =>
	{
		const collection = buildPhotoFeatures( locatedItems() );

		if ( !mapReady() )
		{
			return;
		}

		const timer = setTimeout( () =>
		{
			if ( map )
			{
				markers.setData( map, collection );
			}
		}, MARKER_DATA_DEBOUNCE_MS );

		onCleanup( () => clearTimeout( timer ) );
	} );

	// The current photo gets a distinct highlight marker; the map pans
	// to it softly when it is outside the current viewport.
	createEffect( () =>
	{
		if ( !mapReady() || map === undefined )
		{
			return;
		}

		const item = currentItem();
		const location = item?.location;

		if ( item === null || location === undefined )
		{
			markers.setHighlight( map, null );

			return;
		}

		markers.setHighlight( map, highlightFeature( item, [ location.longitude, location.latitude ] ) );

		const target: [ number, number ] = [ location.longitude, location.latitude ];

		if ( !map.getBounds().contains( target ) )
		{
			map.easeTo( { center: target } );
		}
	} );

	// Fit the viewport to the photos once a scan completes.
	createEffect<string>( ( previousStatus ) =>
	{
		const status = libraryState.scanStatus;

		if ( status === 'done' && previousStatus === 'scanning' )
		{
			fitToPhotos();
		}

		return status;
	}, libraryState.scanStatus );

	return (
		<div class={styles.mapView}>
			<div ref={container} class={styles.mapContainer} />
			<div class={styles.overlayControls}>
				<button
					type="button"
					class={styles.overlayButton}
					title="Fit the map to the visible photos"
					onClick={fitToPhotos}
					disabled={locatedItems().length === 0}
				>
					Fit to photos
				</button>
			</div>
			<Show when={offline()}>
				<div class={styles.offlineNotice}>
					Map tiles are unavailable — check your connection. Photos still work.
				</div>
			</Show>
			<Show
				when={
					libraryState.scanStatus === 'done'
					&& filteredItems().length > 0
					&& locatedItems().length === 0
				}
			>
				<div class={styles.emptyHint}>
					None of the visible photos has GPS data.
				</div>
			</Show>
		</div>
	);
}

function highlightFeature( item: MediaItem, coordinates: [ number, number ] ): PhotoFeature
{
	return {
		type: 'Feature',
		geometry: {
			type: 'Point',
			coordinates,
		},
		properties: {
			id: item.id,
			locationSource: item.location?.source ?? 'exif',
		},
	};
}
