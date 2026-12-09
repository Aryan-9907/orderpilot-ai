import { afterEach, describe, expect, it, vi } from 'vitest';
import { runSellerAgentTurn } from '../src/services/agentClient.js';

afterEach(() => vi.unstubAllGlobals());

describe('seller agent request payload', () => {
  it('keeps local photos out of AI requests and restores them to products afterward', async () => {
    const uploadedPhoto = 'data:image/jpeg;base64,local-only-photo';
    const storeState = {
      settings: { storeName: 'Test Store' },
      products: [
        {
          id: 'product-1',
          name: 'Ceramic Mug',
          category: 'Home Goods',
          imageUrl: uploadedPhoto,
          imageUrls: [uploadedPhoto],
          variants: [{ color: 'White', size: 'Standard', stock: 2 }],
        },
      ],
      orders: [],
    };
    let sentBody;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url, request) => {
        sentBody = JSON.parse(request.body);
        return new Response(
          JSON.stringify({
            replyText: 'We have two mugs in stock.',
            products: [{ id: 'product-1', name: 'Ceramic Mug', imageUrl: '' }],
            updatedProducts: [{ ...sentBody.storeState.products[0] }],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      })
    );

    const result = await runSellerAgentTurn({
      conversation: { id: 'conversation-1', messages: [{ sender: 'customer', text: 'Mugs?' }] },
      storeState,
      authToken: 'test-id-token',
    });

    expect(sentBody.storeState.products[0]).not.toHaveProperty('imageUrl');
    expect(sentBody.storeState.products[0]).not.toHaveProperty('imageUrls');
    expect(JSON.stringify(sentBody)).not.toContain(uploadedPhoto);
    expect(result.products[0].imageUrl).toBe(uploadedPhoto);
    expect(result.updatedProducts[0].imageUrls).toEqual([uploadedPhoto]);
  });
});
