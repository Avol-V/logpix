import type { LabelLanguageMode } from '../utils/apply-label-language.ts';
import type { ThemePreference } from '../utils/apply-theme.ts';
import type { LayoutMode, PaneOrder, SplitOrientation } from '../stores/layout.ts';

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
 * How often the startup update check is allowed to query GitHub for a
 * newer release; 'never' disables the check entirely.
 */
export type UpdateCheckInterval = 'never' | 'daily' | 'weekly' | 'monthly';

/**
 * The full persisted settings object. Stored as a single JSON file in
 * the OS config directory; the Rust core treats it as an opaque blob.
 */
export type Settings = {
	theme: ThemePreference,
	metadataCacheEnabled: boolean,
	thumbnailCacheEnabled: boolean,
	labelLanguageMode: LabelLanguageMode,
	markerThumbnails: boolean,
	connectingLine: boolean,
	interpolateLocations: boolean,
	updateCheckInterval: UpdateCheckInterval,
	// Epoch milliseconds of the last successful update check; 0 = never.
	updateCheckLastAt: number,
	// Release tag the user dismissed with "Skip This Version"; '' = none.
	updateCheckSkippedVersion: string,
	recentDirectories: string[],
	layout: LayoutSettings,
};
