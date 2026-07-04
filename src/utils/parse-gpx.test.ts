import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOMParser } from '@xmldom/xmldom';
import { parseGpx } from './parse-gpx.ts';

// Node has no built-in DOMParser; the parsers resolve it from the
// global scope at call time, so tests provide xmldom's implementation.
Object.assign( globalThis, { DOMParser } );

const fixture = `<?xml version="1.0" encoding="UTF-8"?>
<gpx xmlns="http://www.topografix.com/GPX/1/1" version="1.1" creator="test">
	<metadata><name>Alps Trip</name></metadata>
	<wpt lat="47.3769" lon="8.5417">
		<name>Zurich</name>
		<desc>Start of the trip</desc>
		<sym>Flag, Blue</sym>
	</wpt>
	<wpt lat="not-a-number" lon="8.5">
		<name>Broken</name>
	</wpt>
	<trk>
		<name>Day 1</name>
		<extensions><color>FF0000</color></extensions>
		<trkseg>
			<trkpt lat="1" lon="2"/>
			<trkpt lat="3" lon="4"/>
		</trkseg>
		<trkseg>
			<trkpt lat="5" lon="6"/>
		</trkseg>
	</trk>
	<rte>
		<name>Ferry</name>
		<rtept lat="7" lon="8"/>
		<rtept lat="9" lon="10"/>
	</rte>
</gpx>`;

test( 'parses waypoints, tracks and routes into the overlay tree', () =>
{
	const { root, notices } = parseGpx( fixture, 'doc-1', 'fallback.gpx' );

	assert.strictEqual( root.type, 'group' );
	assert.strictEqual( root.name, 'Alps Trip' );
	assert.strictEqual( root.children.length, 3 );

	const [ waypoint, track, route ] = root.children;

	assert.ok( waypoint?.type === 'waypoint' );
	assert.strictEqual( waypoint.name, 'Zurich' );
	assert.strictEqual( waypoint.description, 'Start of the trip' );
	assert.strictEqual( waypoint.location.latitude, 47.3769 );
	assert.strictEqual( waypoint.location.longitude, 8.5417 );
	assert.strictEqual( waypoint.style?.icon, 'flag' );
	assert.strictEqual( waypoint.visible, true );

	assert.ok( track?.type === 'track' );
	assert.strictEqual( track.name, 'Day 1' );
	assert.strictEqual( track.segments.length, 2 );
	assert.deepStrictEqual( track.segments[0], [
		{
			latitude: 1,
			longitude: 2,
		},
		{
			latitude: 3,
			longitude: 4,
		},
	] );
	assert.strictEqual( track.style?.color, '#ff0000' );

	assert.ok( route?.type === 'track' );
	assert.strictEqual( route.name, 'Ferry' );
	assert.strictEqual( route.segments.length, 1 );
	assert.strictEqual( route.segments[0]?.length, 2 );

	assert.strictEqual( notices.length, 1 );
	assert.match( notices[0] ?? '', /Broken/ );
} );

test( 'assigns unique stable node ids with the document prefix', () =>
{
	const { root } = parseGpx( fixture, 'doc-1', 'fallback.gpx' );
	const ids = root.children.map( ( node ) => node.id );

	assert.strictEqual( new Set( ids ).size, ids.length );
	assert.ok( ids.every( ( id ) => id.startsWith( 'doc-1:' ) ) );
	assert.strictEqual( root.id, 'doc-1:root' );
} );

test( 'uses the fallback name without metadata', () =>
{
	const { root } = parseGpx(
		'<gpx xmlns="http://www.topografix.com/GPX/1/1"><wpt lat="1" lon="2"><name>A</name></wpt></gpx>',
		'doc-2',
		'walk.gpx',
	);

	assert.strictEqual( root.name, 'walk.gpx' );
} );

test( 'throws on malformed or non-GPX XML', () =>
{
	assert.throws( () => parseGpx( 'not xml at all <><', 'doc-3', 'x' ) );
	assert.throws( () => parseGpx( '<kml></kml>', 'doc-3', 'x' ), /Not a GPX/ );
} );
