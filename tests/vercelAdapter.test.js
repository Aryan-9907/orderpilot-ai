import { describe, expect, it, vi } from 'vitest';
import { runNetlifyHandler } from '../api/_shared/netlifyHandler.js';

describe('Vercel function adapter', () => {
  it('passes a parsed request body to the existing handler and copies its response', async () => {
    const handler = vi.fn(async (event) => ({
      statusCode: 201,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ method: event.httpMethod, body: JSON.parse(event.body) }),
    }));
    const response = {
      status: vi.fn().mockReturnThis(),
      setHeader: vi.fn(),
      send: vi.fn(),
    };

    await runNetlifyHandler({ method: 'POST', body: { message: 'hello' }, headers: {} }, response, handler);

    expect(handler).toHaveBeenCalledWith({
      httpMethod: 'POST',
      body: '{"message":"hello"}',
      headers: {},
    });
    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.send).toHaveBeenCalledWith('{"method":"POST","body":{"message":"hello"}}');
  });
});
