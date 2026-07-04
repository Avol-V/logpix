import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyLabelLanguage } from './apply-label-language.ts';
import type { MapStyleLike } from './apply-label-language.ts';

function fixtureStyle(): MapStyleLike
{
	return {
		version: 8,
		layers: [
			{
				id: 'place-city',
				type: 'symbol',
				layout: { 'text-field': '{name}' },
			},
			{
				id: 'place-village',
				type: 'symbol',
				layout: { 'text-field': [ 'get', 'name:latin' ] },
			},
			{
				id: 'road-shield',
				type: 'symbol',
				layout: { 'text-field': '{ref}' },
			},
			{
				id: 'water',
				type: 'fill',
			},
		],
	};
}

test( 'latin mode rewrites name labels to prefer name:latin', () =>
{
	const result = applyLabelLanguage( fixtureStyle(), 'latin' );

	const expected = [ 'coalesce', [ 'get', 'name:latin' ], [ 'get', 'name' ] ];

	assert.deepStrictEqual( result.layers?.[0]?.layout?.['text-field'], expected );
	assert.deepStrictEqual( result.layers?.[1]?.layout?.['text-field'], expected );
} );

test( 'local mode prefers the default name', () =>
{
	const result = applyLabelLanguage( fixtureStyle(), 'local' );

	assert.deepStrictEqual(
		result.layers?.[0]?.layout?.['text-field'],
		[ 'coalesce', [ 'get', 'name' ], [ 'get', 'name:latin' ] ],
	);
} );

test( 'latin-local mode appends the non-latin name on a second line', () =>
{
	const result = applyLabelLanguage( fixtureStyle(), 'latin-local' );
	const textField = result.layers?.[0]?.layout?.['text-field'];

	assert.ok( Array.isArray( textField ) );
	assert.strictEqual( textField[0], 'case' );
	assert.deepStrictEqual( textField[1], [ 'has', 'name:nonlatin' ] );
} );

test( 'leaves non-name labels and non-symbol layers untouched', () =>
{
	const result = applyLabelLanguage( fixtureStyle(), 'latin' );

	assert.strictEqual( result.layers?.[2]?.layout?.['text-field'], '{ref}' );
	assert.strictEqual( result.layers?.[3]?.layout, undefined );
} );

test( 'does not mutate the input style', () =>
{
	const style = fixtureStyle();

	applyLabelLanguage( style, 'latin' );

	assert.strictEqual( style.layers?.[0]?.layout?.['text-field'], '{name}' );
} );
