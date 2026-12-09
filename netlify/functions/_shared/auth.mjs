const identityLookupUrl = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const RATE_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_USER = 20;
const MAX_RATE_LIMIT_USERS = 500;
const userRequests = new Map();

function requestHeader(headers = {}, name) {
  const key = Object.keys(headers).find((header) => header.toLowerCase() === name);
  return key ? headers[key] : '';
}

function allowRequest(uid) {
  const now = Date.now();
  for (const [userId, bucket] of userRequests) {
    if (now - bucket.startedAt >= RATE_WINDOW_MS) {
      userRequests.delete(userId);
    }
  }

  const bucket = userRequests.get(uid);
  if (!bucket || now - bucket.startedAt >= RATE_WINDOW_MS) {
    if (userRequests.size >= MAX_RATE_LIMIT_USERS) {
      const oldestUser = userRequests.keys().next().value;
      if (oldestUser) userRequests.delete(oldestUser);
    }
    userRequests.set(uid, { startedAt: now, count: 1 });
    return true;
  }

  if (bucket.count >= RATE_LIMIT_PER_USER) return false;
  bucket.count += 1;
  return true;
}

export async function authenticateGeminiRequest(event) {
  const authorization = requestHeader(event.headers, 'authorization');
  const tokenMatch = /^Bearer\s+(.+)$/i.exec(String(authorization || ''));
  const idToken = tokenMatch?.[1]?.trim();
  if (!idToken || idToken.length > 8192) {
    return { ok: false, statusCode: 401, error: 'Sign in is required to use Gemini.' };
  }

  const apiKey = process.env.VITE_FIREBASE_API_KEY;
  if (!apiKey || apiKey === 'your_firebase_api_key') {
    return {
      ok: false,
      statusCode: 503,
      error: 'Firebase token verification is not configured on the server.',
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 5000);
  let response;
  try {
    const headers = { 'Content-Type': 'application/json' };
    const referer = requestHeader(event.headers, 'referer');
    if (referer) headers.Referer = referer;
    response = await fetch(
      `${identityLookupUrl}?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ idToken }),
        signal: controller.signal,
      }
    );
  } catch {
    return {
      ok: false,
      statusCode: 503,
      error: 'Firebase could not verify the sign-in. Please retry.',
    };
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    return { ok: false, statusCode: 401, error: 'Your sign-in expired. Please sign in again.' };
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    return {
      ok: false,
      statusCode: 503,
      error: 'Firebase returned an invalid sign-in response.',
    };
  }

  const uid = payload?.users?.[0]?.localId;
  if (typeof uid !== 'string' || !uid) {
    return { ok: false, statusCode: 401, error: 'Your sign-in could not be verified.' };
  }
  if (!allowRequest(uid)) {
    return { ok: false, statusCode: 429, error: 'Gemini request limit reached. Try again shortly.' };
  }

  return { ok: true, uid };
}
