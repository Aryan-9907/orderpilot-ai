import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_CONVERSATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_WHATSAPP_ALERTS,
} from '../src/data/demoSeed';
import { createOrderAtomic, updateOrderStatus } from '../src/services/orderService';
import { computeBusinessInsights } from '../src/services/analyticsService';

function createFreshState() {
  return {
    settings: structuredClone(DEFAULT_STORE_SETTINGS),
    products: structuredClone(INITIAL_PRODUCTS),
    orders: structuredClone(INITIAL_ORDERS),
    conversations: structuredClone(INITIAL_CONVERSATIONS),
    whatsappAlerts: structuredClone(INITIAL_WHATSAPP_ALERTS),
    agentLogs: [],
  };
}

describe('Autonomous Order Workflow & Analytics', () => {
  it('blocks order creation without explicit customer confirmation', () => {
    const state = createFreshState();
    const res = createOrderAtomic(state, {
      customerName: 'Aarav',
      customerContact: '+91 98111 22334',
      deliveryAddress: '10 MG Road, Raipur',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      confirmed: false,
    });
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/confirmation/i);
  });

  it('Scenario 1: creates confirmed order, deducts inventory, logs tool & sends WhatsApp alert', () => {
    const state = createFreshState();
    const initialBlueL = state.products
      .find((p) => p.id === 'prod-blue-hoodie')
      .variants.find((v) => v.size === 'L').stock;

    const res = createOrderAtomic(state, {
      customerName: 'Rohan Sharma',
      customerContact: '@rohan.streetwear',
      deliveryAddress: '45 Civil Lines, Raipur, CG',
      city: 'Raipur',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      confirmed: true,
      sourceConversationId: 'conv-rohan',
    });

    expect(res.ok).toBe(true);
    expect(res.order.finalPriceInr).toBe(1299);
    expect(res.order.status).toBe('Confirmed');

    const updatedBlueL = res.nextState.products
      .find((p) => p.id === 'prod-blue-hoodie')
      .variants.find((v) => v.size === 'L').stock;
    expect(updatedBlueL).toBe(initialBlueL - 1);

    expect(res.whatsappAlert.message).toContain(res.order.id);
    expect(res.whatsappAlert.message).toContain('45 Civil Lines, Raipur, CG');
    expect(res.nextState.agentLogs[0].toolName).toBe('create_order');
  });

  it('prevents duplicate orders from double-confirmation', () => {
    const state = createFreshState();
    const payload = {
      customerName: 'Rohan Sharma',
      customerContact: '@rohan.streetwear',
      deliveryAddress: '45 Civil Lines, Raipur, CG',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      confirmed: true,
      sourceConversationId: 'conv-rohan',
    };

    const first = createOrderAtomic(state, payload);
    expect(first.ok).toBe(true);

    const second = createOrderAtomic(first.nextState, payload);
    expect(second.ok).toBe(false);
    expect(second.duplicateOrderId).toBe(first.order.id);
  });

  it('blocks unauthorized 40% discount inside order creation', () => {
    const state = createFreshState();
    const res = createOrderAtomic(state, {
      customerName: 'Test User',
      customerContact: '9999999999',
      deliveryAddress: '123 Main Street, Delhi',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      requestedDiscountPercent: 40,
      confirmed: true,
    });
    expect(res.ok).toBe(false);
    expect(res.counterOffer.finalTotalInr).toBe(1169);
  });

  it('applies an active campaign at order time and rejects inactive promo codes', () => {
    const state = createFreshState();
    state.settings.discountPolicy.campaigns = [
      {
        id: 'order-promo-test',
        code: 'ORDER5',
        label: 'Five percent offer',
        discountPercent: 5,
        minOrderInr: 999,
        active: true,
      },
    ];
    const orderInput = {
      customerName: 'Test',
      customerContact: '@test',
      deliveryAddress: '10 Main Street, Raipur',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      confirmed: true,
      campaignCode: 'ORDER5',
      campaignCodeVerified: true,
    };

    const valid = createOrderAtomic(state, orderInput);
    expect(valid.ok).toBe(true);
    expect(valid.order.discountPercent).toBe(5);
    expect(valid.order.campaignCode).toBe('ORDER5');

    const invalid = createOrderAtomic(state, { ...orderInput, campaignCode: 'EXPIRED' });
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toMatch(/not currently active/i);
  });

  it('rejects a code-only campaign without customer application', () => {
    const state = createFreshState();
    state.settings.discountPolicy.campaigns = [
      {
        id: 'code-only-order-test',
        code: 'STYLE8',
        label: 'Private offer',
        discountPercent: 8,
        minOrderInr: 999,
        active: true,
        recommended: false,
      },
    ];

    const result = createOrderAtomic(state, {
      customerName: 'Test',
      customerContact: '@test',
      deliveryAddress: '10 Main Street, Raipur',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 1,
      confirmed: true,
      campaignCode: 'STYLE8',
      campaignCodeVerified: false,
    });

    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/customer enters the code/i);
  });

  it('restores stock safely when an order is cancelled', () => {
    const state = createFreshState();
    const created = createOrderAtomic(state, {
      customerName: 'Meera',
      customerContact: '9888877777',
      deliveryAddress: '22 Park Street, Kolkata',
      productId: 'prod-blue-hoodie',
      color: 'Blue',
      size: 'L',
      quantity: 2,
      confirmed: true,
    });
    expect(created.ok).toBe(true);

    const afterCancel = updateOrderStatus(
      created.nextState,
      created.order.id,
      'Cancelled'
    );
    expect(afterCancel.ok).toBe(true);
    const restoredStock = afterCancel.nextState.products
      .find((p) => p.id === 'prod-blue-hoodie')
      .variants.find((v) => v.size === 'L').stock;
    expect(restoredStock).toBe(8);
  });

  it('computes accurate business insights and handles empty stores', () => {
    const state = createFreshState();
    const insights = computeBusinessInsights(state);
    expect(insights.hasSufficientData).toBe(true);
    expect(insights.totalOrders).toBe(3);
    expect(insights.outOfStockVariants.length).toBe(1);

    const emptyInsights = computeBusinessInsights({
      ...state,
      orders: [],
    });
    expect(emptyInsights.hasSufficientData).toBe(false);
    expect(emptyInsights.recommendations[0].type).toBe('insufficient_data');
  });
});
