**TypeScript**

TypeScript is used with the `erasableSyntaxOnly` option so it can be run natively with built-in Node.js TypeScript support, without compiling.
So, no enum, namespace, or other runtime TS-only syntax should be used. All type-only imports should be written as `import type {} from `. Imports should include the file extension.

Use `node --run typecheck` to check typescript types.

Prefer `type` over `interface` for types that are not meant to be extended.

Use comma `,` in types, instead of semicolon `;` (more like JS objects).

**Tests**

Always try to add tests for new functions exported from modules. If we change something in existing functions, we should update the tests for those functions.

For tests, the Node.js native test runner should be used.
In tests do not use `describe` to wrap all tests, just write `test` at the file level. Use `describe` only for complex cases, like grouping tests for a method of a class.
Use `node --run test` to run all tests. You can specify a single file with `node --test ./path/to/file.test.ts`.
Example of the test:
```ts
import assert from 'node:assert/strict';
import { test } from 'node:test';

test( 'Native runner', ( context ) =>
{
	assert.strictEqual( 1, 1 );
} );
```

**How to organize TypeScript and JavaScript modules:**

Module names and directories should be in kebab-case.

It's better to have small modules with a single exported function than a single module with a lot of exported functions. It's easier to read, maintain, and find a utility function. Also, we get a smaller file with unit tests for this exact function only. We can keep unexported/internal functions inside a single module, but only one exported function per module, named after this function but in kebab-case (function `someMyFunction`, file `some-my-function.ts`). We can group a bunch of utility functions in a directory for better structure.

**Variable names:**

Variable names should be in camelCase (`myVariable`). Classes and types in TypeScript should be PascalCase (UpperCamelCase). For example, `MyClass`, `MyType`.
Prefer to use `const` over `let` when possible.
Use `CONSTANT_CASE` only for real constants with primitive values, like magic numbers and some constant strings used as identifiers. Only **numbers** and **strings** should be in `CONSTANT_CASE`. Objects, arrays, RegExp, etc. can't be used in `CONSTANT_CASE` constants and should be written in camelCase.

Try to use readable variable names. Variables should be descriptive and meaningful. For example, `value` instead of `v`, `formula` instead of `f`, `index` instead of `i` (with exception for common for-loop index name in `for (let i = 0; i < N; i++)`), `snapshot` instead of `s`, `column` instead of `c`, `row` instead of `r` and so on.

**Comments, JSDoc and documentation:**

Always write JSDoc with description for exported functions, classes, values in modules and public methods or properties in classes.

Do not delete comments; try to update them if their content has become irrelevant after changes.
It's a good idea to add a comment for complex logic to explain the main ideas and business logic.

For complex cases add markdown file with architectural description of the module or a group of modules.

All documentation should be in English!

**Plan mode:**

After each response, show the confidence level as an integer percentage from 0 to 100 %.

If the assistant’s confidence level is below 70 %, it MUST ask concise clarifying QUESTIONS: before providing a PLAN: or final answer.

**Codestyle**

Use Allman indentation style for code blocks.

Example:
```ts
if ( a > 1 )
{
	// something
}
else
{
	// other
}
```

Tabs should be used for indentation. Alignment shouldn't be used, only indentation.
Indentation level should be preserved on empty lines.

Example:
```ts
function main()
{
	// some code here
	
	if (
		(a > 1)
		|| (
			(b < 2)
			&& (c === d)
		)
	)
	{
		const b = a + 1;
		
		return b;
	}
}
```

Spaces are used inside parentheses for function arguments and parameters, and for statements. For grouping parentheses, spaces are not used.

Place object properties on separate lines. Only single property, or shorthand syntax can be placed on the same line as the object declaration.

Example:
```ts
const obj = {
	a: 1,
	b: 2,
};

const obj2 = { a: 1 };

const obj3 = { obj, obj2 };

const obj4 = {
	obj,
	a: 1,
};
```
