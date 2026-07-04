import type { MediaItem } from '../types/media-item.ts';

/**
 * One wall-clock day ('YYYY-MM-DD') that contains photos.
 */
export type DayGroup = {
	day: string,
	count: number,
};

/**
 * Groups items by their wall-clock capture day, sorted ascending.
 * Days without photos never appear — day paging steps only across
 * days that actually contain something.
 */
export function groupItemsByDay( items: MediaItem[] ): DayGroup[]
{
	const countsByDay = new Map<string, number>();

	for ( const item of items )
	{
		const day = item.capturedAt.wallClockIso.slice( 0, 10 );

		countsByDay.set( day, ( countsByDay.get( day ) ?? 0 ) + 1 );
	}

	return Array.from( countsByDay, ( [ day, count ] ) => ( {
		day,
		count,
	} ) ).sort( ( first, second ) => ( first.day < second.day ? -1 : 1 ) );
}
