import { normalizeSize } from './catalogService.js';
import { evaluateBargain, getDiscountPolicy } from './policyService.js';

export const VALID_ORDER_STATUSES = [
  'Pending confirmation',
  'Confirmed',
  'Processing',
  'Completed',
  'Cancelled',
];

export function validateOrderInput(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Order payload is required.'] };
  }
  if (!String(input.customerName || '').trim()) {
    errors.push('Customer name is required.');
  }
  if (!String(input.customerContact || '').trim()) {
    errors.push('Customer contact (phone or Instagram handle) is required.');
  }
  if (!String(input.deliveryAddress || '').trim() || String(input.deliveryAddress).trim().length < 5) {
    errors.push('A complete delivery address is required.');
  }
  if (!String(input.productId || '').trim()) {
    errors.push('Product ID is required.');
  }
  if (!String(input.color || '').trim()) {
    errors.push('Product color is required.');
  }
  if (!String(input.size || '').trim()) {
    errors.push('Product size is required.');
  }
  const qty = Number(input.quantity);
  if (!Number.isInteger(qty) || qty <= 0) {
    errors.push('Quantity must be a positive whole number.');
  }
  if (input.confirmed !== true) {
    errors.push('Explicit customer confirmation is required before creating an order.');
  }
  return { valid: errors.length === 0, errors };
}

function generateOrderId(existingOrders = []) {
  const maxNum = existingOrders.reduce((max, ord) => {
    const match = String(ord.id || '').match(/ORD-(\d+)/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 1041);
  return `ORD-${maxNum + 1}`;
}

function formatTimeShort(date = new Date()) {
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

export function createOrderAtomic(storeState, orderInput) {
  const validation = validateOrderInput(orderInput);
  if (!validation.valid) {
    return { ok: false, error: validation.errors.join(' ') };
  }

  const qty = Number(orderInput.quantity);
  const normColor = String(orderInput.color).trim();
  const normSize = normalizeSize(orderInput.size);

  // Locate authoritative product record
  const productIndex = (storeState.products || []).findIndex(
    (p) => p.id === orderInput.productId
  );
  if (productIndex === -1) {
    return { ok: false, error: 'Product not found in database.' };
  }
  const product = storeState.products[productIndex];

  const variantIndex = (product.variants || []).findIndex(
    (v) => v.color.toLowerCase() === normColor.toLowerCase() && normalizeSize(v.size) === normSize
  );
  if (variantIndex === -1) {
    return {
      ok: false,
      error: `Variant ${normColor} / ${normSize} does not exist for ${product.name}.`,
    };
  }
  const variant = product.variants[variantIndex];

  // Duplicate order guard (same conversation + product + variant + qty within active recent window)
  const nowMs = Date.now();
  const duplicate = (storeState.orders || []).find((ord) => {
    if (ord.status === 'Cancelled') return false;
    const sameConv =
      orderInput.sourceConversationId &&
      ord.sourceConversationId === orderInput.sourceConversationId;
    const sameCustomer =
      ord.customerContact.toLowerCase() === String(orderInput.customerContact).trim().toLowerCase();
    const sameItem =
      ord.productId === product.id &&
      ord.color.toLowerCase() === variant.color.toLowerCase() &&
      ord.size === variant.size &&
      ord.quantity === qty;
    const createdMs = Date.parse(ord.createdAt || '');
    const within5Min = Number.isFinite(createdMs) && nowMs - createdMs < 5 * 60 * 1000;
    return (sameConv || sameCustomer) && sameItem && within5Min;
  });

  if (duplicate) {
    return {
      ok: false,
      duplicateOrderId: duplicate.id,
      error: `Duplicate order prevented: ${duplicate.id} was already placed for this item.`,
    };
  }

  // Stock verification
  if (variant.stock < qty) {
    return {
      ok: false,
      error: `Insufficient stock for ${product.name} (${variant.color}/${variant.size}). Available: ${variant.stock}.`,
    };
  }

  // Authoritative pricing & discount enforcement (never trust AI-supplied totals)
  let requestedDiscount = Number(orderInput.requestedDiscountPercent || 0);
  const campaignCode = String(orderInput.campaignCode || '').trim().toUpperCase();
  if (campaignCode) {
    const campaign = getDiscountPolicy(storeState.settings).campaigns.find(
      (item) => String(item.code || '').trim().toUpperCase() === campaignCode
    );
    if (!campaign) {
      return { ok: false, error: 'That promo code is not currently active.' };
    }
    if (orderInput.campaignCodeVerified !== true) {
      return {
        ok: false,
        error:
          campaign.recommended === true
            ? 'The customer must accept the recommended offer in chat before it can be applied.'
            : 'This code-only offer can be applied only after the customer enters the code in chat.',
      };
    }
    if (product.priceInr * qty < Number(campaign.minOrderInr || 0)) {
      return {
        ok: false,
        error: `The ${campaign.label || campaign.code} offer applies to orders of ₹${Number(campaign.minOrderInr || 0).toLocaleString('en-IN')} or more.`,
      };
    }
    requestedDiscount = Number(campaign.discountPercent);
  }
  const bargainCheck = evaluateBargain(storeState.settings, {
    unitPriceInr: product.priceInr,
    minSellingPriceInr: product.minSellingPriceInr ?? null,
    quantity: qty,
    requestedDiscountPercent: requestedDiscount,
  });

  if (!bargainCheck.allowed) {
    return {
      ok: false,
      escalateToHuman: Boolean(bargainCheck.escalateToHuman),
      error: bargainCheck.message,
      counterOffer: bargainCheck.counterOffer || null,
    };
  }

  const orderId = generateOrderId(storeState.orders);
  const now = new Date();
  const newOrder = {
    id: orderId,
    customerName: String(orderInput.customerName).trim(),
    customerContact: String(orderInput.customerContact).trim(),
    deliveryAddress: String(orderInput.deliveryAddress).trim(),
    city: String(orderInput.city || '').trim() || 'India',
    productId: product.id,
    productName: product.name,
    color: variant.color,
    size: variant.size,
    quantity: qty,
    unitPriceInr: product.priceInr,
    discountPercent: bargainCheck.discountPercent,
    discountAmountInr: bargainCheck.discountAmountInr,
    campaignCode: campaignCode || null,
    finalPriceInr: bargainCheck.finalTotalInr,
    status: 'Confirmed',
    createdAt: now.toISOString(),
    sourceConversationId: orderInput.sourceConversationId || null,
  };

  // Atomic stock update
  const remainingStock = variant.stock - qty;
  const nextProducts = storeState.products.map((p, pIdx) => {
    if (pIdx !== productIndex) return p;
    return {
      ...p,
      variants: p.variants.map((v, vIdx) =>
        vIdx === variantIndex ? { ...v, stock: remainingStock } : v
      ),
    };
  });

  const timeStr = formatTimeShort(now);
  const whatsappAlert = {
    id: `wa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type: 'order_confirmed',
    title: `New Order Confirmed #${orderId}`,
    message: `✅ *Order Confirmed — #${orderId}*\nCustomer: ${newOrder.customerName} (${newOrder.customerContact})\nItem: ${qty}x ${product.name} (${variant.color} / ${variant.size})\nTotal: ₹${newOrder.finalPriceInr.toLocaleString('en-IN')}${
      newOrder.discountPercent > 0 ? ` (${newOrder.discountPercent}% discount applied)` : ''
    }\nDelivery: ${newOrder.deliveryAddress}\nRemaining Stock: ${remainingStock}`,
    timestamp: timeStr,
    read: false,
    relatedOrderId: orderId,
  };

  const alertsToAdd = [whatsappAlert];
  const threshold = storeState.settings?.lowStockThreshold ?? 3;
  let lowStockAlert = null;

  if (remainingStock <= threshold) {
    lowStockAlert = {
      id: `wa-low-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      type: 'low_stock',
      title:
        remainingStock === 0
          ? `Out of Stock — ${product.name} (${variant.size})`
          : `Low Stock Warning — ${product.name}`,
      message: `📦 *${remainingStock === 0 ? 'Out of Stock' : 'Low Stock Alert'}*\n${product.name} (${variant.color} / ${variant.size}) now has ${remainingStock} unit(s) left.`,
      timestamp: timeStr,
      read: false,
      relatedProductId: product.id,
    };
    alertsToAdd.unshift(lowStockAlert);
  }

  const logEntry = {
    id: `log-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: now.toTimeString().slice(0, 8),
    conversationId: orderInput.sourceConversationId || 'direct',
    customerName: newOrder.customerName,
    toolName: 'create_order',
    status: 'completed',
    argsSummary: `product="${product.id}", variant="${variant.color}/${variant.size}", qty=${qty}, confirmed=true`,
    resultSummary: `Created #${orderId} (₹${newOrder.finalPriceInr}) & deducted ${qty} unit(s). Seller alerted.`,
  };

  return {
    ok: true,
    order: newOrder,
    whatsappAlert,
    lowStockAlert,
    logEntry,
    nextState: {
      ...storeState,
      products: nextProducts,
      orders: [newOrder, ...(storeState.orders || [])],
      whatsappAlerts: [...alertsToAdd, ...(storeState.whatsappAlerts || [])],
      agentLogs: [logEntry, ...(storeState.agentLogs || [])],
    },
  };
}

export function updateOrderStatus(storeState, orderId, nextStatus) {
  if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
    return { ok: false, error: `Invalid order status: ${nextStatus}` };
  }

  const idx = (storeState.orders || []).findIndex((o) => o.id === orderId);
  if (idx === -1) {
    return { ok: false, error: `Order ${orderId} not found.` };
  }

  const existing = storeState.orders[idx];
  if (existing.status === nextStatus) {
    return { ok: true, nextState: storeState };
  }

  let nextProducts = storeState.products;
  // Restore stock if cancelling an order that previously deducted stock
  if (nextStatus === 'Cancelled' && existing.status !== 'Cancelled') {
    nextProducts = storeState.products.map((p) => {
      if (p.id !== existing.productId) return p;
      return {
        ...p,
        variants: p.variants.map((v) =>
          v.color.toLowerCase() === existing.color.toLowerCase() && v.size === existing.size
            ? { ...v, stock: v.stock + existing.quantity }
            : v
        ),
      };
    });
  }

  const nextOrders = storeState.orders.map((o, i) =>
    i === idx ? { ...o, status: nextStatus } : o
  );

  return {
    ok: true,
    nextState: {
      ...storeState,
      products: nextProducts,
      orders: nextOrders,
    },
  };
}
