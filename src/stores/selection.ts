import { batch, createMemo, createRoot, createSignal } from 'solid-js';
import type { MediaItem } from '../types/media-item.ts';
import { filteredItems, itemIndexById } from './filter.ts';

const store = createRoot( () =>
{
	const [ currentItemId, setCurrentItemId ] = createSignal<string | null>( null );
	const [ selectionRevision, setSelectionRevision ] = createSignal( 0 );

	const currentItem = createMemo<MediaItem | null>( () =>
	{
		const id = currentItemId();

		if ( id === null )
		{
			return null;
		}

		const index = itemIndexById().get( id );

		return ( index === undefined ) ? null : ( filteredItems()[index] ?? null );
	} );

	const currentIndex = createMemo<number | null>( () =>
	{
		const id = currentItemId();

		if ( id === null )
		{
			return null;
		}

		return itemIndexById().get( id ) ?? null;
	} );

	return {
		currentItemId,
		setCurrentItemId,
		currentItem,
		currentIndex,
		selectionRevision,
		setSelectionRevision,
	};
} );

/** Id of the currently selected item, or null. */
export const currentItemId = store.currentItemId;

/** The currently selected item resolved against the filtered list. */
export const currentItem = store.currentItem;

/** Index of the current item within `filteredItems`, or null. */
export const currentIndex = store.currentIndex;

/**
 * Bumped on every `selectItem` call, even when the id is unchanged —
 * lets effects react to a re-selection of the current item.
 */
export const selectionRevision = store.selectionRevision;

/**
 * Selects an item by id (null clears the selection).
 */
export function selectItem( id: string | null ): void
{
	batch( () =>
	{
		store.setCurrentItemId( id );
		store.setSelectionRevision( ( revision ) => revision + 1 );
	} );
}

/**
 * Moves the selection by `offset` within the filtered list, clamping at
 * both ends. With no selection, selects the first item.
 */
export function selectByOffset( offset: number ): void
{
	const items = filteredItems();

	if ( items.length === 0 )
	{
		return;
	}

	const index = store.currentIndex();

	if ( index === null )
	{
		selectItem( items[0]?.id ?? null );

		return;
	}

	const nextIndex = Math.min( items.length - 1, Math.max( 0, index + offset ) );

	selectItem( items[nextIndex]?.id ?? null );
}

/**
 * Selects the first or last item of the filtered list.
 */
export function selectEdge( edge: 'first' | 'last' ): void
{
	const items = filteredItems();

	if ( items.length === 0 )
	{
		return;
	}

	const item = ( edge === 'first' ) ? items[0] : items[items.length - 1];

	selectItem( item?.id ?? null );
}
