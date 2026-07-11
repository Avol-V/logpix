import { For } from 'solid-js';
import {
	layoutState,
	setLayoutMode,
	setPaneOrder,
	setSplitOrientation,
	setSplitRatio,
} from '../../stores/layout.ts';
import type { LayoutMode, PaneOrder, SplitOrientation } from '../../stores/layout.ts';
import { settingsState, updateSettings } from '../../stores/settings.ts';
import type { ThemePreference } from '../../utils/apply-theme.ts';
import styles from './settings-window.module.css';

const themeOptions: Array<{ value: ThemePreference, label: string }> = [
	{
		value: 'system',
		label: 'System',
	},
	{
		value: 'light',
		label: 'Light',
	},
	{
		value: 'dark',
		label: 'Dark',
	},
];

const layoutModeOptions: Array<{ value: LayoutMode, label: string }> = [
	{
		value: 'split',
		label: 'Split',
	},
	{
		value: 'photos',
		label: 'Photos only',
	},
	{
		value: 'map',
		label: 'Map only',
	},
];

const splitOrientationOptions: Array<{ value: SplitOrientation, label: string }> = [
	{
		value: 'horizontal',
		label: 'Horizontal (side by side)',
	},
	{
		value: 'vertical',
		label: 'Vertical (stacked)',
	},
];

const paneOrderOptions: Array<{ value: PaneOrder, label: string }> = [
	{
		value: 'photos-first',
		label: 'Photos first',
	},
	{
		value: 'map-first',
		label: 'Map first',
	},
];

const MIN_SPLIT_PERCENT = 10;
const MAX_SPLIT_PERCENT = 90;

/**
 * The Appearance tab of the settings window: theme preference and the
 * layout settings (also available in the main-window toolbar; both
 * places edit the same persisted state and stay in sync).
 */
export function AppearanceSection()
{
	const splitPercent = (): number => Math.round( layoutState.splitRatio * 100 );

	// Committed on change (blur/Enter/spinner), not per keystroke, so a
	// partially typed value is not clamped mid-edit. Invalid input snaps
	// back to the current stored value.
	const handleSplitPercentChange = ( input: HTMLInputElement ): void =>
	{
		const value = input.valueAsNumber;

		if ( Number.isNaN( value ) || value < MIN_SPLIT_PERCENT || value > MAX_SPLIT_PERCENT )
		{
			input.value = String( splitPercent() );

			return;
		}

		setSplitRatio( value / 100 );
	};

	return (
		<section class={styles.section}>
			<label class={styles.row}>
				Theme
				<select
					class={styles.select}
					value={settingsState.theme}
					onChange={( event ) => updateSettings( {
						theme: event.currentTarget.value as ThemePreference,
					} )}
				>
					<For each={themeOptions}>
						{( option ) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>
			<label class={styles.row}>
				Layout
				<select
					class={styles.select}
					value={layoutState.layoutMode}
					onChange={( event ) => setLayoutMode( event.currentTarget.value as LayoutMode )}
				>
					<For each={layoutModeOptions}>
						{( option ) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>
			<label class={styles.row}>
				Split direction
				<select
					class={styles.select}
					value={layoutState.splitOrientation}
					onChange={( event ) =>
						setSplitOrientation( event.currentTarget.value as SplitOrientation )}
				>
					<For each={splitOrientationOptions}>
						{( option ) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>
			<label class={styles.row}>
				Pane order
				<select
					class={styles.select}
					value={layoutState.paneOrder}
					onChange={( event ) => setPaneOrder( event.currentTarget.value as PaneOrder )}
				>
					<For each={paneOrderOptions}>
						{( option ) => <option value={option.value}>{option.label}</option>}
					</For>
				</select>
			</label>
			<label class={styles.row}>
				Photos pane size (%)
				<input
					type="number"
					class={styles.numberInput}
					min={MIN_SPLIT_PERCENT}
					max={MAX_SPLIT_PERCENT}
					step={5}
					value={splitPercent()}
					onChange={( event ) => handleSplitPercentChange( event.currentTarget )}
				/>
			</label>
		</section>
	);
}
