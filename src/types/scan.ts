import type { MediaItem } from './media-item.ts';

/**
 * A per-file problem encountered during a scan. Never aborts the scan.
 */
export type ScanError = {
	path: string,
	message: string,
};

/**
 * Throttled progress event emitted by the core during a scan.
 */
export type ScanProgressEvent = {
	scanId: string,
	discovered: number,
	processed: number,
};

/**
 * A batch of discovered media items (~200 per event).
 */
export type ScanItemsEvent = {
	scanId: string,
	items: MediaItem[],
};

/**
 * Final event of a scan.
 */
export type ScanDoneEvent = {
	scanId: string,
	total: number,
	cancelled: boolean,
	errors: ScanError[],
};
