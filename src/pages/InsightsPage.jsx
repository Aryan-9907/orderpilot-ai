import { Bot } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { computeBusinessInsights } from '../services/analyticsService';

function MetricCard({ title, children }) {
  return (
    <div className="card ins">
      <span className="tag">Actual data</span>
      <h2 style={{ margin: 0 }}>{title}</h2>
      {children}
    </div>
  );
}

export default function InsightsPage() {
  const { storeData } = useStore();
  const insights = computeBusinessInsights(storeData);

  const activeOrders = storeData.orders.filter((o) => o.status !== 'Cancelled');
  const completedSales = storeData.orders.filter((o) =>
    ['Confirmed', 'Processing', 'Completed'].includes(o.status)
  );
  const discountSavings = completedSales.reduce(
    (sum, order) => sum + Number(order.discountAmountInr || 0),
    0
  );
  const orderConversationIds = new Set(
    completedSales.map((order) => order.sourceConversationId).filter(Boolean)
  );
  const conversionRate = storeData.conversations.length
    ? Math.round((orderConversationIds.size / storeData.conversations.length) * 100)
    : 0;
  const revenuePerOrder = completedSales.length
    ? Math.round(
        completedSales.reduce((sum, order) => sum + Number(order.finalPriceInr || 0), 0) /
          completedSales.length
      )
    : 0;
  const revenueByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const nextDay = date.getTime() + 86400000;
    const revenue = completedSales
      .filter((order) => {
        const createdAt = Date.parse(order.createdAt || '');
        return Number.isFinite(createdAt) && createdAt >= date.getTime() && createdAt < nextDay;
      })
      .reduce((sum, order) => sum + Number(order.finalPriceInr || 0), 0);
    return {
      label: date.toLocaleDateString('en-IN', { weekday: 'short' }),
      revenue,
    };
  });
  const maxDayRevenue = Math.max(...revenueByDay.map((day) => day.revenue), 1);
  const customerMessages = storeData.conversations.flatMap((c) =>
    c.messages.filter((m) => m.sender === 'customer').map((m) => m.text.toLowerCase())
  );

  const countPattern = (re) => customerMessages.filter((t) => re.test(t)).length;
  const faqs = [
    ['Stock & availability', countPattern(/available|stock|have you|do you have/)],
    ['Sizes', countPattern(/\b(size|xl|xs|small|medium|large|s|m|l)\b/)],
    ['Discounts & pricing', countPattern(/discount|price|cost|off|%|cheaper/)],
    ['Delivery & cities', countPattern(/deliver|shipping|city|bhilai|raipur|mumbai|delhi/)],
  ]
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1]);

  const completionRate =
    insights.totalOrders > 0
      ? Math.round((activeOrders.length / insights.totalOrders) * 100)
      : 0;
  const avgOrderValue =
    activeOrders.length > 0
      ? Math.round(
          activeOrders.reduce((s, o) => s + (o.finalPriceInr || 0), 0) / activeOrders.length
        )
      : 0;

  const customerFrequency = {};
  activeOrders.forEach((o) => {
    customerFrequency[o.customerName] = (customerFrequency[o.customerName] || 0) + 1;
  });
  const repeatCustomers = Object.values(customerFrequency).filter((n) => n > 1).length;

  const topSize = Object.entries(insights.sizeDemand).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

  // Count unmet requests grouped by label
  const unmetMap = {};
  (storeData.unmetRequests || []).forEach((u) => {
    const key = u.productName || 'Requested item';
    unmetMap[key] = (unmetMap[key] || 0) + 1;
  });
  const unmetList = Object.entries(unmetMap).sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <p style={{ marginTop: 0, color: 'var(--mute)' }}>
        <span className="bd info">Actual data</span> cards are calculated strictly from your orders,
        chats, and live stock. <span className="bd warn">Recommendation</span> is generated from
        those counts by transparent rules.
      </p>

      <div className="grid kp">
        <div className="card k">
          <small>Net sales</small>
          <b>₹{insights.totalRevenueInr.toLocaleString('en-IN')}</b>
          <span>{insights.confirmedCount} confirmed, processing, or completed orders</span>
        </div>
        <div className="card k">
          <small>Average order value</small>
          <b>₹{revenuePerOrder.toLocaleString('en-IN')}</b>
          <span>Based on completed sales statuses</span>
        </div>
        <div className="card k">
          <small>Conversation-to-order rate</small>
          <b>{conversionRate}%</b>
          <span>{orderConversationIds.size} conversations with an order</span>
        </div>
        <div className="card k">
          <small>Discounts given</small>
          <b>₹{discountSavings.toLocaleString('en-IN')}</b>
          <span>Recorded savings on confirmed sales</span>
        </div>
      </div>

      <div className="grid big" style={{ marginTop: 16 }}>
        <section className="card ins">
          <span className="tag">Confirmed sales</span>
          <h2 style={{ margin: 0 }}>Revenue by day · last 7 days</h2>
          <div className="revenue-chart" role="img" aria-label="Daily confirmed revenue over the last 7 days">
            {revenueByDay.map((day) => (
              <div className="revenue-column" key={day.label}>
                <b>{day.revenue ? `₹${day.revenue.toLocaleString('en-IN')}` : '—'}</b>
                <div className="revenue-track">
                  <i style={{ height: `${Math.max((day.revenue / maxDayRevenue) * 100, day.revenue ? 8 : 0)}%` }} />
                </div>
                <small>{day.label}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="card ins">
          <span className="tag">From recorded orders</span>
          <h2 style={{ margin: 0 }}>Top products by revenue</h2>
          {insights.topSellingProducts.length === 0 ? (
            <div className="empty">No product sales recorded yet.</div>
          ) : (
            insights.topSellingProducts.slice(0, 5).map((product) => {
              const maxRevenue = Math.max(
                ...insights.topSellingProducts.map((item) => item.revenueInr),
                1
              );
              return (
                <div className="revenue-product" key={product.productId}>
                  <div>
                    <b>{product.productName}</b>
                    <span>{product.unitsSold} unit(s) · ₹{product.revenueInr.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="bar">
                    <i style={{ width: `${(product.revenueInr / maxRevenue) * 100}%` }} />
                  </div>
                </div>
              );
            })
          )}
        </section>
      </div>

      <div className="grid g2">
        <MetricCard title="Best-selling products">
          {!insights.hasSufficientData ? (
            <div className="empty">Insufficient data: no orders recorded yet.</div>
          ) : (
            insights.topSellingProducts.slice(0, 5).map((item) => (
              <div key={item.productId} className="row">
                <div className="g">{item.productName}</div>
                <b>
                  {item.unitsSold} sold · ₹{item.revenueInr.toLocaleString('en-IN')}
                </b>
              </div>
            ))
          )}
        </MetricCard>

        <MetricCard title="Low or out-of-stock variants">
          {insights.outOfStockVariants.length === 0 && insights.lowStockVariants.length === 0 ? (
            <div className="empty">All variants are well stocked ✓</div>
          ) : (
            [...insights.outOfStockVariants, ...insights.lowStockVariants].slice(0, 6).map((v) => (
              <div key={`${v.productId}-${v.color}-${v.size}`} className="row">
                <div className="g">
                  {v.productName} ({v.color} / {v.size})
                </div>
                <span className={`bd ${v.stock === 0 ? 'bad' : 'warn'}`}>
                  {v.stock === 0 ? '✕ 0 left' : `! ${v.stock} left`}
                </span>
              </div>
            ))
          )}
        </MetricCard>

        <MetricCard title="Frequently asked customer topics">
          {faqs.length === 0 ? (
            <div className="empty">Insufficient data: no customer messages recorded yet.</div>
          ) : (
            faqs.map(([label, count]) => (
              <div key={label} className="row">
                <div className="g">{label}</div>
                <b>{count} mentions</b>
              </div>
            ))
          )}
        </MetricCard>

        <MetricCard title="Requested while unavailable">
          {unmetList.length === 0 ? (
            <div className="empty">No unmet product requests recorded yet.</div>
          ) : (
            unmetList.slice(0, 5).map(([name, count]) => (
              <div key={name} className="row">
                <div className="g">{name}</div>
                <b>{count} request(s)</b>
              </div>
            ))
          )}
        </MetricCard>

        <MetricCard title="Order completion">
          {insights.totalOrders === 0 ? (
            <div className="empty">Insufficient data: no orders yet.</div>
          ) : (
            <>
              <div className="row">
                <div className="g">Orders not cancelled</div>
                <b>{completionRate}%</b>
              </div>
              <div className="row">
                <div className="g">Cancelled orders</div>
                <b>{insights.cancelledCount}</b>
              </div>
            </>
          )}
        </MetricCard>

        <MetricCard title="Purchasing patterns">
          {activeOrders.length === 0 ? (
            <div className="empty">Insufficient data: place an order first.</div>
          ) : (
            <>
              <div className="row">
                <div className="g">Average order value</div>
                <b>₹{avgOrderValue.toLocaleString('en-IN')}</b>
              </div>
              <div className="row">
                <div className="g">Repeat customers</div>
                <b>{repeatCustomers}</b>
              </div>
              <div className="row">
                <div className="g">Most ordered size</div>
                <b>{topSize}</b>
              </div>
            </>
          )}
        </MetricCard>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <span className="tag" style={{ color: 'var(--warn)' }}>
          Recommendation · rule-based
        </span>
        <h2 style={{ margin: '6px 0 0' }}>
          <Bot className="i" aria-hidden="true" />
          What to do next
        </h2>
        {insights.recommendations.length === 0 ? (
          <div className="empty" style={{ marginTop: 12 }}>
            Insufficient data for recommendations.
          </div>
        ) : (
          insights.recommendations.map((rec) => (
            <div key={rec.type} className="rec">
              {rec.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
