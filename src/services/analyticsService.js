const SALE_STATUSES = new Set(['Confirmed', 'Processing', 'Completed']);

function startOfLocalDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function startOfLocalMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function orderTime(order) {
  const timestamp = Date.parse(order.createdAt || '');
  return Number.isFinite(timestamp) ? timestamp : null;
}

export function filterOrdersByDateRange(orders = [], start = null, endExclusive = null) {
  const startTime = start instanceof Date ? start.getTime() : Number(start);
  const endTime = endExclusive instanceof Date ? endExclusive.getTime() : Number(endExclusive);
  const hasStart = start !== null && start !== undefined && Number.isFinite(startTime);
  const hasEnd = endExclusive !== null && endExclusive !== undefined && Number.isFinite(endTime);
  if (!hasStart && !hasEnd) return orders;

  return orders.filter((order) => {
    const time = orderTime(order);
    return (
      time !== null &&
      (!hasStart || time >= startTime) &&
      (!hasEnd || time < endTime)
    );
  });
}

function summarizeSales(orders, startTime, endTime) {
  let orderCount = 0;
  let revenueInr = 0;
  let unitsSold = 0;
  let discountSavingsInr = 0;

  for (const order of orders) {
    const time = orderTime(order);
    if (
      !SALE_STATUSES.has(order.status) ||
      time === null ||
      time < startTime ||
      time >= endTime
    ) {
      continue;
    }
    orderCount += 1;
    revenueInr += Number(order.finalPriceInr) || 0;
    unitsSold += Number(order.quantity) || 1;
    discountSavingsInr += Number(order.discountAmountInr) || 0;
  }

  return { orderCount, revenueInr, unitsSold, discountSavingsInr };
}

export function buildAssistantContext(storeData, now = new Date()) {
  const orders = storeData?.orders || [];
  const today = startOfLocalDay(now);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const last7Days = new Date(today);
  last7Days.setDate(last7Days.getDate() - 6);
  const last30Days = new Date(today);
  last30Days.setDate(last30Days.getDate() - 29);
  const thisMonth = startOfLocalMonth(now);
  const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const thisYear = new Date(now.getFullYear(), 0, 1);
  const last12Months = new Date(now.getFullYear(), now.getMonth() - 11, 1);
  const periods = {
    today: summarizeSales(orders, today.getTime(), tomorrow.getTime()),
    yesterday: summarizeSales(orders, yesterday.getTime(), today.getTime()),
    last7Days: summarizeSales(orders, last7Days.getTime(), tomorrow.getTime()),
    last30Days: summarizeSales(orders, last30Days.getTime(), tomorrow.getTime()),
    thisMonth: summarizeSales(orders, thisMonth.getTime(), tomorrow.getTime()),
    lastMonth: summarizeSales(orders, lastMonth.getTime(), thisMonth.getTime()),
    thisYear: summarizeSales(orders, thisYear.getTime(), tomorrow.getTime()),
    last12Months: summarizeSales(orders, last12Months.getTime(), tomorrow.getTime()),
    allTime: summarizeSales(orders, Number.NEGATIVE_INFINITY, tomorrow.getTime()),
  };

  const monthlySales = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const monthStart = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const nextMonth = new Date(monthStart.getFullYear(), monthStart.getMonth() + 1, 1);
    monthlySales.push({
      month: monthStart.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' }),
      ...summarizeSales(orders, monthStart.getTime(), nextMonth.getTime()),
    });
  }

  const productSales = new Map();
  for (const order of orders) {
    if (!SALE_STATUSES.has(order.status)) continue;
    const current = productSales.get(order.productId) || {
      name: String(order.productName || 'Product').slice(0, 80),
      unitsSold: 0,
      revenueInr: 0,
    };
    current.unitsSold += Number(order.quantity) || 1;
    current.revenueInr += Number(order.finalPriceInr) || 0;
    productSales.set(order.productId, current);
  }

  const threshold = Number(storeData?.settings?.lowStockThreshold ?? 3);
  const lowStockVariants = [];
  let variantCount = 0;
  let unitsInStock = 0;
  for (const product of storeData?.products || []) {
    for (const variant of product.variants || []) {
      const stock = Number(variant.stock) || 0;
      variantCount += 1;
      unitsInStock += stock;
      if (stock <= threshold && lowStockVariants.length < 12) {
        lowStockVariants.push({
          product: String(product.name || 'Product').slice(0, 80),
          color: String(variant.color || '').slice(0, 40),
          size: String(variant.size || '').slice(0, 12),
          stock,
        });
      }
    }
  }

  const conversations = storeData?.conversations || [];
  const discountPolicy = storeData?.settings?.discountPolicy || {};
  return {
    generatedAt: now.toISOString(),
    storeName: String(storeData?.settings?.storeName || 'Store').slice(0, 80),
    periods,
    monthlySales: monthlySales.map(({ discountSavingsInr, unitsSold, ...month }) => month),
    orderStatuses: orders.reduce(
      (counts, order) => {
        const status = {
          'Pending confirmation': 'pending',
          Confirmed: 'confirmed',
          Processing: 'processing',
          Completed: 'completed',
          Cancelled: 'cancelled',
        }[order.status];
        if (status) counts[status] += 1;
        return counts;
      },
      { pending: 0, confirmed: 0, processing: 0, completed: 0, cancelled: 0 }
    ),
    inventory: {
      productCount: (storeData?.products || []).length,
      variantCount,
      unitsInStock,
      lowStockVariants,
    },
    topProducts: [...productSales.values()]
      .sort((left, right) => right.revenueInr - left.revenueInr)
      .slice(0, 10),
    campaigns: (discountPolicy.campaigns || []).slice(0, 12).map((campaign) => ({
      code: String(campaign.code || '').slice(0, 24),
      label: String(campaign.label || '').slice(0, 80),
      discountPercent: Number(campaign.discountPercent) || 0,
      minimumOrderInr: Number(campaign.minOrderInr) || 0,
      active: campaign.active !== false,
      recommended: campaign.recommended === true,
    })),
    conversations: {
      total: conversations.length,
      aiHandled: conversations.filter((item) => item.handlerMode !== 'HUMAN').length,
      humanHandled: conversations.filter((item) => item.handlerMode === 'HUMAN').length,
      closed: conversations.filter((item) => item.closedAt || item.status === 'Closed').length,
    },
    policies: {
      maximumDiscountPercent: Number(discountPolicy.maxAutoDiscountPercent) || 0,
      lowStockThreshold: threshold,
      supportedDeliveryCities: (storeData?.settings?.deliveryCities || []).slice(0, 30),
    },
  };
}

export function computeBusinessInsights(storeData) {
  const products = storeData?.products || [];
  const orders = storeData?.orders || [];
  const conversations = storeData?.conversations || [];
  const threshold = storeData?.settings?.lowStockThreshold ?? 3;

  const activeOrders = orders.filter((o) => o.status !== 'Cancelled');
  const confirmedOrders = orders.filter((o) =>
    ['Confirmed', 'Processing', 'Completed'].includes(o.status)
  );
  const pendingOrders = orders.filter((o) => o.status === 'Pending confirmation');
  const cancelledOrders = orders.filter((o) => o.status === 'Cancelled');

  const totalRevenueInr = confirmedOrders.reduce((sum, o) => sum + (o.finalPriceInr || 0), 0);

  // Sales rankings exclude pending confirmations and cancelled orders.
  const productSalesMap = {};
  for (const ord of confirmedOrders) {
    if (!productSalesMap[ord.productId]) {
      productSalesMap[ord.productId] = {
        productId: ord.productId,
        productName: ord.productName,
        unitsSold: 0,
        revenueInr: 0,
      };
    }
    productSalesMap[ord.productId].unitsSold += ord.quantity || 1;
    productSalesMap[ord.productId].revenueInr += ord.finalPriceInr || 0;
  }

  const topSellingProducts = Object.values(productSalesMap).sort(
    (a, b) => b.unitsSold - a.unitsSold
  );

  // Low & zero-stock variants
  const lowStockVariants = [];
  const outOfStockVariants = [];
  let totalStockUnits = 0;

  for (const p of products) {
    for (const v of p.variants || []) {
      totalStockUnits += v.stock;
      if (v.stock === 0) {
        outOfStockVariants.push({ productId: p.id, productName: p.name, color: v.color, size: v.size, stock: 0 });
      } else if (v.stock <= threshold) {
        lowStockVariants.push({ productId: p.id, productName: p.name, color: v.color, size: v.size, stock: v.stock });
      }
    }
  }

  // Size demand across orders
  const sizeDemand = {};
  for (const ord of confirmedOrders) {
    sizeDemand[ord.size] = (sizeDemand[ord.size] || 0) + (ord.quantity || 1);
  }

  // Real data-backed recommendations (never fabricated!)
  const recommendations = [];
  if (orders.length === 0) {
    recommendations.push({
      type: 'insufficient_data',
      text: 'Insufficient order data yet to compute sales trends. Place or simulate orders in the Customer Inbox to unlock live insights.',
    });
  } else {
    if (topSellingProducts[0]) {
      recommendations.push({
        type: 'best_seller',
        text: `${topSellingProducts[0].productName} is your top seller with ${topSellingProducts[0].unitsSold} unit(s) sold (₹${topSellingProducts[0].revenueInr.toLocaleString('en-IN')}).`,
      });
    }
    if (outOfStockVariants.length > 0) {
      const sample = outOfStockVariants[0];
      recommendations.push({
        type: 'restock',
        text: `Urgent restock: ${sample.productName} (${sample.color} / ${sample.size}) has 0 units left. Customers asking for ${sample.size} are currently redirected to alternatives.`,
      });
    }
    const escalatedCount = conversations.filter((c) => c.handlerMode === 'HUMAN').length;
    if (escalatedCount > 0) {
      recommendations.push({
        type: 'escalation',
        text: `${escalatedCount} conversation(s) are waiting in Human Takeover mode (bulk or custom discount requests).`,
      });
    }
  }

  return {
    hasSufficientData: orders.length > 0,
    totalOrders: orders.length,
    confirmedCount: confirmedOrders.length,
    pendingCount: pendingOrders.length,
    cancelledCount: cancelledOrders.length,
    totalRevenueInr,
    totalStockUnits,
    topSellingProducts,
    lowStockVariants,
    outOfStockVariants,
    sizeDemand,
    recommendations,
  };
}
