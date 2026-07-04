import { invoke } from '@tauri-apps/api/core';

/**
 * Loads the persisted settings blob from the OS config directory.
 * Returns `null` when no settings were saved yet (or the file was
 * corrupt) — the caller applies defaults.
 */
export async function loadSettings(): Promise<unknown>
{
	return invoke<unknown>( 'load_settings' );
}
