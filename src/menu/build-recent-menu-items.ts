import type { MenuItemOptions, PredefinedMenuItemOptions } from '@tauri-apps/api/menu';

/**
 * Builds the option objects for the native "Open Recent" submenu: one
 * item per path (newest first, as stored), a separator and the
 * conventional "Clear Menu" action. An empty list produces a single
 * disabled placeholder item.
 */
export function buildRecentMenuItems(
	paths: readonly string[],
	onOpen: ( path: string ) => void,
	onClear: () => void,
): Array<MenuItemOptions | PredefinedMenuItemOptions>
{
	if ( paths.length === 0 )
	{
		return [ {
			text: 'No Recent Directories',
			enabled: false,
		} ];
	}

	return [
		...paths.map( ( path ): MenuItemOptions => ( {
			text: path,
			action: () => onOpen( path ),
		} ) ),
		{ item: 'Separator' },
		{
			text: 'Clear Menu',
			action: onClear,
		},
	];
}
