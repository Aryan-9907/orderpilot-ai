import { useEffect, useRef, useState } from 'react';
import { Archive, ChevronLeft, Plus, Send, Terminal } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductImage from '../components/ProductImage';
import { runSellerAgentTurn } from '../services/agentClient';

const SCENARIO_BUTTONS = [
  {
    label: 'Scenario 1a: Blue Hoodie (L) + Raipur',
    text: 'Hi! Is the Cobalt Blue Oversized Hoodie available in size L? Can you deliver to Raipur?',
  },
  {
    label: 'Scenario 1b: Confirm Order',
    text: 'Yes confirm! Rohan Sharma, @rohan.streetwear, 45 Civil Lines, Raipur',
  },
  {
    label: 'Scenario 2: Red Hoodie XL (Out of Stock)',
    text: 'Do you have the Crimson Red Oversized Hoodie in XL?',
  },
  {
    label: 'Scenario 3a: Ask 40% Off',
    text: 'Can I get 40% discount on the Midnight Black Boxy Hoodie?',
  },
  {
    label: 'Scenario 3b: Bulk 10 Tees (Escalate)',
    text: 'Need 10 Sage Green Heavyweight T-Shirts for our college fest with custom discount',
  },
];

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

function shortTime() {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export default function InboxPage() {
  const {
    storeData,
    updateStore,
    mode,
    user,
    selectedConversationId,
    setSelectedConversationId,
    isAgentThinking,
    setIsAgentThinking,
    setLiveAgentStep,
    setActiveTab,
    showToast,
  } = useStore();

  const [draftText, setDraftText] = useState('');
  const [sendAs, setSendAs] = useState('customer');
  const [newChatModal, setNewChatModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newHandle, setNewHandle] = useState('');
  const [mobileShowChat, setMobileShowChat] = useState(false);
  const logRef = useRef(null);

  const activeConv =
    storeData.conversations.find((c) => c.id === selectedConversationId) ||
    storeData.conversations[0] ||
    null;
  const isDealClosed = Boolean(activeConv?.closedAt || activeConv?.status === 'Closed');
  const sortedConversations = [...storeData.conversations].sort(
    (left, right) =>
      Number(Boolean(left.closedAt || left.status === 'Closed')) -
      Number(Boolean(right.closedAt || right.status === 'Closed'))
  );

  useEffect(() => {
    if (activeConv && !selectedConversationId) {
      setSelectedConversationId(activeConv.id);
    }
  }, [activeConv, selectedConversationId, setSelectedConversationId]);

  useEffect(() => {
    if (activeConv?.handlerMode === 'AI' && sendAs === 'seller') {
      setSendAs('customer');
    }
  }, [activeConv?.handlerMode, sendAs]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [activeConv?.messages?.length, isAgentThinking]);

  const selectConversation = (convId) => {
    setSelectedConversationId(convId);
    setMobileShowChat(true);
    updateStore((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId ? { ...c, unreadCount: 0 } : c
      ),
    }));
  };

  const toggleHandlerMode = (convId) => {
    const conv = storeData.conversations.find((c) => c.id === convId);
    if (!conv) return;
    const nextMode = conv.handlerMode === 'AI' ? 'HUMAN' : 'AI';
    const logEntry = {
      id: `log-mode-${Date.now()}`,
      timestamp: new Date().toTimeString().slice(0, 8),
      conversationId: conv.id,
      customerName: conv.customerName,
      toolName: nextMode === 'HUMAN' ? 'human_takeover' : 'resume_ai_agent',
      status: nextMode === 'HUMAN' ? 'escalated' : 'completed',
      argsSummary: `mode="${nextMode}"`,
      resultSummary:
        nextMode === 'HUMAN'
          ? `Seller took over ${conv.customerName}’s conversation.`
          : `Handed ${conv.customerName}’s conversation back to OrderPilot AI.`,
    };

    updateStore((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === convId
          ? {
              ...c,
              handlerMode: nextMode,
              status: nextMode === 'HUMAN' ? 'Human Takeover' : 'Active',
            }
          : c
      ),
      agentLogs: [logEntry, ...prev.agentLogs],
    }));

    showToast(
      nextMode === 'HUMAN'
        ? `Took over ${conv.customerName}’s chat`
        : `Handed ${conv.customerName}’s chat back to AI`
    );
  };

  const toggleDealClosed = (conv) => {
    const closed = Boolean(conv.closedAt || conv.status === 'Closed');
    const timestamp = new Date().toISOString();
    const logEntry = {
      id: `log-deal-${Date.now()}`,
      timestamp: new Date().toTimeString().slice(0, 8),
      conversationId: conv.id,
      customerName: conv.customerName,
      toolName: closed ? 'reopen_deal' : 'close_deal',
      status: 'completed',
      argsSummary: `customer="${conv.customerName}"`,
      resultSummary: closed
        ? `Reopened ${conv.customerName}’s conversation.`
        : `Closed ${conv.customerName}’s deal; moved it to the bottom of the inbox.`,
    };

    updateStore((prev) => ({
      ...prev,
      conversations: prev.conversations.map((item) =>
        item.id === conv.id
          ? {
              ...item,
              status: closed ? (item.handlerMode === 'HUMAN' ? 'Human Takeover' : 'Active') : 'Closed',
              closedAt: closed ? null : timestamp,
            }
          : item
      ),
      agentLogs: [logEntry, ...prev.agentLogs],
    }));
    showToast(closed ? 'Deal reopened' : 'Deal closed and moved to the bottom');
  };

  const handleSend = async (overrideText = null, overrideAs = null) => {
    if (!activeConv || isAgentThinking) return;
    if (activeConv.closedAt || activeConv.status === 'Closed') {
      showToast('Reopen this deal before sending another message.');
      return;
    }
    const text = String(overrideText ?? draftText).trim();
    if (!text) return;

    const senderRole = overrideAs || sendAs;
    if (overrideText === null) {
      setDraftText('');
    }

    const customerOrSellerMsg = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sender: senderRole === 'seller' ? 'seller' : 'customer',
      text,
      timestamp: shortTime(),
    };

    const updatedMessages = [...activeConv.messages, customerOrSellerMsg];
    const updatedConvSnapshot = {
      ...activeConv,
      messages: updatedMessages,
      lastMessageAt: new Date().toISOString(),
    };

    // Append message right away
    updateStore((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === activeConv.id
          ? {
              ...c,
              messages: updatedMessages,
              lastMessageAt: new Date().toISOString(),
              unreadCount: 0,
            }
          : c
      ),
    }));

    if (senderRole === 'seller') {
      showToast('Seller reply sent');
      return;
    }

    const aiEnabled = storeData.settings.aiAutoReply !== false;
    if (activeConv.handlerMode !== 'AI' || !aiEnabled) {
      const waitAlert = {
        id: `wa-wait-${Date.now()}`,
        type: 'escalation',
        title: `Customer Waiting — ${activeConv.customerName}`,
        message: `💬 *Message while AI is paused*\nCustomer: ${activeConv.customerName} (${activeConv.customerHandle})\nMessage: "${text.slice(0, 120)}"`,
        timestamp: shortTime(),
        read: false,
        relatedConversationId: activeConv.id,
      };
      updateStore((prev) => ({
        ...prev,
        whatsappAlerts: [waitAlert, ...prev.whatsappAlerts],
      }));
      showToast('AI is paused — WhatsApp alert sent', 'Open Alerts', () =>
        setActiveTab('whatsapp')
      );
      return;
    }

    // Run Gemini / 9-tool agent
    setIsAgentThinking(true);
    setLiveAgentStep(`Processing "${text.slice(0, 60)}"…`);

    try {
      const authToken = mode === 'seller' && user ? await user.getIdToken() : '';

      const result = await runSellerAgentTurn({
        conversation: updatedConvSnapshot,
        storeState: storeData,
        authToken,
        onStep: (step) => setLiveAgentStep(step),
      });

      const aiMsg = {
        id: `msg-ai-${Date.now()}`,
        sender: 'ai',
        text: result.replyText,
        timestamp: shortTime(),
        products: result.products || [],
        toolsUsed: result.toolsUsed || [],
        engine: result.engine || 'gemini-2.5-flash',
      };
      const turnLog = {
        id: `log-turn-${Date.now()}`,
        timestamp: new Date().toTimeString().slice(0, 8),
        conversationId: activeConv.id,
        customerName: activeConv.customerName,
        toolName: 'ai_response',
        status: result.escalated ? 'escalated' : 'completed',
        argsSummary: `engine=${JSON.stringify(aiMsg.engine)}`,
        resultSummary: result.fallbackReason
          ? `Offline fallback replied: ${result.fallbackReason}`
          : `Replied using ${aiMsg.engine}; ${result.toolsUsed?.length || 0} store tool(s) used.`,
      };

      updateStore((prev) => {
        const nextProducts =
          Array.isArray(result.updatedProducts) && result.updatedProducts.length > 0
            ? result.updatedProducts
            : prev.products;

        const nextOrders =
          result.newOrders?.length > 0
            ? [...result.newOrders, ...prev.orders]
            : prev.orders;

        const nextAlerts =
          result.newAlerts?.length > 0
            ? [...[...result.newAlerts].reverse(), ...prev.whatsappAlerts]
            : prev.whatsappAlerts;

        const nextLogs = [
          turnLog,
          ...[...(result.toolLogs || [])].reverse(),
          ...prev.agentLogs,
        ];

        const nextUnmet =
          result.unmetRequests?.length > 0
            ? [...result.unmetRequests, ...(prev.unmetRequests || [])]
            : prev.unmetRequests || [];

        return {
          ...prev,
          products: nextProducts,
          orders: nextOrders,
          whatsappAlerts: nextAlerts,
          agentLogs: nextLogs,
          unmetRequests: nextUnmet,
          conversations: prev.conversations.map((c) => {
            if (c.id !== activeConv.id) return c;
            return {
              ...c,
              handlerMode: result.escalated ? 'HUMAN' : c.handlerMode,
              status: result.escalated
                ? 'Escalated'
                : result.newOrders?.length > 0
                  ? 'Order Placed'
                  : 'Active',
              lastMessageAt: new Date().toISOString(),
              messages: [...c.messages, aiMsg],
            };
          }),
        };
      });

      if (result.fallbackReason) {
        showToast('Gemini is unavailable; this reply used the offline policy engine.');
      }

      if (result.newOrders?.length > 0) {
        const ord = result.newOrders[0];
        showToast(
          `Order #${ord.id} confirmed · WhatsApp seller alert sent`,
          'View Alert',
          () => setActiveTab('whatsapp')
        );
      } else if (result.escalated) {
        showToast(
          'Human handoff triggered · WhatsApp escalation sent',
          'View Alert',
          () => setActiveTab('whatsapp')
        );
      }
    } finally {
      setIsAgentThinking(false);
      setLiveAgentStep('');
    }
  };

  const createNewConversation = (e) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const cleanHandle = newHandle.trim() || `@${cleanName.toLowerCase().replace(/\s+/g, '.')}`;
    const newId = `conv-${Date.now()}`;
    const freshConv = {
      id: newId,
      customerName: cleanName,
      customerHandle: cleanHandle.startsWith('@') ? cleanHandle : `@${cleanHandle}`,
      avatarInitials: initials(cleanName),
      unreadCount: 0,
      handlerMode: 'AI',
      status: 'Active',
      lastMessageAt: new Date().toISOString(),
      messages: [
        {
          id: `msg-init-${Date.now()}`,
          sender: 'ai',
          text: `Hi ${cleanName.split(' ')[0]}! Welcome to ${storeData.settings.storeName}. Ask me about any clothing item, size, or delivery city.`,
          timestamp: shortTime(),
        },
      ],
    };

    updateStore((prev) => ({
      ...prev,
      conversations: [freshConv, ...prev.conversations],
    }));
    setSelectedConversationId(newId);
    setMobileShowChat(true);
    setNewName('');
    setNewHandle('');
    setNewChatModal(false);
    showToast(`Started chat with ${cleanName}`);
  };

  return (
    <>
      <div className={`card inb ${mobileShowChat && activeConv ? 'sc' : ''}`}>
        {/* Left Conversations List */}
        <div className="cl">
          <div className="cl-head">
            <b style={{ fontSize: 13.5 }}>Instagram DMs ({storeData.conversations.length})</b>
            <button
              type="button"
              className="btn sm"
              onClick={() => setNewChatModal(true)}
            >
              <Plus style={{ width: 14, height: 14 }} aria-hidden="true" />
              New chat
            </button>
          </div>

          {sortedConversations.map((conv) => {
            const lastMsg = conv.messages[conv.messages.length - 1];
            const isActive = activeConv?.id === conv.id;
            const closed = Boolean(conv.closedAt || conv.status === 'Closed');
            return (
              <button
                key={conv.id}
                type="button"
                className="ci"
                aria-current={isActive ? 'true' : undefined}
                onClick={() => selectConversation(conv.id)}
              >
                <div className="av" style={{ '--h': nameHue(conv.customerName) }}>
                  {conv.avatarInitials || initials(conv.customerName)}
                </div>
                <div className="g">
                  <b>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {conv.customerName}
                    </span>
                    <span className={`bd ${conv.handlerMode === 'AI' ? 'info' : 'warn'}`}>
                      {conv.handlerMode === 'AI' ? 'AI' : 'You'}
                    </span>
                    <span className={`bd ${closed ? 'mut' : conv.status === 'Escalated' ? 'warn' : 'ok'}`}>
                      {conv.status || 'Active'}
                    </span>
                  </b>
                  <p>{lastMsg?.text || 'No messages yet'}</p>
                </div>
                {conv.unreadCount > 0 && (
                  <span className="ur" aria-label={`${conv.unreadCount} unread`}>
                    {conv.unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Chat Panel */}
        <div className="cp">
          {!activeConv ? (
            <div className="empty" style={{ margin: 'auto', border: 0 }}>
              Select a conversation
              <br />
              <small>Pick a customer to view replies or test the Gemini agent.</small>
            </div>
          ) : (
            <>
              <div className="ch">
                <button
                  type="button"
                  className="ib bk"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Back to conversations"
                >
                  <ChevronLeft className="i" aria-hidden="true" />
                </button>

                <div className="av" style={{ '--h': nameHue(activeConv.customerName) }}>
                  {activeConv.avatarInitials || initials(activeConv.customerName)}
                </div>

                <div className="g">
                  <b>{activeConv.customerName}</b>
                  <small style={{ display: 'block', color: 'var(--mute)' }}>
                    {activeConv.customerHandle} · Instagram DM
                  </small>
                </div>

                <span className={`bd ${activeConv.handlerMode === 'AI' ? 'info' : 'warn'}`}>
                  {activeConv.handlerMode === 'AI' ? '◉ AI is handling' : '✋ You are handling'}
                </span>

                <button
                  type="button"
                  className="btn sm"
                  onClick={() => toggleHandlerMode(activeConv.id)}
                  disabled={isDealClosed}
                >
                  {activeConv.handlerMode === 'AI' ? 'Take over' : 'Hand back to AI'}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => toggleDealClosed(activeConv)}
                >
                  <Archive style={{ width: 14, height: 14 }} aria-hidden="true" />
                  {isDealClosed ? 'Reopen deal' : 'Close deal'}
                </button>

                <button
                  type="button"
                  className="btn sm"
                  onClick={() => setActiveTab('assistant')}
                  title="Open Gemini chat and AI activity"
                >
                  <Terminal style={{ width: 14, height: 14 }} aria-hidden="true" />
                  AI Assistant
                </button>
              </div>

              <div className="ms" ref={logRef} role="log" aria-live="polite">
                {activeConv.messages.map((msg) => {
                  const isCust = msg.sender === 'customer';
                  const isAI = msg.sender === 'ai';
                  const bubbleClass = isCust ? 'c' : isAI ? 'a' : 's';
                  const whoLabel = isCust
                    ? activeConv.customerName
                    : isAI
                      ? msg.engine
                        ? `OrderPilot AI · ${msg.engine === 'local-tool-engine' ? 'offline fallback' : 'Gemini'}`
                        : 'OrderPilot AI'
                      : 'You (Seller)';

                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isCust ? 'flex-start' : 'flex-end',
                      }}
                    >
                      <div className={`who ${isCust ? '' : 'r'}`}>
                        {isAI && <span className="who-bot-mark" aria-hidden="true" />}
                        <span>
                          {whoLabel} · {msg.timestamp}
                        </span>
                      </div>

                      <div className={`m ${bubbleClass}`}>
                        <div>{msg.text}</div>

                        {msg.products && msg.products.length > 0 && (
                          <div className="prod-cards">
                            {msg.products.map((prod) => (
                              <div key={prod.id} className="prod-card">
                                <ProductImage
                                  src={prod.imageUrl}
                                  alt={prod.name}
                                  accentHex={prod.accentHex}
                                  className="prod-card-img"
                                />
                                <b>{prod.name}</b>
                                <span>
                                  ₹{Number(prod.priceInr).toLocaleString('en-IN')} · {prod.badge}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                          <div className="tl" aria-label="Tools executed">
                            {msg.toolsUsed.map((tool) => (
                              <code key={tool}>⚙ {tool}</code>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isAgentThinking && (
                  <div className="ty" aria-label="AI agent is working">
                    <i />
                    <i />
                    <i />
                    <span>OrderPilot AI running store tools…</span>
                  </div>
                )}
              </div>

              {/* Quick-Test Scenario Buttons (Scenarios 1, 2, 3) */}
              <div className="chips" aria-label="Quick test scenarios">
                {SCENARIO_BUTTONS.map((sc) => (
                  <button
                    key={sc.label}
                    type="button"
                    disabled={isAgentThinking || isDealClosed}
                    onClick={() => handleSend(sc.text, 'customer')}
                  >
                    {sc.label}
                  </button>
                ))}
              </div>

              {/* Composer */}
              {isDealClosed ? (
                <div className="deal-closed-note" role="status">
                  This deal is closed. Reopen it to continue the conversation.
                </div>
              ) : <form
                className="cm"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
              >
                <label
                  htmlFor="inbox-send-as"
                  style={{ position: 'absolute', left: '-9999px' }}
                >
                  Send as
                </label>
                <select
                  id="inbox-send-as"
                  className="ws-select"
                  value={sendAs}
                  onChange={(e) => setSendAs(e.target.value)}
                  disabled={isDealClosed}
                >
                  <option value="customer">As customer</option>
                  {activeConv.handlerMode === 'HUMAN' && (
                    <option value="seller">As seller</option>
                  )}
                </select>

                <input
                  type="text"
                  className="ws-input"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder={
                    sendAs === 'seller'
                      ? 'Reply directly to customer as store owner…'
                      : 'Simulate a customer Instagram DM…'
                  }
                  maxLength={500}
                  aria-label="Message"
                  disabled={isDealClosed}
                />

                <button
                  type="submit"
                  className="btn p"
                  disabled={isAgentThinking || !draftText.trim()}
                  aria-label="Send message"
                >
                  <Send className="i" aria-hidden="true" />
                </button>
              </form>}
            </>
          )}
        </div>
      </div>

      {newChatModal && (
        <div
          className="ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) setNewChatModal(false);
          }}
        >
          <form className="card md" onSubmit={createNewConversation} role="dialog" aria-modal="true" aria-label="Start new customer chat">
            <h2>Start new customer DM</h2>
            <div className="fld">
              <label className="ws-label" htmlFor="new-cust-name">
                Customer Name
              </label>
              <input
                id="new-cust-name"
                className="ws-input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Priya Deshmukh"
                required
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="new-cust-handle">
                Instagram Handle (optional)
              </label>
              <input
                id="new-cust-handle"
                className="ws-input"
                value={newHandle}
                onChange={(e) => setNewHandle(e.target.value)}
                placeholder="e.g. @priya.styles"
              />
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setNewChatModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn p">
                Create Chat
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
