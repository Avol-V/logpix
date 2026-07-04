import { invoke } from '@tauri-apps/api/core';

/**
 * Starts an asynchronous scan of `path` in the Rust core.
 * Results arrive via scan events (see `subscribe-to-scan-events.ts`).
 *
 * @returns The scan id used to correlate events with this scan.
 */
export async function scanDirectory( path: string ): Promise<string>
{
	return invoke<string>( 'scan_directory', { path } );
}
