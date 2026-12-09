import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const databaseRules = JSON.parse(
  readFileSync(new URL('../database.rules.json', import.meta.url), 'utf8')
);

describe('Realtime Database access rules', () => {
  it('requires an authenticated user to read or write seller data at their own UID path', () => {
    const sellerRules = databaseRules.rules.sellers.$sellerId;

    expect(sellerRules['.read']).toBe('auth != null && auth.uid === $sellerId');
    expect(sellerRules['.write']).toBe('auth != null && auth.uid === $sellerId');
  });

  it('does not grant public database access at the root', () => {
    expect(databaseRules.rules['.read']).toBeUndefined();
    expect(databaseRules.rules['.write']).toBeUndefined();
  });
});
