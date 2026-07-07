import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildRouteArrows } from './build-route-arrows.ts';
import type { MediaItem } from '../types/media-item.ts';

function makeItem(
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
			wallClockIso: '2024-05-14T10:00:00',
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

test( 'places an eastward arrow 20% along the segment, bearing 90', () =>
{
	const collection = buildRouteArrows( [
		makeItem( 'a.jpg', {
			latitude: 0,
			longitude: 0,
		} ),
		makeItem( 'b.jpg', {
			latitude: 0,
			longitude: 10,
		} ),
	] );

	assert.ok( collection );
	assert.strictEqual( collection.features.length, 1 );

	const arrow = collection.features[ 0 ];

	assert.ok( arrow );
	assert.deepStrictEqual( arrow.geometry.coordinates, [ 2, 0 ] );
	assert.strictEqual( arrow.properties.bearing, 90 );
} );

test( 'places a northward arrow with bearing 0 on the mercator line', () =>
{
	const collection = buildRouteArrows( [
		makeItem( 'a.jpg', {
			latitude: 0,
			longitude: 0,
		} ),
		makeItem( 'b.jpg', {
			latitude: 10,
			longitude: 0,
		} ),
	] );

	assert.ok( collection );

	const arrow = collection.features[ 0 ];

	assert.ok( arrow );
	assert.strictEqual( arrow.properties.bearing, 0 );
	assert.strictEqual( arrow.geometry.coordinates[ 0 ], 0 );
	// 20% in mercator space is slightly more than 2° of latitude.
	const latitude = arrow.geometry.coordinates[ 1 ];

	assert.ok( ( latitude > 2 ) && ( latitude < 2.05 ) );
} );

test( 'normalizes a westward bearing to 270 instead of -90', () =>
{
	const collection = buildRouteArrows( [
		makeItem( 'a.jpg', {
			latitude: 0,
			longitude: 0,
		} ),
		makeItem( 'b.jpg', {
			latitude: 0,
			longitude: -10,
		} ),
	] );

	assert.ok( collection );

	const arrow = collection.features[ 0 ];

	assert.ok( arrow );
	assert.strictEqual( arrow.properties.bearing, 270 );
} );

test( 'skips unlocated items, connecting located neighbors like the line', () =>
{
	const collection = buildRouteArrows( [
		makeItem( 'a.jpg', {
			latitude: 0,
			longitude: 0,
		} ),
		makeItem( 'b.jpg' ),
		makeItem( 'c.jpg', {
			latitude: 0,
			longitude: 10,
		} ),
	] );

	assert.ok( collection );
	assert.strictEqual( collection.features.length, 1 );

	const arrow = collection.features[ 0 ];

	assert.ok( arrow );
	assert.deepStrictEqual( arrow.geometry.coordinates, [ 2, 0 ] );
} );

test( 'produces no arrow for zero-length segments', () =>
{
	const spot = {
		latitude: 10,
		longitude: 20,
	};
	const collection = buildRouteArrows( [
		makeItem( 'a.jpg', spot ),
		makeItem( 'b.jpg', spot ),
		makeItem( 'c.jpg', {
			latitude: 10,
			longitude: 30,
		} ),
	] );

	assert.ok( collection );
	assert.strictEqual( collection.features.length, 1 );

	assert.strictEqual(
		buildRouteArrows( [
			makeItem( 'a.jpg', spot ),
			makeItem( 'b.jpg', spot ),
		] ),
		null,
	);
} );

test( 'returns null with fewer than two located points', () =>
{
	assert.strictEqual( buildRouteArrows( [] ), null );
	assert.strictEqual(
		buildRouteArrows( [
			makeItem( 'a.jpg', {
				latitude: 10,
				longitude: 20,
			} ),
			makeItem( 'b.jpg' ),
		] ),
		null,
	);
} );
