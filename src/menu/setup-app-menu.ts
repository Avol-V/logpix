import { createEffect, createRoot } from 'solid-js';
import { Menu, MenuItem, Submenu } from '@tauri-apps/api/menu';
import { libraryState, openDirectory, rescan } from '../stores/library.ts';
import { settingsState } from '../stores/settings.ts';
import { isMacos } from '../utils/is-macos.ts';
import { openSettingsWindow } from '../windows/open-settings-window.ts';
import { updateRecentSubmenu } from './update-recent-submenu.ts';

/**
 * Builds the native application menu and keeps it in sync with the
 * stores. macOS-only: macOS forces every app to have a menubar, so the
 * forced menu exposes the real app actions; the other platforms keep
 * the toolbar and the DOM shortcuts and get no menu at all.
 *
 * Called once from the main window; menu item actions run in this
 * window's context even while another window is focused.
 */
export async function setupAppMenu(): Promise<void>
{
	if ( !isMacos() )
	{
		return;
	}

	// The first submenu becomes the application menu; macOS shows the
	// app name as its title regardless of `text`. Replacing the default
	// menu drops the predefined items too, so Edit and Window recreate
	// them — without the Edit menu the clipboard shortcuts would stop
	// working in text fields on macOS.
	const appSubmenu = await Submenu.new( {
		text: 'logpix',
		items: [
			{
				text: 'About logpix',
				action: () => void openSettingsWindow( 'about' ),
			},
			{
				// The About tab hosts the manual "Check now" action and
				// the update-check settings.
				text: 'Check for Updates…',
				action: () => void openSettingsWindow( 'about' ),
			},
			{ item: 'Separator' },
			{
				text: 'Settings…',
				accelerator: 'Cmd+,',
				action: () => void openSettingsWindow(),
			},
			{ item: 'Separator' },
			{ item: 'Services' },
			{ item: 'Separator' },
			{ item: 'Hide' },
			{ item: 'HideOthers' },
			{ item: 'ShowAll' },
			{ item: 'Separator' },
			{ item: 'Quit' },
		],
	} );

	// Filled by the recent-directories effect below.
	const recentSubmenu = await Submenu.new( { text: 'Open Recent' } );

	// No accelerator: Cmd+R would collide with the webview reload in dev.
	const rescanItem = await MenuItem.new( {
		text: 'Rescan',
		enabled: false,
		action: () => void rescan(),
	} );

	const fileSubmenu = await Submenu.new( {
		text: 'File',
		items: [
			{
				text: 'Open Directory…',
				accelerator: 'Cmd+O',
				action: () => void openDirectory(),
			},
			recentSubmenu,
			rescanItem,
			{ item: 'Separator' },
			{ item: 'CloseWindow' },
		],
	} );

	const editSubmenu = await Submenu.new( {
		text: 'Edit',
		items: [
			{ item: 'Undo' },
			{ item: 'Redo' },
			{ item: 'Separator' },
			{ item: 'Cut' },
			{ item: 'Copy' },
			{ item: 'Paste' },
			{ item: 'SelectAll' },
		],
	} );

	const windowSubmenu = await Submenu.new( {
		text: 'Window',
		items: [
			{ item: 'Minimize' },
			{ item: 'Maximize' },
			{ item: 'Fullscreen' },
		],
	} );

	// Let macOS manage the Window menu (append the open-windows list).
	await windowSubmenu.setAsWindowsMenuForNSApp();

	const menu = await Menu.new( {
		items: [ appSubmenu, fileSubmenu, editSubmenu, windowSubmenu ],
	} );

	await menu.setAsAppMenu();

	// The menu lives for the whole app lifetime, so the effects are
	// hosted in a standalone root that is never disposed.
	createRoot( () =>
	{
		// Rebuilds are serialized: a new one must not start before the
		// previous has finished, otherwise the drained and the freshly
		// appended items would interleave.
		let recentUpdateChain = Promise.resolve();

		createEffect( () =>
		{
			const paths = settingsState.recentDirectories.slice();

			recentUpdateChain = recentUpdateChain
				.then( () => updateRecentSubmenu( recentSubmenu, paths ) )
				.catch( ( error ) =>
				{
					console.error( 'Failed to update the Open Recent submenu:', error );
				} );
		} );

		// Mirrors the disabled state of the toolbar Rescan button.
		createEffect( () =>
		{
			const enabled = ( libraryState.rootPath !== null )
				&& ( libraryState.scanStatus !== 'scanning' );

			rescanItem.setEnabled( enabled ).catch( ( error ) =>
			{
				console.error( 'Failed to toggle the Rescan menu item:', error );
			} );
		} );
	} );
}
