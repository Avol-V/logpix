import { Show, createEffect, createMemo, createSignal, onCleanup, onMount } from 'solid-js';
import { getPhotoUrl } from '../../ipc/get-photo-url.ts';
import { showPhotoContextMenu } from '../../menu/show-photo-context-menu.ts';
import { filteredItems } from '../../stores/filter.ts';
import { layoutState, setViewerMode } from '../../stores/layout.ts';
import { currentIndex, currentItem, selectByOffset } from '../../stores/selection.ts';
import { isEditableTarget } from '../../utils/is-editable-target.ts';
import styles from './photo-viewer.module.css';

const MAX_SCALE = 8;

type ViewState = {
	scale: number,
	x: number,
	y: number,
};

/**
 * Single-photo view: opens fit-to-window, zooms toward the cursor with
 * the mouse wheel, pans by dragging, toggles fit ↔ 100% on double-click.
 * `←`/`→` navigate within the filtered set, `Esc` returns to the grid.
 */
export function PhotoViewer()
{
	let container: HTMLDivElement | undefined;
	const [ viewportWidth, setViewportWidth ] = createSignal( 0 );
	const [ viewportHeight, setViewportHeight ] = createSignal( 0 );
	const [ naturalSize, setNaturalSize ] = createSignal<{ width: number, height: number } | null>( null );
	/** Explicit zoom/pan state; null means "fit to window". */
	const [ manualView, setManualView ] = createSignal<ViewState | null>( null );
	const [ loadFailed, setLoadFailed ] = createSignal( false );

	const photoUrl = createMemo( () =>
	{
		const item = currentItem();

		return ( item === null ) ? null : getPhotoUrl( item.absolutePath );
	} );

	// Changing the photo resets zoom, pan and load state.
	createEffect( () =>
	{
		photoUrl();
		setManualView( null );
		setNaturalSize( null );
		setLoadFailed( false );
	} );

	const fitScale = createMemo( () =>
	{
		const size = naturalSize();

		if ( size === null || size.width === 0 || size.height === 0 )
		{
			return 1;
		}

		return Math.min(
			viewportWidth() / size.width,
			viewportHeight() / size.height,
			1,
		);
	} );

	const view = createMemo<ViewState>( () =>
	{
		const manual = manualView();

		if ( manual !== null )
		{
			return manual;
		}

		const size = naturalSize();
		const scale = fitScale();

		if ( size === null )
		{
			return {
				scale: 1,
				x: 0,
				y: 0,
			};
		}

		return {
			scale,
			x: ( viewportWidth() - size.width * scale ) / 2,
			y: ( viewportHeight() - size.height * scale ) / 2,
		};
	} );

	const zoomAt = ( cursorX: number, cursorY: number, targetScale: number ): void =>
	{
		const current = view();
		const minScale = Math.min( fitScale(), 1 ) / 4;
		const scale = Math.min( MAX_SCALE, Math.max( minScale, targetScale ) );
		const pointX = ( cursorX - current.x ) / current.scale;
		const pointY = ( cursorY - current.y ) / current.scale;

		setManualView( {
			scale,
			x: cursorX - pointX * scale,
			y: cursorY - pointY * scale,
		} );
	};

	const handleWheel = ( event: WheelEvent ): void =>
	{
		event.preventDefault();
		if ( naturalSize() === null )
		{
			return;
		}

		const factor = Math.exp( -event.deltaY * 0.002 );

		zoomAt( event.offsetX, event.offsetY, view().scale * factor );
	};

	const handleDoubleClick = ( event: MouseEvent ): void =>
	{
		if ( naturalSize() === null )
		{
			return;
		}

		if ( manualView() === null )
		{
			zoomAt( event.offsetX, event.offsetY, 1 );
		}
		else
		{
			setManualView( null );
		}
	};

	let panPointerId: number | null = null;
	let panLastX = 0;
	let panLastY = 0;

	const handlePointerDown = ( event: PointerEvent ): void =>
	{
		if ( event.button !== 0 )
		{
			return;
		}

		panPointerId = event.pointerId;
		panLastX = event.clientX;
		panLastY = event.clientY;
		( event.currentTarget as HTMLElement ).setPointerCapture( event.pointerId );
	};

	const handlePointerMove = ( event: PointerEvent ): void =>
	{
		if ( panPointerId !== event.pointerId )
		{
			return;
		}

		const current = view();

		setManualView( {
			scale: current.scale,
			x: current.x + ( event.clientX - panLastX ),
			y: current.y + ( event.clientY - panLastY ),
		} );
		panLastX = event.clientX;
		panLastY = event.clientY;
	};

	const handlePointerUp = ( event: PointerEvent ): void =>
	{
		if ( panPointerId === event.pointerId )
		{
			panPointerId = null;
		}
	};

	const handleContextMenu = ( event: MouseEvent ): void =>
	{
		// Always suppress the default webview menu, even on the
		// "No photo selected" fallback surface.
		event.preventDefault();

		const item = currentItem();

		if ( item !== null )
		{
			void showPhotoContextMenu( item );
		}
	};

	const handleKeyDown = ( event: KeyboardEvent ): void =>
	{
		// The photo pane is hidden in map-only layout mode.
		if ( layoutState.layoutMode === 'map'
			|| isEditableTarget( event.target ) )
		{
			return;
		}

		switch ( event.key )
		{
			case 'ArrowLeft':
				selectByOffset( -1 );
				break;

			case 'ArrowRight':
				selectByOffset( 1 );
				break;

			case 'Escape':
				setViewerMode( 'grid' );
				break;

			default:
				return;
		}

		event.preventDefault();
	};

	onMount( () =>
	{
		if ( container )
		{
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
		}

		window.addEventListener( 'keydown', handleKeyDown );
		onCleanup( () => window.removeEventListener( 'keydown', handleKeyDown ) );
	} );

	// Preload the previous and next photos so navigation feels instant.
	createEffect( () =>
	{
		const index = currentIndex();

		if ( index === null )
		{
			return;
		}

		for ( const neighborIndex of [ index - 1, index + 1 ] )
		{
			const neighbor = filteredItems()[neighborIndex];

			if ( neighbor !== undefined )
			{
				const preload = new Image();

				preload.src = getPhotoUrl( neighbor.absolutePath );
			}
		}
	} );

	return (
		<div ref={container} class={styles.viewer}>
			<div
				class={styles.surface}
				onWheel={handleWheel}
				onDblClick={handleDoubleClick}
				onPointerDown={handlePointerDown}
				onPointerMove={handlePointerMove}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				onContextMenu={handleContextMenu}
			>
				<Show when={photoUrl()} fallback={<p class={styles.hint}>No photo selected</p>}>
					<img
						class={styles.photo}
						classList={{ [String( styles.photoLoading )]: naturalSize() === null }}
						src={photoUrl() ?? ''}
						alt=""
						draggable={false}
						style={{ transform: `translate(${view().x}px, ${view().y}px) scale(${view().scale})` }}
						onLoad={( event ) => setNaturalSize( {
							width: event.currentTarget.naturalWidth,
							height: event.currentTarget.naturalHeight,
						} )}
						onError={() => setLoadFailed( true )}
					/>
					<Show when={loadFailed()}>
						<p class={styles.hint}>Cannot load this photo. The file may have been moved or deleted.</p>
					</Show>
				</Show>
			</div>
			<div class={styles.controls}>
				<button
					type="button"
					class={styles.controlButton}
					title="Previous photo (←)"
					onClick={() => selectByOffset( -1 )}
				>
					‹
				</button>
				<button
					type="button"
					class={styles.controlButton}
					title="Back to grid (Esc)"
					onClick={() => setViewerMode( 'grid' )}
				>
					▦
				</button>
				<button
					type="button"
					class={styles.controlButton}
					title="Next photo (→)"
					onClick={() => selectByOffset( 1 )}
				>
					›
				</button>
			</div>
		</div>
	);
}
