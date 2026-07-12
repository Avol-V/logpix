import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMacos } from './is-macos.ts';

// The real answer comes from the OS plugin inside a Tauri webview and
// cannot be observed under Node. What the unit test can pin down is
// the guard: outside a Tauri runtime the check must return `false`
// instead of throwing on the missing plugin global.
test( 'returns false outside a Tauri webview', () =>
{
	assert.strictEqual( isMacos(), false );
} );
