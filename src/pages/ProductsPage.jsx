import { useRef, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import ProductImage from '../components/ProductImage';
import { useDialogAccessibility } from '../hooks/useDialogAccessibility';

const MAX_PRODUCT_IMAGES = 5;
// Keep image payloads small so seller workspace updates stay quick on slower connections.
const MAX_COMPRESSED_IMAGE_BYTES = 80 * 1024;

function fileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

async function compressProductImage(file) {
  const source = await fileAsDataUrl(file);
  const image = new Image();
  image.src = source;
  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error(`Could not open ${file.name}.`));
  });
  const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.78, 0.66, 0.54, 0.42]) {
    const compressed = canvas.toDataURL('image/jpeg', quality);
    if (compressed.length * 0.75 <= MAX_COMPRESSED_IMAGE_BYTES) return compressed;
  }
  throw new Error(`${file.name} is too large to store. Choose a smaller image.`);
}

function totalProductStock(product) {
  return (product.variants || []).reduce((sum, v) => sum + Number(v.stock || 0), 0);
}

function productStockStatus(product, lowThreshold = 3) {
  const total = totalProductStock(product);
  if (total <= 0) return 'out';
  const hasLow = (product.variants || []).some((v) => v.stock <= lowThreshold);
  if (total <= lowThreshold * 2 || hasLow) return 'low';
  return 'ok';
}

function variantsToInputString(variants = []) {
  return variants.map((v) => `${v.color}/${v.size}:${v.stock}`).join(', ');
}

function parseVariantsInput(str = '') {
  const parsed = [];
  let invalid = false;
  str.split(',').forEach((chunk) => {
    const trimmed = chunk.trim();
    if (!trimmed) return;
    // Accepts "Blue/S:4" or "S:4"
    const m = trimmed.match(/^(?:([A-Za-z\s]+)\/)?([A-Za-z0-9]{1,6})\s*:\s*(\d{1,4})$/);
    if (m) {
      parsed.push({
        color: (m[1] || 'Standard').trim(),
        size: m[2].toUpperCase(),
        stock: Number(m[3]),
      });
    } else {
      invalid = true;
    }
  });
  return { parsed, invalid };
}

export default function ProductsPage() {
  const { storeData, updateStore, showToast } = useStore();
  const [query, setQuery] = useState('');
  const [stockFilter, setStockFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('All');

  const [editingProduct, setEditingProduct] = useState(null); // null | 'new' | product
  const [deleteTarget, setDeleteTarget] = useState(null);
  const dialogRef = useRef(null);
  const [formError, setFormError] = useState('');

  const [formState, setFormState] = useState({
    name: '',
    category: 'Hoodies',
    description: '',
    priceInr: '',
    marketPriceInr: '',
    minSellingPriceInr: '',
    imageUrl: '',
    imageUrls: [],
    variantsStr: '',
    deliveryAvailable: true,
  });

  useDialogAccessibility({
    open: Boolean(editingProduct || deleteTarget),
    dialogRef,
    onClose: () => {
      setEditingProduct(null);
      setDeleteTarget(null);
    },
  });

  const lowThreshold = storeData.settings.lowStockThreshold ?? 3;
  const categories = ['All', ...new Set(storeData.products.map((p) => p.category))];

  const filtered = storeData.products.filter((p) => {
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    const status = productStockStatus(p, lowThreshold);
    const matchesStock = stockFilter === 'all' || status === stockFilter;
    const matchesQuery =
      !query.trim() ||
      `${p.name} ${p.description} ${p.category}`.toLowerCase().includes(query.toLowerCase());
    return matchesCat && matchesStock && matchesQuery;
  });

  const openAddModal = () => {
    setFormError('');
    setFormState({
      name: '',
      category: 'Hoodies',
      description: '',
      priceInr: '1299',
      marketPriceInr: '1699',
      minSellingPriceInr: '1149',
      imageUrl: '',
      imageUrls: [],
      variantsStr: 'Black/S:4, Black/M:6, Black/L:5, Black/XL:3',
      deliveryAvailable: true,
    });
    setEditingProduct('new');
  };

  const openEditModal = (product) => {
    setFormError('');
    setFormState({
      name: product.name,
      category: product.category || 'Hoodies',
      description: product.description || '',
      priceInr: String(product.priceInr),
      marketPriceInr: String(product.marketPriceInr ?? product.priceInr),
      minSellingPriceInr: String(product.minSellingPriceInr ?? product.priceInr),
      imageUrl: product.imageUrl || '',
      imageUrls: product.imageUrls?.length ? product.imageUrls : (product.imageUrl ? [product.imageUrl] : []),
      variantsStr: variantsToInputString(product.variants),
      deliveryAvailable: product.deliveryAvailable !== false,
    });
    setEditingProduct(product);
  };

  const handleImageUpload = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    const remaining = MAX_PRODUCT_IMAGES - formState.imageUrls.length;
    if (files.length > remaining) {
      setFormError(`Choose up to ${MAX_PRODUCT_IMAGES} images total. ${remaining} slot${remaining === 1 ? '' : 's'} remaining.`);
      return;
    }
    if (files.some((file) => !file.type.startsWith('image/'))) {
      setFormError('Choose image files only.');
      return;
    }
    try {
      const uploads = await Promise.all(files.map(compressProductImage));
      setFormError('');
      setFormState((state) => ({ ...state, imageUrls: [...state.imageUrls, ...uploads] }));
    } catch (error) {
      setFormError(error.message || 'Could not process one of the selected images.');
    }
  };

  const handleSaveProduct = (e) => {
    e.preventDefault();
    setFormError('');
    const name = formState.name.trim();
    const price = Number(formState.priceInr);
    const marketPrice = Number(formState.marketPriceInr);
    const minSellingPrice = Number(formState.minSellingPriceInr);
    const { parsed, invalid } = parseVariantsInput(formState.variantsStr);

    if (name.length < 2) {
      setFormError('Please enter a product name (at least 2 characters).');
      return;
    }
    if (!Number.isFinite(price) || price <= 0 || price >= 1000000) {
      setFormError('Price must be a positive number in ₹ INR.');
      return;
    }
    if (!Number.isFinite(marketPrice) || marketPrice < price || marketPrice >= 1000000) {
      setFormError('Market price must be greater than or equal to the selling price.');
      return;
    }
    if (!Number.isFinite(minSellingPrice) || minSellingPrice <= 0 || minSellingPrice > price) {
      setFormError('Minimum selling price must be positive and no higher than the selling price.');
      return;
    }
    if (invalid || parsed.length === 0) {
      setFormError('Variants must follow "Color/Size:Stock" (e.g. Black/S:4, Black/M:6).');
      return;
    }

    const isNew = editingProduct === 'new';
    const hostedImage = formState.imageUrl.trim();
    const productImages = [...formState.imageUrls];
    if (hostedImage && !productImages.includes(hostedImage)) productImages.unshift(hostedImage);
    const nextProduct = {
      id: isNew ? `prod-${Date.now()}` : editingProduct.id,
      name,
      category: formState.category.trim() || 'Apparel',
      description: formState.description.trim(),
      priceInr: Math.round(price),
      marketPriceInr: Math.round(marketPrice),
      minSellingPriceInr: Math.round(minSellingPrice),
      imageUrl: hostedImage || productImages[0] || '',
      imageUrls: productImages,
      accentHex: isNew ? '#1f6bff' : editingProduct.accentHex || '#1f6bff',
      deliveryAvailable: formState.deliveryAvailable,
      variants: parsed,
    };

    const logEntry = {
      id: `log-prod-${Date.now()}`,
      timestamp: new Date().toTimeString().slice(0, 8),
      conversationId: 'seller-dashboard',
      customerName: 'Seller',
      toolName: isNew ? 'add_product' : 'update_product',
      status: 'completed',
      argsSummary: `name=${JSON.stringify(name)}, priceInr=${nextProduct.priceInr}`,
      resultSummary: `${isNew ? 'Added' : 'Updated'} ${name} in live catalogue.`,
    };

    updateStore((prev) => ({
      ...prev,
      products: isNew
        ? [nextProduct, ...prev.products]
        : prev.products.map((p) => (p.id === nextProduct.id ? nextProduct : p)),
      agentLogs: [logEntry, ...prev.agentLogs],
    }));

    setEditingProduct(null);
    showToast('Product saved. The AI agent uses it immediately.');
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    const removed = deleteTarget;
    updateStore((prev) => ({
      ...prev,
      products: prev.products.filter((p) => p.id !== removed.id),
    }));
    setDeleteTarget(null);
    showToast(`Deleted ${removed.name}`);
  };

  return (
    <>
      <div className="tb">
        <input
          type="search"
          className="ws-input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search products…"
          aria-label="Search products"
        />

        <select
          className="ws-select"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All categories' : cat}
            </option>
          ))}
        </select>

        <select
          className="ws-select"
          value={stockFilter}
          onChange={(e) => setStockFilter(e.target.value)}
          aria-label="Filter by stock level"
        >
          <option value="all">All stock levels</option>
          <option value="ok">In stock</option>
          <option value="low">Low stock</option>
          <option value="out">Out of stock</option>
        </select>

        <span className="sp" />

        <button type="button" className="btn p" onClick={openAddModal}>
          <Plus className="i" aria-hidden="true" />
          Add product
        </button>
      </div>

      <div className="pg">
        {filtered.length === 0 ? (
          <div className="empty" style={{ gridColumn: '1 / -1' }}>
            No products match. Try another filter or add a new clothing item.
          </div>
        ) : (
          filtered.map((product) => {
            const total = totalProductStock(product);
            const status = productStockStatus(product, lowThreshold);
            const colors = [...new Set((product.variants || []).map((v) => v.color))];

            return (
              <article key={product.id} className="card pc">
                <div className="pt">
                  <ProductImage
                    src={product.imageUrls?.[0] || product.imageUrl}
                    alt={product.name}
                    accentHex={product.accentHex}
                    className="h-full w-full"
                  />
                  {(product.imageUrls?.length || 0) > 1 && <span className="product-image-count">+{product.imageUrls.length - 1} photos</span>}
                </div>

                <div className="pb">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <h3>{product.name}</h3>
                    <div className="price-stack">
                      {product.marketPriceInr > product.priceInr && (
                        <del>₹{product.marketPriceInr.toLocaleString('en-IN')}</del>
                      )}
                      <b>₹{product.priceInr.toLocaleString('en-IN')}</b>
                      {product.marketPriceInr > product.priceInr && (
                        <span>
                          {Math.round(
                            ((product.marketPriceInr - product.priceInr) / product.marketPriceInr) * 100
                          )}% off market price
                        </span>
                      )}
                    </div>
                  </div>

                  <p>{product.description}</p>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {status === 'out' ? (
                      <span className="bd bad">✕ Out of stock</span>
                    ) : status === 'low' ? (
                      <span className="bd warn">! Low stock ({total} left)</span>
                    ) : (
                      <span className="bd ok">✓ In stock ({total})</span>
                    )}
                    {product.deliveryAvailable === false && (
                      <span className="bd mut">No delivery</span>
                    )}
                  </div>

                  <div className="sz" aria-label="Stock by size">
                    {(product.variants || []).map((v) => (
                      <i key={`${v.color}-${v.size}`} className={v.stock > 0 ? '' : 'z'}>
                        {v.size}: {v.stock}
                      </i>
                    ))}
                  </div>

                  <small style={{ color: 'var(--mute)' }}>
                    {product.category} · Colours: {colors.join(', ') || '—'}
                  </small>

                  <div style={{ display: 'flex', gap: 8, marginTop: 'auto', paddingTop: 4 }}>
                    <button
                      type="button"
                      className="btn sm"
                      onClick={() => openEditModal(product)}
                    >
                      <Pencil style={{ width: 14, height: 14 }} aria-hidden="true" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn sm d"
                      onClick={() => setDeleteTarget(product)}
                    >
                      <Trash2 style={{ width: 14, height: 14 }} aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>

      {/* Add / Edit Product Modal */}
      {editingProduct && (
        <div
          className="ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditingProduct(null);
          }}
        >
          <form
            ref={dialogRef}
            className="card md"
            onSubmit={handleSaveProduct}
            role="dialog"
            aria-modal="true"
            aria-label={editingProduct === 'new' ? 'Add product' : 'Edit product'}
          >
            <h2>{editingProduct === 'new' ? 'Add product' : 'Edit product'}</h2>
            {formError && (
              <p className="err" role="alert">
                {formError}
              </p>
            )}

            <div className="fld">
              <label className="ws-label" htmlFor="prod-name">
                Name
              </label>
              <input
                id="prod-name"
                className="ws-input"
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                maxLength={80}
              />
            </div>

            <div className="grid g2" style={{ gap: 12 }}>
              <div className="fld">
                <label className="ws-label" htmlFor="prod-cat">
                  Category
                </label>
                <input
                  id="prod-cat"
                  className="ws-input"
                  value={formState.category}
                  onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                />
              </div>
              <div className="fld">
                <label className="ws-label" htmlFor="prod-price">
                  Selling price (₹)
                </label>
                <input
                  id="prod-price"
                  type="number"
                  min="1"
                  className="ws-input"
                  value={formState.priceInr}
                  onChange={(e) => setFormState((s) => ({ ...s, priceInr: e.target.value }))}
                />
              </div>
              <div className="fld">
                <label className="ws-label" htmlFor="prod-market-price">
                  Market price (₹)
                </label>
                <input
                  id="prod-market-price"
                  type="number"
                  min="1"
                  className="ws-input"
                  value={formState.marketPriceInr}
                  onChange={(e) => setFormState((s) => ({ ...s, marketPriceInr: e.target.value }))}
                />
              </div>
              <div className="fld">
                <label className="ws-label" htmlFor="prod-floor-price">
                  Minimum selling price (₹)
                </label>
                <input
                  id="prod-floor-price"
                  type="number"
                  min="1"
                  className="ws-input"
                  value={formState.minSellingPriceInr}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, minSellingPriceInr: e.target.value }))
                  }
                />
                <small>The AI will not accept offers below this price per item.</small>
              </div>
            </div>

            <div className="fld">
              <label className="ws-label" htmlFor="prod-desc">
                Description
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                className="ws-textarea"
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                maxLength={200}
              />
            </div>

            <div className="fld">
              <label className="ws-label" htmlFor="prod-vars">
                Variants &amp; stock
              </label>
              <input
                id="prod-vars"
                className="ws-input"
                value={formState.variantsStr}
                onChange={(e) => setFormState((s) => ({ ...s, variantsStr: e.target.value }))}
              />
              <small>Format: Color/Size:Stock, e.g. Blue/S:4, Blue/M:6, Blue/L:8</small>
            </div>

            <div className="fld">
              <label className="ws-label" htmlFor="prod-img">Product photos (up to {MAX_PRODUCT_IMAGES})</label>
              <input id="prod-img" className="ws-input" type="file" accept="image/*" multiple onChange={handleImageUpload} disabled={formState.imageUrls.length >= MAX_PRODUCT_IMAGES} />
              <small>Images are resized and compressed before saving. You can also add a hosted image URL below.</small>
              {formState.imageUrls.length > 0 && <div className="product-image-previews">
                {formState.imageUrls.map((src, index) => <div className="product-image-preview" key={`${index}-${src.slice(0, 24)}`}>
                  <img src={src} alt={`Product photo ${index + 1}`} />
                  <button type="button" className="btn sm d" aria-label={`Remove photo ${index + 1}`} onClick={() => setFormState((state) => ({ ...state, imageUrls: state.imageUrls.filter((_, i) => i !== index) }))}>Remove</button>
                </div>)}
              </div>}
              <label className="ws-label" htmlFor="prod-img-url">Hosted image URL (optional)</label>
              <input id="prod-img-url" className="ws-input" value={formState.imageUrl} onChange={(e) => setFormState((s) => ({ ...s, imageUrl: e.target.value }))} placeholder="https://…" />
            </div>

            <div className="fld">
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={formState.deliveryAvailable}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, deliveryAvailable: e.target.checked }))
                  }
                />
                <span>Delivery available</span>
              </label>
            </div>

            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setEditingProduct(null)}>
                Cancel
              </button>
              <button type="submit" className="btn p">
                Save product
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirm Modal */}
      {deleteTarget && (
        <div
          className="ov"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
        >
          <div
            ref={dialogRef}
            className="card md"
            role="alertdialog"
            aria-modal="true"
            aria-label="Delete product"
            tabIndex={-1}
          >
            <h2>Delete {deleteTarget.name}?</h2>
            <p style={{ color: 'var(--mute)', margin: '0 0 16px' }}>
              The AI agent will stop offering this item immediately. Past orders are preserved.
            </p>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setDeleteTarget(null)}>
                Keep it
              </button>
              <button type="button" className="btn p" onClick={confirmDelete}>
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
