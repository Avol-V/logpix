import { createSignal } from 'solid-js';
import { settingsState, updateLayoutSettings } from './settings.ts';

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

/**
 * Reactive view over the persisted layout settings, kept as the stable
 * API components use. The actual values live in the settings store and
 * persist through it.
 */
export const layoutState = {
	get layoutMode(): LayoutMode
	{
		return settingsState.layout.mode;
	},
	get splitOrientation(): SplitOrientation
	{
		return settingsState.layout.splitOrientation;
	},
	get paneOrder(): PaneOrder
	{
		return settingsState.layout.paneOrder;
	},
	get splitRatio(): number
	{
		return settingsState.layout.splitRatio;
	},
};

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
	updateLayoutSettings( { mode } );
}

/**
 * Sets the split direction directly.
 */
export function setSplitOrientation( orientation: SplitOrientation ): void
{
	updateLayoutSettings( { splitOrientation: orientation } );
}

/**
 * Toggles the split between horizontal and vertical.
 */
export function toggleSplitOrientation(): void
{
	updateLayoutSettings( {
		splitOrientation: ( layoutState.splitOrientation === 'horizontal' ) ? 'vertical' : 'horizontal',
	} );
}

/**
 * Sets which pane comes first in the split directly.
 */
export function setPaneOrder( order: PaneOrder ): void
{
	updateLayoutSettings( { paneOrder: order } );
}

/**
 * Swaps which pane comes first in the split.
 */
export function togglePaneOrder(): void
{
	updateLayoutSettings( {
		paneOrder: ( layoutState.paneOrder === 'photos-first' ) ? 'map-first' : 'photos-first',
	} );
}

/**
 * Stores the divider position (photo-pane fraction, 0..1).
 */
export function setSplitRatio( ratio: number ): void
{
	updateLayoutSettings( { splitRatio: Math.min( 0.9, Math.max( 0.1, ratio ) ) } );
}
