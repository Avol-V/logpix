import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterItemsByDateRange } from './filter-items-by-date-range.ts';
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

const items = [
	makeItem( '2024-05-14T09:59:59', 'before.jpg' ),
	makeItem( '2024-05-14T10:00:00', 'start.jpg' ),
	makeItem( '2024-05-14T15:30:00', 'inside.jpg' ),
	makeItem( '2024-05-14T18:00:00', 'end.jpg' ),
	makeItem( '2024-05-14T18:00:01', 'after.jpg' ),
];

test( 'start is inclusive and end is exclusive', () =>
{
	const result = filterItemsByDateRange( items, {
		startIso: '2024-05-14T10:00:00',
		endIso: '2024-05-14T18:00:00',
	} );

	assert.deepStrictEqual(
		result.map( ( item ) => item.id ),
		[ 'start.jpg', 'inside.jpg' ],
	);
} );

test( 'returns nothing for an empty range', () =>
{
	const result = filterItemsByDateRange( items, {
		startIso: '2024-05-14T12:00:00',
		endIso: '2024-05-14T12:00:00',
	} );

	assert.deepStrictEqual( result, [] );
} );

test( 'spans day boundaries with plain string comparison', () =>
{
	const spanning = [
		makeItem( '2024-05-14T23:00:00', 'late.jpg' ),
		makeItem( '2024-05-15T01:00:00', 'early.jpg' ),
	];
	const result = filterItemsByDateRange( spanning, {
		startIso: '2024-05-14T22:00:00',
		endIso: '2024-05-15T02:00:00',
	} );

	assert.strictEqual( result.length, 2 );
} );
