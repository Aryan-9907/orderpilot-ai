import { MessageSquareText } from 'lucide-react';

export default function WhatsAppAlertMock({
  alerts = [],
  limit = 4,
  onOpenAlert,
  onOpenFullFeed,
}) {
  const visible = alerts.slice(0, limit);

  return (
    <div className="wa-shell">
      <div className="wa-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              background: 'rgba(255,255,255,.2)',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <MessageSquareText className="i" aria-hidden="true" />
          </span>
          <div>
            <b style={{ display: 'block', fontSize: 14 }}>OrderPilot AI Bot (WhatsApp Alerts)</b>
            <small style={{ fontSize: 11.5, opacity: 0.88 }}>
              Instant seller notifications · Orders, low stock &amp; escalations
            </small>
          </div>
        </div>
        {onOpenFullFeed && (
          <button
            type="button"
            onClick={onOpenFullFeed}
            className="btn sm"
            style={{
              background: 'rgba(255,255,255,.18)',
              color: '#fff',
              borderColor: 'rgba(255,255,255,.35)',
            }}
          >
            View all
          </button>
        )}
      </div>

      <div className="wa-feed">
        {visible.length === 0 ? (
          <div className="empty">No alerts yet ✓</div>
        ) : (
          visible.map((alert) => (
            <div key={alert.id} className={`wa-bubble ${alert.read ? '' : 'unread'}`}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <b style={{ fontSize: 13, color: 'var(--ok)' }}>{alert.title}</b>
                {!alert.read && <span className="bd ok">● New</span>}
              </div>
              <pre
                style={{
                  margin: '6px 0 4px',
                  whiteSpace: 'pre-wrap',
                  fontFamily: 'inherit',
                  fontSize: 12.5,
                  lineHeight: 1.48,
                }}
              >
                {alert.message}
              </pre>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
                <small style={{ color: 'var(--mute)', fontSize: 11 }}>{alert.timestamp}</small>
                {onOpenAlert && (alert.relatedOrderId || alert.relatedConversationId || alert.relatedProductId) && (
                  <button
                    type="button"
                    className="btn sm"
                    onClick={() => onOpenAlert(alert)}
                  >
                    Open
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
