/**
 * Parses XML text with the environment's `DOMParser` and normalizes
 * failure reporting: throws an `Error` both when the parser throws
 * (xmldom in tests) and when it returns a `parsererror` document
 * (browsers never throw).
 */
export function parseXmlDocument( xmlText: string ): Document
{
	let parsed: Document;

	try
	{
		parsed = new DOMParser().parseFromString( xmlText, 'application/xml' );
	}
	catch ( error )
	{
		throw new Error( `Invalid XML: ${String( error )}` );
	}

	if ( parsed.getElementsByTagName( 'parsererror' ).length > 0 )
	{
		throw new Error( 'Invalid XML' );
	}

	return parsed;
}
