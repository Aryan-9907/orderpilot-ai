import { afterEach, describe, expect, it, vi } from 'vitest';
import { authenticateGeminiRequest } from '../netlify/functions/_shared/auth.mjs';
import { handler as agentHandler } from '../netlify/functions/agent.mjs';
import { handler as assistantHandler } from '../netlify/functions/assistant.mjs';

const originalFirebaseKey = process.env.VITE_FIREBASE_API_KEY;
const originalGeminiKey = process.env.GEMINI_API_KEY;

afterEach(() => {
  vi.unstubAllGlobals();
  if (originalFirebaseKey === undefined) delete process.env.VITE_FIREBASE_API_KEY;
  else process.env.VITE_FIREBASE_API_KEY = originalFirebaseKey;
  if (originalGeminiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalGeminiKey;
});

describe('Gemini endpoint authentication', () => {
  it.each([
    ['customer agent', agentHandler],
    ['business assistant', assistantHandler],
  ])('rejects unsupported HTTP methods for the %s endpoint', async (_name, handler) => {
    const results = await Promise.all([
      handler({ httpMethod: 'GET', body: '' }),
      handler({ body: '' }),
    ]);

    for (const result of results) {
      expect(result.statusCode).toBe(405);
      expect(JSON.parse(result.body).error).toMatch(/Method not allowed/i);
    }
  });

  it.each([
    ['customer agent', agentHandler, '{', 400],
    ['business assistant', assistantHandler, '{', 400],
    ['customer agent', agentHandler, 'null', 400],
    ['business assistant', assistantHandler, '[]', 400],
    ['customer agent', agentHandler, 'x'.repeat(256_001), 413],
    ['business assistant', assistantHandler, 'x'.repeat(48_001), 413],
  ])(
    'rejects invalid or oversized payloads for the %s endpoint',
    async (_name, handler, body, status) => {
      process.env.GEMINI_API_KEY = 'test-gemini-key';
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);

      const result = await handler({ httpMethod: 'POST', body });

      expect(result.statusCode).toBe(status);
      expect(fetch).not.toHaveBeenCalled();
    }
  );

  it.each([
    ['customer agent', agentHandler, { conversation: { messages: [{ text: 'Hi' }] } }],
    ['business assistant', assistantHandler, { question: 'How are sales?' }],
  ])('does not reveal Gemini configuration to unauthenticated %s callers', async (_name, handler, body) => {
    delete process.env.GEMINI_API_KEY;
    const result = await handler({ httpMethod: 'POST', body: JSON.stringify(body) });

    expect(result.statusCode).toBe(401);
    expect(JSON.parse(result.body).error).toMatch(/Sign in is required/i);
  });

  it('rejects requests without a Firebase ID token before calling Firebase', async () => {
    process.env.VITE_FIREBASE_API_KEY = 'test-key';
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);

    const result = await authenticateGeminiRequest({ headers: {} });

    expect(result).toEqual({
      ok: false,
      statusCode: 401,
      error: 'Sign in is required to use Gemini.',
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('limits each verified user to 20 Gemini requests per minute', async () => {
    process.env.VITE_FIREBASE_API_KEY = 'test-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ users: [{ localId: 'rate-limit-test-user' }] })))
    );
    const event = { headers: { authorization: 'Bearer test-token' } };
    const responses = [];

    for (let index = 0; index < 21; index += 1) {
      responses.push(await authenticateGeminiRequest(event));
    }

    expect(responses.slice(0, 20).every((result) => result.ok)).toBe(true);
    expect(responses[20]).toEqual({
      ok: false,
      statusCode: 429,
      error: 'Gemini request limit reached. Try again shortly.',
    });
  });

  it('rejects malformed Firebase user IDs as unauthorized', async () => {
    process.env.VITE_FIREBASE_API_KEY = 'test-key';
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ users: [{ localId: 123 }] })))
    );

    const result = await authenticateGeminiRequest({
      headers: { authorization: 'Bearer test-token' },
    });

    expect(result).toEqual({
      ok: false,
      statusCode: 401,
      error: 'Your sign-in could not be verified.',
    });
  });

  it('rejects unauthenticated customer-agent requests before calling Gemini', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    const result = await agentHandler({
      httpMethod: 'POST',
      body: JSON.stringify({
        conversation: { id: 'test', messages: [{ sender: 'customer', text: 'Hi' }] },
        storeState: {},
      }),
    });

    expect(result.statusCode).toBe(401);
    expect(JSON.parse(result.body).error).toMatch(/Sign in is required/);
  });

  it('keeps the business assistant Gemini-only and requires sign-in', async () => {
    process.env.GEMINI_API_KEY = 'test-gemini-key';
    const result = await assistantHandler({
      httpMethod: 'POST',
      body: JSON.stringify({ question: 'How much did I sell today?', context: {} }),
    });

    expect(result.statusCode).toBe(401);
    expect(JSON.parse(result.body).error).toMatch(/Sign in is required/);
  });
});
