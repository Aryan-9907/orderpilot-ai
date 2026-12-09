/** Build the no-store JSON response shape used by both Gemini endpoints. */
export function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
}

/** Parse a bounded JSON object before endpoint-specific work begins. */
export function parseJsonBody(bodyText, maxBytes) {
  const source = typeof bodyText === 'string' ? bodyText : '';
  if (Buffer.byteLength(source, 'utf8') > maxBytes) {
    return { error: 'Request is too large.', statusCode: 413 };
  }

  let body;
  try {
    body = JSON.parse(source || '{}');
  } catch {
    return { error: 'Invalid JSON request body.', statusCode: 400 };
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'JSON request body must be an object.', statusCode: 400 };
  }
  return { body };
}
