import { defaultSettings } from '../constants/default-settings.ts';
import { MAX_RECENT_DIRECTORIES } from '../constants/max-recent-directories.ts';
import type { Settings } from '../types/settings.ts';

/**
 * Validates a raw settings value (from disk or from another window)
 * field by field; unknown or invalid fields fall back to their
 * defaults.
 */
export function sanitizeSettings( raw: unknown ): Settings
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
		theme: pickOneOf( candidate['theme'], [ 'system', 'light', 'dark' ], defaults.theme ),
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
		updateCheckInterval: pickOneOf(
			candidate['updateCheckInterval'],
			[ 'never', 'daily', 'weekly', 'monthly' ],
			defaults.updateCheckInterval,
		),
		updateCheckLastAt: pickTimestamp( candidate['updateCheckLastAt'], defaults.updateCheckLastAt ),
		updateCheckSkippedVersion: pickString(
			candidate['updateCheckSkippedVersion'],
			defaults.updateCheckSkippedVersion,
		),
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

function pickString( value: unknown, fallback: string ): string
{
	return ( typeof value === 'string' ) ? value : fallback;
}

function pickTimestamp( value: unknown, fallback: number ): number
{
	return ( ( typeof value === 'number' ) && Number.isFinite( value ) && value >= 0 )
		? value
		: fallback;
}
