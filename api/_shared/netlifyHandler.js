/** Adapt the existing Netlify function contract to Vercel's Node request/response API. */
export async function runNetlifyHandler(request, response, handler) {
  const body = typeof request.body === 'string'
    ? request.body
    : JSON.stringify(request.body ?? {});
  const result = await handler({
    httpMethod: request.method,
    body,
    headers: request.headers,
  });

  response.status(result.statusCode || 200);
  for (const [name, value] of Object.entries(result.headers || {})) {
    response.setHeader(name, value);
  }
  response.send(result.body || '');
}
