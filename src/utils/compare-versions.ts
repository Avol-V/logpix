/**
 * Compares two dotted version strings (release tags), returning -1, 0
 * or 1 when `left` is older than, equal to or newer than `right`.
 *
 * A leading `v`/`V` and any prerelease/build suffix (`-…`/`+…`) are
 * ignored, so `'v0.2.0-beta'` compares equal to `'0.2.0'`. Segments
 * are compared numerically with missing or non-numeric segments
 * treated as 0, so a fully malformed tag collapses to 0.0.0 and never
 * compares as newer than a real version.
 */
export function compareVersions( left: string, right: string ): number
{
	const leftSegments = parseVersion( left );
	const rightSegments = parseVersion( right );
	const length = Math.max( leftSegments.length, rightSegments.length );

	for ( let i = 0; i < length; i++ )
	{
		const leftSegment = leftSegments[i] ?? 0;
		const rightSegment = rightSegments[i] ?? 0;

		if ( leftSegment !== rightSegment )
		{
			return ( leftSegment < rightSegment ) ? -1 : 1;
		}
	}

	return 0;
}

function parseVersion( version: string ): number[]
{
	return version
		.replace( /^[vV]/, '' )
		.replace( /[-+].*$/, '' )
		.split( '.' )
		.map( ( segment ) =>
		{
			const value = Number.parseInt( segment, 10 );

			return Number.isNaN( value ) ? 0 : value;
		} );
}
