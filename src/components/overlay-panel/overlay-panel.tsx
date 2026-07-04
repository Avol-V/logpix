import { For, Show } from 'solid-js';
import {
	addOverlayFiles,
	overlaysState,
	removeOverlay,
	requestZoomToNode,
	setNodeVisibility,
	toggleOverlayPanel,
} from '../../stores/overlays.ts';
import type { LoadedOverlay } from '../../stores/overlays.ts';
import type { OverlayNode } from '../../types/overlay.ts';
import { getGroupVisibilityState } from '../../utils/get-group-visibility-state.ts';
import styles from './overlay-panel.module.css';

/**
 * The overlay panel: loaded GPX/KML/KMZ documents as trees of groups,
 * waypoints and tracks with tri-state visibility checkboxes, zoom-to
 * on item click, and per-document remove.
 */
export function OverlayPanel()
{
	return (
		<div class={styles.panel}>
			<header class={styles.header}>
				<span class={styles.title}>Overlays</span>
				<button
					type="button"
					class={styles.button}
					title="Load GPX, KML or KMZ files"
					onClick={() => void addOverlayFiles()}
				>
					Add…
				</button>
				<button
					type="button"
					class={styles.closeButton}
					title="Close the panel"
					onClick={toggleOverlayPanel}
				>
					✕
				</button>
			</header>

			<Show
				when={overlaysState.documents.length > 0}
				fallback={<p class={styles.emptyHint}>No overlays loaded yet. Add GPX, KML or KMZ files to see them on the map.</p>}
			>
				<ul class={styles.documentList}>
					<For each={overlaysState.documents}>
						{( document ) => <DocumentEntry document={document} />}
					</For>
				</ul>
			</Show>
		</div>
	);
}

function DocumentEntry( props: { document: LoadedOverlay } )
{
	return (
		<li class={styles.document}>
			<div class={styles.documentHeader}>
				<span class={styles.formatBadge}>{props.document.format.toUpperCase()}</span>
				<span class={styles.documentName} title={props.document.fileName}>
					{props.document.fileName}
				</span>
				<button
					type="button"
					class={styles.closeButton}
					title="Remove this overlay"
					onClick={() => removeOverlay( props.document.id )}
				>
					✕
				</button>
			</div>

			<Show when={props.document.error}>
				<p class={styles.error}>{props.document.error}</p>
			</Show>

			<Show when={props.document.notices.length > 0}>
				<details class={styles.notices}>
					<summary>{`${props.document.notices.length} skipped item${( props.document.notices.length === 1 ) ? '' : 's'}`}</summary>
					<ul>
						<For each={props.document.notices}>
							{( notice ) => <li>{notice}</li>}
						</For>
					</ul>
				</details>
			</Show>

			<Show when={props.document.root}>
				{( root ) => (
					<ul class={styles.tree}>
						<For each={root().children}>
							{( node ) => <NodeRow documentId={props.document.id} node={node} />}
						</For>
					</ul>
				)}
			</Show>
		</li>
	);
}

function NodeRow( props: { documentId: string, node: OverlayNode } )
{
	const setIndeterminate = ( checkbox: HTMLInputElement ): void =>
	{
		if ( props.node.type === 'group' )
		{
			checkbox.indeterminate = getGroupVisibilityState( props.node ) === 'mixed';
		}
	};

	return (
		<li class={styles.node}>
			<div class={styles.nodeRow}>
				<input
					type="checkbox"
					checked={( props.node.type === 'group' )
						? getGroupVisibilityState( props.node ) !== 'unchecked'
						: props.node.visible}
					ref={( checkbox ) => queueMicrotask( () => setIndeterminate( checkbox ) )}
					onChange={( event ) =>
					{
						setNodeVisibility( props.documentId, props.node.id, event.currentTarget.checked );
						setIndeterminate( event.currentTarget );
					}}
				/>
				<button
					type="button"
					class={styles.nodeName}
					title="Zoom the map to this item"
					onClick={() => requestZoomToNode( props.documentId, props.node.id )}
				>
					<span class={styles.nodeKind}>{nodeKindGlyph( props.node )}</span>
					{props.node.name}
				</button>
			</div>
			<Show when={props.node.type === 'group' && props.node.children.length > 0}>
				<ul class={styles.tree}>
					<For each={( props.node as { children: OverlayNode[] } ).children}>
						{( child ) => <NodeRow documentId={props.documentId} node={child} />}
					</For>
				</ul>
			</Show>
		</li>
	);
}

function nodeKindGlyph( node: OverlayNode ): string
{
	switch ( node.type )
	{
		case 'group':
			return '▸';

		case 'waypoint':
			return '•';

		case 'track':
			return '〜';

		default:
			return '';
	}
}
