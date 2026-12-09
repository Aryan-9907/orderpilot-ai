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

  // Top-selling products computed strictly from actual orders
  const productSalesMap = {};
  for (const ord of activeOrders) {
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
  for (const ord of activeOrders) {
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
