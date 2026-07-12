import { invoke } from '@tauri-apps/api/core';

/**
 * Copies the photo at `path` to the system clipboard as a bitmap with
 * the EXIF orientation baked in. Decoding and the clipboard write
 * happen in the Rust core, so the pixels never travel through IPC.
 */
export async function copyImageToClipboard( path: string ): Promise<void>
{
	await invoke( 'copy_image_to_clipboard', { path } );
}
