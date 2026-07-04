import { invoke } from '@tauri-apps/api/core';

/**
 * Clears the metadata cache — all of it, or one root directory's file.
 */
export async function clearMetadataCache( root?: string ): Promise<void>
{
	await invoke( 'clear_metadata_cache', { root: root ?? null } );
}
