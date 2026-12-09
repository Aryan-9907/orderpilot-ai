import { runLocalAgentTurn } from './localAgentFallback.js';

function compactOrdersForAgent(orders = []) {
  let latestOrderNumber = 1041;
  const recentOrders = [];
  const recentCutoff = Date.now() - 5 * 60 * 1000;

  for (const order of orders) {
    const idMatch = String(order.id || '').match(/ORD-(\d+)/);
    if (idMatch) latestOrderNumber = Math.max(latestOrderNumber, Number(idMatch[1]));

    const createdAt = Date.parse(order.createdAt || '');
    if (order.status !== 'Cancelled' && Number.isFinite(createdAt) && createdAt >= recentCutoff) {
      recentOrders.push({
        id: order.id,
        status: order.status,
        sourceConversationId: order.sourceConversationId,
        customerContact: order.customerContact,
        productId: order.productId,
        color: order.color,
        size: order.size,
        quantity: order.quantity,
        createdAt: order.createdAt,
      });
    }
  }

  return [{ id: `ORD-${latestOrderNumber}` }, ...recentOrders.slice(0, 100)];
}

function compactProductsForAgent(products = []) {
  return products.map((product) =>
    Object.fromEntries(
      Object.entries(product).filter(([key]) => key !== 'imageUrl' && key !== 'imageUrls')
    )
  );
}

function restoreLocalProductImages(result, localProducts = []) {
  const imagesById = new Map(
    localProducts.map((product) => [
      product.id,
      {
        imageUrl: product.imageUrls?.[0] || product.imageUrl || '',
        imageUrls: product.imageUrls || (product.imageUrl ? [product.imageUrl] : []),
      },
    ])
  );
  const restoreImages = (product) => {
    const images = imagesById.get(product.id);
    return images ? { ...product, ...images } : product;
  };

  return {
    ...result,
    products: Array.isArray(result.products) ? result.products.map(restoreImages) : [],
    updatedProducts: Array.isArray(result.updatedProducts)
      ? result.updatedProducts.map(restoreImages)
      : result.updatedProducts,
  };
}

export async function runSellerAgentTurn({ conversation, storeState, authToken, onStep }) {
  if (!authToken) {
    const fallbackReason = 'Sign in with Google to use Gemini; demo chats use the offline policy engine.';
    onStep?.(fallbackReason);
    return {
      ...runLocalAgentTurn({ conversation, storeState }),
      fallbackReason,
    };
  }

  onStep?.('Contacting Gemini and verifying store tools...');
  let fallbackReason = 'The Gemini service is unavailable.';

  try {
    const recentMessages = Array.isArray(conversation.messages)
      ? conversation.messages.slice(-20).map((message) => ({
          ...message,
          text: String(message.text || '').slice(0, 2000),
        }))
      : [];
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 14000);

    try {
      const response = await fetch('/api/agent', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          conversation: { ...conversation, messages: recentMessages },
          storeState: {
            settings: storeState.settings,
            // Image data stays in the browser; the agent only needs catalogue facts.
            products: compactProductsForAgent(storeState.products),
            orders: compactOrdersForAgent(storeState.orders),
            whatsappAlerts: [],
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
      return restoreLocalProductImages(data, storeState.products);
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
