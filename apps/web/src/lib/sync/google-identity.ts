export interface GoogleTokenResponse {
  access_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
  error_description?: string;
}

export interface GoogleTokenError {
  type?: string;
  message?: string;
}

export interface GoogleTokenClient {
  requestAccessToken(overrides?: {
    prompt?: '' | 'consent' | 'select_account' | 'none';
    hint?: string;
  }): void;
}

export interface GoogleTokenClientConfig {
  client_id: string;
  scope: string;
  callback: (response: GoogleTokenResponse) => void;
  error_callback?: (error: GoogleTokenError) => void;
  ux_mode?: 'popup' | 'redirect';
}

export interface GoogleOAuth2Client {
  initTokenClient(config: GoogleTokenClientConfig): GoogleTokenClient;
  revoke(accessToken: string, done?: () => void): void;
}

export interface GoogleIdentityServices {
  accounts: { oauth2: GoogleOAuth2Client };
}

declare global {
  interface Window {
    google?: GoogleIdentityServices;
  }
}

const SCRIPT_SRC = 'https://accounts.google.com/gsi/client';

let loading: Promise<GoogleIdentityServices> | null = null;

export function loadGoogleIdentityServices(): Promise<GoogleIdentityServices> {
  if (typeof window === 'undefined') {
    return Promise.reject(
      new Error('Google Identity Services requires a browser.'),
    );
  }

  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google);
  }

  if (loading) {
    return loading;
  }

  loading = new Promise<GoogleIdentityServices>((resolve, reject) => {
    const script =
      document.querySelector<HTMLScriptElement>(
        `script[src="${SCRIPT_SRC}"]`,
      ) ?? document.createElement('script');

    const fail = (message: string) => {
      loading = null;
      script.removeEventListener('load', handleLoad);
      reject(new Error(message));
    };

    const handleLoad = () => {
      if (window.google?.accounts?.oauth2) {
        resolve(window.google);
        return;
      }
      fail('Google Identity Services failed to initialize.');
    };

    script.addEventListener('load', handleLoad);
    script.addEventListener('error', () => {
      fail('Google Identity Services failed to load.');
    });

    if (!script.parentNode) {
      script.src = SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
  });

  return loading;
}
