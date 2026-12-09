import { useState } from 'react';
import { Check, Pause, Plus, Tag, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';

function createId() {
  return `discount-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
}

export default function DiscountsPage() {
  const { storeData, updateStore, showToast } = useStore();
  const campaigns = storeData.settings.discountPolicy?.campaigns || [];
  const maxPercent = Number(storeData.settings.discountPolicy?.maxAutoDiscountPercent ?? 10);
  const defaultMinimum = Number(storeData.settings.discountPolicy?.minOrderForDiscountInr ?? 0);
  const [form, setForm] = useState({
    code: '',
    label: '',
    discountPercent: '5',
    minOrderInr: '999',
    recommendation: 'recommended',
  });
  const [error, setError] = useState('');

  const saveCampaign = (event) => {
    event.preventDefault();
    const code = form.code.trim().toUpperCase().replace(/\s+/g, '');
    const label = form.label.trim();
    const discountPercent = Number(form.discountPercent);
    const minOrderInr = Number(form.minOrderInr);

    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
      setError('Use a promo code with 3–24 letters, numbers, hyphens, or underscores.');
      return;
    }
    if (!label || !Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > maxPercent) {
      setError(`Enter a label and a discount from 1% to ${maxPercent}%.`);
      return;
    }
    if (!Number.isFinite(minOrderInr) || minOrderInr < defaultMinimum) {
      setError(`The minimum order must be at least ₹${defaultMinimum.toLocaleString('en-IN')}.`);
      return;
    }
    if (campaigns.some((campaign) => campaign.code?.toUpperCase() === code)) {
      setError('A promo code with that name already exists.');
      return;
    }

    updateStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        discountPolicy: {
          ...prev.settings.discountPolicy,
          campaigns: [
            {
              id: createId(),
              code,
              label,
              discountPercent,
              minOrderInr: Math.round(minOrderInr),
              active: true,
              recommended: form.recommendation === 'recommended',
            },
            ...(prev.settings.discountPolicy?.campaigns || []),
          ],
        },
      },
    }));
    setForm({
      code: '',
      label: '',
      discountPercent: '5',
      minOrderInr: '999',
      recommendation: 'recommended',
    });
    setError('');
    showToast(`${code} is active and available to the AI agent.`);
  };

  const updateCampaign = (id, patch) => {
    updateStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        discountPolicy: {
          ...prev.settings.discountPolicy,
          campaigns: (prev.settings.discountPolicy?.campaigns || []).map((campaign) =>
            campaign.id === id ? { ...campaign, ...patch } : campaign
          ),
        },
      },
    }));
  };

  const removeCampaign = (id) => {
    updateStore((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        discountPolicy: {
          ...prev.settings.discountPolicy,
          campaigns: (prev.settings.discountPolicy?.campaigns || []).filter(
            (campaign) => campaign.id !== id
          ),
        },
      },
    }));
    showToast('Offer removed');
  };

  return (
    <div className="discount-layout">
      <section className="card">
        <span className="tag">AI-ready offers</span>
        <h2><Tag className="i" aria-hidden="true" /> Create a discount</h2>
        <p className="muted-copy">
          Recommended offers may be suggested when a shopper seems price-sensitive. Code-only offers
          are applied only after the customer enters the code in chat. All offers still respect the
          store limit and product minimum prices.
        </p>
        {error && <p className="err" role="alert">{error}</p>}
        <form onSubmit={saveCampaign}>
          <div className="grid g2" style={{ gap: 12 }}>
            <div className="fld">
              <label className="ws-label" htmlFor="discount-code">Promo code</label>
              <input
                id="discount-code"
                className="ws-input"
                value={form.code}
                onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
                placeholder="e.g. WEEKEND5"
                maxLength={24}
                required
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="discount-label">Offer name</label>
              <input
                id="discount-label"
                className="ws-input"
                value={form.label}
                onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))}
                placeholder="Weekend offer"
                maxLength={60}
                required
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="discount-percent">Discount (%)</label>
              <input
                id="discount-percent"
                type="number"
                min="1"
                max={maxPercent}
                step="0.5"
                className="ws-input"
                value={form.discountPercent}
                onChange={(event) =>
                  setForm((current) => ({ ...current, discountPercent: event.target.value }))
                }
                required
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="discount-minimum">Minimum order (₹)</label>
              <input
                id="discount-minimum"
                type="number"
                min="0"
                className="ws-input"
                value={form.minOrderInr}
                onChange={(event) =>
                  setForm((current) => ({ ...current, minOrderInr: event.target.value }))
                }
                required
              />
            </div>
            <div className="fld">
              <label className="ws-label" htmlFor="discount-recommendation">AI offer behavior</label>
              <select
                id="discount-recommendation"
                className="ws-select"
                value={form.recommendation}
                onChange={(event) =>
                  setForm((current) => ({ ...current, recommendation: event.target.value }))
                }
              >
                <option value="recommended">Recommended to price-sensitive shoppers</option>
                <option value="code-only">Code-only — customer must enter it</option>
              </select>
            </div>
          </div>
          <button type="submit" className="btn p"><Plus className="i" aria-hidden="true" /> Add offer</button>
        </form>
      </section>

      <section className="card">
        <h2>Seller offers <span className="bd info">{campaigns.length}</span></h2>
        {campaigns.length === 0 ? (
          <div className="empty">No offers yet. Add one above to make it available to the AI.</div>
        ) : (
          <div className="discount-list">
            {campaigns.map((campaign) => (
              <article className="discount-row" key={campaign.id}>
                <div className="discount-icon"><Tag className="i" aria-hidden="true" /></div>
                <div className="discount-details">
                  <b>{campaign.label}</b>
                  <span><code>{campaign.code}</code> · {campaign.discountPercent}% off · orders over ₹{Number(campaign.minOrderInr || 0).toLocaleString('en-IN')}</span>
                </div>
                <span className={`bd ${campaign.recommended === true ? 'ok' : 'info'}`}>
                  {campaign.recommended === true ? 'Recommended' : 'Code-only'}
                </span>
                <span className={`bd ${campaign.active === false ? 'mut' : 'ok'}`}>
                  {campaign.active === false ? 'Paused' : 'Active'}
                </span>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => updateCampaign(campaign.id, { recommended: campaign.recommended !== true })}
                  aria-label={`Mark ${campaign.code} as ${campaign.recommended === true ? 'code-only' : 'recommended'}`}
                >
                  {campaign.recommended === true ? 'Make code-only' : 'Recommend'}
                </button>
                <button
                  type="button"
                  className="btn sm"
                  onClick={() => updateCampaign(campaign.id, { active: campaign.active === false })}
                  aria-label={`${campaign.active === false ? 'Activate' : 'Pause'} ${campaign.code}`}
                >
                  {campaign.active === false ? <Check className="i" aria-hidden="true" /> : <Pause className="i" aria-hidden="true" />}
                  {campaign.active === false ? 'Activate' : 'Pause'}
                </button>
                <button
                  type="button"
                  className="btn sm d"
                  onClick={() => removeCampaign(campaign.id)}
                  aria-label={`Delete ${campaign.code}`}
                >
                  <Trash2 className="i" aria-hidden="true" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
