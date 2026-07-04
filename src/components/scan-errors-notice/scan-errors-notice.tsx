import { For, Show } from 'solid-js';
import { dismissScanErrors, libraryState } from '../../stores/library.ts';
import styles from './scan-errors-notice.module.css';

/**
 * Dismissible notice listing files that could not be read during the
 * last scan. Per-file errors never abort a scan; this is the only place
 * they surface.
 */
export function ScanErrorsNotice()
{
	return (
		<Show
			when={
				libraryState.errors.length > 0
				&& !libraryState.errorsDismissed
				&& libraryState.scanStatus === 'done'
			}
		>
			<div class={styles.notice}>
				<details class={styles.details}>
					<summary class={styles.summary}>
						{`${libraryState.errors.length} file${( libraryState.errors.length === 1 ) ? '' : 's'} could not be read`}
					</summary>
					<ul class={styles.list}>
						<For each={libraryState.errors}>
							{( error ) => (
								<li class={styles.item}>
									<span class={styles.path}>{error.path}</span>
									<span class={styles.message}>{error.message}</span>
								</li>
							)}
						</For>
					</ul>
				</details>
				<button
					type="button"
					class={styles.dismiss}
					title="Dismiss"
					onClick={dismissScanErrors}
				>
					✕
				</button>
			</div>
		</Show>
	);
}
