import {
  AlertTriangle,
  BarChart3,
  Bell,
  Bot,
  Check,
  Package,
  ShoppingBag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { computeBusinessInsights } from '../services/analyticsService';

const DAY_MS = 86400000;

function initials(name = '') {
  return name
    .split(/\s+/)
    .map((w) => w[0] || '')
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function nameHue(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i += 1) {
    h = (h * 31 + name.charCodeAt(i)) % 360;
  }
  return h;
}

function orderStatusBadge(status) {
  switch (status) {
    case 'Completed':
      return <span className="bd ok">✓ Completed</span>;
    case 'Processing':
      return <span className="bd info">↗ Processing</span>;
    case 'Confirmed':
      return <span className="bd info">✓ Confirmed</span>;
    case 'Pending confirmation':
      return <span className="bd warn">◔ Pending</span>;
    case 'Cancelled':
      return <span className="bd bad">✕ Cancelled</span>;
    default:
      return <span className="bd mut">{status}</span>;
  }
}

function formatDateShort(isoStr) {
  const ts = Date.parse(isoStr || '');
  if (!Number.isFinite(ts)) return 'Recent';
  const mins = Math.round((Date.now() - ts) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  if (mins < 1440) return `${Math.round(mins / 60)}h ago`;
  return new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export default function OverviewPage() {
  const { storeData, setActiveTab, openConversation } = useStore();
  const { orders, products, conversations, agentLogs, settings } = storeData;
  const insights = computeBusinessInsights(storeData);

  const threshold = settings.lowStockThreshold ?? 3;
  const inStockProductsCount = products.filter((p) =>
    p.variants.some((v) => v.stock > 0)
  ).length;
  const lowStockProductsCount = products.filter((p) => {
    const sum = p.variants.reduce((s, v) => s + v.stock, 0);
    return sum <= threshold * 2 || p.variants.some((v) => v.stock <= threshold);
  }).length;

  const escalatedChats = conversations.filter((c) => c.handlerMode === 'HUMAN');
  const pendingOrders = orders.filter((o) => o.status === 'Pending confirmation');

  const kpis = [
    {
      label: 'Total orders',
      value: orders.length,
      sub: 'all recorded orders',
      icon: ShoppingBag,
      c1: '#1f6bff',
      c2: '#12c2ff',
    },
    {
      label: 'Confirmed',
      value: insights.confirmedCount,
      sub: 'incl. processing & completed',
      icon: Check,
      c1: '#0fae74',
      c2: '#3fe0a4',
    },
    {
      label: 'Pending',
      value: insights.pendingCount + escalatedChats.length,
      sub: 'need your action',
      icon: Bell,
      c1: '#ff7a14',
      c2: '#ffc23d',
    },
    {
      label: 'Revenue',
      value: `₹${insights.totalRevenueInr.toLocaleString('en-IN')}`,
      sub: 'excl. cancelled',
      icon: BarChart3,
      c1: '#7048ff',
      c2: '#b46bff',
    },
    {
      label: 'In stock',
      value: `${inStockProductsCount} / ${products.length}`,
      sub: `${insights.totalStockUnits} total units`,
      icon: Package,
      c1: '#06a9cf',
      c2: '#2fe0f0',
    },
    {
      label: 'Low stock',
      value: lowStockProductsCount,
      sub: `variants ≤ ${threshold} units`,
      icon: AlertTriangle,
      c1: '#ff3d86',
      c2: '#ff8fae',
    },
  ];

  // Last 7 days revenue chart data
  const days = [];
  const labels = [];
  for (let d = 6; d >= 0; d -= 1) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const startMs = start.getTime() - d * DAY_MS;
    const endMs = startMs + DAY_MS;
    const dayRev = orders
      .filter((o) => {
        if (o.status === 'Cancelled') return false;
        const ts = Date.parse(o.createdAt || '');
        return Number.isFinite(ts) && ts >= startMs && ts < endMs;
      })
      .reduce((sum, o) => sum + (o.finalPriceInr || 0), 0);
    days.push(dayRev);
    labels.push(new Date(startMs).toLocaleDateString('en-IN', { weekday: 'short' }));
  }

  const totalSevenDaySales = days.reduce((sum, value) => sum + value, 0);
  const bestDaySales = Math.max(...days, 0);
  const chartStart = new Date();
  chartStart.setHours(0, 0, 0, 0);
  chartStart.setDate(chartStart.getDate() - 6);
  const chartOrderCount = orders.filter((order) => {
    const timestamp = Date.parse(order.createdAt || '');
    return order.status !== 'Cancelled' && Number.isFinite(timestamp) && timestamp >= chartStart.getTime();
  }).length;
  const W = 600;
  const H = 190;
  const maxDay = Math.max(...days, 1);
  const pts = days.map((y, i) => [58 + (i * (W - 82)) / 6, H - 34 - (y / maxDay) * (H - 70)]);
  const linePath = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

  // Keep status colors and labels consistent across the distribution chart.
  const statusSlices = [
    ['Confirmed', 'Confirmed', '#1f6bff'],
    ['Processing', 'Processing', '#06a9cf'],
    ['Completed', 'Completed', '#0fae74'],
    ['Pending confirmation', 'Pending', '#ff9a1a'],
    ['Cancelled', 'Cancelled', '#ff3d86'],
  ];
  const totalOrdersCount = orders.length;
  const topProducts = insights.topSellingProducts.slice(0, 5);
  const maxUnits = topProducts[0]?.unitsSold || 1;

  return (
    <div className="grid" style={{ gap: 16 }}>
      {/* 6 KPI Cards */}
      <div className="grid kp">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card k">
              <div className="ki" style={{ '--c1': k.c1, '--c2': k.c2 }}>
                <Icon className="i" aria-hidden="true" />
              </div>
              <small>{k.label}</small>
              <b>{k.value}</b>
              <span>{k.sub}</span>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid big">
        <div className="card">
          <h2>
            Sales overview <span className="bd mut">last 7 days</span>
          </h2>
          <div className="sales-chart-summary">
            <div>
              <small>Revenue this week</small>
              <b>₹{totalSevenDaySales.toLocaleString('en-IN')}</b>
            </div>
            <div>
              <small>Best day</small>
              <b>₹{bestDaySales.toLocaleString('en-IN')}</b>
            </div>
            <div>
              <small>Orders</small>
              <b>{chartOrderCount}</b>
            </div>
          </div>
          {totalSevenDaySales === 0 && <p className="chart-note">No sales recorded in the last 7 days. Daily values are shown as ₹0.</p>}
            <svg
              className="sv"
              viewBox={`0 0 ${W} ${H}`}
              role="img"
              aria-label="Revenue over the last 7 days"
              style={{ width: '100%', height: 'auto' }}
            >
              <defs>
                <linearGradient id="op-lg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--acc)" stopOpacity="0.3" />
                  <stop offset="1" stopColor="var(--acc)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[0, 1, 2, 3].map((row) => {
                const y = 18 + row * 42;
                const value = Math.round((maxDay * (3 - row)) / 3);
                return (
                  <g key={row}>
                    <line x1="45" x2={W - 20} y1={y} y2={y} stroke="var(--line)" strokeDasharray="4 5" />
                    <text x="38" y={y + 4} textAnchor="end" fontSize="10" fill="var(--mute)">
                      ₹{value.toLocaleString('en-IN')}
                    </text>
                  </g>
                );
              })}
              <path
                d={`${linePath} L${pts[6][0]} ${H - 34} L${pts[0][0]} ${H - 34}Z`}
                fill="url(#op-lg)"
              />
              <path
                d={linePath}
                fill="none"
                stroke="var(--acc)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {pts.map((p, i) => (
                <g key={labels[i]}>
                  <circle
                    className="pt2"
                    cx={p[0]}
                    cy={p[1]}
                    r="4.5"
                    fill="var(--surf)"
                    stroke="var(--acc)"
                    strokeWidth="2.5"
                    tabIndex={0}
                  >
                    <title>{`${labels[i]}: ₹${days[i].toLocaleString('en-IN')}`}</title>
                  </circle>
                  <text
                    x={p[0]}
                    y={H - 10}
                    textAnchor="middle"
                    fontSize="11"
                    fill="var(--mute)"
                  >
                    {labels[i]}
                  </text>
                </g>
              ))}
            </svg>
            <div className="sales-day-values">
              {days.map((value, index) => (
                <div key={`${labels[index]}-${index}`}>
                  <small>{labels[index]}</small>
                  <b>₹{value.toLocaleString('en-IN')}</b>
                </div>
              ))}
            </div>
        </div>

        <div className="card">
          <h2>Order status</h2>
          {totalOrdersCount === 0 ? (
            <div className="empty">No orders yet</div>
          ) : (
            <div className="order-status-chart" role="img" aria-label={`Order status breakdown across ${totalOrdersCount} orders`}>
              {statusSlices.map(([statusKey, label, color]) => {
                const count = orders.filter((o) => o.status === statusKey).length;
                const percent = (count / totalOrdersCount) * 100;
                return (
                  <div className="status-chart-row" key={statusKey}>
                    <div className="status-chart-label">
                      <span><i style={{ background: color }} />{label}</span>
                      <b>{count} <small>({Math.round(percent)}%)</small></b>
                    </div>
                    <div className="status-chart-track">
                      <i style={{ width: `${percent}%`, background: color }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders + Top-Selling Products */}
      <div className="grid g2">
        <div className="card">
          <h2>
            Recent orders
            <button type="button" className="link-btn" onClick={() => setActiveTab('orders')}>
              View all
            </button>
          </h2>
          {orders.length === 0 ? (
            <div className="empty">No orders yet</div>
          ) : (
            orders.slice(0, 5).map((ord) => (
              <div key={ord.id} className="row">
                <div className="av" style={{ '--h': nameHue(ord.customerName) }}>
                  {initials(ord.customerName)}
                </div>
                <div className="g">
                  <b>{ord.customerName}</b>
                  <small>
                    {ord.id} · {ord.productName} ({ord.size}) · {formatDateShort(ord.createdAt)}
                  </small>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <b>₹{ord.finalPriceInr.toLocaleString('en-IN')}</b>
                  <br />
                  {orderStatusBadge(ord.status)}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <h2>Top-selling products</h2>
          {topProducts.length === 0 ? (
            <div className="empty">No sales yet</div>
          ) : (
            topProducts.map((tp) => (
              <div key={tp.productId} style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
                  <b>{tp.productName}</b>
                  <span>{tp.unitsSold} sold</span>
                </div>
                <div className="bar">
                  <i style={{ width: `${(tp.unitsSold / maxUnits) * 100}%` }} />
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Bottom 3 Cards */}
      <div className="grid g3">
        <div className="card">
          <h2>
            Recent conversations
            <button type="button" className="link-btn" onClick={() => setActiveTab('inbox')}>
              Open inbox
            </button>
          </h2>
          {conversations.slice(0, 4).map((conv) => {
            const lastMsg = conv.messages[conv.messages.length - 1];
            return (
              <button
                key={conv.id}
                type="button"
                className="row"
                style={{
                  width: '100%',
                  background: 'none',
                  borderLeft: 0,
                  borderRight: 0,
                  borderBottom: 0,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
                onClick={() => openConversation(conv.id)}
              >
                <div className="av" style={{ '--h': nameHue(conv.customerName) }}>
                  {conv.avatarInitials || initials(conv.customerName)}
                </div>
                <div className="g">
                  <b>{conv.customerName}</b>
                  <small style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {lastMsg?.text}
                  </small>
                </div>
                {conv.unreadCount > 0 && <span className="ur">{conv.unreadCount}</span>}
              </button>
            );
          })}
        </div>

        <div className="card">
          <h2>Pending customer requests</h2>
          {escalatedChats.length === 0 && pendingOrders.length === 0 ? (
            <div className="empty">Nothing waiting ✓</div>
          ) : (
            <>
              {escalatedChats.map((conv) => (
                <div key={conv.id} className="row">
                  <div className="g">
                    <b>{conv.customerName}</b>
                    <small>Needs human reply · {conv.status}</small>
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => openConversation(conv.id)}
                  >
                    Open
                  </button>
                </div>
              ))}
              {pendingOrders.map((ord) => (
                <div key={ord.id} className="row">
                  <div className="g">
                    <b>{ord.customerName}</b>
                    <small>Order {ord.id} pending confirmation</small>
                  </div>
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => setActiveTab('orders')}
                  >
                    Review
                  </button>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="card">
          <h2>
            <Bot className="i" aria-hidden="true" />
            AI agent activity
            <button type="button" className="link-btn" onClick={() => setActiveTab('assistant')}>
              AI Assistant
            </button>
          </h2>
          {agentLogs.length === 0 ? (
            <div className="empty">No agent logs yet</div>
          ) : (
            agentLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="row">
                <div className="g">
                  <b style={{ fontWeight: 500, fontSize: 13.5 }}>{log.resultSummary}</b>
                  <small>
                    <code>{log.toolName}()</code> · {log.timestamp}
                  </small>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
