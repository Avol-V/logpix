import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOMParser } from '@xmldom/xmldom';
import { parseKml } from './parse-kml.ts';

// Node has no built-in DOMParser; the parsers resolve it from the
// global scope at call time, so tests provide xmldom's implementation.
Object.assign( globalThis, { DOMParser } );

const fixture = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
	<Document>
		<name>My Places</name>
		<Style id="redPin">
			<IconStyle>
				<color>ff0000ff</color>
				<Icon><href>http://maps.google.com/mapfiles/kml/pushpin/red-pushpin.png</href></Icon>
			</IconStyle>
		</Style>
		<StyleMap id="redPinMap">
			<Pair><key>normal</key><styleUrl>#redPin</styleUrl></Pair>
			<Pair><key>highlight</key><styleUrl>#redPin</styleUrl></Pair>
		</StyleMap>
		<Folder>
			<name>Sights</name>
			<Placemark>
				<name>Tower</name>
				<description>Tall and old</description>
				<styleUrl>#redPinMap</styleUrl>
				<Point><coordinates>8.5417,47.3769,410</coordinates></Point>
			</Placemark>
		</Folder>
		<Placemark>
			<name>City walk</name>
			<Style><LineStyle><color>ff00a5ff</color></LineStyle></Style>
			<LineString><coordinates>
				8.54,47.37 8.55,47.38 8.56,47.39
			</coordinates></LineString>
		</Placemark>
		<Placemark>
			<name>Park area</name>
			<Polygon><outerBoundaryIs><LinearRing>
				<coordinates>0,0 1,0 1,1 0,0</coordinates>
			</LinearRing></outerBoundaryIs></Polygon>
		</Placemark>
	</Document>
</kml>`;

test( 'parses folders, placemarks and styles into the overlay tree', () =>
{
	const { root, notices } = parseKml( fixture, 'doc-1', 'fallback.kml' );

	assert.strictEqual( root.name, 'My Places' );
	assert.strictEqual( root.children.length, 2 );

	const [ folder, walk ] = root.children;

	assert.ok( folder?.type === 'group' );
	assert.strictEqual( folder.name, 'Sights' );
	assert.strictEqual( folder.children.length, 1 );

	const tower = folder.children[0];

	assert.ok( tower?.type === 'waypoint' );
	assert.strictEqual( tower.name, 'Tower' );
	assert.strictEqual( tower.description, 'Tall and old' );
	// KML coordinates are lon,lat — and ff0000ff (aabbggrr) is pure red.
	assert.strictEqual( tower.location.latitude, 47.3769 );
	assert.strictEqual( tower.location.longitude, 8.5417 );
	assert.strictEqual( tower.style?.color, '#ff0000' );
	assert.strictEqual( tower.style?.icon, 'pin' );

	assert.ok( walk?.type === 'track' );
	assert.strictEqual( walk.name, 'City walk' );
	assert.strictEqual( walk.segments.length, 1 );
	assert.strictEqual( walk.segments[0]?.length, 3 );
	assert.deepStrictEqual( walk.segments[0]?.[0], {
		latitude: 47.37,
		longitude: 8.54,
	} );
	assert.strictEqual( walk.style?.color, '#ffa500' );

	// The polygon is out of scope for v1 and surfaces as a notice.
	assert.strictEqual( notices.length, 1 );
	assert.match( notices[0] ?? '', /Park area/ );
} );

test( 'treats MultiGeometry line strings as track segments', () =>
{
	const multi = `<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
		<Placemark><name>Legs</name><MultiGeometry>
			<LineString><coordinates>1,2 3,4</coordinates></LineString>
			<LineString><coordinates>5,6 7,8</coordinates></LineString>
		</MultiGeometry></Placemark>
	</Document></kml>`;
	const { root } = parseKml( multi, 'doc-2', 'x.kml' );
	const track = root.children[0];

	assert.ok( track?.type === 'track' );
	assert.strictEqual( track.segments.length, 2 );
} );

test( 'uses the fallback name without a document name', () =>
{
	const { root } = parseKml(
		'<kml xmlns="http://www.opengis.net/kml/2.2"><Document></Document></kml>',
		'doc-3',
		'trip.kmz',
	);

	assert.strictEqual( root.name, 'trip.kmz' );
} );

test( 'throws on malformed or non-KML XML', () =>
{
	assert.throws( () => parseKml( '<broken', 'doc-4', 'x' ) );
	assert.throws( () => parseKml( '<gpx></gpx>', 'doc-4', 'x' ), /Not a KML/ );
} );
