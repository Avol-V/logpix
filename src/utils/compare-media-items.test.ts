import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compareMediaItems } from './compare-media-items.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem( wallClockIso: string, relativePath: string ): MediaItem
{
	return {
		id: relativePath,
		kind: 'photo',
		absolutePath: `/photos/${relativePath}`,
		relativePath,
		fileName: relativePath.split( '/' ).pop() ?? relativePath,
		fileSizeBytes: 1000,
		fileModifiedMs: 0,
		capturedAt: {
			wallClockIso,
			source: 'exif',
		},
	};
}

test( 'orders items by capture time', () =>
{
	const earlier = makeItem( '2024-05-14T10:00:00', 'b.jpg' );
	const later = makeItem( '2024-05-14T11:00:00', 'a.jpg' );

	assert.ok( compareMediaItems( earlier, later ) < 0 );
	assert.ok( compareMediaItems( later, earlier ) > 0 );
} );

test( 'breaks timestamp ties by relative path', () =>
{
	const first = makeItem( '2024-05-14T10:00:00', 'day-1/a.jpg' );
	const second = makeItem( '2024-05-14T10:00:00', 'day-1/b.jpg' );

	assert.ok( compareMediaItems( first, second ) < 0 );
	assert.ok( compareMediaItems( second, first ) > 0 );
} );

test( 'returns zero for identical items', () =>
{
	const item = makeItem( '2024-05-14T10:00:00', 'a.jpg' );

	assert.strictEqual( compareMediaItems( item, item ), 0 );
} );

test( 'sorting produces a deterministic order', () =>
{
	const items = [
		makeItem( '2024-05-15T08:00:00', 'z.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'b.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'a.jpg' ),
	];

	const sorted = items.slice().sort( compareMediaItems );

	assert.deepStrictEqual(
		sorted.map( ( item ) => item.relativePath ),
		[ 'a.jpg', 'b.jpg', 'z.jpg' ],
	);
} );
