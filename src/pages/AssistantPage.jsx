import { useEffect, useRef, useState } from 'react';
import { Bot, CircleAlert, Send, Sparkles, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { buildAssistantContext } from '../services/analyticsService';

const QUICK_QUESTIONS = [
  'How much did I sell today?',
  'How are sales this month compared with last month?',
  'Which products need restocking?',
];

export default function AssistantPage() {
  const { storeData, user, setRoute, isFirebaseConfigured, isAgentThinking, liveAgentStep } =
    useStore();
  const [messages, setMessages] = useState([]);
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, sending]);

  const askGemini = async (event) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || sending) return;
    if (!user) {
      setError('Sign in with Google to use the Gemini-only assistant.');
      return;
    }

    const history = messages.slice(-10).map(({ role, text }) => ({ role, text }));
    setMessages((current) => [...current, { role: 'user', text: question }].slice(-20));
    setDraft('');
    setError('');
    setSending(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20_000);
    try {
      const idToken = await user.getIdToken();
      const response = await fetch('/.netlify/functions/assistant', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          question,
          history,
          context: buildAssistantContext(storeData),
        }),
      });
      const result = await response.json();
      if (!response.ok || typeof result.reply !== 'string') {
        throw new Error(result.error || `Gemini request failed (${response.status}).`);
      }
      setMessages((current) =>
        [...current, { role: 'model', text: result.reply }].slice(-20)
      );
    } catch (requestError) {
      setError(
        requestError.name === 'AbortError'
          ? 'Gemini took too long to respond. Please try again.'
          : requestError.message || 'Gemini could not answer right now.'
      );
    } finally {
      clearTimeout(timeoutId);
      setSending(false);
    }
  };

  const logs = storeData.agentLogs.slice(0, 100);

  return (
    <div className="assistant-layout">
      <section className="card assistant-chat" aria-label="Gemini business assistant">
        <div className="assistant-section-heading">
          <div>
            <span className="tag">Gemini only · read-only</span>
            <h2>Ask about your store</h2>
          </div>
          <Sparkles className="i" aria-hidden="true" />
        </div>
        <p className="muted-copy">
          Ask about sales, orders, stock, offers, or store trends. Answers use your business
          snapshot and never include customer contact details.
        </p>

        {!user && (
          <div className="assistant-signin">
            <p>
              {isFirebaseConfigured
                ? 'Sign in with Google to use Gemini. Demo mode stays on the offline customer-chat fallback.'
                : 'Set up Firebase and sign in with Google to enable this Gemini-only assistant.'}
            </p>
            <button type="button" className="btn p" onClick={() => setRoute('login')}>
              Sign in to continue
            </button>
          </div>
        )}

        <div className="assistant-transcript" role="log" aria-live="polite">
          {messages.length === 0 ? (
            <div className="assistant-empty">
              <Bot className="i" aria-hidden="true" />
              <p>Ask a business question to start a Gemini conversation.</p>
              <div className="assistant-prompts">
                {QUICK_QUESTIONS.map((question) => (
                  <button
                    type="button"
                    className="btn sm"
                    key={question}
                    onClick={() => setDraft(question)}
                    disabled={!user || sending}
                  >
                    {question}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message, index) => (
              <div
                className={`assistant-message ${message.role === 'user' ? 'user' : 'model'}`}
                key={`${message.role}-${index}`}
              >
                <b>{message.role === 'user' ? 'You' : 'Gemini'}</b>
                <p>{message.text}</p>
              </div>
            ))
          )}
          {sending && (
            <div className="assistant-message model" role="status">
              <b>Gemini</b>
              <p>Thinking…</p>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {error && (
          <p className="assistant-error" role="alert">
            <CircleAlert className="i" aria-hidden="true" />
            {error}
          </p>
        )}

        <form className="assistant-composer" onSubmit={askGemini}>
          <label className="sr-only" htmlFor="assistant-question">
            Ask Gemini about your store
          </label>
          <textarea
            id="assistant-question"
            className="ws-input"
            rows={2}
            maxLength={1000}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            placeholder="Ask about sales, stock, discounts…"
            disabled={!user || sending}
          />
          <button type="submit" className="btn p" disabled={!user || sending || !draft.trim()}>
            <Send className="i" aria-hidden="true" />
            Ask Gemini
          </button>
        </form>
        <div className="assistant-chat-footer">
          <span>Gemini answers only. No local or offline answer is used here.</span>
          {messages.length > 0 && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setMessages([]);
                setError('');
              }}
            >
              <Trash2 className="i" aria-hidden="true" />
              Clear chat
            </button>
          )}
        </div>
      </section>

      <section className="card assistant-activity" aria-label="AI agent activity logs">
        <div className="assistant-section-heading">
          <div>
            <span className="tag">Recent activity</span>
            <h2>AI agent logs</h2>
          </div>
          <span className="bd info">{storeData.agentLogs.length}</span>
        </div>
        {isAgentThinking && (
          <div className="log-item assistant-live">
            <b>Customer chat agent running</b>
            <p>{liveAgentStep || 'Verifying the latest customer request…'}</p>
          </div>
        )}
        {logs.length === 0 ? (
          <div className="empty">No agent actions have been recorded yet.</div>
        ) : (
          <div className="assistant-log-list">
            {logs.map((log) => (
              <article className="log-item" key={log.id}>
                <div className="assistant-log-meta">
                  <code>{log.toolName}()</code>
                  <span className={`bd ${log.status === 'blocked' ? 'bad' : 'info'}`}>
                    {log.status || 'completed'}
                  </span>
                </div>
                <p>{log.resultSummary}</p>
                <small>
                  {log.customerName || 'Store'} · {log.timestamp || 'Time unavailable'}
                </small>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
