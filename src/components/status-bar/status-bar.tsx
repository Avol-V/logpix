import { Show, createMemo } from 'solid-js';
import { filteredItems } from '../../stores/filter.ts';
import { currentIndex, currentItem } from '../../stores/selection.ts';
import type { MediaItem } from '../../types/media-item.ts';
import { formatCaptureDate } from '../../utils/format-capture-date.ts';
import { formatCoordinates } from '../../utils/format-coordinates.ts';
import styles from './status-bar.module.css';

/**
 * Status bar describing the current photo: capture time, file name,
 * dimensions, camera and location. Visible in both grid and single view.
 */
export function StatusBar()
{
	const positionText = createMemo( () =>
	{
		const index = currentIndex();

		if ( index === null )
		{
			return '';
		}

		return `${index + 1} / ${filteredItems().length}`;
	} );

	return (
		<footer class={styles.statusBar}>
			<Show
				when={currentItem()}
				fallback={<span class={styles.muted}>No photo selected</span>}
			>
				{( item ) => (
					<>
						<span class={styles.segment}>
							{formatCaptureDate( item().capturedAt.wallClockIso )}
							<Show when={item().capturedAt.source === 'file'}>
								<span class={styles.muted} title="No EXIF capture date; showing file modification time"> (file time)</span>
							</Show>
						</span>
						<span class={styles.segment} title={item().relativePath}>{item().fileName}</span>
						<Show when={item().width !== undefined && item().height !== undefined}>
							<span class={styles.segment}>{`${item().width} × ${item().height}`}</span>
						</Show>
						<Show when={cameraText( item() ) !== null}>
							<span class={styles.segment}>{cameraText( item() )}</span>
						</Show>
						<span class={styles.segment}>{locationText( item() )}</span>
					</>
				)}
			</Show>
			<span class={styles.spacer} />
			<span class={styles.segment}>{positionText()}</span>
		</footer>
	);
}

function cameraText( item: MediaItem ): string | null
{
	const make = item.cameraMake;
	const model = item.cameraModel;

	if ( model === undefined )
	{
		return make ?? null;
	}

	// Many cameras repeat the make inside the model string.
	if ( make !== undefined && !model.toLowerCase().startsWith( make.toLowerCase() ) )
	{
		return `${make} ${model}`;
	}

	return model;
}

function locationText( item: MediaItem ): string
{
	const location = item.location;

	if ( location === undefined )
	{
		return 'no location';
	}

	const coordinates = formatCoordinates( location.latitude, location.longitude );

	return ( location.source === 'interpolated' ) ? `~${coordinates}` : coordinates;
}
