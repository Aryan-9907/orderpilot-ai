import { useState } from 'react';
import { useStore } from '../context/StoreContext';

export default function SettingsPage() {
  const { storeData, updateStore, showToast } = useStore();
  const s = storeData.settings;

  const [form, setForm] = useState({
    storeName: s.storeName || '',
    instagramHandle: s.instagramHandle || '',
    allowBargaining: s.discountPolicy?.allowBargaining !== false,
    minOrderForDiscountInr: String(s.discountPolicy?.minOrderForDiscountInr ?? 999),
    maxAutoDiscountPercent: String(s.discountPolicy?.maxAutoDiscountPercent ?? 10),
    bulkOrderThresholdQty: String(s.discountPolicy?.bulkOrderThresholdQty ?? 5),
    freeDeliveryAboveInr: String(s.freeDeliveryAboveInr ?? 1499),
    deliveryFeeInr: String(s.deliveryFeeInr ?? 79),
    lowStockThreshold: String(s.lowStockThreshold ?? 3),
    deliveryCitiesStr: (s.deliveryCities || []).join(', '),
    aiAutoReply: s.aiAutoReply !== false,
    autoConfirmOrders: s.autoConfirmOrders !== false,
    handoffKeywords: s.handoffKeywords || 'refund, complaint, manager, human, damaged, custom, legal',
  });
  const [error, setError] = useState('');

  const handleSave = (e) => {
    e.preventDefault();
    setError('');

    const storeName = form.storeName.trim();
    const minOrd = Number(form.minOrderForDiscountInr);
    const maxDiscount = Number(form.maxAutoDiscountPercent);
    const bulkQty = Number(form.bulkOrderThresholdQty);
    const freeAbove = Number(form.freeDeliveryAboveInr);
    const fee = Number(form.deliveryFeeInr);
    const lowThresh = Number(form.lowStockThreshold);

    if (storeName.length < 2) {
      setError('Enter a valid business name.');
      return;
    }
    if (!Number.isInteger(bulkQty) || bulkQty < 2) {
      setError('Bulk order threshold must be at least 2 units.');
      return;
    }
    if ([minOrd, freeAbove, fee, lowThresh].some((v) => !Number.isFinite(v) || v < 0)) {
      setError('Amounts and stock thresholds must be 0 or greater.');
      return;
    }
    if (!Number.isFinite(maxDiscount) || maxDiscount < 0 || maxDiscount > 100) {
      setError('Maximum auto-discount must be between 0% and 100%.');
      return;
    }

    const deliveryCities = form.deliveryCitiesStr
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (deliveryCities.length === 0) {
      setError('Enter at least one delivery city.');
      return;
    }

    updateStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        storeName,
        instagramHandle: form.instagramHandle.trim() || '@store',
        deliveryCities,
        deliveryFeeInr: fee,
        freeDeliveryAboveInr: freeAbove,
        lowStockThreshold: lowThresh,
        aiAutoReply: form.aiAutoReply,
        autoConfirmOrders: form.autoConfirmOrders,
        handoffKeywords: form.handoffKeywords.slice(0, 220),
        discountPolicy: {
          ...prev.settings.discountPolicy,
          allowBargaining: form.allowBargaining,
          minOrderForDiscountInr: minOrd,
          maxAutoDiscountPercent: maxDiscount,
          bulkOrderThresholdQty: bulkQty,
          promoNote: `Up to ${maxDiscount}% auto-discount applies to orders above ₹${minOrd}, within product minimum selling prices. Bulk orders (${bulkQty}+ units) require seller approval.`,
        },
      },
    }));

    showToast('Settings saved. Policy & AI rules updated live.');
  };

  return (
    <form onSubmit={handleSave} className="grid g2">
      <div className="card">
        <h2>Business &amp; policies</h2>
        {error && (
          <p className="err" role="alert">
            {error}
          </p>
        )}

        <div className="fld">
          <label className="ws-label" htmlFor="st-name">
            Business name
          </label>
          <input
            id="st-name"
            className="ws-input"
            value={form.storeName}
            onChange={(e) => setForm((f) => ({ ...f, storeName: e.target.value }))}
            maxLength={50}
          />
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-ig">
            Instagram handle
          </label>
          <input
            id="st-ig"
            className="ws-input"
            value={form.instagramHandle}
            onChange={(e) => setForm((f) => ({ ...f, instagramHandle: e.target.value }))}
          />
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-min">
            Discount minimum (₹)
          </label>
          <input
            id="st-min"
            type="number"
            min="0"
            className="ws-input"
            value={form.minOrderForDiscountInr}
            onChange={(e) =>
              setForm((f) => ({ ...f, minOrderForDiscountInr: e.target.value }))
            }
          />
          <small>
            Active seller offers and product minimum prices are checked before the AI quotes a
            discount.
          </small>
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-max-discount">
            Maximum auto-discount (%)
          </label>
          <input
            id="st-max-discount"
            type="number"
            min="0"
            max="100"
            step="0.5"
            className="ws-input"
            value={form.maxAutoDiscountPercent}
            onChange={(e) =>
              setForm((f) => ({ ...f, maxAutoDiscountPercent: e.target.value }))
            }
          />
          <small>
            Campaigns above this limit receive an allowed counter-offer. Product minimum prices
            always take priority.
          </small>
        </div>

        <div className="grid g2" style={{ gap: 12 }}>
          <div className="fld">
            <label className="ws-label" htmlFor="st-free">
              Free delivery above (₹)
            </label>
            <input
              id="st-free"
              type="number"
              min="0"
              className="ws-input"
              value={form.freeDeliveryAboveInr}
              onChange={(e) =>
                setForm((f) => ({ ...f, freeDeliveryAboveInr: e.target.value }))
              }
            />
          </div>

          <div className="fld">
            <label className="ws-label" htmlFor="st-low">
              Low-stock threshold (units)
            </label>
            <input
              id="st-low"
              type="number"
              min="0"
              className="ws-input"
              value={form.lowStockThreshold}
              onChange={(e) =>
                setForm((f) => ({ ...f, lowStockThreshold: e.target.value }))
              }
            />
          </div>
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-cities">
            Delivery cities (comma separated)
          </label>
          <textarea
            id="st-cities"
            rows={2}
            className="ws-textarea"
            value={form.deliveryCitiesStr}
            onChange={(e) => setForm((f) => ({ ...f, deliveryCitiesStr: e.target.value }))}
          />
        </div>
      </div>

      <div className="card">
        <h2>AI configuration</h2>

        <div className="fld">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.aiAutoReply}
              onChange={(e) => setForm((f) => ({ ...f, aiAutoReply: e.target.checked }))}
            />
            <b>AI answers customers automatically</b>
          </label>
          <small>When off, incoming chats wait for you to reply.</small>
        </div>

        <div className="fld">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={form.allowBargaining}
              onChange={(e) => setForm((f) => ({ ...f, allowBargaining: e.target.checked }))}
            />
            <b>Allow automated bargaining within offer and product price limits</b>
          </label>
          <small>The AI only applies active seller offers and never sells below the product minimum price.</small>
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-bulk">
            Bulk order escalation threshold (units)
          </label>
          <input
            id="st-bulk"
            type="number"
            min="2"
            className="ws-input"
            value={form.bulkOrderThresholdQty}
            onChange={(e) => setForm((f) => ({ ...f, bulkOrderThresholdQty: e.target.value }))}
          />
          <small>Orders at or above this quantity escalate to Human Takeover.</small>
        </div>

        <div className="fld">
          <label className="ws-label" htmlFor="st-handoff">
            Hand-off keywords
          </label>
          <input
            id="st-handoff"
            className="ws-input"
            value={form.handoffKeywords}
            onChange={(e) => setForm((f) => ({ ...f, handoffKeywords: e.target.value }))}
          />
          <small>Messages containing these words pause AI and alert you on WhatsApp.</small>
        </div>

        <button type="submit" className="btn p">
          Save settings
        </button>
      </div>
    </form>
  );
}
