import { createSignal } from 'solid-js';
import { createStore, unwrap } from 'solid-js/store';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow';
import { loadSettings } from '../ipc/load-settings.ts';
import { saveSettings } from '../ipc/save-settings.ts';
import { defaultSettings } from '../constants/default-settings.ts';
import { MAX_RECENT_DIRECTORIES } from '../constants/max-recent-directories.ts';
import type { LayoutSettings, Settings } from '../types/settings.ts';
import { sanitizeSettings } from '../utils/sanitize-settings.ts';

export type { LayoutSettings, Settings } from '../types/settings.ts';

const SAVE_DEBOUNCE_MS = 300;

// Cross-window synchronization events. Settings live in a separate
// native window, so every mutation is broadcast to the other windows
// and applied there without re-saving or re-emitting.
const SETTINGS_SYNC_EVENT = 'settings:sync';
const SETTINGS_REQUEST_EVENT = 'settings:request';

type SettingsSyncPayload = {
	source: string,
	settings: Settings,
};

type SettingsRequestPayload = {
	source: string,
};

const [ settingsState, setSettingsState ] = createStore<Settings>( defaultSettings() );

/** Reactive settings state. Mutate only through the update functions. */
export { settingsState };

const [ settingsLoaded, setSettingsLoaded ] = createSignal( false );

/** Becomes true once the persisted settings have been read at startup. */
export { settingsLoaded };

let saveTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Loads persisted settings from disk. Called once at window startup;
 * unknown or invalid fields fall back to their defaults.
 */
export async function initSettings(): Promise<void>
{
	try
	{
		const raw = await loadSettings();

		setSettingsState( sanitizeSettings( raw ) );
	}
	catch ( error )
	{
		console.error( 'Failed to load settings:', error );
	}
	finally
	{
		setSettingsLoaded( true );
	}
}

/**
 * Applies a partial settings update, schedules a debounced save and
 * broadcasts the new state to the other windows.
 */
export function updateSettings( patch: Partial<Omit<Settings, 'layout'>> ): void
{
	setSettingsState( patch );
	scheduleSave();
	broadcastSettings();
}

/**
 * Applies a partial layout update, schedules a debounced save and
 * broadcasts the new state to the other windows.
 */
export function updateLayoutSettings( patch: Partial<LayoutSettings> ): void
{
	setSettingsState( 'layout', patch );
	scheduleSave();
	broadcastSettings();
}

/**
 * Puts `path` at the top of the recent-directories list (deduplicated,
 * capped at 10 entries).
 */
export function rememberRecentDirectory( path: string ): void
{
	const others = settingsState.recentDirectories.filter( ( entry ) => entry !== path );

	updateSettings( { recentDirectories: [ path, ...others ].slice( 0, MAX_RECENT_DIRECTORIES ) } );
}

/**
 * Empties the recent-directories list (the "Clear Menu" action of the
 * native Open Recent submenu).
 */
export function clearRecentDirectories(): void
{
	updateSettings( { recentDirectories: [] } );
}

/**
 * Subscribes this window to cross-window settings synchronization.
 * Snapshots broadcast by other windows are applied to the local store
 * without scheduling a save or re-emitting; `settings:request` from
 * another window is answered with a broadcast of the live state.
 */
export async function initSettingsSync(): Promise<void>
{
	const ownLabel = getCurrentWebviewWindow().label;

	await listen<SettingsSyncPayload>( SETTINGS_SYNC_EVENT, ( event ) =>
	{
		// `emit` delivers to the emitting window too — apply only
		// snapshots coming from the other windows.
		if ( event.payload.source !== ownLabel )
		{
			setSettingsState( sanitizeSettings( event.payload.settings ) );
		}
	} );

	await listen<SettingsRequestPayload>( SETTINGS_REQUEST_EVENT, ( event ) =>
	{
		if ( event.payload.source !== ownLabel )
		{
			broadcastSettings();
		}
	} );
}

/**
 * Asks the other windows for their live settings snapshot. Called on
 * settings-window startup: the in-memory state of the main window is
 * fresher than the disk file while the save debounce is pending.
 */
export async function requestSettingsFromOtherWindows(): Promise<void>
{
	const payload: SettingsRequestPayload = { source: getCurrentWebviewWindow().label };

	await emit( SETTINGS_REQUEST_EVENT, payload );
}

function broadcastSettings(): void
{
	const payload: SettingsSyncPayload = {
		source: getCurrentWebviewWindow().label,
		settings: structuredClone( unwrap( settingsState ) ),
	};

	emit( SETTINGS_SYNC_EVENT, payload ).catch( ( error ) =>
	{
		console.error( 'Failed to broadcast settings:', error );
	} );
}

function scheduleSave(): void
{
	clearTimeout( saveTimer );
	saveTimer = setTimeout( () =>
	{
		const snapshot = structuredClone( unwrap( settingsState ) );

		saveSettings( snapshot ).catch( ( error ) =>
		{
			console.error( 'Failed to save settings:', error );
		} );
	}, SAVE_DEBOUNCE_MS );
}
