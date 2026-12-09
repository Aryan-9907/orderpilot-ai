const SIZE_ALIASES = {
  s: 'S',
  small: 'S',
  m: 'M',
  medium: 'M',
  med: 'M',
  l: 'L',
  large: 'L',
  xl: 'XL',
  'extra large': 'XL',
  'x-large': 'XL',
};

export function normalizeSize(size) {
  if (!size) return '';
  const cleaned = String(size).trim().toLowerCase();
  return SIZE_ALIASES[cleaned] || String(size).trim().toUpperCase();
}

export function searchProducts(products = [], query = '', category = '') {
  const q = String(query || '').trim().toLowerCase();
  const cat = String(category || '').trim().toLowerCase();

  return products.filter((product) => {
    if (cat && cat !== 'all' && product.category.toLowerCase() !== cat) {
      return false;
    }
    if (!q) return true;

    const haystack = [
      product.id,
      product.name,
      product.category,
      product.description,
      ...(product.variants || []).map((v) => `${v.color} ${v.size}`),
    ]
      .join(' ')
      .toLowerCase();

    const tokens = q.split(/\s+/).filter(Boolean);
    return tokens.every((tok) => haystack.includes(tok));
  });
}

export function checkInventory(products = [], productQueryOrId = '', color = '', size = '') {
  const needle = String(productQueryOrId || '').trim().toLowerCase();
  const normColor = String(color || '').trim().toLowerCase();
  const normSize = normalizeSize(size);

  let product = products.find((p) => p.id.toLowerCase() === needle);
  if (!product && needle) {
    const matches = searchProducts(products, needle);
    product = matches[0] || null;
  }

  if (!product) {
    return {
      found: false,
      available: false,
      stock: 0,
      message: 'Product not found in catalogue.',
    };
  }

  const variants = product.variants || [];
  let matchingVariants = variants;

  if (normColor) {
    matchingVariants = matchingVariants.filter((v) => v.color.toLowerCase() === normColor);
  }
  if (normSize) {
    matchingVariants = matchingVariants.filter((v) => normalizeSize(v.size) === normSize);
  }

  if (matchingVariants.length === 0) {
    return {
      found: true,
      available: false,
      stock: 0,
      product,
      availableVariants: variants.filter((v) => v.stock > 0),
      message: `Requested variant (${color || 'any color'} / ${normSize || 'any size'}) does not exist for ${product.name}.`,
    };
  }

  const totalMatchingStock = matchingVariants.reduce((sum, v) => sum + v.stock, 0);
  const inStockSizes = variants.filter((v) => v.stock > 0).map((v) => `${v.color}/${v.size} (${v.stock})`);

  return {
    found: true,
    available: totalMatchingStock > 0,
    outOfStock: totalMatchingStock === 0,
    stock: totalMatchingStock,
    priceInr: product.priceInr,
    deliveryAvailable: Boolean(product.deliveryAvailable),
    product,
    matchedVariants: matchingVariants,
    availableVariants: variants.filter((v) => v.stock > 0),
    inStockSummary: inStockSizes.join(', '),
  };
}

export function getProductPrice(products = [], productQueryOrId = '') {
  const res = checkInventory(products, productQueryOrId);
  if (!res.found) {
    return { found: false, priceInr: null, message: 'Product not found.' };
  }
  return {
    found: true,
    productId: res.product.id,
    productName: res.product.name,
    priceInr: res.product.priceInr,
    currency: 'INR',
  };
}

export function checkDeliveryAvailability(settings, location = '') {
  const loc = String(location || '').trim();
  if (!loc) {
    return {
      available: false,
      message: 'Please provide a city or delivery address to check availability.',
    };
  }

  const lowerLoc = loc.toLowerCase();
  const cities = settings?.deliveryCities || [];
  const matchedCity = cities.find((c) => lowerLoc.includes(c.toLowerCase()));

  if (!matchedCity) {
    return {
      available: false,
      matchedCity: null,
      supportedCities: cities,
      message: `We currently deliver to ${cities.join(', ')}. Let me escalate to the seller to check special shipping to "${loc}".`,
    };
  }

  return {
    available: true,
    matchedCity,
    deliveryFeeInr: settings?.deliveryFeeInr ?? 79,
    freeDeliveryAboveInr: settings?.freeDeliveryAboveInr ?? 1499,
    estimatedDeliveryDays: settings?.estimatedDeliveryDays || '3-5 business days',
    message: `Delivery is available to ${matchedCity} (${settings?.estimatedDeliveryDays || '3-5 business days'}). Free delivery above ₹${settings?.freeDeliveryAboveInr ?? 1499}.`,
  };
}

export function recommendSimilarProducts(
  products = [],
  { category = '', size = '', targetPriceInr = null, excludeProductId = '', limit = 3 } = {}
) {
  const normSize = normalizeSize(size);
  const normCat = String(category || '').trim().toLowerCase();

  const candidates = products
    .filter((p) => p.id !== excludeProductId)
    .map((p) => {
      const matchingSizeVariants = (p.variants || []).filter((v) =>
        normSize ? normalizeSize(v.size) === normSize && v.stock > 0 : v.stock > 0
      );
      if (matchingSizeVariants.length === 0) {
        return null;
      }

      const categoryScore = normCat && p.category.toLowerCase() === normCat ? 0 : 1000;
      const priceDiff =
        typeof targetPriceInr === 'number' && targetPriceInr > 0
          ? Math.abs(p.priceInr - targetPriceInr)
          : 0;

      return {
        product: p,
        score: categoryScore + priceDiff,
        matchingVariants: matchingSizeVariants,
        stockInRequestedSize: matchingSizeVariants.reduce((sum, v) => sum + v.stock, 0),
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit);

  return candidates.map((c) => ({
    id: c.product.id,
    name: c.product.name,
    category: c.product.category,
    priceInr: c.product.priceInr,
    imageUrl: c.product.imageUrl,
    accentHex: c.product.accentHex,
    requestedSize: normSize || 'Available',
    stock: c.stockInRequestedSize,
    colors: [...new Set(c.matchingVariants.map((v) => v.color))],
    badge: normSize
      ? `Size ${normSize} · ${c.stockInRequestedSize} left`
      : `${c.stockInRequestedSize} in stock`,
  }));
}
