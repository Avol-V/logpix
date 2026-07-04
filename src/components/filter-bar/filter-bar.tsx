import { For, Show, createMemo, createSignal } from 'solid-js';
import {
	applyCustomRange,
	customRange,
	days,
	filteredItems,
	resetToDayView,
	selectDay,
	selectedDay,
	stepDay,
} from '../../stores/filter.ts';
import { libraryState } from '../../stores/library.ts';
import styles from './filter-bar.module.css';

/**
 * The date filter bar: day paging across days that contain photos,
 * a day picker with per-day counts, an expandable custom range panel,
 * and the "N of M photos" counter.
 */
export function FilterBar()
{
	const [ rangePanelOpen, setRangePanelOpen ] = createSignal( false );
	const [ rangeStart, setRangeStart ] = createSignal( '' );
	const [ rangeEnd, setRangeEnd ] = createSignal( '' );

	const dayIndex = createMemo( () =>
	{
		const day = selectedDay();

		return ( day === null ) ? -1 : days().findIndex( ( group ) => group.day === day );
	} );

	const countsText = createMemo( () =>
	{
		const total = libraryState.items.length;

		if ( total === 0 )
		{
			return '';
		}

		return `${filteredItems().length.toLocaleString( 'en-US' )} of ${total.toLocaleString( 'en-US' )} photos`;
	} );

	const openRangePanel = (): void =>
	{
		// Seed the inputs with the current day (or the full library span).
		const day = selectedDay() ?? days()[0]?.day;

		if ( day !== undefined && day !== null )
		{
			setRangeStart( `${day}T00:00` );
			setRangeEnd( `${day}T23:59` );
		}
		setRangePanelOpen( true );
	};

	const submitRange = ( event: Event ): void =>
	{
		event.preventDefault();
		const start = rangeStart();
		const end = rangeEnd();

		if ( start === '' || end === '' )
		{
			return;
		}

		applyCustomRange( {
			startIso: normalizeDateTimeInput( start ),
			endIso: normalizeDateTimeInput( end ),
		} );
	};

	const closeRangePanel = (): void =>
	{
		setRangePanelOpen( false );
		resetToDayView();
	};

	return (
		<Show when={libraryState.items.length > 0}>
			<div class={styles.filterBar}>
				<div class={styles.dayControls}>
					<button
						type="button"
						class={styles.button}
						title="Previous day"
						disabled={customRange() !== null || dayIndex() === 0 || days().length === 0}
						onClick={() => stepDay( -1 )}
					>
						‹
					</button>
					<select
						class={styles.daySelect}
						disabled={customRange() !== null}
						value={selectedDay() ?? ''}
						onChange={( event ) => selectDay( ( event.currentTarget.value === '' ) ? null : event.currentTarget.value )}
					>
						<option value="">All photos</option>
						<For each={days()}>
							{( group ) => (
								<option value={group.day}>
									{`${group.day} (${group.count})`}
								</option>
							)}
						</For>
					</select>
					<button
						type="button"
						class={styles.button}
						title="Next day"
						disabled={customRange() !== null || dayIndex() === days().length - 1 || days().length === 0}
						onClick={() => stepDay( 1 )}
					>
						›
					</button>
				</div>

				<Show
					when={rangePanelOpen()}
					fallback={
						<button
							type="button"
							class={styles.button}
							title="Filter by a custom date and time range"
							onClick={openRangePanel}
						>
							Custom range…
						</button>
					}
				>
					<form class={styles.rangePanel} onSubmit={submitRange}>
						<input
							type="datetime-local"
							class={styles.rangeInput}
							value={rangeStart()}
							onInput={( event ) => setRangeStart( event.currentTarget.value )}
						/>
						<span class={styles.rangeSeparator}>—</span>
						<input
							type="datetime-local"
							class={styles.rangeInput}
							value={rangeEnd()}
							onInput={( event ) => setRangeEnd( event.currentTarget.value )}
						/>
						<button type="submit" class={styles.button}>Apply</button>
						<button
							type="button"
							class={styles.button}
							onClick={closeRangePanel}
						>
							Reset to day view
						</button>
					</form>
				</Show>

				<span class={styles.counts}>{countsText()}</span>
			</div>
		</Show>
	);
}

/**
 * `datetime-local` values omit seconds ('YYYY-MM-DDTHH:mm');
 * the filter compares full 'YYYY-MM-DDTHH:mm:ss' strings.
 */
function normalizeDateTimeInput( value: string ): string
{
	return ( value.length === 16 ) ? `${value}:00` : value;
}
