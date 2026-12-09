import { describe, expect, it } from 'vitest';
import { DEFAULT_STORE_SETTINGS, INITIAL_PRODUCTS } from '../src/data/demoSeed';
import {
  checkDeliveryAvailability,
  checkInventory,
  getProductPrice,
  recommendSimilarProducts,
  searchProducts,
} from '../src/services/catalogService';

describe('Catalog & Inventory Service', () => {
  it('finds products by keyword and category', () => {
    const hoodies = searchProducts(INITIAL_PRODUCTS, 'hoodie');
    expect(hoodies.length).toBe(3);

    const tees = searchProducts(INITIAL_PRODUCTS, '', 'T-Shirts');
    expect(tees.length).toBe(2);
  });

  it('Scenario 1: confirms Cobalt Blue Hoodie in size L is in stock with ₹ INR price', () => {
    const res = checkInventory(INITIAL_PRODUCTS, 'blue hoodie', 'Blue', 'large');
    expect(res.found).toBe(true);
    expect(res.available).toBe(true);
    expect(res.stock).toBe(8);
    expect(res.priceInr).toBe(1299);
    expect(res.product.imageUrl).toBeTruthy();
  });

  it('Scenario 2: detects Red Hoodie in XL is out of stock', () => {
    const res = checkInventory(INITIAL_PRODUCTS, 'red hoodie', 'Red', 'XL');
    expect(res.found).toBe(true);
    expect(res.available).toBe(false);
    expect(res.outOfStock).toBe(true);
    expect(res.stock).toBe(0);
  });

  it('Scenario 2: recommends similar in-stock XL hoodies with cloth photographs', () => {
    const recs = recommendSimilarProducts(INITIAL_PRODUCTS, {
      category: 'Hoodies',
      size: 'XL',
      targetPriceInr: 1299,
      excludeProductId: 'prod-red-hoodie',
      limit: 3,
    });
    expect(recs.length).toBeGreaterThanOrEqual(2);
    expect(recs[0].category).toBe('Hoodies');
    expect(recs[0].requestedSize).toBe('XL');
    expect(recs[0].stock).toBeGreaterThan(0);
    expect(recs[0].imageUrl).toMatch(/^https?:\/\//);
  });

  it('retrieves authoritative product price', () => {
    const price = getProductPrice(INITIAL_PRODUCTS, 'prod-sage-tee');
    expect(price.found).toBe(true);
    expect(price.priceInr).toBe(799);
    expect(price.currency).toBe('INR');
  });

  it('verifies delivery availability for supported vs unsupported cities', () => {
    const ok = checkDeliveryAvailability(DEFAULT_STORE_SETTINGS, 'Sector 6, Bhilai');
    expect(ok.available).toBe(true);
    expect(ok.matchedCity).toBe('Bhilai');

    const nope = checkDeliveryAvailability(DEFAULT_STORE_SETTINGS, 'Port Blair');
    expect(nope.available).toBe(false);
  });
});
