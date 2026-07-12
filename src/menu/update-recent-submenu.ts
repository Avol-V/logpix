import { MenuItem, PredefinedMenuItem } from '@tauri-apps/api/menu';
import type { Submenu } from '@tauri-apps/api/menu';
import { openDirectoryPath } from '../stores/library.ts';
import { clearRecentDirectories } from '../stores/settings.ts';
import { buildRecentMenuItems } from './build-recent-menu-items.ts';

/**
 * Replaces the contents of the live "Open Recent" submenu with items
 * for the given paths. The submenu is mutated in place (instead of
 * rebuilding the whole menubar) to avoid flicker; the removed item
 * wrappers are closed to free their backend handles.
 */
export async function updateRecentSubmenu(
	submenu: Submenu,
	paths: readonly string[],
): Promise<void>
{
	const staleItems = await submenu.items();

	for ( const staleItem of staleItems )
	{
		await submenu.remove( staleItem );
		await staleItem.close();
	}

	const itemOptions = buildRecentMenuItems(
		paths,
		( path ) => void openDirectoryPath( path ),
		() => clearRecentDirectories(),
	);

	// `append` sends raw option objects to the backend as-is, silently
	// dropping their `action` callbacks (only the constructors convert
	// an action into an IPC channel) — so the items must be created
	// through `MenuItem.new`/`PredefinedMenuItem.new` first.
	const items = await Promise.all( itemOptions.map( ( options ) =>
		( 'item' in options )
			? PredefinedMenuItem.new( options )
			: MenuItem.new( options ),
	) );

	await submenu.append( items );
}
