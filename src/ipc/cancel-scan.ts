import { invoke } from '@tauri-apps/api/core';

/**
 * Requests cancellation of an in-flight scan. Unknown ids are ignored.
 */
export async function cancelScan( scanId: string ): Promise<void>
{
	await invoke( 'cancel_scan', { scanId } );
}
