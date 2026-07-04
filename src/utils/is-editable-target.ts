/**
 * Returns `true` when a keyboard event targets an editable control,
 * so global shortcuts must not react to it.
 *
 * DOM-dependent by nature, so it has no Node test; keep any added
 * logic trivial.
 */
export function isEditableTarget( target: EventTarget | null ): boolean
{
	return ( target instanceof HTMLInputElement )
		|| ( target instanceof HTMLTextAreaElement )
		|| ( target instanceof HTMLSelectElement )
		|| ( ( target instanceof HTMLElement ) && target.isContentEditable );
}
