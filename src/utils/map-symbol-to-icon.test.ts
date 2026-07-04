import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapSymbolToIcon } from './map-symbol-to-icon.ts';

test( 'maps GPX symbol names onto the built-in icon set', () =>
{
	assert.strictEqual( mapSymbolToIcon( 'Flag, Blue' ), 'flag' );
	assert.strictEqual( mapSymbolToIcon( 'Restaurant' ), 'food' );
	assert.strictEqual( mapSymbolToIcon( 'Summit' ), 'summit' );
	assert.strictEqual( mapSymbolToIcon( 'Lodging' ), 'lodging' );
} );

test( 'maps KML icon hrefs onto the built-in icon set', () =>
{
	assert.strictEqual(
		mapSymbolToIcon( 'http://maps.google.com/mapfiles/kml/pushpin/red-pushpin.png' ),
		'pin',
	);
	assert.strictEqual(
		mapSymbolToIcon( 'http://maps.google.com/mapfiles/kml/shapes/camera.png' ),
		'camera',
	);
	assert.strictEqual(
		mapSymbolToIcon( 'https://example.com/icons/star-24.png' ),
		'star',
	);
} );

test( 'falls back to the generic dot', () =>
{
	assert.strictEqual( mapSymbolToIcon( 'Waypoint' ), 'dot' );
	assert.strictEqual( mapSymbolToIcon( '' ), 'dot' );
} );
