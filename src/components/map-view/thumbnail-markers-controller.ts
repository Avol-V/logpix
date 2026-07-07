import maplibregl from 'maplibre-gl';
import type { Map as MapLibreMap, Marker } from 'maplibre-gl';
import type { MediaItem } from '../../types/media-item.ts';
import { thumbnailLoader } from '../photo-grid/thumbnail-loader.ts';
import styles from './map-view.module.css';

/**
 * Above this many unclustered markers in view, thumbnail markers are
 * dropped entirely and only the plain circle layer remains — keeps weak
 * machines usable, especially with the thumbnail cache disabled.
 */
const MAX_THUMBNAIL_MARKERS = 120;

/**
 * Callbacks the thumbnail markers report back to the map view.
 */
export type ThumbnailMarkersCallbacks = {
	onItemClick: ( itemId: string, coordinates: [ number, number ] ) => void,
};

/**
 * Optional layer of small HTML markers showing the 256px thumbnail on
 * top of unclustered photo points currently in the viewport
 * (setting: "Thumbnails on markers", default off).
 */
export type ThumbnailMarkersController = {
	/** Rebuilds the marker set from what the map currently shows. */
	refresh: ( map: MapLibreMap, itemsById: Map<string, MediaItem> ) => void,
	/** Removes every thumbnail marker. */
	clear: () => void,
	/** Marks the current photo's thumbnail (null clears the mark). */
	setHighlight: ( itemId: string | null ) => void,
};

/**
 * Creates the thumbnail-markers controller.
 */
export function createThumbnailMarkersController(
	callbacks: ThumbnailMarkersCallbacks,
): ThumbnailMarkersController
{
	const active = new Map<string, Marker>();

	// Kept across clear/refresh so the highlight survives marker
	// rebuilds (panning back into view, MAX_THUMBNAIL_MARKERS drops).
	let highlightedId: string | null = null;

	const applyHighlight = ( marker: Marker | undefined, on: boolean ): void =>
	{
		const selectedClass = styles.thumbnailMarkerSelected;

		if ( marker !== undefined && selectedClass !== undefined )
		{
			marker.getElement().classList.toggle( selectedClass, on );
		}
	};

	const setHighlight = ( itemId: string | null ): void =>
	{
		if ( itemId === highlightedId )
		{
			return;
		}

		if ( highlightedId !== null )
		{
			applyHighlight( active.get( highlightedId ), false );
		}

		highlightedId = itemId;

		if ( itemId !== null )
		{
			applyHighlight( active.get( itemId ), true );
		}
	};

	const clear = (): void =>
	{
		for ( const marker of active.values() )
		{
			marker.remove();
		}
		active.clear();
	};

	const refresh = ( map: MapLibreMap, itemsById: Map<string, MediaItem> ): void =>
	{
		if ( map.getSource( 'photo-markers' ) === undefined )
		{
			clear();

			return;
		}

		const features = map.querySourceFeatures( 'photo-markers', {
			filter: [ '!', [ 'has', 'point_count' ] ],
		} );

		// Tiles overlap, so the same feature can appear multiple times.
		const visible = new Map<string, [ number, number ]>();

		for ( const feature of features )
		{
			const itemId = feature.properties?.['id'];

			if ( typeof itemId === 'string'
				&& feature.geometry.type === 'Point'
				&& itemsById.has( itemId ) )
			{
				visible.set( itemId, feature.geometry.coordinates as [ number, number ] );
			}
		}

		if ( visible.size > MAX_THUMBNAIL_MARKERS )
		{
			clear();

			return;
		}

		for ( const [ itemId, marker ] of active )
		{
			if ( !visible.has( itemId ) )
			{
				marker.remove();
				active.delete( itemId );
			}
		}

		for ( const [ itemId, coordinates ] of visible )
		{
			if ( active.has( itemId ) )
			{
				continue;
			}

			const item = itemsById.get( itemId );

			if ( item === undefined )
			{
				continue;
			}

			const element = document.createElement( 'div' );

			element.className = styles.thumbnailMarker ?? '';

			if ( itemId === highlightedId && styles.thumbnailMarkerSelected !== undefined )
			{
				element.classList.add( styles.thumbnailMarkerSelected );
			}

			element.addEventListener( 'click', ( event ) =>
			{
				event.stopPropagation();
				callbacks.onItemClick( itemId, coordinates );
			} );

			const marker = new maplibregl.Marker( { element } )
				.setLngLat( coordinates )
				.addTo( map );

			active.set( itemId, marker );

			thumbnailLoader.request( item.absolutePath, 256, () => active.has( itemId ) )
				.then( ( url ) =>
				{
					if ( url !== null && active.has( itemId ) )
					{
						element.style.backgroundImage = `url("${url}")`;
					}
				} )
				.catch( () =>
				{
					// The circle marker below remains visible.
				} );
		}
	};

	return {
		refresh,
		clear,
		setHighlight,
	};
}
