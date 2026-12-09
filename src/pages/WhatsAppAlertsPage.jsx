import { useState } from 'react';
import { AlertTriangle, Bell, CheckCheck, MessageCircle, Package, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import WhatsAppAlertMock from '../components/WhatsAppAlertMock';

const KIND_META = {
  order_confirmed: { label: 'Order', icon: ShoppingBag, badge: 'ok' },
  escalation: { label: 'Human needed', icon: MessageCircle, badge: 'warn' },
  low_stock: { label: 'Low stock', icon: Package, badge: 'bad' },
  failed: { label: 'Workflow', icon: AlertTriangle, badge: 'bad' },
};

export default function WhatsAppAlertsPage() {
  const { storeData, updateStore, setActiveTab, openConversation, showToast } = useStore();
  const [filter, setFilter] = useState('all');

  const markRead = (id) => {
    updateStore((prev) => ({
      ...prev,
      whatsappAlerts: prev.whatsappAlerts.map((a) => (a.id === id ? { ...a, read: true } : a)),
    }));
  };

  const markAllRead = () => {
    updateStore((prev) => ({
      ...prev,
      whatsappAlerts: prev.whatsappAlerts.map((a) => ({ ...a, read: true })),
    }));
    showToast('All alerts marked as read');
  };

  const openAlertTarget = (alert) => {
    markRead(alert.id);
    if (alert.relatedConversationId) {
      openConversation(alert.relatedConversationId);
    } else if (alert.relatedOrderId) {
      setActiveTab('orders');
    } else if (alert.relatedProductId) {
      setActiveTab('products');
    }
  };

  const filtered = storeData.whatsappAlerts.filter((a) => (filter === 'all' ? true : !a.read));

  return (
    <div className="grid" style={{ gap: 18 }}>
      <div className="tb" style={{ marginBottom: 0 }}>
        <select
          className="ws-select"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          aria-label="Filter notifications"
        >
          <option value="all">All alerts ({storeData.whatsappAlerts.length})</option>
          <option value="unread">
            Unread only ({storeData.whatsappAlerts.filter((a) => !a.read).length})
          </option>
        </select>
        <span className="sp" />
        <button type="button" className="btn p" onClick={markAllRead}>
          <CheckCheck className="i" aria-hidden="true" />
          Mark all as read
        </button>
      </div>

      <div className="grid big">
        {/* Structured Notification List (matching attached HTML notifications) */}
        <div className="card" style={{ padding: 0 }}>
          {filtered.length === 0 ? (
            <div className="empty" style={{ margin: 16 }}>
              You’re all caught up ✓
            </div>
          ) : (
            filtered.map((alert) => {
              const meta = KIND_META[alert.type] || {
                label: 'Alert',
                icon: Bell,
                badge: 'info',
              };
              const Icon = meta.icon;
              const relatedConversation = storeData.conversations.find(
                (conversation) => conversation.id === alert.relatedConversationId
              );
              return (
                <div key={alert.id} className={`nt ${alert.read ? '' : 'un'}`}>
                  <div className="ni">
                    <Icon className="i" aria-hidden="true" />
                  </div>
                  <div className="g">
                    <b>
                      <span>{alert.title}</span>
                      <span className={`bd ${meta.badge}`}>{meta.label}</span>
                      {!alert.read && <span className="bd info">● Unread</span>}
                    </b>
                    <pre>{alert.message}</pre>
                    <small style={{ color: 'var(--mute)' }}>{alert.timestamp}</small>
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {(alert.relatedOrderId || alert.relatedConversationId || alert.relatedProductId) && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => openAlertTarget(alert)}
                      >
                        {relatedConversation?.handlerMode === 'HUMAN' ? 'Open human DM' : alert.relatedConversationId ? 'Open DM' : 'View'}
                      </button>
                    )}
                    {!alert.read && (
                      <button
                        type="button"
                        className="btn sm"
                        onClick={() => markRead(alert.id)}
                      >
                        Mark read
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* WhatsApp-Style Live Preview Feed */}
        <WhatsAppAlertMock
          alerts={filtered}
          limit={6}
          onOpenAlert={openAlertTarget}
        />
      </div>
    </div>
  );
}
