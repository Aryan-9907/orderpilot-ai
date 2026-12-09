import { executeAgentTool } from './agentTools.js';
import { normalizeSize } from './catalogService.js';
import {
  customerAcceptedRecommendedCampaign,
  getDiscountPolicy,
} from './policyService.js';

function deduplicateCards(cards = []) {
  const seen = new Set();
  return cards.filter((card) => {
    if (!card?.id || seen.has(card.id)) return false;
    seen.add(card.id);
    return true;
  });
}

function detectProductInText(products = [], text = '') {
  const lower = text.toLowerCase();
  // Try color + category match first (e.g. "blue hoodie", "red hoodie", "black hoodie", "sage tee")
  let best = null;
  let bestScore = 0;

  for (const p of products) {
    const words = `${p.name} ${p.category} ${(p.variants || []).map((v) => v.color).join(' ')}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length > 2);

    const uniqueWords = [...new Set(words)];
    let score = 0;
    for (const w of uniqueWords) {
      if (lower.includes(w)) score += 1;
      if (w.endsWith('s') && lower.includes(w.slice(0, -1))) score += 1;
    }

    // Extra boost if category keyword matches
    const catSingular = p.category.toLowerCase().replace(/s$/, '');
    if (lower.includes(catSingular) || (catSingular === 't-shirt' && /\b(tee|tshirt|t-shirt)\b/.test(lower))) {
      score += 1;
    }

    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return bestScore >= 2 ? best : null;
}

function detectSize(text = '') {
  const m = text.match(
    /\bsize\s+(xs|xxxl|xxl|3xl|2xl|xl|s|m|l)\b|\b(extra\s+large|x-large|xxxl|xxl|3xl|2xl|xl|small|medium|med|large|xs)\b/i
  );
  return m ? normalizeSize(m[1] || m[2]) : '';
}

function detectColor(product, text = '') {
  if (!product) return '';
  const lower = text.toLowerCase();
  const found = (product.variants || []).find((v) => lower.includes(v.color.toLowerCase()));
  return found ? found.color : product.variants?.[0]?.color || '';
}

function detectCity(settings, text = '') {
  const lower = text.toLowerCase();
  return (settings?.deliveryCities || []).find((c) => lower.includes(c.toLowerCase())) || '';
}

function detectQuantity(text = '') {
  const wordQuantities = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
  };
  const unitMatch = text.match(
    /\b(\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)\s*(?:pcs|pieces|units|items?|products?|hoodies|hoodie|tees|tee|t-shirts|t-shirt|shirts|shirt|trousers|jackets|jacket)\b/i
  );
  if (unitMatch) {
    const n = wordQuantities[unitMatch[1].toLowerCase()] || Number(unitMatch[1]);
    if (n >= 1 && n <= 200) return n;
  }

  const intentMatch = text.match(
    /\b(?:qty|quantity|want|buy|need|order)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\b(?!\s*(?:%|off|discount|sector|plot|road|street|lines|nagar|colony))/i
  );
  if (intentMatch) {
    const n = wordQuantities[intentMatch[1].toLowerCase()] || Number(intentMatch[1]);
    if (n >= 1 && n <= 200) return n;
  }

  return null;
}

function findActiveCampaign(settings, text = '') {
  const normalizedText = String(text);
  return getDiscountPolicy(settings).campaigns.find((campaign) => {
    if (!campaign.code) return false;
    const escapedCode = String(campaign.code).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escapedCode}\\b`, 'i').test(normalizedText);
  });
}

function extractAddressAndContact(text = '', fallbackName = 'Customer', fallbackHandle = '@customer') {
  const phoneMatch = text.match(/(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/);
  const handleMatch = text.match(/@[a-zA-Z0-9._]+/);
  const customerContact = phoneMatch?.[0] || handleMatch?.[0] || fallbackHandle;

  // Extract name if formatted like "Name, contact, address" or "I am <Name>"
  let customerName = fallbackName;
  const parts = text
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 2 && parts[0].length >= 2 && parts[0].length <= 32 && !/\d/.test(parts[0])) {
    const cleaned = parts[0].replace(/^(yes\s*confirm!?|confirm!?|ok!?|order!?)\s*/i, '').trim();
    if (cleaned.length >= 2) {
      customerName = cleaned;
    }
  }

  return {
    customerName,
    customerContact,
    deliveryAddress: text.replace(/^(yes|confirm|place\s+order|please)[,!.\s]*/i, '').trim(),
  };
}

export function runLocalAgentTurn({ conversation = {}, storeState = {} }) {
  const workingState = {
    settings: structuredClone(storeState.settings || {}),
    products: structuredClone(storeState.products || []),
    orders: structuredClone(storeState.orders || []),
    whatsappAlerts: structuredClone(storeState.whatsappAlerts || []),
    toolLogs: [],
    toolsUsed: [],
    productCards: [],
    newOrders: [],
    newAlerts: [],
    unmetRequests: [],
    escalated: false,
    escalationReason: '',
  };

  const messages = Array.isArray(conversation.messages) ? conversation.messages : [];
  const ctx = {
    conversationId: conversation.id || 'direct',
    customerName: conversation.customerName || 'Customer',
    customerContact: conversation.customerHandle || '@customer',
    messages,
  };
  const lastCustomerMsg = [...messages].reverse().find((m) => m.sender === 'customer');
  const rawText = String(lastCustomerMsg?.text || '').trim();
  const lower = rawText.toLowerCase();

  // Recover recent product/size/color/city context from previous customer/AI turns
  const customerHistory = messages
    .filter((message) => message.sender === 'customer')
    .slice(-6)
    .map((message) => String(message.text || ''));
  const historyText = customerHistory.join(' \n ');
  const recentProduct =
    detectProductInText(workingState.products, rawText) ||
    detectProductInText(workingState.products, historyText);
  const currentSize = detectSize(rawText) || detectSize(historyText);
  const currentColor = recentProduct ? detectColor(recentProduct, `${rawText} ${historyText}`) : '';
  const currentCity = detectCity(workingState.settings, rawText) || detectCity(workingState.settings, historyText);
  const explicitQty = detectQuantity(rawText) || 1;

  // 1. Check escalation triggers (refund, damaged, human, custom, bulk >= threshold)
  const handoffKeywords = String(
    workingState.settings.handoffKeywords || 'refund,complaint,manager,human,damaged,custom,legal'
  )
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean);

  const matchedKeyword = handoffKeywords.find((kw) => lower.includes(kw));
  const bulkThreshold = workingState.settings?.discountPolicy?.bulkOrderThresholdQty ?? 5;

  // 0. Off-topic guardrail (e.g. "how to make sooji recipe", cooking, coding, homework)
  const offTopicPattern =
    /\b(recipe|sooji|suji|halwa|cook|cooking|biryani|pasta|cake|ingredients|homework|python|javascript|math|equation|weather|cricket|politics|movie)\b/i;
  if (offTopicPattern.test(lower) && !recentProduct) {
    return {
      replyText: `Thank you for reaching out! I’m only able to assist with products in ${workingState.settings.storeName || 'this store'}’s catalogue, store offers, delivery, and orders. I can’t help with unrelated topics such as recipes, but I’d be happy to answer a question about an item you’re interested in.`,
      products: [],
      toolsUsed: [],
      toolLogs: [],
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: [],
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  if (
    /\b(sales|revenue|profit|turnover|business performance)\b/i.test(lower)
  ) {
    return {
      replyText:
        'I can help with products, sizes, offers, and orders, but store sales information is private. Please contact the store owner for business details.',
      products: [],
      toolsUsed: [],
      toolLogs: [],
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: [],
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  if (workingState.products.length === 0) {
    return {
      replyText: `Thanks for your message! ${workingState.settings.storeName || 'This store'} has not added any products yet. Please check back soon or contact the store owner for help.`,
      products: [],
      toolsUsed: [],
      toolLogs: [],
      newOrders: [],
      newAlerts: [],
      updatedProducts: [],
      unmetRequests: [],
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  if (matchedKeyword || explicitQty >= bulkThreshold) {
    if (explicitQty >= bulkThreshold && recentProduct) {
      executeAgentTool(
        'evaluate_bargain',
        { productQueryOrId: recentProduct.id, quantity: explicitQty },
        workingState,
        ctx
      );
    }
    const reason = explicitQty >= bulkThreshold ? 'bulk_order' : `keyword_${matchedKeyword}`;
    const summary =
      explicitQty >= bulkThreshold
        ? `Bulk order request for ${explicitQty} units (${recentProduct?.name || 'apparel'}) exceeds ${bulkThreshold}-unit auto-limit.`
        : `Customer message triggered human handoff ("${matchedKeyword}"): "${rawText.slice(0, 90)}"`;

    executeAgentTool('escalate_to_human', { reason, summary }, workingState, ctx);

    return {
      replyText:
        explicitQty >= bulkThreshold
          ? `That sounds exciting! Since orders of ${bulkThreshold}+ units (${explicitQty} requested) qualify as bulk orders, I have escalated your chat to our store owner so they can share a custom quote directly.`
          : 'I understand completely — I have paused automated replies and brought in our store owner to assist you directly. You’ll hear from them shortly!',
      products: [],
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: workingState.newOrders,
      newAlerts: workingState.newAlerts,
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: true,
      escalationReason: reason,
      engine: 'local-tool-engine',
    };
  }

  if (
    /\b(return policy|return this|exchange policy|warranty|payment methods|cash on delivery|cod)\b/i.test(
      rawText
    )
  ) {
    const reason = 'seller_policy_question';
    executeAgentTool(
      'escalate_to_human',
      { reason, summary: `Customer needs a store-specific policy answer: "${rawText.slice(0, 90)}"` },
      workingState,
      ctx
    );
    return {
      replyText:
        'I want to make sure you get the correct store policy, so I’ve asked the store owner to confirm this for you.',
      products: [],
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: [],
      newAlerts: workingState.newAlerts,
      updatedProducts: workingState.products,
      unmetRequests: [],
      escalated: true,
      escalationReason: reason,
      engine: 'local-tool-engine',
    };
  }

  if (/\b(size chart|size guide|what size|help me choose a size|fit guide)\b/i.test(lower)) {
    if (recentProduct) {
      const inventory = executeAgentTool(
        'check_inventory',
        { productQueryOrId: recentProduct.id, color: currentColor },
        workingState,
        ctx
      );
      const sizes = [
        ...new Set(
          (inventory.availableVariants || []).map((variant) => normalizeSize(variant.size))
        ),
      ];
      return {
        replyText: sizes.length
          ? `${recentProduct.name} currently has these in-stock sizes: ${sizes.join(', ')}. I can check the stock for a particular size if you tell me which one you usually wear.`
          : `I don’t have an in-stock size list for ${recentProduct.name} right now. Would you like me to ask the store owner to check?`,
        products: deduplicateCards(workingState.productCards).slice(0, 2),
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: [],
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }
    return {
      replyText:
        'I can help check available sizes, but the best fit depends on the item. Which product are you interested in, and what size do you usually wear?',
      products: [],
      toolsUsed: [],
      toolLogs: [],
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: [],
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  if (/\b(compare|versus|vs\.?)\b/i.test(lower)) {
    const candidates = workingState.products.filter((product) => {
      const category = product.category?.toLowerCase().replace(/s$/, '') || '';
      return (
        lower.includes(product.name.toLowerCase()) ||
        (category &&
          lower.includes(category) &&
          (product.variants || []).some((variant) =>
            lower.includes(String(variant.color || '').toLowerCase())
          ))
      );
    });
    if (candidates.length >= 2) {
      const comparisons = candidates.slice(0, 3).map((product) => {
        const inventory = executeAgentTool(
          'check_inventory',
          { productQueryOrId: product.id },
          workingState,
          ctx
        );
        const sizes = [
          ...new Set(
            (inventory.availableVariants || []).map((variant) => normalizeSize(variant.size))
          ),
        ];
        return `${product.name}: ₹${Number(product.priceInr).toLocaleString('en-IN')}, ${
          sizes.length ? `sizes ${sizes.join(', ')}` : 'currently out of stock'
        }`;
      });
      return {
        replyText: `${comparisons.join('\n')}\n\nWhich one would you like to know more about?`,
        products: deduplicateCards(workingState.productCards).slice(0, 3),
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: [],
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }
  }

  // 2. Check discount / bargain requests (e.g. "40% off", "discount", "₹900")
  const pctMatch = rawText.match(/(\d+(?:\.\d+)?)\s*%/);
  const priceOfferMatch = rawText.match(/(?:₹|rs\.?\s*|for\s+)(\d{3,5})\b/i);
  const asksDiscount =
    Boolean(pctMatch) ||
    /\b(discount|bargain|less|off|cheaper|deal|pricey|expensive|costly|budget|promo|promotion|offer)\b/.test(
      lower
    ) ||
    /\bprice (?:is )?(?:high|too much)\b/.test(lower);
  const activeCampaign = findActiveCampaign(workingState.settings, rawText);
  const customerCampaign = findActiveCampaign(
    workingState.settings,
    messages
      .filter((message) => message.sender === 'customer')
      .map((message) => message.text)
      .join('\n')
  );

  if (asksDiscount || activeCampaign) {
    const targetProduct = recentProduct || workingState.products[0];
    const policy = getDiscountPolicy(workingState.settings);
    if (!recentProduct) {
      const recommendedCampaigns = policy.campaigns.filter(
        (campaign) =>
          campaign.recommended === true &&
          Number(campaign.discountPercent) <= policy.maxAutoDiscountPercent
      );
      const offerText = recommendedCampaigns.length
        ? ` Current recommended offers include ${recommendedCampaigns
            .map((campaign) => `${campaign.label} (${campaign.discountPercent}% off)`)
            .join(' and ')} on eligible orders.`
        : '';
      return {
        replyText: `I’d be happy to check the best eligible price.${offerText} Which product would you like a quote for?`,
        products: [],
        toolsUsed: [],
        toolLogs: [],
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: [],
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }
    const subtotalInr = targetProduct.priceInr * explicitQty;
    const recommendedCampaign =
      !customerCampaign && asksDiscount
        ? policy.campaigns.find(
            (campaign) =>
              campaign.recommended === true &&
              Number(campaign.minOrderInr || 0) <= subtotalInr &&
              Number(campaign.discountPercent) > 0 &&
              Number(campaign.discountPercent) <= policy.maxAutoDiscountPercent
          )
        : null;
    const useRecommendedCampaign =
      Boolean(recommendedCampaign) && !pctMatch && !priceOfferMatch && !activeCampaign;
    const campaignForQuote = customerCampaign || (useRecommendedCampaign ? recommendedCampaign : null);
    executeAgentTool('get_discount_policy', {}, workingState, ctx);
    executeAgentTool('get_product_price', { productQueryOrId: targetProduct.id }, workingState, ctx);
    const bargainRes = executeAgentTool(
      'evaluate_bargain',
      {
        productQueryOrId: targetProduct.id,
        quantity: explicitQty,
        requestedDiscountPercent: campaignForQuote
          ? undefined
          : pctMatch
            ? Number(pctMatch[1])
            : priceOfferMatch
              ? undefined
              : 25,
        requestedTotalInr: !pctMatch && priceOfferMatch ? Number(priceOfferMatch[1]) : undefined,
        campaignCode: campaignForQuote?.code || '',
      },
      workingState,
      ctx
    );
    const recommendedQuote =
      recommendedCampaign && !campaignForQuote
        ? executeAgentTool(
            'evaluate_bargain',
            {
              productQueryOrId: targetProduct.id,
              quantity: explicitQty,
              campaignCode: recommendedCampaign.code,
            },
            workingState,
            ctx
          )
        : null;
    const recommendedNote = recommendedQuote?.allowed
      ? `\n\nA recommended offer for price-sensitive shoppers is ${recommendedCampaign.label}: ${recommendedCampaign.discountPercent}% off with code ${recommendedCampaign.code}, bringing this item to ₹${recommendedQuote.finalTotalInr.toLocaleString('en-IN')}. Let me know if you’d like to use it.`
      : '';
    const campaignNote =
      bargainRes.allowed && campaignForQuote
        ? campaignForQuote.recommended === true
          ? `\n\n${campaignForQuote.label} (${campaignForQuote.code}) is our recommended offer. You can accept it when you’re ready to order.`
          : `\n\nYour ${campaignForQuote.code} code is eligible for this order.`
        : '';
    const shownQuote = recommendedQuote?.allowed ? recommendedQuote : bargainRes;

    if (bargainRes.escalateToHuman) {
      executeAgentTool(
        'escalate_to_human',
        { reason: 'bulk_order', summary: bargainRes.message },
        workingState,
        ctx
      );
    }

    return {
      replyText: bargainRes.allowed
        ? `${bargainRes.message}${campaignNote}${recommendedNote} Would you like me to confirm your order for ${targetProduct.name}?`
        : `${bargainRes.message}${recommendedNote}`,
      products: [
        {
          id: targetProduct.id,
          name: targetProduct.name,
          priceInr: targetProduct.priceInr,
          imageUrl: targetProduct.imageUrl,
          accentHex: targetProduct.accentHex,
          badge: shownQuote.allowed
            ? `Offer: ₹${shownQuote.finalTotalInr.toLocaleString('en-IN')}`
            : shownQuote.counterOffer
              ? `Offer: ₹${shownQuote.counterOffer.finalTotalInr.toLocaleString('en-IN')}`
              : `₹${targetProduct.priceInr.toLocaleString('en-IN')}`,
        },
      ],
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: workingState.newOrders,
      newAlerts: workingState.newAlerts,
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: workingState.escalated,
      escalationReason: workingState.escalationReason,
      engine: 'local-tool-engine',
    };
  }

  // 3. Check if customer is confirming an order & giving delivery details
  const isConfirming = /\b(confirm|yes|place\s*(?:my|the)?\s*order|book\s*it|go\s*ahead)\b/.test(lower);
  const hasAddressCue =
    Boolean(currentCity) &&
    (rawText.length >= 16 || /,/.test(rawText) || /\b(sector|plot|road|street|nagar|colony|lane|flat|house)\b/i.test(rawText));

  if (recentProduct && isConfirming && hasAddressCue) {
    const sizeToUse = currentSize || recentProduct.variants?.find((v) => v.stock > 0)?.size || 'M';
    const colorToUse = currentColor || recentProduct.variants?.[0]?.color || 'Black';

    const inv = executeAgentTool(
      'check_inventory',
      { productQueryOrId: recentProduct.id, color: colorToUse, size: sizeToUse },
      workingState,
      ctx
    );
    const deliv = executeAgentTool(
      'check_delivery_availability',
      { location: currentCity || rawText },
      workingState,
      ctx
    );

    if (!inv.available) {
      const recs = executeAgentTool(
        'recommend_similar_products',
        {
          category: recentProduct.category,
          size: sizeToUse,
          targetPriceInr: recentProduct.priceInr,
          excludeProductId: recentProduct.id,
          limit: 3,
        },
        workingState,
        ctx
      );
      return {
        replyText: `Sorry! ${recentProduct.name} in ${colorToUse}/${sizeToUse} is currently out of stock. Here are available ${sizeToUse} options you might love:`,
        products: deduplicateCards(workingState.productCards).slice(0, 3),
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: workingState.unmetRequests,
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
        recsCount: recs.count,
      };
    }

    if (!deliv.available) {
      executeAgentTool(
        'escalate_to_human',
        { reason: 'unsupported_city', summary: deliv.message },
        workingState,
        ctx
      );
      return {
        replyText: deliv.message,
        products: [],
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: [],
        newAlerts: workingState.newAlerts,
        updatedProducts: workingState.products,
        unmetRequests: workingState.unmetRequests,
        escalated: true,
        escalationReason: 'unsupported_city',
        engine: 'local-tool-engine',
      };
    }

    const details = extractAddressAndContact(rawText, ctx.customerName, ctx.customerContact);
    const acceptedRecommendedCampaign = getDiscountPolicy(workingState.settings).campaigns.find(
      (campaign) => customerAcceptedRecommendedCampaign(campaign, messages)
    );
    const orderRes = executeAgentTool(
      'create_order',
      {
        customerName: details.customerName,
        customerContact: details.customerContact,
        deliveryAddress: details.deliveryAddress,
        city: deliv.matchedCity || currentCity,
        productId: recentProduct.id,
        color: colorToUse,
        size: sizeToUse,
        quantity: explicitQty,
        requestedDiscountPercent: 0,
        campaignCode: customerCampaign?.code || acceptedRecommendedCampaign?.code,
        confirmed: true,
      },
      workingState,
      ctx
    );

    if (orderRes.ok) {
      return {
        replyText: `Order #${orderRes.order.id} is confirmed! 🎉\n${orderRes.order.quantity}x ${orderRes.order.productName} (${orderRes.order.color}/${orderRes.order.size}) — ₹${orderRes.order.finalPriceInr.toLocaleString('en-IN')}\nDelivering to: ${orderRes.order.deliveryAddress} (${deliv.estimatedDeliveryDays}).\nI’ve deducted stock and sent an instant WhatsApp alert to the seller.`,
        products: deduplicateCards(workingState.productCards).slice(0, 2),
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: workingState.newOrders,
        newAlerts: workingState.newAlerts,
        updatedProducts: workingState.products,
        unmetRequests: workingState.unmetRequests,
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }

    return {
      replyText: orderRes.error || 'Could not place the order yet—please check details and try again.',
      products: [],
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: Boolean(orderRes.escalateToHuman),
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  // 4. Product inquiry (in-stock or out-of-stock + photo recommendations)
  if (recentProduct) {
    const inv = executeAgentTool(
      'check_inventory',
      {
        productQueryOrId: recentProduct.id,
        color: currentColor,
        size: currentSize,
      },
      workingState,
      ctx
    );

    let deliveryNote = '';
    if (currentCity || /\b(deliver|delivery|shipping|ship)\b/.test(lower)) {
      const cityQuery = currentCity || rawText.split(/\bto\b/i).pop()?.trim() || '';
      if (cityQuery) {
        const deliv = executeAgentTool('check_delivery_availability', { location: cityQuery }, workingState, ctx);
        deliveryNote = deliv.available
          ? `\n\nDelivery to ${deliv.matchedCity} is available (${deliv.estimatedDeliveryDays}).`
          : `\n\n${deliv.message}`;
      }
    }

    if (!inv.available) {
      const recs = executeAgentTool(
        'recommend_similar_products',
        {
          category: recentProduct.category,
          size: currentSize,
          targetPriceInr: recentProduct.priceInr,
          excludeProductId: recentProduct.id,
          limit: 3,
        },
        workingState,
        ctx
      );

      const recNames = recs.recommendations
        .map((r) => `• ${r.name} (₹${r.priceInr.toLocaleString('en-IN')}, ${r.badge})`)
        .join('\n');

      return {
        replyText: `Sorry! ${recentProduct.name}${currentSize ? ` in size ${currentSize}` : ''} is currently out of stock.${
          recs.count > 0
            ? `\n\nHere are similar in-stock ${recentProduct.category.toLowerCase()}${currentSize ? ` in size ${currentSize}` : ''}:\n${recNames}\n\nWould you like to order one of these?`
            : ''
        }`,
        products: deduplicateCards(workingState.productCards).slice(0, 3),
        toolsUsed: [...new Set(workingState.toolsUsed)],
        toolLogs: workingState.toolLogs,
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: workingState.unmetRequests,
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }

    const product = workingState.products.find((item) => item.id === recentProduct.id);
    const marketPrice = Number(product?.marketPriceInr || inv.priceInr);
    const priceNote =
      marketPrice > inv.priceInr
        ? ` (₹${(marketPrice - inv.priceInr).toLocaleString('en-IN')} below market price)`
        : '';
    const variantSummary = (inv.availableVariants || [])
      .filter((variant) => !currentColor || variant.color === currentColor)
      .map((variant) => `${variant.color}/${variant.size}`)
      .slice(0, 6)
      .join(', ');
    const productDetails =
      /\b(material|fabric|cotton|gsm|feature|description|made of)\b/i.test(lower) &&
      product?.description
        ? ` ${product.description}`
        : '';
    return {
      replyText: `Yes! ${recentProduct.name}${currentSize ? ` (${currentColor || inv.matchedVariants?.[0]?.color || 'Standard'} / ${currentSize})` : ''} is in stock (${inv.stock} units available) at ₹${inv.priceInr.toLocaleString('en-IN')}${priceNote}.${variantSummary ? ` Available options: ${variantSummary}.` : ''}${productDetails}${deliveryNote}\n\nTo place an order, please share your name, phone or Instagram handle, delivery address, and confirm the order.`,
      products: deduplicateCards(workingState.productCards).slice(0, 2),
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  // 5. Delivery-only question
  if (currentCity || /\b(deliver|delivery|shipping)\b/.test(lower)) {
    if (!currentCity) {
      return {
        replyText:
          'Which city would you like delivery to? I can check the supported locations and delivery estimate.',
        products: [],
        toolsUsed: [],
        toolLogs: [],
        newOrders: [],
        newAlerts: [],
        updatedProducts: workingState.products,
        unmetRequests: [],
        escalated: false,
        escalationReason: '',
        engine: 'local-tool-engine',
      };
    }
    const deliv = executeAgentTool(
      'check_delivery_availability',
      { location: currentCity },
      workingState,
      ctx
    );
    return {
      replyText: deliv.message,
      products: [],
      toolsUsed: [...new Set(workingState.toolsUsed)],
      toolLogs: workingState.toolLogs,
      newOrders: [],
      newAlerts: [],
      updatedProducts: workingState.products,
      unmetRequests: workingState.unmetRequests,
      escalated: false,
      escalationReason: '',
      engine: 'local-tool-engine',
    };
  }

  // 6. General search / greeting
  const searchTerm = /\b(hoodie|tee|t-shirt|shirt|trouser|cargo|collection|drop|catalogue|catalog)\b/.exec(lower)?.[0] || '';
  const searchRes = executeAgentTool('search_products', { query: searchTerm === 'collection' || searchTerm === 'drop' || searchTerm === 'catalogue' || searchTerm === 'catalog' ? '' : searchTerm }, workingState, ctx);

  if (searchRes.count === 0) {
    workingState.unmetRequests.push({
      id: `unmet-${Date.now()}`,
      productName: rawText.slice(0, 50),
      size: currentSize,
      timestamp: new Date().toISOString(),
    });
  }

  const featuredProducts = searchRes.products.slice(0, 3);
  const featuredText = featuredProducts.length
    ? ` Here are a few available styles: ${featuredProducts
        .map((product) => `${product.name} (₹${Number(product.priceInr).toLocaleString('en-IN')})`)
        .join('; ')}.`
    : '';
  const greeting = /^(hi|hello|hey|good morning|good afternoon|good evening)\b/i.test(lower);
  return {
    replyText: `${greeting ? `Hello! Welcome to ${workingState.settings.storeName || 'our store'}.` : `Thanks for reaching out to ${workingState.settings.storeName || 'our store'}.`}${featuredText} Tell me the product, color, and size you’re looking for.`,
    products: deduplicateCards(workingState.productCards).slice(0, 3),
    toolsUsed: [...new Set(workingState.toolsUsed)],
    toolLogs: workingState.toolLogs,
    newOrders: [],
    newAlerts: [],
    updatedProducts: workingState.products,
    unmetRequests: workingState.unmetRequests,
    escalated: false,
    escalationReason: '',
    engine: 'local-tool-engine',
  };
}
