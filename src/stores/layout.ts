import { createSignal } from 'solid-js';
import { createStore } from 'solid-js/store';

/** Which panes are visible: both, photos only, or map only. */
export type LayoutMode = 'split' | 'photos' | 'map';

/** Direction of the split: horizontal = panes side by side. */
export type SplitOrientation = 'horizontal' | 'vertical';

/** Which pane comes first in the split. */
export type PaneOrder = 'photos-first' | 'map-first';

/**
 * How the photo window shows its content: the thumbnail grid or the
 * single-photo viewer. Session-only (not persisted).
 */
export type ViewerMode = 'grid' | 'single';

type PersistedLayoutState = {
	layoutMode: LayoutMode,
	splitOrientation: SplitOrientation,
	paneOrder: PaneOrder,
	/** Fraction of the main axis occupied by the photo pane (0..1). */
	splitRatio: number,
};

const LAYOUT_STORAGE_KEY = 'logpix.layout';

const defaultLayout: PersistedLayoutState = {
	layoutMode: 'split',
	splitOrientation: 'horizontal',
	paneOrder: 'photos-first',
	splitRatio: 0.5,
};

const [ layoutState, setLayoutState ] = createStore<PersistedLayoutState>( loadLayout() );

/** Reactive layout state (mode, orientation, pane order, split ratio). */
export { layoutState };

const [ viewerMode, setViewerModeSignal ] = createSignal<ViewerMode>( 'grid' );

/** Current photo-window mode (grid or single photo). */
export { viewerMode };

/**
 * Switches between the grid and the single-photo viewer.
 */
export function setViewerMode( mode: ViewerMode ): void
{
	setViewerModeSignal( mode );
}

/**
 * Switches between split, photos-only and map-only layouts.
 */
export function setLayoutMode( mode: LayoutMode ): void
{
	setLayoutState( 'layoutMode', mode );
	persistLayout();
}

/**
 * Toggles the split between horizontal and vertical.
 */
export function toggleSplitOrientation(): void
{
	setLayoutState(
		'splitOrientation',
		( layoutState.splitOrientation === 'horizontal' ) ? 'vertical' : 'horizontal',
	);
	persistLayout();
}

/**
 * Swaps which pane comes first in the split.
 */
export function togglePaneOrder(): void
{
	setLayoutState(
		'paneOrder',
		( layoutState.paneOrder === 'photos-first' ) ? 'map-first' : 'photos-first',
	);
	persistLayout();
}

/**
 * Stores the divider position (photo-pane fraction, 0..1).
 */
export function setSplitRatio( ratio: number ): void
{
	setLayoutState( 'splitRatio', Math.min( 0.9, Math.max( 0.1, ratio ) ) );
	persistLayout();
}

function persistLayout(): void
{
	try
	{
		localStorage.setItem( LAYOUT_STORAGE_KEY, JSON.stringify( layoutState ) );
	}
	catch
	{
		// Storage may be unavailable; layout is then session-only.
	}
}

function loadLayout(): PersistedLayoutState
{
	try
	{
		const raw = localStorage.getItem( LAYOUT_STORAGE_KEY );

		if ( raw === null )
		{
			return defaultLayout;
		}

		const parsed: unknown = JSON.parse( raw );

		if ( typeof parsed !== 'object' || parsed === null )
		{
			return defaultLayout;
		}

		const candidate = parsed as Partial<PersistedLayoutState>;

		return {
			layoutMode: isOneOf( candidate.layoutMode, [ 'split', 'photos', 'map' ] )
				? candidate.layoutMode
				: defaultLayout.layoutMode,
			splitOrientation: isOneOf( candidate.splitOrientation, [ 'horizontal', 'vertical' ] )
				? candidate.splitOrientation
				: defaultLayout.splitOrientation,
			paneOrder: isOneOf( candidate.paneOrder, [ 'photos-first', 'map-first' ] )
				? candidate.paneOrder
				: defaultLayout.paneOrder,
			splitRatio: ( typeof candidate.splitRatio === 'number'
					&& candidate.splitRatio > 0
					&& candidate.splitRatio < 1 )
				? candidate.splitRatio
				: defaultLayout.splitRatio,
		};
	}
	catch
	{
		return defaultLayout;
	}
}

function isOneOf<Option extends string>(
	value: unknown,
	options: readonly Option[],
): value is Option
{
	return ( typeof value === 'string' ) && ( options as readonly string[] ).includes( value );
}
