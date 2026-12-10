import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isIosStandalone } from '../pwa/standalone';
import { DriveAuth, getGoogleClientId } from './drive-auth';

vi.mock('../pwa/standalone', () => ({
  isIosStandalone: vi.fn(),
}));

const mockedIsIosStandalone = vi.mocked(isIosStandalone);

function stubBrowser(options: { hash?: string; storedState?: string } = {}) {
  const session = new Map<string, string>();
  if (options.storedState) {
    session.set('gdrive_oauth_state', options.storedState);
  }

  const assign = vi.fn();
  const replaceState = vi.fn();
  const location = {
    origin: 'https://example.com',
    pathname: '/calories/',
    search: '',
    hash: options.hash ?? '',
    assign,
  };

  vi.stubGlobal('window', {
    location,
    history: { replaceState },
    sessionStorage: {
      getItem: (key: string) => session.get(key) ?? null,
      setItem: (key: string, value: string) => session.set(key, value),
      removeItem: (key: string) => session.delete(key),
    },
  });
  vi.stubGlobal('crypto', { randomUUID: () => 'state-token' });

  return { assign, location, replaceState, session };
}

describe('DriveAuth', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_GOOGLE_CLIENT_ID', 'client-123');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it('redirects to Google on iOS standalone instead of opening a popup', async () => {
    mockedIsIosStandalone.mockReturnValue(true);
    const { assign, session } = stubBrowser();

    void new DriveAuth().ensureToken({ interactive: true });
    await Promise.resolve();

    expect(session.get('gdrive_oauth_state')).toBe('state-token');
    expect(assign).toHaveBeenCalledOnce();

    const target = new URL(assign.mock.calls[0][0]);
    expect(`${target.origin}${target.pathname}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    expect(target.searchParams.get('client_id')).toBe(getGoogleClientId());
    expect(target.searchParams.get('redirect_uri')).toBe(
      'https://example.com/calories/',
    );
    expect(target.searchParams.get('response_type')).toBe('token');
    expect(target.searchParams.get('state')).toBe('state-token');
    expect(target.searchParams.get('include_granted_scopes')).toBe('true');
  });

  it('hydrates the token from the redirect hash and strips it', async () => {
    mockedIsIosStandalone.mockReturnValue(true);
    const { replaceState, session } = stubBrowser({
      hash: '#access_token=redirect-token&expires_in=3600&state=state-token&token_type=Bearer',
      storedState: 'state-token',
    });

    const auth = new DriveAuth();

    await expect(auth.ensureToken()).resolves.toBe('redirect-token');
    expect(replaceState).toHaveBeenCalledWith(null, '', '/calories/');
    expect(session.has('gdrive_oauth_state')).toBe(false);
  });

  it('ignores the hash when the state does not match', () => {
    mockedIsIosStandalone.mockReturnValue(true);
    const { replaceState, session } = stubBrowser({
      hash: '#access_token=redirect-token&expires_in=3600&state=wrong',
      storedState: 'state-token',
    });

    new DriveAuth();

    expect(replaceState).toHaveBeenCalledWith(null, '', '/calories/');
    expect(session.has('gdrive_oauth_state')).toBe(false);
    expect(session.has('branz_drive_token')).toBe(false);
  });
});
