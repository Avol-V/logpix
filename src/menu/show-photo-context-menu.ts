import type { MenuItemOptions, PredefinedMenuItemOptions } from '@tauri-apps/api/menu';
import { Menu, MenuItem, PredefinedMenuItem } from '@tauri-apps/api/menu';
import { writeText } from '@tauri-apps/plugin-clipboard-manager';
import { openPath, revealItemInDir } from '@tauri-apps/plugin-opener';
import { copyImageToClipboard } from '../ipc/copy-image-to-clipboard.ts';
import type { MediaItem } from '../types/media-item.ts';
import { formatGpsDecimal } from '../utils/format-gps-decimal.ts';
import { isMacos } from '../utils/is-macos.ts';
import { buildPhotoMenuItems } from './build-photo-menu-items.ts';

type PopupHandles = {
	menu: Menu,
	items: Array<MenuItem | PredefinedMenuItem>,
};

/**
 * The last shown popup, kept so its backend resources can be freed on
 * the next invocation. The menu is never closed right after `popup()`:
 * whether `popup()` resolves before or after dismissal is
 * platform-dependent, so at most one stale menu is kept alive.
 */
let previousPopup: PopupHandles | null = null;

/**
 * Shows the native right-click menu for a photo at the current mouse
 * position. The menu is rebuilt per invocation (the reveal label and
 * the GPS item's enabled state depend on the photo); failures of the
 * item actions are logged, not surfaced — the app has no toast UI yet.
 */
export async function showPhotoContextMenu( photo: MediaItem ): Promise<void>
{
	const stalePopup = previousPopup;

	previousPopup = null;

	if ( stalePopup !== null )
	{
		await Promise.allSettled( [
			stalePopup.menu.close(),
			...stalePopup.items.map( ( handle ) => handle.close() ),
		] );
	}

	const itemOptions = buildPhotoMenuItems( photo, isMacos(), {
		onReveal: () => runAction( 'reveal', () => revealItemInDir( photo.absolutePath ) ),
		onOpen: () => runAction( 'open', () => openPath( photo.absolutePath ) ),
		onCopyPhoto: () => runAction( 'copy photo', () => copyImageToClipboard( photo.absolutePath ) ),
		onCopyPath: () => runAction( 'copy path', () => writeText( photo.absolutePath ) ),
		onCopyName: () => runAction( 'copy name', () => writeText( photo.fileName ) ),
		onCopyGpsLocation: () => runAction( 'copy GPS location', () =>
		{
			const location = photo.location;

			return ( location === undefined )
				? Promise.resolve()
				: writeText( formatGpsDecimal( location.latitude, location.longitude ) );
		} ),
	} );

	// Same gotcha as update-recent-submenu: the menu must receive
	// constructed items, otherwise the `action` callbacks are dropped.
	const items = await Promise.all( itemOptions.map( ( options ) => (
		isPredefined( options )
			? PredefinedMenuItem.new( options )
			: MenuItem.new( options )
	) ) );

	const menu = await Menu.new( { items } );

	previousPopup = { menu, items };

	// No position argument: pops up at the current mouse location.
	await menu.popup();
}

function isPredefined(
	options: MenuItemOptions | PredefinedMenuItemOptions,
): options is PredefinedMenuItemOptions
{
	return ( 'item' in options );
}

function runAction( description: string, action: () => Promise<void> ): void
{
	action().catch( ( error: unknown ) =>
	{
		console.error( `Photo context menu: ${description} failed:`, error );
	} );
}
