import { invoke } from '@tauri-apps/api/core';

/**
 * Clears cached thumbnails — all of them, or one source root's subtree.
 */
export async function clearThumbnailCache( root?: string ): Promise<void>
{
	await invoke( 'clear_thumbnail_cache', { root: root ?? null } );
}
