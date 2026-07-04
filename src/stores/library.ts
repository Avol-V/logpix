import { createStore, produce } from 'solid-js/store';
import { cancelScan } from '../ipc/cancel-scan.ts';
import { pickDirectory } from '../ipc/pick-directory.ts';
import { scanDirectory } from '../ipc/scan-directory.ts';
import { subscribeToScanEvents } from '../ipc/subscribe-to-scan-events.ts';
import type { MediaItem } from '../types/media-item.ts';
import type { ScanDoneEvent, ScanError, ScanItemsEvent, ScanProgressEvent } from '../types/scan.ts';

const MAX_RECENT_DIRECTORIES = 10;
const RECENT_DIRECTORIES_STORAGE_KEY = 'logpix.recentDirectories';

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
	recentDirectories: string[],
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
	recentDirectories: loadRecentDirectories(),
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
		const scanId = await scanDirectory( path );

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

function rememberRecentDirectory( path: string ): void
{
	const others = libraryState.recentDirectories.filter( ( entry ) => entry !== path );
	const updated = [ path, ...others ].slice( 0, MAX_RECENT_DIRECTORIES );

	setLibraryState( 'recentDirectories', updated );
	try
	{
		localStorage.setItem( RECENT_DIRECTORIES_STORAGE_KEY, JSON.stringify( updated ) );
	}
	catch
	{
		// Storage may be unavailable; recents are then session-only.
	}
}

function loadRecentDirectories(): string[]
{
	try
	{
		const raw = localStorage.getItem( RECENT_DIRECTORIES_STORAGE_KEY );

		if ( raw === null )
		{
			return [];
		}

		const parsed: unknown = JSON.parse( raw );

		if ( Array.isArray( parsed ) )
		{
			return parsed.filter( ( entry ): entry is string => ( typeof entry === 'string' ) );
		}
	}
	catch
	{
		// Corrupt storage is ignored.
	}

	return [];
}
