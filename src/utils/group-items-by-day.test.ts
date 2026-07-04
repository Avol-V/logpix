import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupItemsByDay } from './group-items-by-day.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem( wallClockIso: string, id: string ): MediaItem
{
	return {
		id,
		kind: 'photo',
		absolutePath: `/photos/${id}`,
		relativePath: id,
		fileName: id,
		fileSizeBytes: 1000,
		fileModifiedMs: 0,
		capturedAt: {
			wallClockIso,
			source: 'exif',
		},
	};
}

test( 'groups and counts items per wall-clock day, sorted ascending', () =>
{
	const groups = groupItemsByDay( [
		makeItem( '2024-05-15T08:00:00', 'c.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'a.jpg' ),
		makeItem( '2024-05-14T23:59:59', 'b.jpg' ),
		makeItem( '2024-05-18T12:00:00', 'd.jpg' ),
	] );

	assert.deepStrictEqual( groups, [
		{
			day: '2024-05-14',
			count: 2,
		},
		{
			day: '2024-05-15',
			count: 1,
		},
		{
			day: '2024-05-18',
			count: 1,
		},
	] );
} );

test( 'returns an empty list for no items', () =>
{
	assert.deepStrictEqual( groupItemsByDay( [] ), [] );
} );
