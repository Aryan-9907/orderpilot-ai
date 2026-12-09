import { useEffect, useRef, useState } from 'react';
import { UserRound } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useStore } from '../context/StoreContext';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';
import '../styles/landing.css';

const DEMO_QA = [
  'Is the Cobalt Blue Oversized Hoodie available in size L?',
  'Do you have the Crimson Red Oversized Hoodie in XL?',
  'Can I use WELCOME10 on the blue hoodie?',
  'How do I make a sooji recipe?',
];

const FEATURE_CARDS = [
  {
    tab: 'inbox',
    icon: '#msg',
    title: 'Smart Customer Inbox',
    description:
      'Every Instagram DM, comment and story reply lands in one unified inbox, understood, prioritised and answered in your brand voice.',
    chips: ['DMs', 'Story replies', 'Comments', 'Tone control'],
  },
  {
    tab: 'products',
    icon: '#box',
    title: 'Intelligent Product Catalogue',
    description:
      'Sizes, colours, prices and stock, all learned from your catalogue so the AI answers with accuracy, not guesses.',
    chips: ['Variants', 'Live stock', 'Pricing rules'],
  },
  {
    tab: 'orders',
    icon: '#bot',
    title: 'Autonomous Order Agent',
    description:
      'Collects details, confirms availability and closes the order, with human handoff when it matters.',
    chips: [],
  },
  {
    tab: 'overview',
    icon: '#grid',
    title: 'Seller Dashboard',
    description:
      'Orders, customers and conversations in one calm workspace. Review, edit or take over any chat in a click.',
    chips: ['Order pipeline', 'Customer profiles', 'Takeover'],
  },
  {
    tab: 'whatsapp',
    icon: '#bell',
    title: 'Seller Notifications',
    description:
      'Instant alerts for new orders, low stock and chats needing you. Nothing slips through.',
    chips: [],
  },
  {
    tab: 'insights',
    id: 'insights',
    icon: '#chart',
    title: 'Business Intelligence',
    description:
      'See best sellers, peak hours and lost-sale reasons. Understand what customers actually want.',
    chips: [],
  },
];

export default function LandingPage() {
  const { theme, toggleTheme } = useTheme();
  const {
    enterDemoMode,
    setRoute,
    user,
    setActiveTab,
    setSelectedConversationId,
    storeData,
    updateStore,
    showToast,
  } = useStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoMessages, setDemoMessages] = useState([]);
  const [demoConversation, setDemoConversation] = useState(null);
  const [demoDraft, setDemoDraft] = useState('');
  const [usedChips, setUsedChips] = useState({});
  const [isTyping, setIsTyping] = useState(false);
  const [chatCycle, setChatCycle] = useState(0);

  const rootRef = useRef(null);
  const heroRef = useRef(null);
  const mockRef = useRef(null);
  const pgRef = useRef(null);
  const demoChatRef = useRef(null);
  const demoDialogRef = useRef(null);

  useDialogAccessibility({
    open: demoModalOpen,
    dialogRef: demoDialogRef,
    onClose: () => setDemoModalOpen(false),
  });

  const goDashboardOrLogin = () => {
    if (user) {
      setActiveTab('overview');
      setRoute('workspace');
    } else {
      setRoute('login');
    }
  };

  const openDemoModal = () => {
    const conversationId = `conv-landing-${Date.now()}`;
    const greeting = {
      id: `msg-greeting-${conversationId}`,
      sender: 'ai',
      text: `Hi! I’m OrderPilot, the ${storeData.settings.storeName} sales assistant. Ask me about clothing, sizes, stock, delivery, or offers.`,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
    const conversation = {
      id: conversationId,
      customerName: 'Demo Customer',
      customerHandle: '@demo.customer',
      avatarInitials: 'DC',
      unreadCount: 0,
      handlerMode: 'AI',
      status: 'Active',
      lastMessageAt: new Date().toISOString(),
      messages: [greeting],
    };
    setDemoMessages([
      {
        id: greeting.id,
        sender: 'a',
        text: greeting.text,
      },
    ]);
    setDemoConversation(conversation);
    setSelectedConversationId(conversationId);
    updateStore((prev) => ({
      ...prev,
      conversations: [conversation, ...prev.conversations],
    }));
    setUsedChips({});
    setDemoDraft('');
    setIsTyping(false);
    setDemoModalOpen(true);
  };

  const sendDemoMessage = async (text, chipIndex = null) => {
    const cleanText = String(text || '').trim();
    if (!cleanText || isTyping || !demoConversation) return;
    if (chipIndex !== null) {
      if (usedChips[chipIndex]) return;
      setUsedChips((prev) => ({ ...prev, [chipIndex]: true }));
    }

    const customerMessage = {
      id: `msg-demo-customer-${Date.now()}`,
      sender: 'customer',
      text: cleanText,
      timestamp: new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      }),
    };
    const conversationWithCustomerMessage = {
      ...demoConversation,
      messages: [...demoConversation.messages, customerMessage],
      lastMessageAt: new Date().toISOString(),
    };
    setDemoConversation(conversationWithCustomerMessage);
    setDemoMessages((prev) => [
      ...prev,
      { id: customerMessage.id, sender: 'u', text: cleanText },
    ]);
    setDemoDraft('');
    if (demoConversation.handlerMode === 'HUMAN' || storeData.settings.aiAutoReply === false) {
      const alert = {
        id: `wa-demo-wait-${Date.now()}`,
        type: 'escalation',
        title: `Customer Waiting — ${demoConversation.customerName}`,
        message: `Customer: ${demoConversation.customerName} (${demoConversation.customerHandle})\nMessage: "${cleanText.slice(0, 120)}"`,
        timestamp: customerMessage.timestamp,
        read: false,
        relatedConversationId: demoConversation.id,
      };
      updateStore((prev) => ({
        ...prev,
        conversations: prev.conversations.map((conversation) =>
          conversation.id === demoConversation.id ? conversationWithCustomerMessage : conversation
        ),
        whatsappAlerts: [alert, ...prev.whatsappAlerts],
      }));
      setDemoConversation(conversationWithCustomerMessage);
      setDemoMessages((prev) => [
        ...prev,
        {
          id: `msg-demo-human-${Date.now()}`,
          sender: 'system',
          text: 'The store owner is handling this conversation and has been notified.',
        },
      ]);
      showToast('The store owner has been notified to reply.');
      return;
    }
    setIsTyping(true);

    try {
      const { runSellerAgentTurn } = await import('../services/agentClient');
      const result = await runSellerAgentTurn({
        conversation: conversationWithCustomerMessage,
        storeState: storeData,
        onStep: () => {},
      });
      const aiMessage = {
        id: `msg-demo-ai-${Date.now()}`,
        sender: 'ai',
        text: result.replyText,
        timestamp: new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: true,
        }),
        products: result.products || [],
        toolsUsed: result.toolsUsed || [],
        engine: result.engine || 'gemini-3.8-flash',
      };
      const completedConversation = {
        ...conversationWithCustomerMessage,
        handlerMode: result.escalated ? 'HUMAN' : 'AI',
        status: result.escalated ? 'Escalated' : result.newOrders?.length ? 'Order Placed' : 'Active',
        lastMessageAt: new Date().toISOString(),
        messages: [...conversationWithCustomerMessage.messages, aiMessage],
      };
      const turnLog = {
        id: `log-demo-turn-${Date.now()}`,
        timestamp: new Date().toTimeString().slice(0, 8),
        conversationId: completedConversation.id,
        customerName: completedConversation.customerName,
        toolName: 'ai_response',
        status: result.escalated ? 'escalated' : 'completed',
        argsSummary: `engine=${JSON.stringify(aiMessage.engine)}`,
        resultSummary: result.fallbackReason
          ? `Offline fallback replied: ${result.fallbackReason}`
          : `Replied using ${aiMessage.engine}; ${result.toolsUsed?.length || 0} store tool(s) used.`,
      };

      setDemoConversation(completedConversation);
      setDemoMessages((prev) => [
        ...prev,
        {
          id: aiMessage.id,
          sender: 'a',
          text: aiMessage.text,
          products: aiMessage.products,
          engine: aiMessage.engine,
        },
      ]);
      updateStore((prev) => ({
        ...prev,
        products:
          Array.isArray(result.updatedProducts) && result.updatedProducts.length > 0
            ? result.updatedProducts
            : prev.products,
        orders: result.newOrders?.length ? [...result.newOrders, ...prev.orders] : prev.orders,
        whatsappAlerts: result.newAlerts?.length
          ? [...[...result.newAlerts].reverse(), ...prev.whatsappAlerts]
          : prev.whatsappAlerts,
        agentLogs: [turnLog, ...[...(result.toolLogs || [])].reverse(), ...prev.agentLogs],
        unmetRequests: result.unmetRequests?.length
          ? [...result.unmetRequests, ...(prev.unmetRequests || [])]
          : prev.unmetRequests || [],
        conversations: prev.conversations.map((conversation) =>
          conversation.id === completedConversation.id ? completedConversation : conversation
        ),
      }));
      if (result.fallbackReason) {
        showToast('Gemini is unavailable; this reply used the offline policy engine.');
      }
    } catch (error) {
      showToast(error?.message || 'Could not send this message. Please try again.');
    } finally {
      setIsTyping(false);
    }
  };

  const handleChipClick = (idx, question) => sendDemoMessage(question, idx);

  const handleDemoSubmit = (event) => {
    event.preventDefault();
    sendDemoMessage(demoDraft);
  };

  useEffect(() => {
    if (demoChatRef.current) {
      demoChatRef.current.scrollTop = demoChatRef.current.scrollHeight;
    }
  }, [demoMessages, isTyping]);

  // Keep Escape available for the mobile menu while the demo dialog is closed.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !demoModalOpen) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [demoModalOpen]);

  // Scroll progress, hero parallax, reveal animations & stat counters
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tick = false;
    let mx = 0;
    let my = 0;

    const updateScroll = () => {
      tick = false;
      const y = window.scrollY;
      const h = document.documentElement.scrollHeight - window.innerHeight;
      if (pgRef.current) {
        pgRef.current.style.transform = `scaleX(${h > 0 ? y / h : 0})`;
      }
      if (mockRef.current) {
        mockRef.current.style.setProperty('--sy', `${(-Math.min(y, 700) * 0.07).toFixed(1)}px`);
        mockRef.current.style.setProperty('--mx', mx.toFixed(3));
        mockRef.current.style.setProperty('--my', my.toFixed(3));
      }
    };

    const reqUpdate = () => {
      if (!tick) {
        tick = true;
        requestAnimationFrame(updateScroll);
      }
    };

    window.addEventListener('scroll', reqUpdate, { passive: true });
    updateScroll();

    const heroEl = heroRef.current;
    const onPointerMove = (e) => {
      if (!heroEl) return;
      const r = heroEl.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      my = ((e.clientY - r.top) / r.height) * 2 - 1;
      reqUpdate();
    };
    if (!rm && heroEl) {
      heroEl.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    // Stat count-up animation
    const countUp = (b) => {
      if (!b || rm) return;
      const m = b.textContent.match(/^(\D*)(\d+)(\D*)$/);
      if (!m || Number(m[2]) < 2) return;
      const to = Number(m[2]);
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min((now - t0) / 1400, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        b.textContent = `${m[1]}${Math.round(to * eased)}${m[3]}`;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };

    // Intersection observer for reveal animations
    const reveals = root.querySelectorAll('.rv');
    let io;
    if ('IntersectionObserver' in window && !rm) {
      io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const target = entry.target;
            target.classList.add('on');
            io.unobserve(target);
            if (target.classList.contains('sc')) {
              countUp(target.querySelector('b'));
            }
            setTimeout(() => {
              target.style.transitionDelay = '0ms';
              target.classList.add('dn');
            }, 1500);
          });
        },
        { threshold: 0.12 }
      );
      reveals.forEach((el) => io.observe(el));
    } else {
      reveals.forEach((el) => el.classList.add('on'));
    }

    // Replay hero chat sequence periodically
    let timer;
    if (!rm) {
      timer = setInterval(() => {
        if (!document.hidden && window.scrollY < 600) {
          setChatCycle((c) => c + 1);
        }
      }, 14000);
    }

    return () => {
      window.removeEventListener('scroll', reqUpdate);
      if (heroEl) heroEl.removeEventListener('pointermove', onPointerMove);
      if (io) io.disconnect();
      if (timer) clearInterval(timer);
    };
  }, []);

  const renderAnimatedWords = (text, startIndex) =>
    text.split(' ').map((word, idx) => (
      <span key={`${word}-${idx}`}>
        <span className="w" style={{ '--w': startIndex + idx }}>
          {word}
        </span>{' '}
      </span>
    ));

  return (
    <div className="landing-root" ref={rootRef}>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      {/* Inline SVG Sprite Symbols */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <symbol id="msg" viewBox="0 0 24 24">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
          </symbol>
          <symbol id="box" viewBox="0 0 24 24">
            <path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8" />
          </symbol>
          <symbol id="bot" viewBox="0 0 24 24">
            <rect x="3" y="8" width="18" height="12" rx="3" />
            <path d="M12 8V4M8.5 14h.01M15.5 14h.01" />
          </symbol>
          <symbol id="chart" viewBox="0 0 24 24">
            <path d="M3 3v18h18M7 15l4-4 3 3 5-6" />
          </symbol>
          <symbol id="bell" viewBox="0 0 24 24">
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10 21h4" />
          </symbol>
          <symbol id="grid" viewBox="0 0 24 24">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <path d="M3 9h18M9 21V9" />
          </symbol>
          <symbol id="clock" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
          </symbol>
          <symbol id="zap" viewBox="0 0 24 24">
            <path d="M13 2L3 14h9l-1 8 10-12h-9z" />
          </symbol>
          <symbol id="ck" viewBox="0 0 24 24">
            <path d="M20 6L9 17l-5-5" />
          </symbol>
          <symbol id="ar" viewBox="0 0 24 24">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </symbol>
          <symbol id="br" viewBox="0 0 24 24">
            <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
          </symbol>
        </defs>
      </svg>

      {/* Navigation */}
      <nav aria-label="Primary navigation">
        <div className="wrap nv">
          <a href="#top" className="logo" aria-label="OrderPilot AI Home">
            <span className="mark" aria-hidden="true" />
            <span>OrderPilot AI</span>
          </a>

          <div className={`links ${menuOpen ? 'open' : ''}`} id="links" onClick={() => setMenuOpen(false)}>
            <a href="#features">Features</a>
            <a href="#how">How It Works</a>
            <a href="#insights">Insights</a>
            <a href="#why">Why Us</a>
          </div>

          <div className="nr">
            <button
              type="button"
              className="tgl"
              id="tg"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={theme === 'dark'}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            >
              <svg className="ic moon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
              </svg>
              <svg className="ic sun" viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </svg>
            </button>

            <button
              type="button"
              onClick={goDashboardOrLogin}
              className="lg"
              style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', font: 'inherit' }}
            >
              {user ? 'Dashboard' : 'Login'}
            </button>

            <button
              type="button"
              onClick={goDashboardOrLogin}
              className="btn p sm"
            >
              Get Started
            </button>

            <button
              type="button"
              className="burger"
              id="bg"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              aria-controls="links"
            >
              <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
        </div>
      </nav>

      <main id="main-content">
        {/* Hero */}
        <header className="hero" id="top" ref={heroRef}>
          <div className="wrap hg">
            <div>
              <span className="pill">
                <b>NEW</b>Autonomous order agent for Instagram
              </span>
              <h1>
                {renderAnimatedWords('Your AI Sales Employee.', 0)}
                <span className="grad">{renderAnimatedWords('Working 24/7.', 4)}</span>
              </h1>
              <p className="lead">
                From the first customer message to confirmed orders, let AI handle your sales while
                you focus on growing your business.
              </p>
              <div className="ctas">
                <button
                  type="button"
                  onClick={goDashboardOrLogin}
                  className="btn p"
                >
                  Get Started{' '}
                  <svg className="ic" aria-hidden="true">
                    <use href="#ar" />
                  </svg>
                </button>
                <button type="button" onClick={openDemoModal} className="btn">
                  <svg
                    className="ic"
                    viewBox="0 0 24 24"
                    style={{ width: 16, height: 16 }}
                    aria-hidden="true"
                  >
                    <path d="M7 4l13 8-13 8z" />
                  </svg>
                  Try Demo
                </button>
              </div>
              <div className="proof">
                <div className="proof-people" aria-hidden="true">
                  {[0, 1, 2].map((person) => (
                    <span className={`proof-person p${person + 1}`} key={person}>
                      <UserRound />
                    </span>
                  ))}
                </div>
                <span>Trusted by 2,400+ Instagram sellers</span>
              </div>
            </div>

            <div className="mock" ref={mockRef} aria-label="Interactive product preview">
              <div className="card phone">
                <div className="ph">
                  <div className="ig" aria-hidden="true">
                    <span />
                  </div>
                  <div>
                    <b>@linenhouse.co</b>
                    <small>Active now</small>
                  </div>
                </div>
                <div className="chat go" key={chatCycle}>
                  <div className="m u" style={{ animationDelay: '.5s' }}>
                    Hi! Do you have the linen shirt in olive, size M?
                  </div>
                  <div className="m a" style={{ animationDelay: '1.6s' }}>
                    Hi Sana! Yes, the Olive Linen Shirt (M) is in stock, ₹1,799. Want me to reserve
                    it?
                  </div>
                  <div className="m u" style={{ animationDelay: '2.8s' }}>
                    Yes please, deliver to Raipur
                  </div>
                  <div className="m o" style={{ animationDelay: '3.7s' }}>
                    <b>
                      <svg className="ic" style={{ width: 14, height: 14 }} aria-hidden="true">
                        <use href="#ck" />
                      </svg>
                      Order #4821 confirmed
                    </b>
                    <div>
                      <span>Linen Shirt × 1</span>
                      <span>₹1,799</span>
                    </div>
                    <div>
                      <span>Delivery</span>
                      <span>2–3 days</span>
                    </div>
                  </div>
                  <div className="tag" style={{ animationDelay: '4.1s' }}>
                    Replied by OrderPilot in 3s
                  </div>
                </div>
              </div>

              <div className="card dash">
                <div className="dt">
                  <div className="dh">
                    Seller dashboard<span className="live">Agent live</span>
                  </div>
                  <div className="kp">
                    <div>
                      <small>Orders today</small>
                      <b>148</b> <em>↑ 24%</em>
                    </div>
                    <div>
                      <small>Revenue</small>
                      <b>₹86k</b> <em>↑ 18%</em>
                    </div>
                    <div>
                      <small>Reply time</small>
                      <b>3s</b> <em>↓ 92%</em>
                    </div>
                  </div>
                  <svg
                    className="spark"
                    viewBox="0 0 300 70"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <path d="M0 58 C30 52 40 40 70 44 S110 30 140 32 S190 14 220 20 S270 6 300 8 V70 H0Z" />
                    <path
                      className="l"
                      d="M0 58 C30 52 40 40 70 44 S110 30 140 32 S190 14 220 20 S270 6 300 8"
                      fill="none"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="row">
                    <div className="th" aria-hidden="true">
                      <svg className="ic">
                        <use href="#box" />
                      </svg>
                    </div>
                    <span>
                      #4821 · Sana K.<small>Olive Linen Shirt · M</small>
                    </span>
                    <i className="bd">Confirmed</i>
                  </div>
                  <div className="row">
                    <div className="th" aria-hidden="true">
                      <svg className="ic">
                        <use href="#box" />
                      </svg>
                    </div>
                    <span>
                      #4820 · Rohan P.<small>Canvas Tote × 2</small>
                    </span>
                    <i className="bd">Packed</i>
                  </div>
                  <div className="row">
                    <div className="th" aria-hidden="true">
                      <svg className="ic">
                        <use href="#msg" />
                      </svg>
                    </div>
                    <span>
                      Inventory alert<small>Denim Jacket · 3 left</small>
                    </span>
                    <i className="bd w">Low stock</i>
                  </div>
                </div>
              </div>

              <div className="hmas" aria-hidden="true" />
              <div className="card toast go" key={`t-${chatCycle}`}>
                <div className="th" aria-hidden="true">
                  <svg className="ic">
                    <use href="#bell" />
                  </svg>
                </div>
                <div>
                  <b>New order · ₹1,799</b>
                  <small>Sent to your phone just now</small>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Value Strip */}
        <div className="strip">
          <div className="wrap rv">
            <div className="sg">
              <div>
                <svg className="ic" aria-hidden="true">
                  <use href="#clock" />
                </svg>
                <p style={{ margin: 0 }}>
                  <b>24/7 availability</b>
                  <span>Never miss a late-night DM again.</span>
                </p>
              </div>
              <div>
                <svg className="ic" aria-hidden="true">
                  <use href="#zap" />
                </svg>
                <p style={{ margin: 0 }}>
                  <b>Automated orders</b>
                  <span>From question to checkout, hands-free.</span>
                </p>
              </div>
              <div>
                <svg className="ic" aria-hidden="true">
                  <use href="#msg" />
                </svg>
                <p style={{ margin: 0 }}>
                  <b>Faster responses</b>
                  <span>Replies in seconds, not hours.</span>
                </p>
              </div>
              <div>
                <svg className="ic" aria-hidden="true">
                  <use href="#box" />
                </svg>
                <p style={{ margin: 0 }}>
                  <b>Smarter inventory</b>
                  <span>Live stock, never oversold.</span>
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Marquee */}
        <div className="mq" aria-hidden="true">
          <div>
            <span>Instagram DMs</span>
            <span>✦</span>
            <span>Order capture</span>
            <span>✦</span>
            <span>Live inventory</span>
            <span>✦</span>
            <span>Seller alerts</span>
            <span>✦</span>
            <span>Business insights</span>
            <span>✦</span>
            <span>Human handoff</span>
            <span>✦</span>
            <span>Instagram DMs</span>
            <span>✦</span>
            <span>Order capture</span>
            <span>✦</span>
            <span>Live inventory</span>
            <span>✦</span>
            <span>Seller alerts</span>
            <span>✦</span>
            <span>Business insights</span>
            <span>✦</span>
            <span>Human handoff</span>
            <span>✦</span>
          </div>
        </div>

        {/* Features Section */}
        <section id="features">
          <div className="wrap">
            <div className="hd rv">
              <span className="eyebrow">Features</span>
              <h2>
                Everything a sales team does, <span className="serif">around the clock.</span>
              </h2>
              <p className="sub">
                Six connected tools that turn Instagram conversations into orders, and orders into
                insight.
              </p>
            </div>
            <div className="fg">
              {FEATURE_CARDS.map((feat, idx) => (
                <button
                  key={feat.title}
                  type="button"
                  id={feat.id}
                  className="f rv"
                  style={{ transitionDelay: `${idx * 90}ms` }}
                  onClick={() => enterDemoMode(feat.tab)}
                  onPointerMove={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty('--x', `${e.clientX - r.left}px`);
                  }}
                >
                  <div className="fi" aria-hidden="true">
                    <svg className="ic">
                      <use href={feat.icon} />
                    </svg>
                  </div>
                  <h3>{feat.title}</h3>
                  <p>{feat.description}</p>
                  {feat.chips.length > 0 && (
                    <div className="chips">
                      {feat.chips.map((chip) => (
                        <i key={chip}>{chip}</i>
                      ))}
                    </div>
                  )}
                  <span className="f-cta">
                    Open {feat.title}{' '}
                    <svg className="ic" style={{ width: 14, height: 14 }} aria-hidden="true">
                      <use href="#ar" />
                    </svg>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how">
          <div className="wrap">
            <div className="hd c rv">
              <span className="eyebrow">How it works</span>
              <h2>
                From “Hi” to “Order confirmed” <span className="serif">in seconds.</span>
              </h2>
              <p className="sub">Five steps, fully automatic. You only step in when you want to.</p>
            </div>
            <div className="steps rv">
              {[
                { num: '01', icon: '#msg', title: 'Customer Message', desc: 'A shopper DMs your Instagram.' },
                { num: '02', icon: '#br', title: 'AI Understands', desc: 'Intent, product and size, decoded.' },
                { num: '03', icon: '#box', title: 'Checks Inventory', desc: 'Live stock and pricing verified.' },
                { num: '04', icon: '#ck', title: 'Confirms Order', desc: 'Details collected, order placed.' },
                { num: '05', icon: '#bell', title: 'Seller Notified', desc: 'You get the order, ready to ship.' },
              ].map((s, idx) => (
                <div key={s.num} className="st rv" style={{ transitionDelay: `${idx * 90}ms` }}>
                  <div className="sn" aria-hidden="true">
                    <svg className="ic">
                      <use href={s.icon} />
                    </svg>
                  </div>
                  <div>
                    <small>{s.num}</small>
                    <h4>{s.title}</h4>
                    <p>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Why OrderPilot AI */}
        <section id="why">
          <div className="wrap wg">
            <div className="rv">
              <span className="eyebrow">Why OrderPilot AI</span>
              <h2>
                Hire it like <span className="serif">an employee.</span>
              </h2>
              <p className="sub">Most chatbots answer questions. OrderPilot closes sales.</p>
              <ul className="ls">
                <li>
                  <span className="ck" aria-hidden="true">
                    <svg className="ic">
                      <use href="#ck" />
                    </svg>
                  </span>
                  <div>
                    <b>Sells, doesn’t just chat</b>
                    <span>Takes real orders end to end, not scripted replies.</span>
                  </div>
                </li>
                <li>
                  <span className="ck" aria-hidden="true">
                    <svg className="ic">
                      <use href="#ck" />
                    </svg>
                  </span>
                  <div>
                    <b>Sounds like you</b>
                    <span>Trained on your catalogue, policies and tone of voice.</span>
                  </div>
                </li>
                <li>
                  <span className="ck" aria-hidden="true">
                    <svg className="ic">
                      <use href="#ck" />
                    </svg>
                  </span>
                  <div>
                    <b>Set up in an afternoon</b>
                    <span>Connect Instagram, import products, go live.</span>
                  </div>
                </li>
                <li>
                  <span className="ck" aria-hidden="true">
                    <svg className="ic">
                      <use href="#ck" />
                    </svg>
                  </span>
                  <div>
                    <b>You stay in control</b>
                    <span>Approve, edit or take over any conversation anytime.</span>
                  </div>
                </li>
              </ul>
            </div>

            <div className="stats rv">
              <div className="sc d rv" style={{ transitionDelay: '0ms' }}>
                <b>3s</b>
                <span>Average first reply time</span>
              </div>
              <div className="sc rv" style={{ transitionDelay: '90ms' }}>
                <b className="grad">+31%</b>
                <span>More orders from existing traffic</span>
              </div>
              <div className="sc rv" style={{ transitionDelay: '180ms' }}>
                <b>24/7</b>
                <span>Coverage, holidays included</span>
              </div>
              <div className="sc rv" style={{ transitionDelay: '270ms' }}>
                <b>0</b>
                <span>Oversold items with live stock sync</span>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom CTA */}
        <div className="cta rv" id="cta">
          <div className="gp p1" aria-hidden="true">
            <b>Order #4823</b>
            <span>Confirmed · ₹2,400</span>
          </div>
          <div className="gp p2" aria-hidden="true">
            <b>Replied in 3s</b>
            <span>While you were asleep</span>
          </div>
          <div className="gp p3" aria-hidden="true">
            <b>+31% orders</b>
            <span>This month</span>
          </div>
          <div className="cmas" aria-hidden="true" />
          <h2>
            Stop Managing Messages. <span className="serif">Start Growing Your Business.</span>
          </h2>
          <p>Put your first AI sales employee to work today. No credit card required.</p>
          <div className="ctas" style={{ justifyContent: 'center' }}>
            <button type="button" onClick={goDashboardOrLogin} className="btn w">
              Get Started Free{' '}
              <svg className="ic" aria-hidden="true">
                <use href="#ar" />
              </svg>
            </button>
            <button type="button" onClick={() => enterDemoMode('inbox')} className="btn g">
              Try Live Sandbox
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer>
        <div className="wrap">
          <div className="fgrid">
            <div>
              <a href="#top" className="logo" style={{ opacity: 1 }}>
                <span className="mark" aria-hidden="true" />
                <span>OrderPilot AI</span>
              </a>
              <p style={{ marginTop: 14 }}>
                The autonomous AI sales employee for Instagram businesses.
              </p>
            </div>
            <div>
              <h5>Product</h5>
              <a href="#features">Features</a>
              <a href="#how">How It Works</a>
              <a href="#insights">Insights</a>
            </div>
            <div>
              <h5>Company</h5>
              <a href="#why">Why OrderPilot</a>
              <button type="button" onClick={() => enterDemoMode('overview')}>
                Live Demo Store
              </button>
              <button type="button" onClick={() => enterDemoMode('products')}>
                Clothing Catalogue
              </button>
            </div>
            <div>
              <h5>Account</h5>
              <button type="button" onClick={goDashboardOrLogin}>
                {user ? 'Seller Dashboard' : 'Login with Google'}
              </button>
              <button type="button" onClick={goDashboardOrLogin}>
                Get Started
              </button>
              <button type="button" onClick={() => enterDemoMode('settings')}>
                Store Policies
              </button>
            </div>
          </div>
          <div className="bt">
            <span>© 2026 OrderPilot AI. All rights reserved.</span>
            <span>Made for sellers who’d rather be selling.</span>
          </div>
        </div>
      </footer>

      {/* Quick Demo Modal */}
      <div
        ref={demoDialogRef}
        className={`dm ${demoModalOpen ? 'on' : ''}`}
        id="dm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-modal-title"
        aria-hidden={!demoModalOpen}
        tabIndex={-1}
        onClick={(e) => {
          if (e.target === e.currentTarget) setDemoModalOpen(false);
        }}
      >
        <div className="card">
          <div className="ph">
            <div className="ig" aria-hidden="true">
              <span />
            </div>
            <div>
              <b id="demo-modal-title">@linenhouse.co</b>
              <small>Live demo · talk to the AI</small>
            </div>
            <button
              type="button"
              className="x"
              onClick={() => setDemoModalOpen(false)}
              aria-label="Close demo dialog"
            >
              ×
            </button>
          </div>

          <div className="dc" ref={demoChatRef} aria-live="polite">
            {demoMessages.map((msg) => (
              <div key={msg.id} className={`b ${msg.sender}`}>
                {msg.engine && (
                  <small className="demo-engine">
                    {msg.engine === 'local-tool-engine' ? 'Offline policy engine' : 'Gemini'}
                  </small>
                )}
                {msg.text}
                {msg.products?.length > 0 && (
                  <div className="demo-products">
                    {msg.products.map((product) => (
                      <span key={product.id}>
                        {product.name} · ₹{Number(product.priceInr).toLocaleString('en-IN')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {isTyping && (
              <div className="b a ty" aria-label="AI is typing">
                <i />
                <i />
                <i />
              </div>
            )}
          </div>

          <div className="dq">
            {DEMO_QA.map((question, idx) => (
              <button
                key={question}
                type="button"
                className="chip"
                disabled={Boolean(usedChips[idx]) || isTyping}
                onClick={() => handleChipClick(idx, question)}
              >
                {question}
              </button>
            ))}
          </div>

          <form className="demo-composer" onSubmit={handleDemoSubmit}>
            <label className="sr-only" htmlFor="demo-message">Ask the store assistant</label>
            <input
              id="demo-message"
              className="ws-input"
              value={demoDraft}
              onChange={(event) => setDemoDraft(event.target.value)}
              placeholder="Ask about clothing, sizes, or offers…"
              maxLength={500}
              disabled={isTyping}
            />
            <button type="submit" className="btn p sm" disabled={isTyping || !demoDraft.trim()}>
              Send
            </button>
          </form>

          <div className="dm-foot">
            <span style={{ fontSize: 12, color: 'var(--mute)' }}>
              Want full AI + WhatsApp alerts + logs?
            </span>
            <button
              type="button"
              className="btn p sm"
              onClick={() => {
                setDemoModalOpen(false);
                enterDemoMode('inbox');
              }}
            >
              Open Full Workspace →
            </button>
          </div>
        </div>
      </div>

      {/* Scroll Progress Bar */}
      <div id="pg" ref={pgRef} aria-hidden="true" />
    </div>
  );
}
