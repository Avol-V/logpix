import type { MediaItem } from '../types/media-item.ts';

/**
 * A naive wall-clock datetime range: inclusive start, exclusive end,
 * both in the 'YYYY-MM-DDTHH:mm:ss' form.
 */
export type DateRange = {
	startIso: string,
	endIso: string,
};

/**
 * Keeps the items whose capture time falls within the range.
 * Wall-clock ISO strings compare correctly as plain strings, so no
 * date parsing (and no timezone handling) is involved.
 */
export function filterItemsByDateRange( items: MediaItem[], range: DateRange ): MediaItem[]
{
	return items.filter( ( item ) =>
		( item.capturedAt.wallClockIso >= range.startIso )
		&& ( item.capturedAt.wallClockIso < range.endIso ) );
}
