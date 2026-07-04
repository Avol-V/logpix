import { convertFileSrc, invoke } from '@tauri-apps/api/core';

/**
 * Options for a thumbnail request.
 */
export type GetThumbnailOptions = {
	/** The opened root directory (groups thumbnails for per-directory clearing). */
	root: string | null,
	/** Persistent app-data store vs. the session temp store. */
	useDiskCache: boolean,
};

/**
 * Returns an asset-protocol URL for the thumbnail of a photo at the given
 * size (256 or 512 px on the longest edge). The core generates the
 * thumbnail on first request; image bytes never travel through IPC.
 */
export async function getThumbnail(
	path: string,
	size: 256 | 512,
	options: GetThumbnailOptions,
): Promise<string>
{
	const thumbnailPath = await invoke<string>( 'get_thumbnail', {
		path,
		size,
		root: options.root,
		useDiskCache: options.useDiskCache,
	} );

	return convertFileSrc( thumbnailPath );
}
