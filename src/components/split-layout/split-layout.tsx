import type { JSX } from 'solid-js';
import type { LayoutMode, PaneOrder, SplitOrientation } from '../../stores/layout.ts';
import styles from './split-layout.module.css';

const MIN_PANE_PX = 280;

type SplitLayoutProps = {
	mode: LayoutMode,
	orientation: SplitOrientation,
	order: PaneOrder,
	/** Fraction of the main axis occupied by the photo pane (0..1). */
	ratio: number,
	onRatioChange: ( ratio: number ) => void,
	photoPane: JSX.Element,
	mapPane: JSX.Element,
};

/**
 * Hosts the photo and map panes in all three layout modes. Both panes
 * stay mounted permanently (the map keeps its viewport when hidden);
 * single-pane modes simply hide the other pane. In split mode the
 * divider is draggable with a minimum pane size.
 */
export function SplitLayout( props: SplitLayoutProps )
{
	let container: HTMLDivElement | undefined;

	const isSplit = (): boolean => props.mode === 'split';
	const isHorizontal = (): boolean => props.orientation === 'horizontal';
	const photosFirst = (): boolean => props.order === 'photos-first';

	const handleDividerPointerDown = ( downEvent: PointerEvent ): void =>
	{
		if ( downEvent.button !== 0 || !container )
		{
			return;
		}

		downEvent.preventDefault();
		const rect = container.getBoundingClientRect();

		const handleMove = ( moveEvent: PointerEvent ): void =>
		{
			const position = isHorizontal()
				? moveEvent.clientX - rect.left
				: moveEvent.clientY - rect.top;
			const size = isHorizontal() ? rect.width : rect.height;

			if ( size <= 0 )
			{
				return;
			}

			const fraction = position / size;
			const photoFraction = photosFirst() ? fraction : 1 - fraction;
			const minFraction = Math.min( 0.45, MIN_PANE_PX / size );
			const clamped = Math.min( 1 - minFraction, Math.max( minFraction, photoFraction ) );

			props.onRatioChange( clamped );
		};

		const handleUp = (): void =>
		{
			window.removeEventListener( 'pointermove', handleMove );
			window.removeEventListener( 'pointerup', handleUp );
		};

		window.addEventListener( 'pointermove', handleMove );
		window.addEventListener( 'pointerup', handleUp );
	};

	return (
		<div
			ref={container}
			class={styles.container}
			style={{ 'flex-direction': isHorizontal() ? 'row' : 'column' }}
		>
			<div
				class={styles.pane}
				style={{
					display: ( props.mode === 'map' ) ? 'none' : 'flex',
					order: photosFirst() ? 0 : 2,
					flex: isSplit() ? `0 0 calc(${props.ratio * 100}% - 3px)` : '1 1 auto',
				}}
			>
				{props.photoPane}
			</div>
			<div
				class={`${styles.divider} ${isHorizontal() ? styles.dividerHorizontal : styles.dividerVertical}`}
				style={{ display: isSplit() ? 'block' : 'none', order: 1 }}
				onPointerDown={handleDividerPointerDown}
			/>
			<div
				class={styles.pane}
				style={{
					display: ( props.mode === 'photos' ) ? 'none' : 'flex',
					order: photosFirst() ? 2 : 0,
					flex: '1 1 auto',
				}}
			>
				{props.mapPane}
			</div>
		</div>
	);
}
