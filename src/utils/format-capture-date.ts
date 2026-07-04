const monthNames = [
	'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
	'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const wallClockPattern = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})$/;

/**
 * Formats a naive wall-clock capture time for display.
 *
 * Capture times in logpix are naive wall-clock values exactly as written
 * in EXIF ('YYYY-MM-DDTHH:mm:ss'), never converted between timezones,
 * so this function works on the string itself and never touches `Date`.
 *
 * @param wallClockIso Capture time in the 'YYYY-MM-DDTHH:mm:ss' form.
 * @returns Human-readable form like '14 May 2024, 15:23:41'.
 * If the input does not match the expected pattern, it is returned unchanged.
 */
export function formatCaptureDate( wallClockIso: string ): string
{
	const match = wallClockPattern.exec( wallClockIso );

	if ( !match )
	{
		return wallClockIso;
	}

	const [ , year, month, day, hours, minutes, seconds ] = match;
	const monthIndex = Number( month ) - 1;
	const monthName = monthNames[monthIndex];

	if ( !monthName )
	{
		return wallClockIso;
	}

	return `${Number( day )} ${monthName} ${year}, ${hours}:${minutes}:${seconds}`;
}
