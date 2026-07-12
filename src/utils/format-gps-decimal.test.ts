import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatGpsDecimal } from './format-gps-decimal.ts';

test( 'formats a positive pair with six decimals', () =>
{
	assert.strictEqual(
		formatGpsDecimal( 59.9343, 30.3351 ),
		'59.934300, 30.335100',
	);
} );

test( 'preserves negative coordinates', () =>
{
	assert.strictEqual(
		formatGpsDecimal( -33.856784, -151.215297 ),
		'-33.856784, -151.215297',
	);
} );

test( 'rounds extra precision and pads whole numbers', () =>
{
	assert.strictEqual(
		formatGpsDecimal( 1.23456789, 2 ),
		'1.234568, 2.000000',
	);
} );
