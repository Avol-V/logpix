import type { Settings } from '../types/settings.ts';

/**
 * Returns a fresh settings object with all fields at their defaults.
 */
export function defaultSettings(): Settings
{
	return {
		theme: 'system',
		metadataCacheEnabled: true,
		thumbnailCacheEnabled: true,
		labelLanguageMode: 'latin-local',
		markerThumbnails: false,
		connectingLine: false,
		interpolateLocations: false,
		updateCheckInterval: 'weekly',
		updateCheckLastAt: 0,
		updateCheckSkippedVersion: '',
		recentDirectories: [],
		layout: {
			mode: 'split',
			splitOrientation: 'horizontal',
			paneOrder: 'photos-first',
			splitRatio: 0.5,
		},
	};
}
