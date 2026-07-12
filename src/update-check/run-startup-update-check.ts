import { settingsState, updateSettings } from '../stores/settings.ts';
import type { UpdateCheckInterval } from '../types/settings.ts';
import { checkForUpdate } from './check-for-update.ts';
import { promptUpdateAvailable } from './prompt-update-available.ts';

// Lets the app finish launching before a dialog can appear.
const STARTUP_DELAY_MS = 10_000;

// Minimum time between two actual checks for each interval setting.
const checkIntervalDurations: Record<Exclude<UpdateCheckInterval, 'never'>, number> = {
	daily: 24 * 60 * 60 * 1000,
	weekly: 7 * 24 * 60 * 60 * 1000,
	monthly: 30 * 24 * 60 * 60 * 1000,
};

/**
 * Schedules the one-shot startup update check (main window only).
 * After a short delay the check runs unless it is disabled or the
 * previous successful check is more recent than the configured
 * interval; when a newer release is found, the update dialog is shown.
 */
export function runStartupUpdateCheck(): void
{
	setTimeout( () =>
	{
		void performCheck();
	}, STARTUP_DELAY_MS );
}

async function performCheck(): Promise<void>
{
	const interval = settingsState.updateCheckInterval;

	if ( interval === 'never' )
	{
		return;
	}

	if ( Date.now() - settingsState.updateCheckLastAt < checkIntervalDurations[interval] )
	{
		return;
	}

	try
	{
		const result = await checkForUpdate();

		// Persisted before any prompt so the timestamp does not depend
		// on how long the dialog stays open.
		updateSettings( { updateCheckLastAt: Date.now() } );

		if (
			( result.status === 'update-available' )
			&& ( result.tagName !== settingsState.updateCheckSkippedVersion )
		)
		{
			await promptUpdateAvailable( result );
		}
	}
	catch ( error )
	{
		// Offline or GitHub unavailable: stay silent; the untouched
		// timestamp makes the next app start retry.
		console.warn( 'Update check failed:', error );
	}
}
