import { createSignal } from 'solid-js';

/**
 * How the photo window shows its content: the thumbnail grid or the
 * single-photo viewer.
 *
 * Phase 2 extends this store with the split/photos/map layout modes,
 * split orientation, pane order and ratio.
 */
export type ViewerMode = 'grid' | 'single';

const [ viewerMode, setViewerModeSignal ] = createSignal<ViewerMode>( 'grid' );

/** Current photo-window mode. */
export { viewerMode };

/**
 * Switches between the grid and the single-photo viewer.
 */
export function setViewerMode( mode: ViewerMode ): void
{
	setViewerModeSignal( mode );
}
