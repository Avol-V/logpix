/**
 * Formats a coordinate pair as a plain decimal string suitable for
 * pasting into map services, e.g. '59.934300, 30.335100'. Six decimals
 * (~0.1 m) match common GPS precision; altitude is never included.
 * For the human-readable display format see `formatCoordinates`.
 */
export function formatGpsDecimal( latitude: number, longitude: number ): string
{
	return `${latitude.toFixed( 6 )}, ${longitude.toFixed( 6 )}`;
}
