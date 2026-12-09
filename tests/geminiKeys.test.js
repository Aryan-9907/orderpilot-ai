import { describe, expect, it, vi } from 'vitest';
import { getGeminiApiKeys, withGeminiKeyFallback } from '../netlify/functions/_shared/geminiKeys.mjs';

describe('Gemini key fallback', () => {
  it('keeps valid keys in priority order and removes duplicates/placeholders', () => {
    expect(getGeminiApiKeys({
      GEMINI_API_KEY: ' primary ',
      GEMINI_API_KEY_FALLBACK: 'primary',
    })).toEqual(['primary']);
    expect(getGeminiApiKeys({
      GEMINI_API_KEY: 'your_gemini_api_key_here',
      GEMINI_API_KEY_FALLBACK: ' secondary ',
    })).toEqual(['secondary']);
  });

  it('uses the fallback only after the primary operation fails', async () => {
    const operation = vi.fn()
      .mockRejectedValueOnce(new Error('Primary unavailable'))
      .mockResolvedValueOnce('reply');

    await expect(withGeminiKeyFallback(['primary', 'secondary'], operation)).resolves.toBe('reply');
    expect(operation.mock.calls).toEqual([['primary'], ['secondary']]);
  });

  it('surfaces failure when every configured key fails', async () => {
    const failure = new Error('Unavailable');
    const operation = vi.fn().mockRejectedValue(failure);

    await expect(withGeminiKeyFallback(['primary', 'secondary'], operation)).rejects.toBe(failure);
  });
});
