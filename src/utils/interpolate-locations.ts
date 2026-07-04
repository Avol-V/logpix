import type { MediaItem } from '../types/media-item.ts';
import { compareMediaItems } from './compare-media-items.ts';

/**
 * Neighbors further apart than this cannot anchor an interpolation:
 * with an hour between the surrounding geotagged shots, a straight
 * line between them says little about where the camera really was.
 */
export const MAX_INTERPOLATION_GAP_MINUTES = 60;

/**
 * Estimates locations for photos without GPS data.
 *
 * For each unlocated item, the nearest geotagged neighbors before and
 * after by capture time are found (only real EXIF locations anchor the
 * estimate, never other interpolated ones). If both exist and the gap
 * between them is at most `MAX_INTERPOLATION_GAP_MINUTES`, coordinates
 * are linearly interpolated by time fraction and marked with
 * `source: 'interpolated'`. Items outside such a window stay
 * location-less.
 *
 * The input is not mutated; the result preserves the input order.
 */
export function interpolateLocations( items: MediaItem[] ): MediaItem[]
{
	if ( items.length === 0 )
	{
		return [];
	}

	const byTime = items.slice().sort( compareMediaItems );

	// For every position in time order: the nearest located item at or
	// before it, and the nearest located item at or after it.
	const previousLocated: Array<MediaItem | null> = new Array( byTime.length ).fill( null );
	const nextLocated: Array<MediaItem | null> = new Array( byTime.length ).fill( null );

	let lastSeen: MediaItem | null = null;

	for ( let index = 0; index < byTime.length; index++ )
	{
		const item = byTime[index];

		if ( item?.location !== undefined )
		{
			lastSeen = item;
		}
		previousLocated[index] = lastSeen;
	}

	lastSeen = null;
	for ( let index = byTime.length - 1; index >= 0; index-- )
	{
		const item = byTime[index];

		if ( item?.location !== undefined )
		{
			lastSeen = item;
		}
		nextLocated[index] = lastSeen;
	}

	const interpolatedById = new Map<string, MediaItem>();
	const maxGapMs = MAX_INTERPOLATION_GAP_MINUTES * 60 * 1000;

	for ( let index = 0; index < byTime.length; index++ )
	{
		const item = byTime[index];

		if ( item === undefined || item.location !== undefined )
		{
			continue;
		}

		const before = previousLocated[index];
		const after = nextLocated[index];

		if ( !before?.location || !after?.location )
		{
			continue;
		}

		const beforeMs = wallClockToMs( before.capturedAt.wallClockIso );
		const afterMs = wallClockToMs( after.capturedAt.wallClockIso );
		const itemMs = wallClockToMs( item.capturedAt.wallClockIso );

		if ( !Number.isFinite( beforeMs ) || !Number.isFinite( afterMs ) || !Number.isFinite( itemMs ) )
		{
			continue;
		}

		if ( afterMs - beforeMs > maxGapMs )
		{
			continue;
		}

		const fraction = ( afterMs === beforeMs )
			? 0
			: ( itemMs - beforeMs ) / ( afterMs - beforeMs );

		interpolatedById.set( item.id, {
			...item,
			location: {
				latitude: lerp( before.location.latitude, after.location.latitude, fraction ),
				longitude: lerp( before.location.longitude, after.location.longitude, fraction ),
				source: 'interpolated',
			},
		} );
	}

	if ( interpolatedById.size === 0 )
	{
		return items;
	}

	return items.map( ( item ) => interpolatedById.get( item.id ) ?? item );
}

function lerp( start: number, end: number, fraction: number ): number
{
	return start + ( end - start ) * fraction;
}

/**
 * Naive wall-clock time as milliseconds on a fixed (UTC) axis — only
 * ever used for differences between two wall-clock values, never for
 * timezone conversion.
 */
function wallClockToMs( wallClockIso: string ): number
{
	return Date.parse( `${wallClockIso}Z` );
}
