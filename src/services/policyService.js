export function getDiscountPolicy(settings) {
  const policy = settings?.discountPolicy || {};
  const campaigns = Array.isArray(policy.campaigns) ? policy.campaigns : [];
  return {
    allowBargaining: policy.allowBargaining !== false,
    maxAutoDiscountPercent: Math.min(
      100,
      Math.max(0, Number(policy.maxAutoDiscountPercent ?? 10) || 0)
    ),
    minOrderForDiscountInr: Number(policy.minOrderForDiscountInr ?? 999),
    bulkOrderThresholdQty: Number(policy.bulkOrderThresholdQty ?? 5),
    promoNote:
      policy.promoNote ||
      'Up to 10% automated discount on eligible orders. Bulk orders require seller approval.',
    campaigns: campaigns
      .filter((campaign) => campaign.active !== false)
      .map((campaign) => ({ ...campaign, recommended: campaign.recommended === true })),
  };
}

function campaignCodePattern(campaign) {
  const escapedCode = String(campaign?.code || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return escapedCode ? new RegExp(`\\b${escapedCode}\\b`, 'i') : null;
}

function declinedCampaign(text = '') {
  return /\b(?:not interested|not|don't|do not|decline|skip|without|no thanks|no discount|full price)\b/i.test(
    text
  );
}

export function customerEnteredCampaignCode(campaign, messages = []) {
  const pattern = campaignCodePattern(campaign);
  if (!pattern) return false;
  const lastEntryIndex = messages.reduce(
    (lastIndex, message, index) =>
      message?.sender === 'customer' && pattern.test(String(message.text || ''))
        ? index
        : lastIndex,
    -1
  );
  if (lastEntryIndex < 0 || declinedCampaign(String(messages[lastEntryIndex]?.text || ''))) {
    return false;
  }
  return !messages
    .slice(lastEntryIndex + 1)
    .some((message) => message?.sender === 'customer' && declinedCampaign(String(message.text || '')));
}

export function customerAcceptedRecommendedCampaign(campaign, messages = []) {
  if (campaign?.recommended !== true) return false;
  const pattern = campaignCodePattern(campaign);
  if (!pattern) return false;

  const offerIndex = messages.reduce(
    (lastIndex, message, index) => {
      const text = String(message?.text || '');
      const offered = pattern.test(text) && /\b(?:recommended|offer|discount|save)\b/i.test(text);
      const rejected =
        /\b(?:not active|expired|invalid|cannot|can't|won't|not available)\b/i.test(text);
      return message?.sender !== 'customer' && offered && !rejected ? index : lastIndex;
    },
    -1
  );
  if (offerIndex < 0) return false;

  const customerReply = messages
    .slice(offerIndex + 1)
    .filter((message) => message?.sender === 'customer')
    .at(-1);
  const replyText = String(customerReply?.text || '');
  return (
    !declinedCampaign(replyText) &&
    /\b(?:yes|confirm|confirmed|go ahead|place (?:the )?order|use that|sounds good|i(?:'| a)?ll take it)\b/i.test(
      replyText
    )
  );
}

export function evaluateBargain(
  settings,
  {
    unitPriceInr,
    minSellingPriceInr = null,
    quantity = 1,
    requestedDiscountPercent = null,
    requestedTotalInr = null,
  }
) {
  const price = Number(unitPriceInr);
  const qty = Number(quantity);

  if (!Number.isFinite(price) || price <= 0) {
    return { valid: false, allowed: false, message: 'Invalid product price.' };
  }
  if (!Number.isInteger(qty) || qty <= 0) {
    return { valid: false, allowed: false, message: 'Quantity must be a positive whole number.' };
  }

  const policy = getDiscountPolicy(settings);
  const subtotalInr = price * qty;

  if (qty >= policy.bulkOrderThresholdQty) {
    return {
      valid: true,
      allowed: false,
      escalateToHuman: true,
      reason: 'bulk_order',
      subtotalInr,
      message: `Orders of ${policy.bulkOrderThresholdQty}+ units are handled as bulk orders by the store owner. Escalating for a custom quote.`,
    };
  }

  let effectiveReqPercent = 0;
  if (requestedDiscountPercent !== null && requestedDiscountPercent !== undefined) {
    effectiveReqPercent = Number(requestedDiscountPercent);
  } else if (requestedTotalInr !== null && requestedTotalInr !== undefined) {
    const reqTotal = Number(requestedTotalInr);
    if (!Number.isFinite(reqTotal) || reqTotal <= 0) {
      return { valid: false, allowed: false, message: 'Requested price must be greater than ₹0.' };
    }
    if (reqTotal >= subtotalInr) {
      return {
        valid: true,
        allowed: true,
        discountPercent: 0,
        discountAmountInr: 0,
        finalTotalInr: subtotalInr,
        message: 'No discount needed; standard catalogue price applies.',
      };
    }
    effectiveReqPercent = ((subtotalInr - reqTotal) / subtotalInr) * 100;
  }

  if (!Number.isFinite(effectiveReqPercent) || effectiveReqPercent < 0) {
    return { valid: false, allowed: false, message: 'Invalid discount request.' };
  }

  if (effectiveReqPercent === 0) {
    return {
      valid: true,
      allowed: true,
      discountPercent: 0,
      discountAmountInr: 0,
      finalTotalInr: subtotalInr,
      message: 'Standard price verified.',
    };
  }

  if (!policy.allowBargaining) {
    return {
      valid: true,
      allowed: false,
      reason: 'bargaining_disabled',
      subtotalInr,
      counterOffer: {
        discountPercent: 0,
        discountAmountInr: 0,
        finalTotalInr: subtotalInr,
      },
      message: 'This store currently operates on fixed prices and does not accept bargaining.',
    };
  }

  if (subtotalInr < policy.minOrderForDiscountInr) {
    return {
      valid: true,
      allowed: false,
      reason: 'below_minimum_order',
      subtotalInr,
      minOrderForDiscountInr: policy.minOrderForDiscountInr,
      counterOffer: {
        discountPercent: 0,
        discountAmountInr: 0,
        finalTotalInr: subtotalInr,
      },
      message: `Discounts apply only on orders of ₹${policy.minOrderForDiscountInr} or more (current subtotal: ₹${subtotalInr}). Add another item to unlock up to ${policy.maxAutoDiscountPercent}% off!`,
    };
  }

  const floorUnit =
    minSellingPriceInr !== null &&
    minSellingPriceInr !== undefined &&
    Number(minSellingPriceInr) > 0
      ? Math.min(Number(minSellingPriceInr), price)
      : 0;
  const floorTotalInr = floorUnit * qty;

  const maxPct = policy.maxAutoDiscountPercent;
  const maxDiscountByPct = Math.round((subtotalInr * maxPct) / 100);
  const rawMaxAllowedTotal = subtotalInr - maxDiscountByPct;
  const bestAllowedTotalInr = Math.max(rawMaxAllowedTotal, floorTotalInr);
  const bestAllowedDiscountInr = subtotalInr - bestAllowedTotalInr;
  const bestAllowedPct = Number(((bestAllowedDiscountInr / subtotalInr) * 100).toFixed(1));

  const discountAmountInr = Math.round((subtotalInr * effectiveReqPercent) / 100);
  const requestedFinalTotalInr = subtotalInr - discountAmountInr;

  if (floorTotalInr > 0 && requestedFinalTotalInr < floorTotalInr) {
    return {
      valid: true,
      allowed: false,
      reason: 'below_min_selling_price',
      requestedDiscountPercent: Number(effectiveReqPercent.toFixed(1)),
      maxAllowedPercent: bestAllowedPct,
      minSellingPriceInr: floorUnit,
      subtotalInr,
      counterOffer: {
        discountPercent: bestAllowedPct,
        discountAmountInr: bestAllowedDiscountInr,
        finalTotalInr: bestAllowedTotalInr,
      },
      message: `We cannot go below our minimum selling price of ₹${floorUnit.toLocaleString('en-IN')} per unit. Our best authorized offer is ₹${bestAllowedTotalInr.toLocaleString('en-IN')} (${bestAllowedPct}% off, saving ₹${bestAllowedDiscountInr}). Would you like to lock that in?`,
    };
  }

  if (effectiveReqPercent > maxPct + 0.01) {
    return {
      valid: true,
      allowed: false,
      reason: 'exceeds_max_discount',
      requestedDiscountPercent: Number(effectiveReqPercent.toFixed(1)),
      maxAllowedPercent: bestAllowedPct,
      subtotalInr,
      counterOffer: {
        discountPercent: bestAllowedPct,
        discountAmountInr: bestAllowedDiscountInr,
        finalTotalInr: bestAllowedTotalInr,
      },
      message: `We cannot offer ${Number(effectiveReqPercent.toFixed(1))}% off—our maximum authorized discount is ${bestAllowedPct}% (₹${bestAllowedDiscountInr} off, bringing your total to ₹${bestAllowedTotalInr}). Would you like to lock in ₹${bestAllowedTotalInr}?`,
    };
  }

  return {
    valid: true,
    allowed: true,
    discountPercent: Number(effectiveReqPercent.toFixed(1)),
    discountAmountInr,
    finalTotalInr: requestedFinalTotalInr,
    subtotalInr,
    message: `Approved ${Number(effectiveReqPercent.toFixed(1))}% discount (saving ₹${discountAmountInr}). Final verified total: ₹${requestedFinalTotalInr}.`,
  };
}
