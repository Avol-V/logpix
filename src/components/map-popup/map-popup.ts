import { thumbnailLoader } from '../photo-grid/thumbnail-loader.ts';
import type { MediaItem } from '../../types/media-item.ts';
import { formatCaptureDate } from '../../utils/format-capture-date.ts';
import styles from './map-popup.module.css';

/**
 * Builds the DOM content of the in-map photo popup (used in map-only
 * layout mode): a 512px preview, the capture time and an "Open photo"
 * action. MapLibre popups take a plain DOM element, so this is not a
 * Solid component.
 */
export function renderMapPopupContent(
	item: MediaItem,
	onOpenPhoto: () => void,
): HTMLElement
{
	const root = document.createElement( 'div' );

	root.className = styles.popup ?? '';

	const image = document.createElement( 'img' );

	image.className = styles.preview ?? '';
	image.alt = '';
	image.draggable = false;
	image.title = 'Open this photo in the photo window';
	image.addEventListener( 'click', onOpenPhoto );
	// Popup requests are user-initiated and rare; never drop them.
	thumbnailLoader.request( item.absolutePath, 512, () => true )
		.then( ( url ) =>
		{
			if ( url !== null )
			{
				image.src = url;
			}
		} )
		.catch( () =>
		{
			image.classList.add( styles.previewBroken ?? '' );
		} );
	root.appendChild( image );

	const caption = document.createElement( 'div' );

	caption.className = styles.caption ?? '';
	caption.textContent = formatCaptureDate( item.capturedAt.wallClockIso );
	root.appendChild( caption );

	const openButton = document.createElement( 'button' );

	openButton.type = 'button';
	openButton.className = styles.openButton ?? '';
	openButton.textContent = 'Open photo';
	openButton.addEventListener( 'click', onOpenPhoto );
	root.appendChild( openButton );

	return root;
}
