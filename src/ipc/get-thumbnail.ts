import { convertFileSrc, invoke } from '@tauri-apps/api/core';

/**
 * Returns an asset-protocol URL for the thumbnail of a photo at the given
 * size (256 or 512 px on the longest edge). The core generates the
 * thumbnail on first request; image bytes never travel through IPC.
 */
export async function getThumbnail( path: string, size: 256 | 512 ): Promise<string>
{
	const thumbnailPath = await invoke<string>( 'get_thumbnail', { path, size } );

	return convertFileSrc( thumbnailPath );
}
