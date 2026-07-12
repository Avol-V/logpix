import type { MenuItemOptions, PredefinedMenuItemOptions } from '@tauri-apps/api/menu';
import type { MediaItem } from '../types/media-item.ts';

/**
 * Callbacks invoked by the photo context-menu items.
 */
export type PhotoMenuActions = {
	onReveal: () => void,
	onOpen: () => void,
	onCopyPhoto: () => void,
	onCopyPath: () => void,
	onCopyName: () => void,
	onCopyGpsLocation: () => void,
};

/**
 * Builds the option objects for the photo right-click menu. `macos`
 * picks the platform-conventional reveal label; the GPS item is
 * disabled when the photo has no location.
 */
export function buildPhotoMenuItems(
	item: MediaItem,
	macos: boolean,
	actions: PhotoMenuActions,
): Array<MenuItemOptions | PredefinedMenuItemOptions>
{
	return [
		{
			text: macos ? 'Reveal in Finder' : 'Show in File Manager',
			action: actions.onReveal,
		},
		{
			text: 'Open in System Viewer',
			action: actions.onOpen,
		},
		{ item: 'Separator' },
		{
			text: 'Copy Photo',
			action: actions.onCopyPhoto,
		},
		{
			text: 'Copy Path',
			action: actions.onCopyPath,
		},
		{
			text: 'Copy Name',
			action: actions.onCopyName,
		},
		{
			text: 'Copy GPS Location',
			enabled: item.location !== undefined,
			action: actions.onCopyGpsLocation,
		},
	];
}
