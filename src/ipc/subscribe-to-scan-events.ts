import { listen } from '@tauri-apps/api/event';
import type { UnlistenFn } from '@tauri-apps/api/event';
import type { ScanDoneEvent, ScanItemsEvent, ScanProgressEvent } from '../types/scan.ts';

/**
 * Handlers for the three event streams a scan produces.
 */
export type ScanEventHandlers = {
	onProgress: ( event: ScanProgressEvent ) => void,
	onItems: ( event: ScanItemsEvent ) => void,
	onDone: ( event: ScanDoneEvent ) => void,
};

/**
 * Subscribes to scan events emitted by the Rust core.
 *
 * @returns A function that removes all three subscriptions.
 */
export async function subscribeToScanEvents( handlers: ScanEventHandlers ): Promise<() => void>
{
	const subscriptions: UnlistenFn[] = await Promise.all( [
		listen<ScanProgressEvent>( 'scan:progress', ( event ) => handlers.onProgress( event.payload ) ),
		listen<ScanItemsEvent>( 'scan:items', ( event ) => handlers.onItems( event.payload ) ),
		listen<ScanDoneEvent>( 'scan:done', ( event ) => handlers.onDone( event.payload ) ),
	] );

	return () =>
	{
		for ( const unlisten of subscriptions )
		{
			unlisten();
		}
	};
}
