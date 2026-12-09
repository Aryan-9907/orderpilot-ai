import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

function readThemeTokens(fileUrl, selector) {
  const stylesheet = readFileSync(fileUrl, 'utf8');
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const block = stylesheet.match(new RegExp(`${escapedSelector}\\s*\\{([^}]*)\\}`));
  if (!block) throw new Error(`Could not find theme token block: ${selector}`);

  return Object.fromEntries(
    [...block[1].matchAll(/(--[\w-]+):\s*(#[\da-f]{6})\s*;/gi)].map(([, key, value]) => [
      key,
      value,
    ])
  );
}

function relativeLuminance(hex) {
  const [red, green, blue] = hex
    .slice(1)
    .match(/../g)
    .map((channel) => Number.parseInt(channel, 16) / 255)
    .map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
    );

  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground, background) {
  const values = [relativeLuminance(foreground), relativeLuminance(background)].sort(
    (left, right) => right - left
  );
  return (values[0] + 0.05) / (values[1] + 0.05);
}

const tokenGroups = [
  {
    name: 'workspace light theme',
    tokens: readThemeTokens(new URL('../src/styles/workspace.css', import.meta.url), ':root'),
  },
  {
    name: 'workspace dark theme',
    tokens: readThemeTokens(
      new URL('../src/styles/workspace.css', import.meta.url),
      ":root[data-theme='dark']"
    ),
  },
  {
    name: 'landing light theme',
    tokens: readThemeTokens(new URL('../src/styles/landing.css', import.meta.url), ':root'),
  },
  {
    name: 'landing dark theme',
    tokens: readThemeTokens(
      new URL('../src/styles/landing.css', import.meta.url),
      ":root[data-theme='dark']"
    ),
  },
];

describe('theme text contrast', () => {
  it.each(tokenGroups)('$name keeps key text colors at WCAG AA contrast', ({ tokens }) => {
    const textTokens = ['--text', '--mute', '--acc', '--acc2', '--ok', '--warn', '--bad'];
    const backgrounds = [tokens['--bg'], tokens['--surf']].filter(Boolean);

    expect(backgrounds).toHaveLength(2);
    for (const textToken of textTokens) {
      if (!tokens[textToken]) continue;
      for (const background of backgrounds) {
        expect(contrastRatio(tokens[textToken], background)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
