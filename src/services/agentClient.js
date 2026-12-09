import { runLocalAgentTurn } from './localAgentFallback.js';

export async function runSellerAgentTurn({ conversation, storeState, onStep }) {
  onStep?.('Contacting Gemini and verifying store tools...');
  let fallbackReason = 'The Gemini service is unavailable.';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);

    try {
      const response = await fetch('/.netlify/functions/agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          conversation,
          storeState: {
            settings: storeState.settings,
            products: storeState.products,
            orders: storeState.orders,
            whatsappAlerts: storeState.whatsappAlerts,
          },
        }),
      });

      const data = await response.json();
      if (!response.ok || data?.fallbackRequired) {
        throw new Error(data?.error || `Gemini request failed (${response.status}).`);
      }
      if (typeof data?.replyText !== 'string') {
        throw new Error('Gemini returned an invalid response.');
      }
      return data;
    } finally {
      clearTimeout(timeoutId);
    }
  } catch (error) {
    fallbackReason =
      error?.name === 'AbortError'
        ? 'Gemini timed out; the offline policy engine handled this reply.'
        : `${error?.message || fallbackReason} The offline policy engine handled this reply.`;
  }

  onStep?.(fallbackReason);
  return {
    ...runLocalAgentTurn({ conversation, storeState }),
    fallbackReason,
  };
}
