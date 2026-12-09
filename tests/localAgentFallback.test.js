import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STORE_SETTINGS,
  INITIAL_PRODUCTS,
} from '../src/data/demoSeed';
import { runLocalAgentTurn } from '../src/services/localAgentFallback';

function turn(text, history = [], products = INITIAL_PRODUCTS) {
  return runLocalAgentTurn({
    conversation: {
      id: 'fallback-test',
      customerName: 'Customer',
      messages: [
        ...history,
        { id: 'latest', sender: 'customer', text },
      ],
    },
    storeState: {
      settings: structuredClone(DEFAULT_STORE_SETTINGS),
      products: structuredClone(products),
      orders: [],
      whatsappAlerts: [],
    },
  });
}

describe('offline customer assistant', () => {
  it('returns a useful greeting with real catalogue prices', () => {
    const result = turn('Hello');
    expect(result.replyText).toContain('Cobalt Blue Oversized Hoodie');
    expect(result.replyText).toContain('₹1,299');
    expect(result.toolsUsed).toContain('search_products');
  });

  it('does not mistake the contraction "I’m" for size M', () => {
    const result = turn('I’m interested in the blue hoodie, what sizes are available?');
    expect(result.replyText).not.toContain('(Blue / M)');
    expect(result.replyText).toContain('Available options:');
  });

  it('compares matching products using catalogue prices and in-stock sizes', () => {
    const result = turn('Compare the blue and black hoodies');
    expect(result.replyText).toContain('Cobalt Blue Oversized Hoodie');
    expect(result.replyText).toContain('Midnight Black Boxy Hoodie');
    expect(result.replyText).toContain('₹1,299');
    expect(result.newOrders).toEqual([]);
  });

  it('answers a size-guide follow-up from the selected product inventory', () => {
    const result = turn('size guide', [
      { id: 'previous', sender: 'customer', text: 'I want the Cobalt Blue Oversized Hoodie' },
    ]);
    expect(result.replyText).toContain('Cobalt Blue Oversized Hoodie');
    expect(result.replyText).toContain('in-stock sizes');
  });

  it('does not disclose private store sales in the customer chat', () => {
    const result = turn('Can you share the store sales report?');
    expect(result.replyText).toContain('business details');
    expect(result.replyText).not.toContain('₹4,486');
  });

  it('recognizes written quantities and escalates bulk requests', () => {
    const result = turn('I need five blue hoodies for our team');
    expect(result.escalated).toBe(true);
    expect(result.escalationReason).toBe('bulk_order');
  });

  it('asks which product before quoting a discount when none is specified', () => {
    const result = turn('Do you have any discount?');
    expect(result.replyText).toContain('Which product');
    expect(result.replyText).toContain('10% off');
    expect(result.replyText).not.toContain('STYLE8');
    expect(result.newOrders).toEqual([]);
  });

  it('does not invent store policies and routes unknown policy questions to a seller', () => {
    const result = turn('Do you accept cash on delivery?');
    expect(result.escalated).toBe(true);
    expect(result.replyText).toContain('store owner');
    expect(result.newAlerts).toHaveLength(1);
  });

  it('handles a genuinely empty seller catalogue without throwing or inventing products', () => {
    const result = turn('Hi, show me your collection', [], []);
    expect(result.replyText).toContain('has not added any products yet');
    expect(result.products).toEqual([]);
    expect(result.newOrders).toEqual([]);
  });
});
