import type { MediaItem } from '../types/media-item.ts';

/**
 * Orders media items by capture time, breaking ties by relative path,
 * so ordering stays deterministic even for photos with identical
 * timestamps (burst shots, multiple cameras).
 *
 * Wall-clock ISO strings ('YYYY-MM-DDTHH:mm:ss') compare correctly
 * as plain strings.
 */
export function compareMediaItems( first: MediaItem, second: MediaItem ): number
{
	if ( first.capturedAt.wallClockIso < second.capturedAt.wallClockIso )
	{
		return -1;
	}

	if ( first.capturedAt.wallClockIso > second.capturedAt.wallClockIso )
	{
		return 1;
	}

	if ( first.relativePath < second.relativePath )
	{
		return -1;
	}

	if ( first.relativePath > second.relativePath )
	{
		return 1;
	}

	return 0;
}
