import { createSignal } from 'solid-js';
import { createStore, produce } from 'solid-js/store';
import { pickOverlayFiles } from '../ipc/pick-overlay-files.ts';
import { readOverlayFile } from '../ipc/read-overlay-file.ts';
import type { OverlayGroupNode, OverlayNode } from '../types/overlay.ts';
import { computeOverlayBounds } from '../utils/compute-overlay-bounds.ts';
import type { GeoBounds } from '../utils/compute-geo-bounds.ts';
import { parseGpx } from '../utils/parse-gpx.ts';
import { parseKml } from '../utils/parse-kml.ts';

/**
 * One loaded overlay file. `root` is null when loading or parsing
 * failed — the panel then shows `error` instead of a tree.
 */
export type LoadedOverlay = {
	id: string,
	fileName: string,
	format: 'gpx' | 'kml' | 'kmz',
	root: OverlayGroupNode | null,
	error: string | null,
	notices: string[],
};

type OverlayZoomRequest = {
	bounds: GeoBounds,
	nonce: number,
};

const [ overlaysState, setOverlaysState ] = createStore<{ documents: LoadedOverlay[] }>( {
	documents: [],
} );

/** Reactive list of loaded overlay documents. */
export { overlaysState };

const [ overlayPanelOpen, setOverlayPanelOpen ] = createSignal( false );

/** Whether the overlay panel is shown over the map. */
export { overlayPanelOpen };

const [ overlayZoomRequest, setOverlayZoomRequest ] = createSignal<OverlayZoomRequest | null>( null );

/** The latest zoom-to request from the overlay panel (map consumes it). */
export { overlayZoomRequest };

let documentCounter = 0;
let zoomNonce = 0;

/**
 * Shows or hides the overlay panel.
 */
export function toggleOverlayPanel(): void
{
	setOverlayPanelOpen( ( open ) => !open );
}

/**
 * Opens the file picker and loads every selected overlay file.
 * Failures are recorded per file and never affect other overlays.
 */
export async function addOverlayFiles(): Promise<void>
{
	const paths = await pickOverlayFiles();

	if ( paths.length > 0 )
	{
		setOverlayPanelOpen( true );
	}

	for ( const path of paths )
	{
		await loadOverlayFile( path );
	}
}

/**
 * Removes a loaded overlay document.
 */
export function removeOverlay( documentId: string ): void
{
	setOverlaysState( 'documents', ( documents ) =>
		documents.filter( ( document ) => document.id !== documentId ) );
}

/**
 * Sets a node's visibility. Toggling a group cascades to every
 * waypoint and track beneath it.
 */
export function setNodeVisibility( documentId: string, nodeId: string, visible: boolean ): void
{
	const index = overlaysState.documents.findIndex( ( document ) => document.id === documentId );

	if ( index === -1 )
	{
		return;
	}

	setOverlaysState( 'documents', index, produce( ( document: LoadedOverlay ) =>
	{
		if ( document.root === null )
		{
			return;
		}

		const node = findNode( document.root, nodeId );

		if ( node === null )
		{
			return;
		}

		setSubtreeVisible( node, visible );
	} ) );
}

/**
 * Asks the map to zoom to an overlay node's bounds.
 */
export function requestZoomToNode( documentId: string, nodeId: string ): void
{
	const document = overlaysState.documents.find( ( entry ) => entry.id === documentId );

	if ( document?.root == null )
	{
		return;
	}

	const node = findNode( document.root, nodeId );

	if ( node === null )
	{
		return;
	}

	const bounds = computeOverlayBounds( node );

	if ( bounds !== null )
	{
		zoomNonce += 1;
		setOverlayZoomRequest( {
			bounds,
			nonce: zoomNonce,
		} );
	}
}

async function loadOverlayFile( path: string ): Promise<void>
{
	const fileName = path.split( /[\\/]/ ).pop() ?? path;
	const extension = fileName.split( '.' ).pop()?.toLowerCase() ?? '';
	const format = ( extension === 'kmz' ) ? 'kmz' : ( ( extension === 'kml' ) ? 'kml' : 'gpx' );

	documentCounter += 1;
	const documentId = `overlay-${documentCounter}`;

	try
	{
		const content = await readOverlayFile( path );
		const result = ( content.kind === 'gpx' )
			? parseGpx( content.xmlText, documentId, fileName )
			: parseKml( content.xmlText, documentId, fileName );

		setOverlaysState( 'documents', ( documents ) => [ ...documents, {
			id: documentId,
			fileName,
			format,
			root: result.root,
			error: null,
			notices: result.notices,
		} ] );
	}
	catch ( error )
	{
		setOverlaysState( 'documents', ( documents ) => [ ...documents, {
			id: documentId,
			fileName,
			format,
			root: null,
			error: ( error instanceof Error ) ? error.message : String( error ),
			notices: [],
		} ] );
	}
}

function findNode( root: OverlayNode, nodeId: string ): OverlayNode | null
{
	if ( root.id === nodeId )
	{
		return root;
	}

	if ( root.type === 'group' )
	{
		for ( const child of root.children )
		{
			const found = findNode( child, nodeId );

			if ( found !== null )
			{
				return found;
			}
		}
	}

	return null;
}

function setSubtreeVisible( node: OverlayNode, visible: boolean ): void
{
	node.visible = visible;
	if ( node.type === 'group' )
	{
		for ( const child of node.children )
		{
			setSubtreeVisible( child, visible );
		}
	}
}
