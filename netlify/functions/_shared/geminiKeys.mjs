const PLACEHOLDER_KEYS = new Set(['your_gemini_api_key_here']);

/** Return configured server-side keys in priority order, without duplicate attempts. */
export function getGeminiApiKeys(environment = process.env) {
  return [...new Set([environment.GEMINI_API_KEY, environment.GEMINI_API_KEY_FALLBACK]
    .map((key) => (typeof key === 'string' ? key.trim() : ''))
    .filter((key) => key && !PLACEHOLDER_KEYS.has(key)))];
}

/** Retry the same operation with the secondary key if the primary request fails. */
export async function withGeminiKeyFallback(keys, operation) {
  let lastError;
  for (const key of keys) {
    try {
      return await operation(key);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Gemini is not configured on the server.');
}
