import { Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, Popup, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { filteredItems, itemIndexById } from '../../stores/filter.ts';
import { layoutState, setLayoutMode, setViewerMode } from '../../stores/layout.ts';
import { libraryState } from '../../stores/library.ts';
import {
	overlayPanelOpen,
	overlayZoomRequest,
	overlaysState,
	toggleOverlayPanel,
} from '../../stores/overlays.ts';
import { currentItem, selectItem } from '../../stores/selection.ts';
import { settingsState, updateSettings } from '../../stores/settings.ts';
import type { MediaItem } from '../../types/media-item.ts';
import { applyLabelLanguage } from '../../utils/apply-label-language.ts';
import type { MapStyleLike } from '../../utils/apply-label-language.ts';
import { buildOverlayFeatures } from '../../utils/build-overlay-features.ts';
import { buildPhotoFeatures } from '../../utils/build-photo-features.ts';
import type { PhotoFeature } from '../../utils/build-photo-features.ts';
import { buildRouteArrows } from '../../utils/build-route-arrows.ts';
import { buildRouteLine } from '../../utils/build-route-line.ts';
import { computeGeoBounds } from '../../utils/compute-geo-bounds.ts';
import { pickEarliestItemId } from '../../utils/pick-earliest-item-id.ts';
import type { OverlayDocument } from '../../types/overlay.ts';
import { renderMapPopupContent } from '../map-popup/map-popup.ts';
import { OverlayPanel } from '../overlay-panel/overlay-panel.tsx';
import { createOverlaysController } from './overlays-controller.ts';
import type { OverlayWaypointClick } from './overlays-controller.ts';
import { createPhotoMarkersController } from './photo-markers-controller.ts';
import { createPhotoRouteController } from './photo-route-controller.ts';
import { createThumbnailMarkersController } from './thumbnail-markers-controller.ts';
import styles from './map-view.module.css';

const MAP_STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';
const MARKER_DATA_DEBOUNCE_MS = 120;

// Rendered when the style cannot be fetched (offline): photos and
// overlays still work over a blank background.
const fallbackStyle: StyleSpecification = {
	version: 8,
	name: 'offline-fallback',
	sources: {},
	layers: [
		{
			id: 'background',
			type: 'background',
			paint: { 'background-color': '#d0d0ce' },
		},
	],
	glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
};

/**
 * The map window: MapLibre GL with OpenFreeMap vector tiles (label
 * language applied live), clustered photo markers, optional thumbnail
 * markers, a highlight for the current photo with soft auto-pan,
 * fit-to-photos, and an in-map preview popup in map-only layout mode.
 */
export function MapView()
{
	let container: HTMLDivElement | undefined;
	let map: MapLibreMap | undefined;
	let popup: Popup | undefined;
	let baseStyle: MapStyleLike | null = null;
	let appliedLabelMode = settingsState.labelLanguageMode;
	const [ mapReady, setMapReady ] = createSignal( false );
	const [ offline, setOffline ] = createSignal( false );
	/** Bumped on every style (re)load; effects re-push sources then. */
	const [ styleGeneration, setStyleGeneration ] = createSignal( 0 );

	const locatedItems = createMemo( () =>
		filteredItems().filter( ( item ) => item.location !== undefined ) );

	const locatedItemsById = createMemo( () =>
		new Map( locatedItems().map( ( item ) => [ item.id, item ] ) ) );

	function handleItemClick( itemId: string, coordinates: [ number, number ] ): void
	{
		selectItem( itemId );

		if ( layoutState.layoutMode === 'map' )
		{
			openPhotoPopup( itemId, coordinates );
		}
	}

	function handleClusterSelect( itemIds: string[] ): void
	{
		const itemId = pickEarliestItemId( itemIds, itemIndexById() );

		if ( itemId !== null )
		{
			selectItem( itemId );
		}
	}

	function handleWaypointClick( click: OverlayWaypointClick ): void
	{
		if ( map === undefined )
		{
			return;
		}

		popup?.remove();
		const content = document.createElement( 'div' );
		const title = document.createElement( 'strong' );

		title.textContent = click.name;
		content.appendChild( title );
		if ( click.description !== '' )
		{
			const description = document.createElement( 'p' );

			description.textContent = click.description;
			description.style.margin = '4px 0 0';
			content.appendChild( description );
		}

		popup = new maplibregl.Popup( {
			offset: 12,
			maxWidth: '280px',
		} )
			.setLngLat( click.coordinates )
			.setDOMContent( content )
			.addTo( map );
	}

	const markers = createPhotoMarkersController( {
		onItemClick: handleItemClick,
		onClusterSelect: handleClusterSelect,
	} );
	const thumbnailMarkers = createThumbnailMarkersController( { onItemClick: handleItemClick } );
	const route = createPhotoRouteController();
	const overlays = createOverlaysController( { onWaypointClick: handleWaypointClick } );

	function refreshThumbnailMarkers(): void
	{
		if ( map === undefined || !mapReady() )
		{
			return;
		}

		if ( settingsState.markerThumbnails )
		{
			thumbnailMarkers.refresh( map, locatedItemsById() );
		}
		else
		{
			thumbnailMarkers.clear();
		}
	}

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
		let disposed = false;

		void ( async () =>
		{
			let initialStyle: StyleSpecification;

			try
			{
				const response = await fetch( MAP_STYLE_URL );

				if ( !response.ok )
				{
					throw new Error( `Style request failed: ${response.status}` );
				}

				baseStyle = await response.json() as MapStyleLike;
				appliedLabelMode = settingsState.labelLanguageMode;
				initialStyle = applyLabelLanguage(
					baseStyle,
					appliedLabelMode,
				) as unknown as StyleSpecification;
			}
			catch
			{
				initialStyle = fallbackStyle;
				setOffline( true );
			}

			if ( disposed || !container )
			{
				return;
			}

			map = new maplibregl.Map( {
				container,
				style: initialStyle,
				center: [ 12, 30 ],
				zoom: 1.4,
			} );
			map.addControl( new maplibregl.NavigationControl( { visualizePitch: false } ), 'top-right' );
			map.addControl( new maplibregl.ScaleControl( {} ), 'bottom-left' );

			// 'style.load' also fires after every setStyle (label language
			// switch): custom sources and layers must be re-added then.
			map.on( 'style.load', () =>
			{
				if ( map )
				{
					// Bottom to top: overlays, then photo layers.
					overlays.attach( map );
					markers.attach( map );
					// The connecting line renders below the markers.
					route.attach( map, 'photo-clusters' );
				}
				setMapReady( true );
				setStyleGeneration( ( generation ) => generation + 1 );
			} );
			map.on( 'error', () => setOffline( true ) );
			map.on( 'idle', () =>
			{
				setOffline( false );
				refreshThumbnailMarkers();
			} );
			map.on( 'moveend', refreshThumbnailMarkers );
		} )();

		onCleanup( () =>
		{
			disposed = true;
			popup?.remove();
			thumbnailMarkers.clear();
			if ( map )
			{
				markers.detach( map );
				overlays.detach( map );
				map.remove();
			}
		} );
	} );

	// Overlay sources follow the loaded documents and their visibility.
	createEffect( () =>
	{
		styleGeneration();
		const loadedRoots = overlaysState.documents.filter(
			( entry ) => entry.root !== null,
		) as OverlayDocument[];
		const collections = buildOverlayFeatures( loadedRoots );

		if ( mapReady() && map )
		{
			overlays.setData( map, collections );
		}
	} );

	// Zoom-to requests from the overlay panel.
	createEffect( () =>
	{
		const request = overlayZoomRequest();

		if ( request !== null && map !== undefined )
		{
			map.fitBounds( request.bounds, {
				padding: 64,
				maxZoom: 15,
				duration: 600,
			} );
		}
	} );

	// Label language switches live by swapping the transformed style.
	createEffect( () =>
	{
		const mode = settingsState.labelLanguageMode;

		if ( !mapReady() || map === undefined || baseStyle === null || mode === appliedLabelMode )
		{
			return;
		}

		appliedLabelMode = mode;
		map.setStyle( applyLabelLanguage( baseStyle, mode ) as unknown as StyleSpecification );
	} );

	// Marker data follows the filtered items (debounced: filter changes
	// can rebuild the list rapidly while paging through days).
	createEffect( () =>
	{
		styleGeneration();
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
			refreshThumbnailMarkers();
		}, MARKER_DATA_DEBOUNCE_MS );

		onCleanup( () => clearTimeout( timer ) );
	} );

	// Thumbnail markers react to their setting immediately.
	createEffect( () =>
	{
		settingsState.markerThumbnails;
		styleGeneration();
		refreshThumbnailMarkers();
	} );

	// The connecting line follows the filtered items in capture order,
	// with one direction arrow per segment.
	createEffect( () =>
	{
		styleGeneration();
		const feature = settingsState.connectingLine
			? buildRouteLine( filteredItems() )
			: null;
		const arrows = settingsState.connectingLine
			? buildRouteArrows( filteredItems() )
			: null;

		if ( mapReady() && map )
		{
			route.setData( map, feature, arrows );
		}
	} );

	// The current photo gets a distinct highlight marker; the map pans
	// to it softly when it is outside the current viewport.
	createEffect( () =>
	{
		styleGeneration();
		if ( !mapReady() || map === undefined )
		{
			return;
		}

		const item = currentItem();
		const location = item?.location;

		if ( item === null || location === undefined )
		{
			markers.setHighlight( map, null );
			thumbnailMarkers.setHighlight( null );

			return;
		}

		markers.setHighlight( map, highlightFeature( item, [ location.longitude, location.latitude ] ) );
		thumbnailMarkers.setHighlight( item.id );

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
				<button
					type="button"
					class={`${styles.overlayButton} ${settingsState.connectingLine ? styles.overlayButtonActive : ''}`}
					title="Connect photos with a line in shooting order"
					onClick={() => updateSettings( { connectingLine: !settingsState.connectingLine } )}
				>
					Route line
				</button>
				<button
					type="button"
					class={`${styles.overlayButton} ${overlayPanelOpen() ? styles.overlayButtonActive : ''}`}
					title="GPX / KML / KMZ overlays"
					onClick={toggleOverlayPanel}
				>
					Overlays
				</button>
			</div>
			<Show when={overlayPanelOpen()}>
				<OverlayPanel />
			</Show>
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
