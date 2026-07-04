import assert from 'node:assert/strict';
import { test } from 'node:test';
import { interpolateLocations } from './interpolate-locations.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem(
	wallClockIso: string,
	id: string,
	location?: { latitude: number, longitude: number },
): MediaItem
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
		location: ( location === undefined )
			? undefined
			: {
				...location,
				source: 'exif',
			},
	};
}

test( 'interpolates linearly between located neighbors', () =>
{
	const result = interpolateLocations( [
		makeItem( '2024-05-14T10:00:00', 'a.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
		makeItem( '2024-05-14T10:30:00', 'b.jpg' ),
		makeItem( '2024-05-14T11:00:00', 'c.jpg', {
			latitude: 20,
			longitude: 40,
		} ),
	] );

	const interpolated = result[1]?.location;

	assert.ok( interpolated );
	assert.strictEqual( interpolated.source, 'interpolated' );
	assert.ok( Math.abs( interpolated.latitude - 15 ) < 1e-9 );
	assert.ok( Math.abs( interpolated.longitude - 30 ) < 1e-9 );
} );

test( 'respects the time fraction, not just the midpoint', () =>
{
	const result = interpolateLocations( [
		makeItem( '2024-05-14T10:00:00', 'a.jpg', {
			latitude: 0,
			longitude: 10,
		} ),
		makeItem( '2024-05-14T10:45:00', 'b.jpg' ),
		makeItem( '2024-05-14T11:00:00', 'c.jpg', {
			latitude: 40,
			longitude: 50,
		} ),
	] );

	const interpolated = result[1]?.location;

	assert.ok( interpolated );
	assert.ok( Math.abs( interpolated.latitude - 30 ) < 1e-9 );
	assert.ok( Math.abs( interpolated.longitude - 40 ) < 1e-9 );
} );

test( 'leaves leading and trailing gaps location-less', () =>
{
	const result = interpolateLocations( [
		makeItem( '2024-05-14T09:00:00', 'leading.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'located.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
		makeItem( '2024-05-14T11:00:00', 'trailing.jpg' ),
	] );

	assert.strictEqual( result[0]?.location, undefined );
	assert.strictEqual( result[2]?.location, undefined );
} );

test( 'skips gaps over the threshold', () =>
{
	const result = interpolateLocations( [
		makeItem( '2024-05-14T10:00:00', 'a.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
		makeItem( '2024-05-14T10:30:00', 'b.jpg' ),
		makeItem( '2024-05-14T11:00:01', 'c.jpg', {
			latitude: 20,
			longitude: 40,
		} ),
	] );

	assert.strictEqual( result[1]?.location, undefined );
} );

test( 'handles equal timestamps without dividing by zero', () =>
{
	const result = interpolateLocations( [
		makeItem( '2024-05-14T10:00:00', 'a.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
		makeItem( '2024-05-14T10:00:00', 'b.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'c.jpg', {
			latitude: 30,
			longitude: 60,
		} ),
	] );

	const interpolated = result[1]?.location;

	assert.ok( interpolated );
	assert.strictEqual( interpolated.latitude, 10 );
	assert.strictEqual( interpolated.longitude, 20 );
} );

test( 'returns an empty array for empty input', () =>
{
	assert.deepStrictEqual( interpolateLocations( [] ), [] );
} );

test( 'keeps located items untouched and preserves input order', () =>
{
	const items = [
		makeItem( '2024-05-14T11:00:00', 'later.jpg', {
			latitude: 20,
			longitude: 40,
		} ),
		makeItem( '2024-05-14T10:30:00', 'middle.jpg' ),
		makeItem( '2024-05-14T10:00:00', 'earlier.jpg', {
			latitude: 10,
			longitude: 20,
		} ),
	];

	const result = interpolateLocations( items );

	assert.deepStrictEqual(
		result.map( ( item ) => item.id ),
		[ 'later.jpg', 'middle.jpg', 'earlier.jpg' ],
	);
	assert.strictEqual( result[0]?.location?.source, 'exif' );
	assert.strictEqual( result[1]?.location?.source, 'interpolated' );
	assert.strictEqual( items[1]?.location, undefined );
} );
