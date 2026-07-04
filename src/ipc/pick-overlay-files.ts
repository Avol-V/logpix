import { open } from '@tauri-apps/plugin-dialog';

/**
 * Opens the native file picker for overlay files (GPX / KML / KMZ,
 * multiple selection allowed).
 *
 * @returns The selected paths; empty when the user cancels.
 */
export async function pickOverlayFiles(): Promise<string[]>
{
	const selection = await open( {
		multiple: true,
		title: 'Add overlays',
		filters: [ {
			name: 'Overlays (GPX, KML, KMZ)',
			extensions: [ 'gpx', 'kml', 'kmz' ],
		} ],
	} );

	if ( selection === null )
	{
		return [];
	}

	return Array.isArray( selection ) ? selection : [ selection ];
}
