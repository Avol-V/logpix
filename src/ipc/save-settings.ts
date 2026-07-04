import { invoke } from '@tauri-apps/api/core';

/**
 * Persists the settings blob to the OS config directory.
 */
export async function saveSettings( settingsValue: unknown ): Promise<void>
{
	await invoke( 'save_settings', { settingsValue } );
}
