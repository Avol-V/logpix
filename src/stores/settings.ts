import { createSignal } from 'solid-js';
import { createStore, unwrap } from 'solid-js/store';
import { loadSettings } from '../ipc/load-settings.ts';
import { saveSettings } from '../ipc/save-settings.ts';
import type { LabelLanguageMode } from '../utils/apply-label-language.ts';
import type { LayoutMode, PaneOrder, SplitOrientation } from './layout.ts';

const SAVE_DEBOUNCE_MS = 300;
const MAX_RECENT_DIRECTORIES = 10;

/**
 * Persisted layout portion of the settings (managed implicitly by the
 * UI through the layout store).
 */
export type LayoutSettings = {
	mode: LayoutMode,
	splitOrientation: SplitOrientation,
	paneOrder: PaneOrder,
	splitRatio: number,
};

/**
 * The full persisted settings object. Stored as a single JSON file in
 * the OS config directory; the Rust core treats it as an opaque blob.
 */
export type Settings = {
	metadataCacheEnabled: boolean,
	thumbnailCacheEnabled: boolean,
	labelLanguageMode: LabelLanguageMode,
	markerThumbnails: boolean,
	connectingLine: boolean,
	interpolateLocations: boolean,
	recentDirectories: string[],
	layout: LayoutSettings,
};

function defaultSettings(): Settings
{
	return {
		metadataCacheEnabled: true,
		thumbnailCacheEnabled: true,
		labelLanguageMode: 'latin-local',
		markerThumbnails: false,
		connectingLine: false,
		interpolateLocations: false,
		recentDirectories: [],
		layout: {
			mode: 'split',
			splitOrientation: 'horizontal',
			paneOrder: 'photos-first',
			splitRatio: 0.5,
		},
	};
}

const [ settingsState, setSettingsState ] = createStore<Settings>( defaultSettings() );

/** Reactive settings state. Mutate only through the update functions. */
export { settingsState };

const [ settingsLoaded, setSettingsLoaded ] = createSignal( false );

/** Becomes true once the persisted settings have been read at startup. */
export { settingsLoaded };

let saveTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Loads persisted settings from disk. Called once at app startup;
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
 * Applies a partial settings update and schedules a debounced save.
 */
export function updateSettings( patch: Partial<Omit<Settings, 'layout'>> ): void
{
	setSettingsState( patch );
	scheduleSave();
}

/**
 * Applies a partial layout update and schedules a debounced save.
 */
export function updateLayoutSettings( patch: Partial<LayoutSettings> ): void
{
	setSettingsState( 'layout', patch );
	scheduleSave();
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

function sanitizeSettings( raw: unknown ): Settings
{
	const defaults = defaultSettings();

	if ( typeof raw !== 'object' || raw === null )
	{
		return defaults;
	}

	const candidate = raw as Record<string, unknown>;
	const layoutCandidate = ( typeof candidate['layout'] === 'object' && candidate['layout'] !== null )
		? candidate['layout'] as Record<string, unknown>
		: {};

	return {
		metadataCacheEnabled: pickBoolean( candidate['metadataCacheEnabled'], defaults.metadataCacheEnabled ),
		thumbnailCacheEnabled: pickBoolean( candidate['thumbnailCacheEnabled'], defaults.thumbnailCacheEnabled ),
		labelLanguageMode: pickOneOf(
			candidate['labelLanguageMode'],
			[ 'local', 'latin', 'latin-local' ],
			defaults.labelLanguageMode,
		),
		markerThumbnails: pickBoolean( candidate['markerThumbnails'], defaults.markerThumbnails ),
		connectingLine: pickBoolean( candidate['connectingLine'], defaults.connectingLine ),
		interpolateLocations: pickBoolean( candidate['interpolateLocations'], defaults.interpolateLocations ),
		recentDirectories: pickStringArray( candidate['recentDirectories'] ).slice( 0, MAX_RECENT_DIRECTORIES ),
		layout: {
			mode: pickOneOf( layoutCandidate['mode'], [ 'split', 'photos', 'map' ], defaults.layout.mode ),
			splitOrientation: pickOneOf(
				layoutCandidate['splitOrientation'],
				[ 'horizontal', 'vertical' ],
				defaults.layout.splitOrientation,
			),
			paneOrder: pickOneOf(
				layoutCandidate['paneOrder'],
				[ 'photos-first', 'map-first' ],
				defaults.layout.paneOrder,
			),
			splitRatio: pickRatio( layoutCandidate['splitRatio'], defaults.layout.splitRatio ),
		},
	};
}

function pickBoolean( value: unknown, fallback: boolean ): boolean
{
	return ( typeof value === 'boolean' ) ? value : fallback;
}

function pickOneOf<Option extends string>(
	value: unknown,
	options: readonly Option[],
	fallback: Option,
): Option
{
	return ( ( typeof value === 'string' ) && ( options as readonly string[] ).includes( value ) )
		? value as Option
		: fallback;
}

function pickStringArray( value: unknown ): string[]
{
	if ( !Array.isArray( value ) )
	{
		return [];
	}

	return value.filter( ( entry ): entry is string => ( typeof entry === 'string' ) );
}

function pickRatio( value: unknown, fallback: number ): number
{
	return ( ( typeof value === 'number' ) && value > 0 && value < 1 ) ? value : fallback;
}
