import { describe, expect, it } from 'vitest';
import { readSellerCache, writeSellerCache } from '../src/services/sellerStorage';

function createMemoryStorage() {
  const values = new Map();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
}

describe('seller browser cache', () => {
  it('keeps seller data scoped by UID and tracks pending sync', () => {
    const storage = createMemoryStorage();
    const data = { products: [{ id: 'product-1' }], orders: [] };

    expect(writeSellerCache('seller-1', data, true, storage)).toBe(true);
    expect(readSellerCache('seller-1', storage)).toEqual({ data, pendingSync: true });
    expect(readSellerCache('seller-2', storage)).toBeNull();
  });

  it('ignores malformed cache data and reports storage write failures', () => {
    const storage = {
      getItem: () => '{not json',
      setItem: () => {
        throw new Error('Storage quota exceeded');
      },
    };

    expect(readSellerCache('seller-1', storage)).toBeNull();
    expect(writeSellerCache('seller-1', { products: [] }, true, storage)).toBe(false);
  });
});
