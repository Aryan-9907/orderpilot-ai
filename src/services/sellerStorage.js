const SELLER_CACHE_PREFIX = 'orderpilot_seller_store_v1:';
const SELLER_CACHE_VERSION = 1;

function getStorage(storage) {
  if (storage) return storage;
  try {
    return globalThis.localStorage;
  } catch {
    return null;
  }
}

export function readSellerCache(uid, storage) {
  const targetStorage = getStorage(storage);
  if (!uid || !targetStorage) return null;

  try {
    const raw = targetStorage.getItem(`${SELLER_CACHE_PREFIX}${uid}`);
    if (!raw) return null;

    const cached = JSON.parse(raw);
    if (
      cached?.version !== SELLER_CACHE_VERSION ||
      !cached.data ||
      !Array.isArray(cached.data.products)
    ) {
      return null;
    }

    return {
      data: cached.data,
      pendingSync: cached.pendingSync === true,
    };
  } catch {
    return null;
  }
}

export function writeSellerCache(uid, data, pendingSync, storage) {
  const targetStorage = getStorage(storage);
  if (!uid || !targetStorage) return false;

  try {
    targetStorage.setItem(
      `${SELLER_CACHE_PREFIX}${uid}`,
      JSON.stringify({
        version: SELLER_CACHE_VERSION,
        data,
        pendingSync: Boolean(pendingSync),
        updatedAt: Date.now(),
      })
    );
    return true;
  } catch {
    return false;
  }
}
