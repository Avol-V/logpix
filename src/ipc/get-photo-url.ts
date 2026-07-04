import { convertFileSrc } from '@tauri-apps/api/core';

/**
 * Converts a photo's filesystem path into an asset-protocol URL usable
 * in `img` elements. Bytes are served by the webview directly, never
 * through IPC.
 */
export function getPhotoUrl( absolutePath: string ): string
{
	return convertFileSrc( absolutePath );
}
