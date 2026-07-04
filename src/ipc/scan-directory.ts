import { invoke } from '@tauri-apps/api/core';

/**
 * Starts an asynchronous scan of `path` in the Rust core.
 * Results arrive via scan events (see `subscribe-to-scan-events.ts`).
 *
 * @param useMetadataCache Whether the per-root metadata cache should be
 * consulted and rewritten by this scan.
 * @returns The scan id used to correlate events with this scan.
 */
export async function scanDirectory( path: string, useMetadataCache: boolean ): Promise<string>
{
	return invoke<string>( 'scan_directory', {
		path,
		useMetadataCache,
	} );
}
