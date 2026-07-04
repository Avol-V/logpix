import type {
	OverlayGroupNode,
	OverlayNode,
	OverlayParseResult,
	OverlayStyle,
	OverlayTrackNode,
} from '../types/overlay.ts';
import { mapSymbolToIcon } from './map-symbol-to-icon.ts';
import { parseXmlDocument } from './parse-xml-document.ts';

/**
 * Parses GPX text into the overlay node tree: waypoints (`wpt`),
 * tracks (`trk`/`trkseg`/`trkpt`) and routes (`rte`, treated as
 * single-segment tracks). Colors are read from common `<color>`
 * extensions when present, `sym` values map onto the built-in icons.
 *
 * @param xmlText GPX file content.
 * @param documentId Prefix for stable node ids.
 * @param fallbackName Root name when the file has no `metadata/name`.
 * @throws Error when the text is not valid GPX.
 */
export function parseGpx(
	xmlText: string,
	documentId: string,
	fallbackName: string,
): OverlayParseResult
{
	const parsed = parseXmlDocument( xmlText );
	const gpx = parsed.documentElement;

	if ( gpx === null || gpx.localName !== 'gpx' )
	{
		throw new Error( 'Not a GPX document' );
	}

	const notices: string[] = [];
	const children: OverlayNode[] = [];
	let nodeCounter = 0;
	const nextId = (): string =>
	{
		nodeCounter += 1;

		return `${documentId}:node-${nodeCounter}`;
	};

	for ( const waypoint of childElements( gpx, 'wpt' ) )
	{
		const location = pointFromAttributes( waypoint );

		if ( location === null )
		{
			notices.push( `Skipped a waypoint with invalid coordinates ("${childText( waypoint, 'name' ) ?? 'unnamed'}")` );
			continue;
		}

		children.push( {
			id: nextId(),
			name: childText( waypoint, 'name' ) ?? 'Waypoint',
			visible: true,
			type: 'waypoint',
			location,
			description: childText( waypoint, 'desc' ),
			style: styleFrom( waypoint ),
		} );
	}

	for ( const track of childElements( gpx, 'trk' ) )
	{
		const segments = childElements( track, 'trkseg' )
			.map( ( segment ) => pointsFrom( segment, 'trkpt' ) )
			.filter( ( segment ) => segment.length > 0 );

		children.push( ...buildTrackNode( track, segments, nextId, notices ) );
	}

	for ( const route of childElements( gpx, 'rte' ) )
	{
		const points = pointsFrom( route, 'rtept' );
		const segments = ( points.length > 0 ) ? [ points ] : [];

		children.push( ...buildTrackNode( route, segments, nextId, notices ) );
	}

	const metadata = childElements( gpx, 'metadata' )[0];
	const rootName = ( metadata !== undefined ? childText( metadata, 'name' ) : undefined )
		?? fallbackName;

	const root: OverlayGroupNode = {
		id: `${documentId}:root`,
		name: rootName,
		visible: true,
		type: 'group',
		children,
	};

	return {
		root,
		notices,
	};
}

function buildTrackNode(
	element: Element,
	segments: Array<Array<{ latitude: number, longitude: number }>>,
	nextId: () => string,
	notices: string[],
): OverlayTrackNode[]
{
	const name = childText( element, 'name' )
		?? ( ( element.localName === 'rte' ) ? 'Route' : 'Track' );

	if ( segments.length === 0 )
	{
		notices.push( `Skipped an empty track ("${name}")` );

		return [];
	}

	return [ {
		id: nextId(),
		name,
		visible: true,
		type: 'track',
		segments,
		description: childText( element, 'desc' ),
		style: styleFrom( element ),
	} ];
}

function styleFrom( element: Element ): OverlayStyle | undefined
{
	const style: OverlayStyle = {};

	const symbol = childText( element, 'sym' );

	if ( symbol !== undefined )
	{
		style.icon = mapSymbolToIcon( symbol );
	}

	// Color extensions differ between tools (gpx_style, gpxx, osmand…);
	// any <color> descendant of <extensions> is accepted.
	const extensions = childElements( element, 'extensions' )[0];

	if ( extensions !== undefined )
	{
		const colorElement = extensions.getElementsByTagNameNS( '*', 'color' ).item( 0 )
			?? extensions.getElementsByTagName( 'color' ).item( 0 );
		const color = normalizeGpxColor( colorElement?.textContent ?? '' );

		if ( color !== undefined )
		{
			style.color = color;
		}
	}

	return ( style.color === undefined && style.icon === undefined ) ? undefined : style;
}

const namedColors = new Map( [
	[ 'red', '#e11d48' ],
	[ 'darkred', '#9f1239' ],
	[ 'green', '#16a34a' ],
	[ 'darkgreen', '#166534' ],
	[ 'blue', '#2563eb' ],
	[ 'darkblue', '#1e3a8a' ],
	[ 'yellow', '#eab308' ],
	[ 'darkyellow', '#a16207' ],
	[ 'orange', '#ea580c' ],
	[ 'magenta', '#d946ef' ],
	[ 'darkmagenta', '#a21caf' ],
	[ 'cyan', '#06b6d4' ],
	[ 'darkcyan', '#0e7490' ],
	[ 'purple', '#9333ea' ],
	[ 'black', '#1c1917' ],
	[ 'white', '#fafaf9' ],
	[ 'gray', '#78716c' ],
	[ 'darkgray', '#44403c' ],
] );

function normalizeGpxColor( raw: string ): string | undefined
{
	const trimmed = raw.trim();

	if ( /^#?[0-9a-f]{6}$/i.test( trimmed ) )
	{
		return `#${trimmed.replace( '#', '' ).toLowerCase()}`;
	}

	return namedColors.get( trimmed.toLowerCase().replace( /\s/g, '' ) );
}

function pointsFrom(
	parent: Element,
	pointName: string,
): Array<{ latitude: number, longitude: number }>
{
	const points: Array<{ latitude: number, longitude: number }> = [];

	for ( const pointElement of childElements( parent, pointName ) )
	{
		const point = pointFromAttributes( pointElement );

		if ( point !== null )
		{
			points.push( point );
		}
	}

	return points;
}

function pointFromAttributes(
	element: Element,
): { latitude: number, longitude: number } | null
{
	const latitude = Number( element.getAttribute( 'lat' ) );
	const longitude = Number( element.getAttribute( 'lon' ) );

	if ( !Number.isFinite( latitude ) || !Number.isFinite( longitude )
		|| Math.abs( latitude ) > 90 || Math.abs( longitude ) > 180 )
	{
		return null;
	}

	return {
		latitude,
		longitude,
	};
}

function childElements( parent: Element, localName: string ): Element[]
{
	const result: Element[] = [];
	const nodes = parent.childNodes;

	for ( let index = 0; index < nodes.length; index++ )
	{
		const node = nodes.item( index );

		if ( node !== null && node.nodeType === 1 && ( node as Element ).localName === localName )
		{
			result.push( node as Element );
		}
	}

	return result;
}

function childText( parent: Element, localName: string ): string | undefined
{
	const text = childElements( parent, localName )[0]?.textContent?.trim();

	return ( text === undefined || text === '' ) ? undefined : text;
}
