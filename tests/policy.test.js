import { describe, expect, it } from 'vitest';
import { DEFAULT_STORE_SETTINGS } from '../src/data/demoSeed';
import {
  customerAcceptedRecommendedCampaign,
  customerEnteredCampaignCode,
  evaluateBargain,
  getDiscountPolicy,
} from '../src/services/policyService';

describe('Bargaining & Discount Policy Service', () => {
  it('returns seller discount policy limits', () => {
    const policy = getDiscountPolicy(DEFAULT_STORE_SETTINGS);
    expect(policy.maxAutoDiscountPercent).toBe(10);
    expect(policy.bulkOrderThresholdQty).toBe(5);
  });

  it('approves valid bargain within 10% limit', () => {
    const res = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: 1299,
      quantity: 1,
      requestedTotalInr: 1199,
    });
    expect(res.valid).toBe(true);
    expect(res.allowed).toBe(true);
    expect(res.finalTotalInr).toBe(1199);
  });

  it('Scenario 3: rejects 40% discount and provides authorized counter-offer', () => {
    const res = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: 1299,
      quantity: 1,
      requestedDiscountPercent: 40,
    });
    expect(res.valid).toBe(true);
    expect(res.allowed).toBe(false);
    expect(res.reason).toBe('exceeds_max_discount');
    expect(res.counterOffer.discountPercent).toBe(10);
    expect(res.counterOffer.finalTotalInr).toBe(1169);
  });

  it('escalates bulk orders (5+ units) to human seller', () => {
    const res = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: 799,
      quantity: 10,
      requestedDiscountPercent: 5,
    });
    expect(res.allowed).toBe(false);
    expect(res.escalateToHuman).toBe(true);
    expect(res.reason).toBe('bulk_order');
  });

  it('rejects invalid price or negative discount inputs safely', () => {
    const badPrice = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: -100,
      quantity: 1,
    });
    expect(badPrice.valid).toBe(false);

    const badQty = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: 1000,
      quantity: 0,
    });
    expect(badQty.valid).toBe(false);
  });

  it('uses the product minimum selling price as a hard floor for discounts', () => {
    const res = evaluateBargain(DEFAULT_STORE_SETTINGS, {
      unitPriceInr: 1000,
      minSellingPriceInr: 950,
      quantity: 1,
      requestedDiscountPercent: 10,
    });

    expect(res.allowed).toBe(false);
    expect(res.reason).toBe('below_min_selling_price');
    expect(res.counterOffer.finalTotalInr).toBe(950);
  });

  it('requires explicit customer application or acceptance for offer codes', () => {
    const codeOnly = { code: 'STYLE8', recommended: false };
    expect(
      customerEnteredCampaignCode(codeOnly, [
        { sender: 'customer', text: 'Can I get a discount?' },
      ])
    ).toBe(false);
    expect(
      customerEnteredCampaignCode(codeOnly, [
        { sender: 'customer', text: 'Please use STYLE8.' },
      ])
    ).toBe(true);
    expect(
      customerEnteredCampaignCode(codeOnly, [
        { sender: 'customer', text: 'Please use STYLE8.' },
        { sender: 'customer', text: 'Actually, do not apply the discount.' },
      ])
    ).toBe(false);

    const recommended = { code: 'WELCOME10', recommended: true };
    expect(
      customerAcceptedRecommendedCampaign(recommended, [
        { sender: 'ai', text: 'WELCOME10 is our recommended offer.' },
        { sender: 'customer', text: 'No, confirm it at full price.' },
      ])
    ).toBe(false);
    expect(
      customerAcceptedRecommendedCampaign(recommended, [
        { sender: 'ai', text: 'WELCOME10 is our recommended offer.' },
        { sender: 'customer', text: 'Yes, please confirm the order.' },
      ])
    ).toBe(true);
  });
});
