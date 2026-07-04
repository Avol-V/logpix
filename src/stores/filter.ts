import { createEffect, createMemo, createRoot, createSignal } from 'solid-js';
import type { MediaItem } from '../types/media-item.ts';
import { compareMediaItems } from '../utils/compare-media-items.ts';
import { filterItemsByDateRange } from '../utils/filter-items-by-date-range.ts';
import type { DateRange } from '../utils/filter-items-by-date-range.ts';
import { groupItemsByDay } from '../utils/group-items-by-day.ts';
import type { DayGroup } from '../utils/group-items-by-day.ts';
import { interpolateLocations } from '../utils/interpolate-locations.ts';
import { libraryState } from './library.ts';
import { settingsState } from './settings.ts';

export type { DateRange };

/**
 * Date filtering over the whole opened library. Three states:
 * - a selected single day (the default: the earliest day after a scan),
 * - a custom datetime range,
 * - no filter at all (while scanning / "All photos").
 */
const store = createRoot( () =>
{
	const [ selectedDay, setSelectedDay ] = createSignal<string | null>( null );
	const [ customRange, setCustomRange ] = createSignal<DateRange | null>( null );

	const sortedItems = createMemo<MediaItem[]>( () =>
		libraryState.items.slice().sort( compareMediaItems ) );

	/** Sorted items with interpolated locations applied when enabled. */
	const processedItems = createMemo<MediaItem[]>( () =>
		( settingsState.interpolateLocations
			? interpolateLocations( sortedItems() )
			: sortedItems() ) );

	const days = createMemo<DayGroup[]>( () => groupItemsByDay( processedItems() ) );

	const filteredItems = createMemo<MediaItem[]>( () =>
	{
		const range = customRange();

		if ( range !== null )
		{
			return filterItemsByDateRange( processedItems(), range );
		}

		const day = selectedDay();

		if ( day !== null )
		{
			return processedItems().filter(
				( item ) => item.capturedAt.wallClockIso.slice( 0, 10 ) === day,
			);
		}

		return processedItems();
	} );

	const itemIndexById = createMemo<Map<string, number>>( () =>
	{
		const indexById = new Map<string, number>();

		filteredItems().forEach( ( item, index ) => indexById.set( item.id, index ) );

		return indexById;
	} );

	// Every finished scan resets the filter to the default view:
	// the single earliest day found in the library.
	createEffect<string>( ( previousStatus ) =>
	{
		const status = libraryState.scanStatus;

		if ( status === 'scanning' && previousStatus !== 'scanning' )
		{
			setSelectedDay( null );
			setCustomRange( null );
		}

		if ( status === 'done' && previousStatus === 'scanning' )
		{
			setSelectedDay( days()[0]?.day ?? null );
		}

		return status;
	}, libraryState.scanStatus );

	return {
		selectedDay,
		setSelectedDay,
		customRange,
		setCustomRange,
		sortedItems,
		processedItems,
		days,
		filteredItems,
		itemIndexById,
	};
} );

/** The selected single day ('YYYY-MM-DD'), or null. */
export const selectedDay = store.selectedDay;

/** The active custom range, or null. Takes precedence over the day. */
export const customRange = store.customRange;

/** All library items sorted by capture time (stable). */
export const sortedItems = store.sortedItems;

/** Sorted items with interpolation applied (when the setting is on). */
export const processedItems = store.processedItems;

/** Days (ascending) that actually contain photos, with counts. */
export const days = store.days;

/** Items within the active filter, sorted by capture time. */
export const filteredItems = store.filteredItems;

/** Lookup of item id → index within `filteredItems`. */
export const itemIndexById = store.itemIndexById;

/**
 * Switches to single-day view (null shows all photos).
 * Clears any custom range.
 */
export function selectDay( day: string | null ): void
{
	store.setCustomRange( null );
	store.setSelectedDay( day );
}

/**
 * Steps one day backward/forward across the days that contain photos.
 * With no current day, steps in from the corresponding end.
 */
export function stepDay( offset: -1 | 1 ): void
{
	const dayList = store.days();

	if ( dayList.length === 0 )
	{
		return;
	}

	const current = store.selectedDay();
	const currentIndex = ( current === null )
		? -1
		: dayList.findIndex( ( group ) => group.day === current );

	let nextIndex;

	if ( currentIndex === -1 )
	{
		nextIndex = ( offset > 0 ) ? 0 : dayList.length - 1;
	}
	else
	{
		nextIndex = Math.min( dayList.length - 1, Math.max( 0, currentIndex + offset ) );
	}

	selectDay( dayList[nextIndex]?.day ?? null );
}

/**
 * Applies a custom datetime range (inclusive start, exclusive end).
 */
export function applyCustomRange( range: DateRange ): void
{
	store.setCustomRange( range );
}

/**
 * Leaves custom-range mode and returns to day paging (keeping the
 * previously selected day, defaulting to the earliest).
 */
export function resetToDayView(): void
{
	store.setCustomRange( null );
	if ( store.selectedDay() === null )
	{
		store.setSelectedDay( store.days()[0]?.day ?? null );
	}
}
