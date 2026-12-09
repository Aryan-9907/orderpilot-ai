import { AlertTriangle, CheckCircle2, Clock, Terminal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

const STATUS_STYLE = {
  completed: {
    cls: 'bd ok',
    icon: CheckCircle2,
    label: '✓ Completed',
  },
  running: {
    cls: 'bd info',
    icon: Clock,
    label: '◔ Running',
  },
  escalated: {
    cls: 'bd warn',
    icon: AlertTriangle,
    label: '! Escalated',
  },
  blocked: {
    cls: 'bd bad',
    icon: AlertTriangle,
    label: '✕ Blocked by Policy',
  },
};

export default function ShowLogsPanel() {
  const {
    showLogsPanel,
    setShowLogsPanel,
    storeData,
    isAgentThinking,
    liveAgentStep,
    activeTab,
    selectedConversationId,
  } = useStore();

  if (!showLogsPanel) {
    return null;
  }

  const selectedConversation = storeData.conversations.find(
    (conversation) => conversation.id === selectedConversationId
  );
  const logs =
    activeTab === 'inbox' && selectedConversationId
      ? storeData.agentLogs.filter((log) => log.conversationId === selectedConversationId)
      : storeData.agentLogs;

  return (
    <aside aria-label="AI Agent Activity Logs" className="logs-drawer">
      <div className="logs-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            className="ki"
            style={{
              marginBottom: 0,
              width: 36,
              height: 36,
              '--c1': '#1f6bff',
              '--c2': '#12c2ff',
            }}
          >
            <Terminal className="i" aria-hidden="true" />
          </span>
          <div>
            <h2 style={{ margin: 0, fontSize: 15, fontWeight: 700 }}>
              {selectedConversation && activeTab === 'inbox'
                ? `${selectedConversation.customerName} · AI logs`
                : 'AI Execution Logs'}
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--mute)' }}>
              Real-time &amp; historical tool calls
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowLogsPanel(false)}
          aria-label="Close AI logs panel"
          className="ib"
          style={{ width: 34, height: 34 }}
        >
          <X className="i" aria-hidden="true" />
        </button>
      </div>

      <div className="logs-body">
        {isAgentThinking && (
          <div
            className="log-item"
            style={{
              borderColor: 'var(--acc)',
              background: 'color-mix(in srgb, var(--acc) 9%, var(--surf))',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--acc)', fontWeight: 700 }}>
              <Clock className="i" style={{ width: 15, height: 15 }} aria-hidden="true" />
              <span>Gemini Agent Executing Now…</span>
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 13 }}>
              {liveAgentStep || 'Inspecting customer intent and running verified store tools…'}
            </p>
          </div>
        )}

        {logs.length === 0 ? (
          <div className="empty">
            No AI actions logged yet. Send a customer message in the Inbox to watch the agent work.
          </div>
        ) : (
          logs.map((log) => {
            const cfg = STATUS_STYLE[log.status] || STATUS_STYLE.completed;
            const StatusIcon = cfg.icon;
            return (
              <div key={log.id} className="log-item">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <code>{log.toolName}()</code>
                  <span className={cfg.cls}>
                    <StatusIcon style={{ width: 12, height: 12 }} aria-hidden="true" />
                    {cfg.label}
                  </span>
                </div>
                <p style={{ margin: '8px 0 4px', fontWeight: 500 }}>{log.resultSummary}</p>
                <p
                  style={{
                    margin: 0,
                    fontFamily: 'ui-monospace, Menlo, monospace',
                    fontSize: 11.5,
                    color: 'var(--mute)',
                    wordBreak: 'break-word',
                  }}
                >
                  {log.argsSummary}
                </p>
                <div
                  style={{
                    marginTop: 8,
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 11.5,
                    color: 'var(--mute)',
                  }}
                >
                  <span>Customer: {log.customerName}</span>
                  <span>{log.timestamp}</span>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
