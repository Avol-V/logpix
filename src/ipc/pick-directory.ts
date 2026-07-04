import { open } from '@tauri-apps/plugin-dialog';

/**
 * Opens the native directory picker.
 *
 * @returns The selected directory path, or `null` when the user cancels.
 */
export async function pickDirectory(): Promise<string | null>
{
	const selection = await open( {
		directory: true,
		multiple: false,
		title: 'Open photo directory',
	} );

	return ( typeof selection === 'string' ) ? selection : null;
}
