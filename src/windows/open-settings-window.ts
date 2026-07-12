import { emitTo } from '@tauri-apps/api/event';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';
import { SETTINGS_SHOW_TAB_EVENT } from '../constants/settings-show-tab-event.ts';
import type { SettingsTab } from '../types/settings-tab.ts';

const SETTINGS_WINDOW_LABEL = 'settings';

/**
 * Opens the native settings window, or focuses the existing one when
 * it is already open. The window is non-modal and lives next to the
 * main window; its content comes from the separate `settings.html`
 * entry. With `tab` set the window opens on that tab (via a query
 * parameter for a fresh window, via an event for an existing one).
 */
export async function openSettingsWindow( tab?: SettingsTab ): Promise<void>
{
	const existing = await WebviewWindow.getByLabel( SETTINGS_WINDOW_LABEL );

	if ( existing )
	{
		await existing.unminimize();
		await existing.setFocus();

		if ( tab )
		{
			await emitTo( SETTINGS_WINDOW_LABEL, SETTINGS_SHOW_TAB_EVENT, { tab } );
		}

		return;
	}

	const settingsWindow = new WebviewWindow( SETTINGS_WINDOW_LABEL, {
		url: tab ? `settings.html?tab=${tab}` : 'settings.html',
		title: 'Settings',
		width: 560,
		height: 640,
		minWidth: 460,
		minHeight: 420,
		resizable: true,
		center: true,
	} );

	// A second rapid open attempt can race past `getByLabel` and fail
	// with "label already exists" — log it and keep the first window.
	void settingsWindow.once( 'tauri://error', ( event ) =>
	{
		console.error( 'Failed to create the settings window:', event.payload );
	} );
}
