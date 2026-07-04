const units = [ 'B', 'KB', 'MB', 'GB', 'TB' ];

/**
 * Formats a byte count for display, e.g. '0 B', '812 B', '1.5 KB',
 * '204 MB'. One decimal place, trailing '.0' stripped.
 */
export function formatBytes( bytes: number ): string
{
	if ( !Number.isFinite( bytes ) || bytes < 0 )
	{
		return '0 B';
	}

	let value = bytes;
	let unitIndex = 0;

	while ( value >= 1024 && unitIndex < units.length - 1 )
	{
		value /= 1024;
		unitIndex += 1;
	}

	const rounded = ( unitIndex === 0 )
		? String( value )
		: value.toFixed( 1 ).replace( /\.0$/, '' );

	return `${rounded} ${units[unitIndex]}`;
}
