import { useState } from 'react';
import { Terminal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { updateOrderStatus } from '../services/orderService';

const WORKFLOW_STEPS = [
  'Understand request',
  'Search catalogue',
  'Check inventory',
  'Verify price',
  'Check discount',
  'Check delivery',
  'Get confirmation',
  'Create order',
  'Notify seller',
];

function statusBadge(status) {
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

export default function OrdersPage() {
  const { storeData, updateStore, setShowLogsPanel, showToast } = useStore();
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = storeData.orders.filter((o) =>
    statusFilter === 'all' ? true : o.status === statusFilter
  );

  const handleStatusChange = (orderId, nextStatus) => {
    const res = updateOrderStatus(storeData, orderId, nextStatus);
    if (!res.ok) {
      showToast(res.error || 'Could not update order.');
      return;
    }

    const logEntry = {
      id: `log-ord-${Date.now()}`,
      timestamp: new Date().toTimeString().slice(0, 8),
      conversationId: 'seller-dashboard',
      customerName: 'Seller',
      toolName: 'update_order_status',
      status: 'completed',
      argsSummary: `orderId="${orderId}", status="${nextStatus}"`,
      resultSummary:
        nextStatus === 'Cancelled'
          ? `Order #${orderId} cancelled and inventory restored.`
          : `Order #${orderId} updated to ${nextStatus}.`,
    };

    const cancelAlert =
      nextStatus === 'Cancelled'
        ? [
            {
              id: `wa-cancel-${Date.now()}`,
              type: 'order_confirmed',
              title: `Order Cancelled — #${orderId}`,
              message: `↩️ *Order Cancelled — #${orderId}*\nInventory has been automatically restored.`,
              timestamp: new Date().toLocaleTimeString('en-IN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: true,
              }),
              read: false,
              relatedOrderId: orderId,
            },
          ]
        : [];

    updateStore({
      ...res.nextState,
      whatsappAlerts: [...cancelAlert, ...res.nextState.whatsappAlerts],
      agentLogs: [logEntry, ...res.nextState.agentLogs],
    });

    showToast(`#${orderId} → ${nextStatus}`);
  };

  return (
    <div>
      <div className="wf" aria-label="Autonomous 9-step agent workflow">
        {WORKFLOW_STEPS.map((step) => (
          <span key={step}>{step}</span>
        ))}
      </div>

      <div className="tb">
        <select
          className="ws-select"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter orders"
        >
          <option value="all">All orders ({storeData.orders.length})</option>
          <option value="Pending confirmation">Pending confirmation</option>
          <option value="Confirmed">Confirmed</option>
          <option value="Processing">Processing</option>
          <option value="Completed">Completed</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        <span className="sp" />
        <button type="button" className="btn p" onClick={() => setShowLogsPanel(true)}>
          <Terminal className="i" aria-hidden="true" />
          Show AI Logs
        </button>
      </div>

      <div className="card tw">
        {filtered.length === 0 ? (
          <div className="empty">No orders in this view.</div>
        ) : (
          <table className="ws-table">
            <thead>
              <tr>
                <th>Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Qty</th>
                <th>Total</th>
                <th>Source</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id}>
                  <td>
                    <b style={{ fontFamily: 'ui-monospace, Menlo, monospace', color: 'var(--acc)' }}>
                      {order.id}
                    </b>
                    <br />
                    <small style={{ color: 'var(--mute)' }}>{order.city || 'India'}</small>
                  </td>
                  <td>
                    <b>{order.customerName}</b>
                    <br />
                    <small style={{ color: 'var(--mute)' }}>{order.customerContact}</small>
                  </td>
                  <td>
                    {order.productName} ({order.color} / {order.size})
                  </td>
                  <td>
                    <b>{order.quantity}</b>
                  </td>
                  <td>
                    <b>₹{order.finalPriceInr.toLocaleString('en-IN')}</b>
                    {order.discountPercent > 0 && (
                      <>
                        <br />
                        <small style={{ color: 'var(--ok)' }}>{order.discountPercent}% off</small>
                      </>
                    )}
                  </td>
                  <td>
                    <span className="bd info">◉ AI agent</span>
                  </td>
                  <td>{statusBadge(order.status)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {order.status === 'Pending confirmation' && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => handleStatusChange(order.id, 'Confirmed')}
                        >
                          Confirm
                        </button>
                      )}
                      {order.status === 'Confirmed' && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => handleStatusChange(order.id, 'Processing')}
                        >
                          Process
                        </button>
                      )}
                      {(order.status === 'Confirmed' || order.status === 'Processing') && (
                        <button
                          type="button"
                          className="btn sm"
                          onClick={() => handleStatusChange(order.id, 'Completed')}
                        >
                          Complete
                        </button>
                      )}
                      {order.status !== 'Cancelled' && order.status !== 'Completed' && (
                        <button
                          type="button"
                          className="btn sm d"
                          onClick={() => handleStatusChange(order.id, 'Cancelled')}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
