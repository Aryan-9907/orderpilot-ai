import { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { updateOrderStatus } from '../services/orderService';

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
  const { storeData, updateStore, openConversation, showToast } = useStore();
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

  const openOrderConversation = (order) => {
    const conversation =
      storeData.conversations.find((item) => item.id === order.sourceConversationId) ||
      storeData.conversations.find(
        (item) =>
          order.customerContact &&
          item.customerHandle?.toLowerCase() === order.customerContact.toLowerCase()
      ) ||
      storeData.conversations.find(
        (item) => item.customerName?.toLowerCase() === order.customerName?.toLowerCase()
      );

    if (!conversation) {
      showToast('No customer conversation is linked to this order.');
      return;
    }

    openConversation(conversation.id);
  };

  return (
    <div>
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
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => openOrderConversation(order)}
                      aria-label={`Open ${order.customerName}'s deal chat`}
                    >
                      {order.customerName}
                    </button>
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
