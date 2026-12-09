import { Bot, Download, Printer } from 'lucide-react';
import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import {
  computeBusinessInsights,
  filterOrdersByDateRange,
} from '../services/analyticsService';

const SALE_STATUSES = new Set(['Confirmed', 'Processing', 'Completed']);
const DAY_MS = 86400000;

function dateInputValue(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseLocalDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return dateInputValue(date) === value ? date : null;
}

function getDateBounds(period, fromValue, toValue, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(today);
  end.setDate(end.getDate() + 1);
  if (period === 'all') return { start: null, end, valid: true };
  if (period === '12m') {
    return { start: new Date(now.getFullYear(), now.getMonth() - 11, 1), end, valid: true };
  }
  if (period === '30d' || period === '7d') {
    const start = new Date(today);
    start.setDate(start.getDate() - (period === '30d' ? 29 : 6));
    return { start, end, valid: true };
  }
  const start = parseLocalDate(fromValue);
  const to = parseLocalDate(toValue);
  if (!start || !to || start > to) return { start: null, end: null, valid: false };
  const endExclusive = new Date(to);
  endExclusive.setDate(endExclusive.getDate() + 1);
  return { start, end: endExclusive, valid: true };
}

function buildRevenueBuckets(orders, bounds, period, now = new Date()) {
  const end = bounds.end || new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  let start = bounds.start;
  if (!start) {
    const timestamps = orders
      .filter((order) => SALE_STATUSES.has(order.status))
      .map((order) => Date.parse(order.createdAt || ''))
      .filter(Number.isFinite);
    start = timestamps.length
      ? new Date(Math.min(...timestamps))
      : new Date(now.getFullYear(), now.getMonth() - 11, 1);
    start = new Date(start.getFullYear(), start.getMonth(), 1);
  }

  if (period === '12m') {
    return Array.from({ length: 12 }, (_, index) => {
      const bucketStart = new Date(start.getFullYear(), start.getMonth() + index, 1);
      const bucketEnd = new Date(bucketStart.getFullYear(), bucketStart.getMonth() + 1, 1);
      return makeRevenueBucket(orders, bucketStart, bucketEnd, 'month');
    });
  }

  const durationDays = Math.max(1, Math.ceil((end.getTime() - start.getTime()) / DAY_MS));
  const bucketCount =
    period === '7d'
      ? 7
      : period === '30d'
        ? 10
        : period === 'custom' && durationDays <= 31
          ? Math.min(12, durationDays)
          : Math.min(12, Math.max(1, Math.ceil(durationDays / 30)));
  const interval = (end.getTime() - start.getTime()) / bucketCount;
  return Array.from({ length: bucketCount }, (_, index) => {
    const bucketStart = new Date(start.getTime() + interval * index);
    const bucketEnd = new Date(start.getTime() + interval * (index + 1));
    return makeRevenueBucket(orders, bucketStart, bucketEnd, 'day');
  });
}

function makeRevenueBucket(orders, start, end, labelType) {
  const revenue = orders.reduce((sum, order) => {
    const timestamp = Date.parse(order.createdAt || '');
    return SALE_STATUSES.has(order.status) && Number.isFinite(timestamp) &&
      timestamp >= start.getTime() && timestamp < end.getTime()
      ? sum + (Number(order.finalPriceInr) || 0)
      : sum;
  }, 0);
  const label = start.toLocaleDateString(
    'en-IN',
    labelType === 'month' ? { month: 'short', year: '2-digit' } : { day: 'numeric', month: 'short' }
  );
  return { label, revenue };
}

function csvCell(value) {
  const text = String(value ?? '');
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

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
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const sixDaysAgo = new Date(today);
  sixDaysAgo.setDate(sixDaysAgo.getDate() - 6);
  const [period, setPeriod] = useState('7d');
  const [fromDate, setFromDate] = useState(dateInputValue(sixDaysAgo));
  const [toDate, setToDate] = useState(dateInputValue(today));
  const bounds = getDateBounds(period, fromDate, toDate, now);
  const periodOrders = bounds.valid
    ? filterOrdersByDateRange(storeData.orders, bounds.start, bounds.end)
    : [];
  const insights = computeBusinessInsights({ ...storeData, orders: periodOrders });

  const activeOrders = periodOrders.filter((order) => order.status !== 'Cancelled');
  const completedSales = periodOrders.filter((order) => SALE_STATUSES.has(order.status));
  const allCompletedSales = storeData.orders.filter((order) => SALE_STATUSES.has(order.status));
  const discountSavings = completedSales.reduce(
    (sum, order) => sum + Number(order.discountAmountInr || 0),
    0
  );
  const orderConversationIds = new Set(
    allCompletedSales.map((order) => order.sourceConversationId).filter(Boolean)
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
  const revenueByDay = bounds.valid
    ? buildRevenueBuckets(periodOrders, bounds, period, now)
    : [];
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

  const completionRate = periodOrders.length
    ? Math.round((activeOrders.length / periodOrders.length) * 100)
    : 0;
  const avgOrderValue =
    completedSales.length > 0
      ? Math.round(
          completedSales.reduce((sum, order) => sum + (order.finalPriceInr || 0), 0) /
            completedSales.length
        )
      : 0;

  const customerFrequency = {};
  completedSales.forEach((o) => {
    const key = o.customerName || 'Customer';
    customerFrequency[key] = (customerFrequency[key] || 0) + 1;
  });
  const repeatCustomers = Object.values(customerFrequency).filter((n) => n > 1).length;

  const topSize = Object.entries(insights.sizeDemand).sort((a, b) => b[1] - a[1])[0]?.[0] || '—';

  // Count unmet requests grouped by label
  const unmetMap = {};
  (storeData.unmetRequests || [])
    .filter((request) => {
      if (period === 'all') return true;
      const timestamp = Date.parse(request.timestamp || '');
      return bounds.valid && Number.isFinite(timestamp) &&
        timestamp >= bounds.start?.getTime() && timestamp < bounds.end?.getTime();
    })
    .forEach((u) => {
      const key = u.productName || 'Requested item';
      unmetMap[key] = (unmetMap[key] || 0) + 1;
    });
  const unmetList = Object.entries(unmetMap).sort((a, b) => b[1] - a[1]);

  const periodLabel =
    period === '7d'
      ? 'Last 7 days'
      : period === '30d'
        ? 'Last 30 days'
        : period === '12m'
          ? 'Last 12 months'
          : period === 'all'
            ? 'All time'
            : `${fromDate} to ${toDate}`;

  const exportCsv = () => {
    if (!bounds.valid) return;
    const rows = [
      ['Order ID', 'Date', 'Status', 'Product', 'Color', 'Size', 'Quantity', 'Revenue INR', 'Discount INR'],
      ...periodOrders.map((order) => [
        order.id,
        order.createdAt,
        order.status,
        order.productName,
        order.color,
        order.size,
        order.quantity,
        order.finalPriceInr,
        order.discountAmountInr || 0,
      ]),
    ];
    const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `orderpilot-insights-${period}-${dateInputValue(now)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div>
      <div className="card insights-controls">
        <div className="fld">
          <label className="ws-label" htmlFor="insights-period">Report period</label>
          <select
            id="insights-period"
            className="ws-select"
            value={period}
            onChange={(event) => setPeriod(event.target.value)}
          >
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="12m">Last 12 months</option>
            <option value="all">All time</option>
            <option value="custom">Custom date range</option>
          </select>
        </div>
        {period === 'custom' && (
          <>
            <div className="fld">
              <label className="ws-label" htmlFor="insights-from">From</label>
              <input
                id="insights-from"
                className="ws-input"
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(event) => setFromDate(event.target.value)}
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="insights-to">To</label>
              <input
                id="insights-to"
                className="ws-input"
                type="date"
                value={toDate}
                min={fromDate}
                max={dateInputValue(today)}
                onChange={(event) => setToDate(event.target.value)}
              />
            </div>
          </>
        )}
        <span className="insights-period-label">{periodLabel}</span>
      </div>

      {!bounds.valid && (
        <p className="err" role="alert">Choose a valid date range to view or export insights.</p>
      )}

      <p style={{ marginTop: 0, color: 'var(--mute)' }}>
        <span className="bd info">Actual data · {periodLabel}</span> sales metrics use recorded orders
        in this period. Inventory is a current snapshot; chat themes are all-time because older demo
        messages do not have dates. Recommendations are generated from recorded counts.
      </p>

      <div className="grid kp">
        <div className="card k">
          <small>Net sales</small>
          <b>₹{insights.totalRevenueInr.toLocaleString('en-IN')}</b>
          <span>{insights.confirmedCount} confirmed, processing, or completed orders · {periodLabel}</span>
        </div>
        <div className="card k">
          <small>Average order value</small>
          <b>₹{revenuePerOrder.toLocaleString('en-IN')}</b>
          <span>Based on completed sales statuses</span>
        </div>
        <div className="card k">
          <small>All-time conversation-to-order rate</small>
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
          <h2 style={{ margin: 0 }}>Revenue · {periodLabel}</h2>
          <div
            className="revenue-chart"
            style={{ gridTemplateColumns: `repeat(${Math.max(revenueByDay.length, 1)}, minmax(0, 1fr))` }}
            role="img"
            aria-label={`Confirmed revenue for ${periodLabel}`}
          >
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

        <MetricCard title="Current low or out-of-stock variants">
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

        <MetricCard title="All-time customer topics">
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

      <div className="card insights-export">
        <div>
          <h2>Export this report</h2>
          <p className="muted-copy">Order rows and sales metrics are limited to {periodLabel}.</p>
        </div>
        <div>
          <button type="button" className="btn" onClick={() => window.print()} disabled={!bounds.valid}>
            <Printer className="i" aria-hidden="true" />
            Save as PDF
          </button>
          <button type="button" className="btn p" onClick={exportCsv} disabled={!bounds.valid}>
            <Download className="i" aria-hidden="true" />
            Export CSV
          </button>
        </div>
      </div>
    </div>
  );
}
