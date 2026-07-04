import assert from 'node:assert/strict';
import { test } from 'node:test';
import { computeGeoBounds } from './compute-geo-bounds.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem( id: string, location?: MediaItem['location'] ): MediaItem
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
			wallClockIso: '2024-05-14T10:00:00',
			source: 'exif',
		},
		location,
	};
}

test( 'returns null when no item has a location', () =>
{
	assert.strictEqual( computeGeoBounds( [ makeItem( 'a.jpg' ) ] ), null );
	assert.strictEqual( computeGeoBounds( [] ), null );
} );

test( 'returns a degenerate box for a single located item', () =>
{
	const bounds = computeGeoBounds( [
		makeItem( 'a.jpg', {
			latitude: 47,
			longitude: 8,
			source: 'exif',
		} ),
	] );

	assert.deepStrictEqual( bounds, [ [ 8, 47 ], [ 8, 47 ] ] );
} );

test( 'spans all located items and ignores unlocated ones', () =>
{
	const bounds = computeGeoBounds( [
		makeItem( 'a.jpg', {
			latitude: 47,
			longitude: 8,
			source: 'exif',
		} ),
		makeItem( 'b.jpg' ),
		makeItem( 'c.jpg', {
			latitude: -33,
			longitude: -70,
			source: 'exif',
		} ),
	] );

	assert.deepStrictEqual( bounds, [ [ -70, -33 ], [ 8, 47 ] ] );
} );
