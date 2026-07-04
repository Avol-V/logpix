import { createStore, produce } from 'solid-js/store';
import { cancelScan } from '../ipc/cancel-scan.ts';
import { pickDirectory } from '../ipc/pick-directory.ts';
import { scanDirectory } from '../ipc/scan-directory.ts';
import { subscribeToScanEvents } from '../ipc/subscribe-to-scan-events.ts';
import type { MediaItem } from '../types/media-item.ts';
import type { ScanDoneEvent, ScanError, ScanItemsEvent, ScanProgressEvent } from '../types/scan.ts';
import { rememberRecentDirectory, settingsState } from './settings.ts';

type ScanStatus = 'idle' | 'scanning' | 'done';

type LibraryState = {
	rootPath: string | null,
	items: MediaItem[],
	scanStatus: ScanStatus,
	activeScanId: string | null,
	discovered: number,
	processed: number,
	errors: ScanError[],
	errorsDismissed: boolean,
};

type ScanEvent =
	| { name: 'progress', payload: ScanProgressEvent }
	| { name: 'items', payload: ScanItemsEvent }
	| { name: 'done', payload: ScanDoneEvent };

const [ libraryState, setLibraryState ] = createStore<LibraryState>( {
	rootPath: null,
	items: [],
	scanStatus: 'idle',
	activeScanId: null,
	discovered: 0,
	processed: 0,
	errors: [],
	errorsDismissed: false,
} );

/** Reactive library state: opened root, discovered items, scan progress. */
export { libraryState };

/**
 * Events can start arriving before the `scan_directory` invoke resolves
 * with the scan id; they are buffered here and replayed once the id is
 * known.
 */
let pendingEvents: ScanEvent[] = [];
let awaitingScanId = false;

/**
 * Subscribes the store to scan events. Called once at app startup.
 */
export async function initLibrary(): Promise<void>
{
	await subscribeToScanEvents( {
		onProgress: ( payload ) => dispatchScanEvent( { name: 'progress', payload } ),
		onItems: ( payload ) => dispatchScanEvent( { name: 'items', payload } ),
		onDone: ( payload ) => dispatchScanEvent( { name: 'done', payload } ),
	} );
}

/**
 * Shows the native picker and scans the chosen directory.
 */
export async function openDirectory(): Promise<void>
{
	const path = await pickDirectory();

	if ( path !== null )
	{
		await openDirectoryPath( path );
	}
}

/**
 * Opens a specific directory (used by the recent-directories menu).
 */
export async function openDirectoryPath( path: string ): Promise<void>
{
	await startScan( path );
	rememberRecentDirectory( path );
}

/**
 * Re-runs the scan on the current root.
 */
export async function rescan(): Promise<void>
{
	if ( libraryState.rootPath !== null )
	{
		await startScan( libraryState.rootPath );
	}
}

/**
 * Cancels the in-flight scan, if any.
 */
export async function cancelActiveScan(): Promise<void>
{
	if ( libraryState.activeScanId !== null )
	{
		await cancelScan( libraryState.activeScanId );
	}
}

/**
 * Hides the scan-errors notice until the next scan.
 */
export function dismissScanErrors(): void
{
	setLibraryState( 'errorsDismissed', true );
}

async function startScan( path: string ): Promise<void>
{
	if ( libraryState.activeScanId !== null )
	{
		await cancelScan( libraryState.activeScanId );
	}

	setLibraryState( {
		rootPath: path,
		items: [],
		scanStatus: 'scanning',
		activeScanId: null,
		discovered: 0,
		processed: 0,
		errors: [],
		errorsDismissed: false,
	} );

	pendingEvents = [];
	awaitingScanId = true;

	try
	{
		const scanId = await scanDirectory( path, settingsState.metadataCacheEnabled );

		setLibraryState( 'activeScanId', scanId );
		awaitingScanId = false;

		const buffered = pendingEvents;

		pendingEvents = [];
		for ( const event of buffered )
		{
			dispatchScanEvent( event );
		}
	}
	catch ( error )
	{
		awaitingScanId = false;
		pendingEvents = [];
		setLibraryState( {
			scanStatus: 'done',
			errors: [ {
				path,
				message: String( error ),
			} ],
		} );
	}
}

function dispatchScanEvent( event: ScanEvent ): void
{
	if ( awaitingScanId )
	{
		pendingEvents.push( event );

		return;
	}

	if ( event.payload.scanId !== libraryState.activeScanId )
	{
		return;
	}

	switch ( event.name )
	{
		case 'progress':
			setLibraryState( {
				discovered: event.payload.discovered,
				processed: event.payload.processed,
			} );
			break;

		case 'items':
		{
			const items = event.payload.items;

			setLibraryState( produce( ( state ) =>
			{
				state.items.push( ...items );
			} ) );
			break;
		}

		case 'done':
			setLibraryState( {
				scanStatus: 'done',
				activeScanId: null,
				errors: event.payload.errors,
				errorsDismissed: false,
			} );
			break;

		default:
			break;
	}
}

