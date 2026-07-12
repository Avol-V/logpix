import { For, Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import { showPhotoContextMenu } from '../../menu/show-photo-context-menu.ts';
import { filteredItems, itemIndexById } from '../../stores/filter.ts';
import { layoutState, setViewerMode } from '../../stores/layout.ts';
import {
	currentIndex,
	currentItemId,
	selectByOffset,
	selectEdge,
	selectItem,
	selectionRevision,
} from '../../stores/selection.ts';
import type { MediaItem } from '../../types/media-item.ts';
import { isEditableTarget } from '../../utils/is-editable-target.ts';
import { thumbnailLoader } from './thumbnail-loader.ts';
import styles from './photo-grid.module.css';

const CELL_WIDTH = 168;
const CELL_HEIGHT = 196;
const GRID_GAP = 8;
const OVERSCAN_ROWS = 3;

/**
 * Virtualized thumbnail grid: only visible rows (plus overscan) are
 * mounted, which keeps the DOM small at 20k-photo scale.
 */
export function PhotoGrid()
{
	let container: HTMLDivElement | undefined;
	const [ viewportWidth, setViewportWidth ] = createSignal( 0 );
	const [ viewportHeight, setViewportHeight ] = createSignal( 0 );
	const [ scrollTop, setScrollTop ] = createSignal( 0 );

	const columns = createMemo( () =>
		Math.max( 1, Math.floor( ( viewportWidth() - GRID_GAP ) / ( CELL_WIDTH + GRID_GAP ) ) ) );
	const rowPitch = CELL_HEIGHT + GRID_GAP;
	const totalRows = createMemo( () => Math.ceil( filteredItems().length / columns() ) );
	const totalHeight = createMemo( () => totalRows() * rowPitch + GRID_GAP );

	const visibleItems = createMemo<MediaItem[]>( () =>
	{
		const items = filteredItems();
		const firstRow = Math.max( 0, Math.floor( scrollTop() / rowPitch ) - OVERSCAN_ROWS );
		const lastRow = Math.ceil( ( scrollTop() + viewportHeight() ) / rowPitch ) + OVERSCAN_ROWS;
		const start = firstRow * columns();
		const end = Math.min( items.length, ( lastRow + 1 ) * columns() );

		return items.slice( start, end );
	} );

	const cellPosition = ( item: MediaItem ): { left: number, top: number } =>
	{
		const index = itemIndexById().get( item.id ) ?? 0;
		const column = index % columns();
		const row = Math.floor( index / columns() );

		return {
			left: GRID_GAP + column * ( CELL_WIDTH + GRID_GAP ),
			top: GRID_GAP + row * rowPitch,
		};
	};

	onMount( () =>
	{
		if ( !container )
		{
			return;
		}

		const observer = new ResizeObserver( () =>
		{
			if ( container )
			{
				setViewportWidth( container.clientWidth );
				setViewportHeight( container.clientHeight );
			}
		} );

		observer.observe( container );
		onCleanup( () => observer.disconnect() );

		window.addEventListener( 'keydown', handleKeyDown );
		onCleanup( () => window.removeEventListener( 'keydown', handleKeyDown ) );
	} );

	// Keep the selected cell visible when the selection moves
	// (keyboard navigation, marker clicks on the map). The revision
	// re-runs this even when the same photo is re-selected, so a marker
	// re-click scrolls the list back to the current photo.
	createEffect( () =>
	{
		selectionRevision();

		const index = currentIndex();

		if ( index === null || !container )
		{
			return;
		}

		const cellTop = GRID_GAP + Math.floor( index / columns() ) * rowPitch;
		const cellBottom = cellTop + CELL_HEIGHT;

		if ( cellTop < container.scrollTop )
		{
			container.scrollTo( { top: cellTop - GRID_GAP } );
		}
		else if ( cellBottom > container.scrollTop + container.clientHeight )
		{
			container.scrollTo( { top: cellBottom - container.clientHeight + GRID_GAP } );
		}
	} );

	const handleKeyDown = ( event: KeyboardEvent ): void =>
	{
		// The photo pane is hidden in map-only layout mode.
		if ( layoutState.layoutMode === 'map'
			|| isEditableTarget( event.target ) )
		{
			return;
		}

		const rowsPerPage = Math.max( 1, Math.floor( viewportHeight() / rowPitch ) );

		switch ( event.key )
		{
			case 'ArrowLeft':
				selectByOffset( -1 );
				break;

			case 'ArrowRight':
				selectByOffset( 1 );
				break;

			case 'ArrowUp':
				selectByOffset( -columns() );
				break;

			case 'ArrowDown':
				selectByOffset( columns() );
				break;

			case 'Home':
				selectEdge( 'first' );
				break;

			case 'End':
				selectEdge( 'last' );
				break;

			case 'PageUp':
				selectByOffset( -columns() * rowsPerPage );
				break;

			case 'PageDown':
				selectByOffset( columns() * rowsPerPage );
				break;

			case 'Enter':
				if ( currentItemId() !== null )
				{
					setViewerMode( 'single' );
				}
				break;

			default:
				return;
		}

		event.preventDefault();
	};

	const openItem = ( id: string ): void =>
	{
		selectItem( id );
		setViewerMode( 'single' );
	};

	return (
		<div
			ref={container}
			class={styles.grid}
			onScroll={( event ) => setScrollTop( event.currentTarget.scrollTop )}
		>
			<Show
				when={filteredItems().length > 0}
				fallback={<p class={styles.emptyHint}>No photos to show</p>}
			>
				<div class={styles.inner} style={{ height: `${totalHeight()}px` }}>
					<For each={visibleItems()}>
						{( item ) => (
							<div
								class={`${styles.cell} ${( item.id === currentItemId() ) ? styles.cellSelected : ''}`}
								style={{
									left: `${cellPosition( item ).left}px`,
									top: `${cellPosition( item ).top}px`,
								}}
								onClick={() => selectItem( item.id )}
								onDblClick={() => openItem( item.id )}
								onContextMenu={( event ) =>
								{
									event.preventDefault();
									selectItem( item.id );
									void showPhotoContextMenu( item );
								}}
							>
								<CellThumbnail item={item} />
								<div class={styles.caption}>{captionTime( item )}</div>
								<Show when={!item.location}>
									<span class={styles.badge} title="This photo has no GPS data">no location</span>
								</Show>
								<Show when={item.location?.source === 'interpolated'}>
									<span class={styles.badge} title="Approximate location, estimated by capture time">~</span>
								</Show>
							</div>
						)}
					</For>
				</div>
			</Show>
		</div>
	);
}

function captionTime( item: MediaItem ): string
{
	// 'YYYY-MM-DDTHH:mm:ss' → 'HH:mm:ss'; the active day is visible
	// in the filter bar, so cells only need the time of day.
	return item.capturedAt.wallClockIso.slice( 11, 19 );
}

function CellThumbnail( props: { item: MediaItem } )
{
	const initialUrl = thumbnailLoader.getCachedUrl( props.item.absolutePath, 256 );
	const [ url, setUrl ] = createSignal<string | null>( initialUrl );
	const [ failed, setFailed ] = createSignal( false );

	if ( initialUrl === null )
	{
		let active = true;

		onCleanup( () =>
		{
			active = false;
		} );

		thumbnailLoader.request( props.item.absolutePath, 256, () => active )
			.then( ( loadedUrl ) =>
			{
				if ( loadedUrl !== null )
				{
					setUrl( loadedUrl );
				}
			} )
			.catch( () => setFailed( true ) );
	}

	return (
		<Show
			when={url() !== null}
			fallback={<div class={failed() ? styles.thumbBroken : styles.thumbPlaceholder} />}
		>
			<img class={styles.thumb} src={url() ?? ''} alt="" draggable={false} />
		</Show>
	);
}
