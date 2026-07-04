import { invoke } from '@tauri-apps/api/core';

/**
 * Overlay file content produced by the core: XML text plus which
 * parser applies (a KMZ arrives as its unzipped KML).
 */
export type OverlayFileContent = {
	kind: 'gpx' | 'kml',
	xmlText: string,
};

/**
 * Reads a GPX / KML / KMZ overlay file through the core.
 */
export async function readOverlayFile( path: string ): Promise<OverlayFileContent>
{
	return invoke<OverlayFileContent>( 'read_overlay_file', { path } );
}
