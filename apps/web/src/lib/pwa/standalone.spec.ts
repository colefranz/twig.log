import { afterEach, describe, expect, it, vi } from 'vitest';
import { isStandalone } from './standalone';

function stubBrowser(options: {
  matching?: readonly string[];
  iosStandalone?: boolean;
}) {
  vi.stubGlobal('window', {
    navigator: { standalone: options.iosStandalone ?? false },
    matchMedia: (query: string) => ({
      matches: options.matching?.includes(query) ?? false,
    }),
  });
}

describe('isStandalone', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is false in a regular browser', () => {
    vi.stubGlobal('window', undefined);
    expect(isStandalone()).toBe(false);

    stubBrowser({});
    expect(isStandalone()).toBe(false);
  });

  it('detects an installed display mode', () => {
    stubBrowser({ matching: ['(display-mode: standalone)'] });
    expect(isStandalone()).toBe(true);

    stubBrowser({ matching: ['(display-mode: minimal-ui)'] });
    expect(isStandalone()).toBe(true);
  });

  it('detects iOS home-screen mode', () => {
    stubBrowser({ iosStandalone: true });
    expect(isStandalone()).toBe(true);
  });
});
