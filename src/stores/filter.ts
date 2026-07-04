import { createMemo, createRoot, createSignal } from 'solid-js';
import { compareMediaItems } from '../utils/compare-media-items.ts';
import type { MediaItem } from '../types/media-item.ts';
import { libraryState } from './library.ts';

/**
 * Active date range as naive wall-clock ISO bounds (inclusive start,
 * exclusive end), or `null` for "no filter".
 *
 * Phase 1 exposes only the unfiltered sorted list; day paging and custom
 * ranges arrive in Phase 4 on top of this store.
 */
export type DateRange = {
	startIso: string,
	endIso: string,
};

const store = createRoot( () =>
{
	const [ dateRange, setDateRange ] = createSignal<DateRange | null>( null );

	const sortedItems = createMemo<MediaItem[]>( () =>
		libraryState.items.slice().sort( compareMediaItems ) );

	const filteredItems = createMemo<MediaItem[]>( () =>
	{
		const range = dateRange();

		if ( range === null )
		{
			return sortedItems();
		}

		return sortedItems().filter( ( item ) =>
			( item.capturedAt.wallClockIso >= range.startIso )
			&& ( item.capturedAt.wallClockIso < range.endIso ) );
	} );

	const itemIndexById = createMemo<Map<string, number>>( () =>
	{
		const indexById = new Map<string, number>();

		filteredItems().forEach( ( item, index ) => indexById.set( item.id, index ) );

		return indexById;
	} );

	return {
		dateRange,
		setDateRange,
		sortedItems,
		filteredItems,
		itemIndexById,
	};
} );

/** Active date range accessor (null = no filter). */
export const dateRange = store.dateRange;

/** Sets or clears the active date range. */
export const setDateRange = store.setDateRange;

/** All library items sorted by capture time (stable). */
export const sortedItems = store.sortedItems;

/** Items within the active date range, sorted by capture time. */
export const filteredItems = store.filteredItems;

/** Lookup of item id → index within `filteredItems`. */
export const itemIndexById = store.itemIndexById;
