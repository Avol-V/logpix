import { settingsTabIds } from '../types/settings-tab.ts';
import type { SettingsTab } from '../types/settings-tab.ts';

/**
 * Narrows an arbitrary value (a URL query parameter or an event
 * payload field) to a settings-window tab identifier.
 */
export function isSettingsTab( value: unknown ): value is SettingsTab
{
	return ( typeof value === 'string' )
		&& ( settingsTabIds as readonly string[] ).includes( value );
}
