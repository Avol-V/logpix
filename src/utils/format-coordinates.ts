/**
 * Formats a coordinate pair for display, e.g. '47.3769° N, 8.5417° E'.
 */
export function formatCoordinates( latitude: number, longitude: number ): string
{
	const latitudeHemisphere = ( latitude >= 0 ) ? 'N' : 'S';
	const longitudeHemisphere = ( longitude >= 0 ) ? 'E' : 'W';

	return `${Math.abs( latitude ).toFixed( 4 )}° ${latitudeHemisphere}, `
		+ `${Math.abs( longitude ).toFixed( 4 )}° ${longitudeHemisphere}`;
}
