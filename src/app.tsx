import styles from './app.module.css';

/**
 * Root application component.
 *
 * Phase 0: an empty shell proving the toolchain works.
 * Later phases mount the toolbar, photo window, map window and dialogs here.
 */
export function App()
{
	return (
		<div class={styles['app']}>
			<p class={styles['placeholder']}>logpix — open a directory to begin</p>
		</div>
	);
}
