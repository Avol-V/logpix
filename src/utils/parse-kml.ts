import type {
	OverlayGroupNode,
	OverlayNode,
	OverlayParseResult,
	OverlayStyle,
} from '../types/overlay.ts';
import { mapSymbolToIcon } from './map-symbol-to-icon.ts';
import { parseXmlDocument } from './parse-xml-document.ts';

/**
 * Parses KML text into the overlay node tree: `Folder` hierarchy →
 * groups, `Placemark` with `Point` → waypoint, with `LineString`(s) →
 * track. `Style`/`StyleMap` colors and icons are normalized into
 * `OverlayStyle`. Polygons are out of scope for v1 and reported as
 * skipped-feature notices.
 *
 * @param xmlText KML file content (a KMZ is unzipped by the core first).
 * @param documentId Prefix for stable node ids.
 * @param fallbackName Root name when the document has no `name`.
 * @throws Error when the text is not valid KML.
 */
export function parseKml(
	xmlText: string,
	documentId: string,
	fallbackName: string,
): OverlayParseResult
{
	const parsed = parseXmlDocument( xmlText );
	const kml = parsed.documentElement;

	if ( kml === null || ( kml.localName !== 'kml' && kml.localName !== 'Document' ) )
	{
		throw new Error( 'Not a KML document' );
	}

	const sharedStyles = collectSharedStyles( parsed );
	const notices: string[] = [];
	let nodeCounter = 0;
	const nextId = (): string =>
	{
		nodeCounter += 1;

		return `${documentId}:node-${nodeCounter}`;
	};

	// The top container is the Document (or the kml element itself).
	const topContainer = ( kml.localName === 'Document' )
		? kml
		: ( childElements( kml, 'Document' )[0] ?? kml );

	const children = walkContainer( topContainer, sharedStyles, nextId, notices );

	const root: OverlayGroupNode = {
		id: `${documentId}:root`,
		name: childText( topContainer, 'name' ) ?? fallbackName,
		visible: true,
		type: 'group',
		children,
	};

	return {
		root,
		notices,
	};
}

function walkContainer(
	container: Element,
	sharedStyles: Map<string, OverlayStyle>,
	nextId: () => string,
	notices: string[],
): OverlayNode[]
{
	const nodes: OverlayNode[] = [];

	for ( const element of childElements( container ) )
	{
		if ( element.localName === 'Folder' || element.localName === 'Document' )
		{
			nodes.push( {
				id: nextId(),
				name: childText( element, 'name' ) ?? 'Folder',
				visible: true,
				type: 'group',
				children: walkContainer( element, sharedStyles, nextId, notices ),
			} );
			continue;
		}

		if ( element.localName !== 'Placemark' )
		{
			continue;
		}

		const placemark = placemarkNode( element, sharedStyles, nextId );

		if ( placemark === null )
		{
			notices.push( `Skipped "${childText( element, 'name' ) ?? 'unnamed placemark'}" (only points and lines are supported)` );
		}
		else
		{
			nodes.push( placemark );
		}
	}

	return nodes;
}

function placemarkNode(
	placemark: Element,
	sharedStyles: Map<string, OverlayStyle>,
	nextId: () => string,
): OverlayNode | null
{
	const name = childText( placemark, 'name' ) ?? 'Placemark';
	const description = childText( placemark, 'description' );
	const style = placemarkStyle( placemark, sharedStyles );

	// getElementsByTagName searches descendants, covering both direct
	// geometries and those nested in MultiGeometry.
	const point = placemark.getElementsByTagName( 'Point' ).item( 0 );

	if ( point !== null )
	{
		const coordinates = parseCoordinates( childText( point as Element, 'coordinates' ) ?? '' );
		const first = coordinates[0];

		if ( first === undefined )
		{
			return null;
		}

		return {
			id: nextId(),
			name,
			visible: true,
			type: 'waypoint',
			location: first,
			description,
			style,
		};
	}

	const lineStrings = placemark.getElementsByTagName( 'LineString' );
	const segments: Array<Array<{ latitude: number, longitude: number }>> = [];

	for ( let index = 0; index < lineStrings.length; index++ )
	{
		const lineString = lineStrings.item( index );

		if ( lineString === null )
		{
			continue;
		}

		const points = parseCoordinates( childText( lineString as Element, 'coordinates' ) ?? '' );

		if ( points.length > 0 )
		{
			segments.push( points );
		}
	}

	if ( segments.length === 0 )
	{
		return null;
	}

	return {
		id: nextId(),
		name,
		visible: true,
		type: 'track',
		segments,
		description,
		style,
	};
}

/**
 * Collects `Style` elements by id and resolves `StyleMap`s to their
 * `normal` pair, so `styleUrl` references hit one flat lookup.
 */
function collectSharedStyles( parsed: Document ): Map<string, OverlayStyle>
{
	const styles = new Map<string, OverlayStyle>();

	const styleElements = parsed.getElementsByTagName( 'Style' );

	for ( let index = 0; index < styleElements.length; index++ )
	{
		const element = styleElements.item( index );
		const id = element?.getAttribute( 'id' );

		if ( element !== null && id !== null && id !== undefined && id !== '' )
		{
			const style = styleFromElement( element as Element );

			if ( style !== undefined )
			{
				styles.set( id, style );
			}
		}
	}

	const styleMaps = parsed.getElementsByTagName( 'StyleMap' );

	for ( let index = 0; index < styleMaps.length; index++ )
	{
		const styleMap = styleMaps.item( index );
		const id = styleMap?.getAttribute( 'id' );

		if ( styleMap === null || id === null || id === undefined || id === '' )
		{
			continue;
		}

		for ( const pair of childElements( styleMap as Element, 'Pair' ) )
		{
			if ( childText( pair, 'key' ) !== 'normal' )
			{
				continue;
			}

			const reference = ( childText( pair, 'styleUrl' ) ?? '' ).replace( '#', '' );
			const resolved = styles.get( reference );

			if ( resolved !== undefined )
			{
				styles.set( id, resolved );
			}
		}
	}

	return styles;
}

function placemarkStyle(
	placemark: Element,
	sharedStyles: Map<string, OverlayStyle>,
): OverlayStyle | undefined
{
	const inline = childElements( placemark, 'Style' )[0];

	if ( inline !== undefined )
	{
		return styleFromElement( inline );
	}

	const reference = ( childText( placemark, 'styleUrl' ) ?? '' ).replace( '#', '' );

	return ( reference === '' ) ? undefined : sharedStyles.get( reference );
}

function styleFromElement( styleElement: Element ): OverlayStyle | undefined
{
	const style: OverlayStyle = {};

	const iconStyle = childElements( styleElement, 'IconStyle' )[0];

	if ( iconStyle !== undefined )
	{
		const color = normalizeKmlColor( childText( iconStyle, 'color' ) ?? '' );

		if ( color !== undefined )
		{
			style.color = color;
		}

		const icon = childElements( iconStyle, 'Icon' )[0];
		const href = ( icon !== undefined ) ? childText( icon, 'href' ) : undefined;

		if ( href !== undefined )
		{
			style.icon = mapSymbolToIcon( href );
		}
	}

	if ( style.color === undefined )
	{
		const lineStyle = childElements( styleElement, 'LineStyle' )[0];
		const color = ( lineStyle !== undefined )
			? normalizeKmlColor( childText( lineStyle, 'color' ) ?? '' )
			: undefined;

		if ( color !== undefined )
		{
			style.color = color;
		}
	}

	return ( style.color === undefined && style.icon === undefined ) ? undefined : style;
}

/**
 * KML colors are `aabbggrr` (alpha, blue, green, red); CSS wants
 * `#rrggbb`. Six-digit values are treated as already `rrggbb`.
 */
function normalizeKmlColor( raw: string ): string | undefined
{
	const trimmed = raw.trim().toLowerCase();

	if ( /^[0-9a-f]{8}$/.test( trimmed ) )
	{
		const red = trimmed.slice( 6, 8 );
		const green = trimmed.slice( 4, 6 );
		const blue = trimmed.slice( 2, 4 );

		return `#${red}${green}${blue}`;
	}

	if ( /^#?[0-9a-f]{6}$/.test( trimmed ) )
	{
		return `#${trimmed.replace( '#', '' )}`;
	}

	return undefined;
}

/**
 * KML coordinates: whitespace-separated `lon,lat[,alt]` tuples.
 */
function parseCoordinates(
	text: string,
): Array<{ latitude: number, longitude: number }>
{
	const points: Array<{ latitude: number, longitude: number }> = [];

	for ( const tuple of text.trim().split( /\s+/ ) )
	{
		if ( tuple === '' )
		{
			continue;
		}

		const [ longitudeText, latitudeText ] = tuple.split( ',' );
		const longitude = Number( longitudeText );
		const latitude = Number( latitudeText );

		if ( Number.isFinite( latitude ) && Number.isFinite( longitude )
			&& Math.abs( latitude ) <= 90 && Math.abs( longitude ) <= 180 )
		{
			points.push( {
				latitude,
				longitude,
			} );
		}
	}

	return points;
}

function childElements( parent: Element, localName?: string ): Element[]
{
	const result: Element[] = [];
	const nodes = parent.childNodes;

	for ( let index = 0; index < nodes.length; index++ )
	{
		const node = nodes.item( index );

		if ( node !== null
			&& node.nodeType === 1
			&& ( localName === undefined || ( node as Element ).localName === localName ) )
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
