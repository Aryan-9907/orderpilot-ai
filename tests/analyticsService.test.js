import { describe, expect, it } from 'vitest';
import {
  buildAssistantContext,
  computeBusinessInsights,
  filterOrdersByDateRange,
} from '../src/services/analyticsService';
import { createEmptySellerState } from '../src/data/demoSeed';

function makeOrder(id, date, status, revenue, quantity = 1) {
  return {
    id,
    createdAt: date.toISOString(),
    status,
    finalPriceInr: revenue,
    discountAmountInr: 100,
    quantity,
    productId: 'hoodie',
    productName: 'Blue Hoodie',
    size: 'M',
    sourceConversationId: `conversation-${id}`,
  };
}

describe('analytics and new seller initialization', () => {
  it('filters date ranges with an inclusive start and exclusive end', () => {
    const start = new Date(2026, 11, 1);
    const end = new Date(2026, 11, 2);
    const orders = [
      makeOrder('before', new Date(2026, 10, 30, 23, 59), 'Confirmed', 100),
      makeOrder('inside', new Date(2026, 11, 1, 12), 'Confirmed', 200),
      makeOrder('after', new Date(2026, 11, 2), 'Confirmed', 300),
    ];

    expect(filterOrdersByDateRange(orders, start, end).map((order) => order.id)).toEqual([
      'inside',
    ]);
  });

  it('builds exact Gemini business metrics without including customer details', () => {
    const now = new Date(2026, 11, 9, 12);
    const todayOrder = makeOrder('today', new Date(2026, 11, 9, 10), 'Confirmed', 2400, 2);
    const yesterdayOrder = makeOrder('yesterday', new Date(2026, 11, 8, 10), 'Completed', 1200);
    const storeData = {
      settings: { storeName: 'Demo Store', discountPolicy: { maxAutoDiscountPercent: 10 } },
      orders: [
        todayOrder,
        yesterdayOrder,
        makeOrder('pending', new Date(2026, 11, 9, 11), 'Pending confirmation', 500),
      ],
      products: [],
      conversations: [],
    };

    const context = buildAssistantContext(storeData, now);
    expect(context.periods.today).toEqual({
      orderCount: 1,
      revenueInr: 2400,
      unitsSold: 2,
      discountSavingsInr: 100,
    });
    expect(context.periods.last7Days.orderCount).toBe(2);
    expect(context.periods.lastMonth.orderCount).toBe(0);
    expect(context.orderStatuses.pending).toBe(1);
    expect(JSON.stringify(context)).not.toContain('customerContact');
    expect(JSON.stringify(context)).not.toContain('deliveryAddress');
  });

  it('excludes pending and cancelled orders from product sales rankings', () => {
    const insights = computeBusinessInsights({
      products: [],
      orders: [
        makeOrder('confirmed', new Date(2026, 11, 1), 'Confirmed', 1200, 1),
        makeOrder('pending', new Date(2026, 11, 1), 'Pending confirmation', 9000, 8),
        makeOrder('cancelled', new Date(2026, 11, 1), 'Cancelled', 5000, 5),
      ],
      conversations: [],
    });

    expect(insights.topSellingProducts).toHaveLength(1);
    expect(insights.topSellingProducts[0].unitsSold).toBe(1);
  });

  it('starts new Firebase seller stores empty without demo discounts or orders', () => {
    const store = createEmptySellerState('Aryan Seller');
    expect(store.settings.storeName).toBe("Aryan's Apparel Store");
    expect(store.products).toEqual([]);
    expect(store.orders).toEqual([]);
    expect(store.conversations).toEqual([]);
    expect(store.settings.discountPolicy.campaigns).toEqual([]);

    store.settings.discountPolicy.maxAutoDiscountPercent = 1;
    expect(createEmptySellerState().settings.discountPolicy.maxAutoDiscountPercent).toBe(10);
  });
});
