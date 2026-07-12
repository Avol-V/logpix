import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultSettings } from '../constants/default-settings.ts';
import { sanitizeSettings } from './sanitize-settings.ts';

test( 'returns defaults for null and non-object input', () =>
{
	assert.deepStrictEqual( sanitizeSettings( null ), defaultSettings() );
	assert.deepStrictEqual( sanitizeSettings( undefined ), defaultSettings() );
	assert.deepStrictEqual( sanitizeSettings( 'garbage' ), defaultSettings() );
	assert.deepStrictEqual( sanitizeSettings( 42 ), defaultSettings() );
} );

test( 'keeps valid fields and defaults invalid ones independently', () =>
{
	const sanitized = sanitizeSettings( {
		metadataCacheEnabled: false,
		thumbnailCacheEnabled: 'yes',
		labelLanguageMode: 'latin',
		markerThumbnails: 1,
		connectingLine: true,
	} );

	assert.strictEqual( sanitized.metadataCacheEnabled, false );
	assert.strictEqual( sanitized.thumbnailCacheEnabled, defaultSettings().thumbnailCacheEnabled );
	assert.strictEqual( sanitized.labelLanguageMode, 'latin' );
	assert.strictEqual( sanitized.markerThumbnails, defaultSettings().markerThumbnails );
	assert.strictEqual( sanitized.connectingLine, true );
} );

test( 'falls back on unknown enum values', () =>
{
	const sanitized = sanitizeSettings( {
		labelLanguageMode: 'klingon',
		layout: {
			mode: 'quad',
			splitOrientation: 'diagonal',
			paneOrder: 'map-first',
		},
	} );

	assert.strictEqual( sanitized.labelLanguageMode, defaultSettings().labelLanguageMode );
	assert.strictEqual( sanitized.layout.mode, defaultSettings().layout.mode );
	assert.strictEqual( sanitized.layout.splitOrientation, defaultSettings().layout.splitOrientation );
	assert.strictEqual( sanitized.layout.paneOrder, 'map-first' );
} );

test( 'accepts only known theme values', () =>
{
	for ( const theme of [ 'system', 'light', 'dark' ] )
	{
		assert.strictEqual( sanitizeSettings( { theme } ).theme, theme );
	}

	for ( const bad of [ 'blue', 42, true, null ] )
	{
		assert.strictEqual( sanitizeSettings( { theme: bad } ).theme, defaultSettings().theme );
	}

	assert.strictEqual( sanitizeSettings( {} ).theme, defaultSettings().theme );
} );

test( 'accepts only known update-check intervals', () =>
{
	for ( const interval of [ 'never', 'daily', 'weekly', 'monthly' ] )
	{
		assert.strictEqual(
			sanitizeSettings( { updateCheckInterval: interval } ).updateCheckInterval,
			interval,
		);
	}

	for ( const bad of [ 'hourly', 42, true, null ] )
	{
		assert.strictEqual(
			sanitizeSettings( { updateCheckInterval: bad } ).updateCheckInterval,
			defaultSettings().updateCheckInterval,
		);
	}

	assert.strictEqual(
		sanitizeSettings( {} ).updateCheckInterval,
		defaultSettings().updateCheckInterval,
	);
} );

test( 'accepts only non-negative finite update-check timestamps', () =>
{
	assert.strictEqual( sanitizeSettings( { updateCheckLastAt: 0 } ).updateCheckLastAt, 0 );
	assert.strictEqual(
		sanitizeSettings( { updateCheckLastAt: 1751500800000 } ).updateCheckLastAt,
		1751500800000,
	);

	for ( const bad of [ -1, Number.NaN, Number.POSITIVE_INFINITY, '123', true, null ] )
	{
		assert.strictEqual(
			sanitizeSettings( { updateCheckLastAt: bad } ).updateCheckLastAt,
			defaultSettings().updateCheckLastAt,
		);
	}
} );

test( 'accepts only strings for the skipped update version', () =>
{
	assert.strictEqual(
		sanitizeSettings( { updateCheckSkippedVersion: '' } ).updateCheckSkippedVersion,
		'',
	);
	assert.strictEqual(
		sanitizeSettings( { updateCheckSkippedVersion: 'v1.2.3' } ).updateCheckSkippedVersion,
		'v1.2.3',
	);

	for ( const bad of [ 42, true, null, [ 'v1' ] ] )
	{
		assert.strictEqual(
			sanitizeSettings( { updateCheckSkippedVersion: bad } ).updateCheckSkippedVersion,
			defaultSettings().updateCheckSkippedVersion,
		);
	}
} );

test( 'filters and caps the recent-directories list', () =>
{
	const paths = Array.from( { length: 15 }, ( _, index ) => `/photos/${index}` );
	const sanitized = sanitizeSettings( { recentDirectories: [ ...paths, 7, null ] } );

	assert.deepStrictEqual( sanitized.recentDirectories, paths.slice( 0, 10 ) );

	const invalid = sanitizeSettings( { recentDirectories: 'not-an-array' } );

	assert.deepStrictEqual( invalid.recentDirectories, [] );
} );

test( 'accepts only split ratios strictly between 0 and 1', () =>
{
	const valid = sanitizeSettings( { layout: { splitRatio: 0.25 } } );

	assert.strictEqual( valid.layout.splitRatio, 0.25 );

	for ( const bad of [ 0, 1, -0.5, 2, 'half', Number.NaN ] )
	{
		const sanitized = sanitizeSettings( { layout: { splitRatio: bad } } );

		assert.strictEqual( sanitized.layout.splitRatio, defaultSettings().layout.splitRatio );
	}
} );

test( 'defaults the whole layout when it is missing or invalid', () =>
{
	assert.deepStrictEqual( sanitizeSettings( {} ).layout, defaultSettings().layout );
	assert.deepStrictEqual( sanitizeSettings( { layout: 'broken' } ).layout, defaultSettings().layout );
} );
