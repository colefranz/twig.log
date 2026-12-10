import { afterEach, describe, expect, it, vi } from 'vitest';
import { isIosStandalone, isStandalone } from './standalone';

function stubBrowser(options: {
  matching?: readonly string[];
  iosStandalone?: boolean;
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
}) {
  vi.stubGlobal('window', {
    navigator: {
      standalone: options.iosStandalone ?? false,
      userAgent: options.userAgent ?? '',
      platform: options.platform ?? 'Linux x86_64',
      maxTouchPoints: options.maxTouchPoints ?? 0,
    },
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

describe('isIosStandalone', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('is false on the server and in regular iOS Safari', () => {
    vi.stubGlobal('window', undefined);
    expect(isIosStandalone()).toBe(false);

    stubBrowser({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    });
    expect(isIosStandalone()).toBe(false);
  });

  it('detects the iOS standalone navigator flag', () => {
    stubBrowser({ iosStandalone: true });
    expect(isIosStandalone()).toBe(true);
  });

  it('detects iPads that report a MacIntel user agent', () => {
    stubBrowser({
      matching: ['(display-mode: standalone)'],
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
      platform: 'MacIntel',
      maxTouchPoints: 5,
    });
    expect(isIosStandalone()).toBe(true);
  });

  it('detects iPhone devices in standalone display mode', () => {
    stubBrowser({
      matching: ['(display-mode: standalone)'],
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    });
    expect(isIosStandalone()).toBe(true);
  });
});
