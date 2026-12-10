import { z } from 'zod';
import { isIosStandalone } from '../pwa/standalone';
import {
  loadGoogleIdentityServices,
  type GoogleTokenClient,
  type GoogleTokenError,
  type GoogleTokenResponse,
} from './google-identity';

export const DRIVE_APPDATA_SCOPE =
  'https://www.googleapis.com/auth/drive.appdata';

const TOKEN_EXPIRY_MARGIN_MS = 60_000;
const DEFAULT_TOKEN_LIFETIME_SECONDS = 3600;
const SILENT_REQUEST_TIMEOUT_MS = 10_000;
const TOKEN_STORAGE_KEY = 'branz_drive_token';
const OAUTH_STATE_STORAGE_KEY = 'gdrive_oauth_state';
const GOOGLE_AUTH_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';

const storedTokenSchema = z.object({
  value: z.string().min(1),
  expiresAt: z.number(),
});
type StoredToken = z.infer<typeof storedTokenSchema>;

export class DriveAuthError extends Error {
  readonly interactionRequired: boolean;

  constructor(
    message: string,
    options: { interactionRequired?: boolean } = {},
  ) {
    super(message);
    this.name = 'DriveAuthError';
    this.interactionRequired = options.interactionRequired ?? false;
  }
}

export interface DriveTokenSource {
  ensureToken(options?: { interactive?: boolean }): Promise<string>;
  invalidateToken(): void;
  signOut(): Promise<void>;
}

export function getGoogleClientId(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();
}

function readStoredToken(): StoredToken | null {
  if (typeof window === 'undefined') {
    return null;
  }

  try {
    const raw = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed = storedTokenSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

function consumeRedirectToken(): StoredToken | null {
  if (typeof window === 'undefined') {
    return null;
  }

  const params = new URLSearchParams(window.location.hash.substring(1));
  const accessToken = params.get('access_token');
  const error = params.get('error');
  if (!accessToken && !error) {
    return null;
  }

  let storedState: string | null = null;
  try {
    storedState = window.sessionStorage.getItem(OAUTH_STATE_STORAGE_KEY);
    window.sessionStorage.removeItem(OAUTH_STATE_STORAGE_KEY);
  } catch {
    storedState = null;
  }

  window.history.replaceState(
    null,
    '',
    window.location.pathname + window.location.search,
  );

  const state = params.get('state');
  if (!accessToken || !state || !storedState || state !== storedState) {
    return null;
  }

  const lifetime = Number(
    params.get('expires_in') ?? DEFAULT_TOKEN_LIFETIME_SECONDS,
  );
  const expiresIn = Number.isFinite(lifetime)
    ? lifetime
    : DEFAULT_TOKEN_LIFETIME_SECONDS;

  return {
    value: accessToken,
    expiresAt: Date.now() + expiresIn * 1000,
  };
}

interface PendingTokenRequest {
  interactive: boolean;
  resolve: (token: string) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout> | null;
}

export class DriveAuth implements DriveTokenSource {
  private token: StoredToken | null = null;
  private hydrated = false;
  private clientPromise: Promise<GoogleTokenClient> | null = null;
  private pending: PendingTokenRequest | null = null;
  private requestQueue: Promise<unknown> = Promise.resolve();

  constructor() {
    const redirected = consumeRedirectToken();
    if (redirected) {
      this.token = redirected;
      this.hydrated = true;
      this.writeStoredToken(redirected);
    }
  }

  ensureToken(options: { interactive?: boolean } = {}): Promise<string> {
    const cached = this.readValidToken();
    if (cached) {
      return Promise.resolve(cached);
    }
    return this.requestToken(options.interactive ?? false);
  }

  requestToken(interactive: boolean): Promise<string> {
    const request = this.requestQueue.then(() =>
      this.performRequest(interactive),
    );
    this.requestQueue = request.then(
      () => undefined,
      () => undefined,
    );
    return request;
  }

  invalidateToken(): void {
    this.token = null;
    this.hydrated = true;
    this.clearStoredToken();
  }

  async signOut(): Promise<void> {
    const token = this.readValidToken() ?? this.token?.value ?? null;
    this.invalidateToken();
    this.pending = null;
    if (!token) {
      return;
    }

    try {
      const gis = await loadGoogleIdentityServices();
      await new Promise<void>((resolve) => {
        gis.accounts.oauth2.revoke(token, () => resolve());
      });
    } catch {
      return;
    }
  }

  private readValidToken(): string | null {
    if (!this.hydrated) {
      this.token = readStoredToken();
      this.hydrated = true;
    }
    if (!this.token) {
      return null;
    }
    if (this.token.expiresAt - TOKEN_EXPIRY_MARGIN_MS <= Date.now()) {
      this.invalidateToken();
      return null;
    }
    return this.token.value;
  }

  private performRequest(interactive: boolean): Promise<string> {
    if (isIosStandalone()) {
      return this.redirectForToken();
    }

    return this.getClient().then(
      (client) =>
        new Promise<string>((resolve, reject) => {
          const pending: PendingTokenRequest = {
            interactive,
            resolve,
            reject,
            timeoutId: null,
          };
          this.pending = pending;

          if (!interactive) {
            pending.timeoutId = setTimeout(() => {
              if (this.pending !== pending) {
                return;
              }
              this.pending = null;
              reject(
                new DriveAuthError(
                  'Reconnect Google Drive to continue syncing.',
                  { interactionRequired: true },
                ),
              );
            }, SILENT_REQUEST_TIMEOUT_MS);
          }

          try {
            client.requestAccessToken(
              interactive ? undefined : { prompt: 'none' },
            );
          } catch (error) {
            this.pending = null;
            this.clearTimeout(pending);
            reject(
              error instanceof Error
                ? error
                : new DriveAuthError('Google sign-in failed.'),
            );
          }
        }),
    );
  }

  private redirectForToken(): Promise<string> {
    const clientId = getGoogleClientId();
    if (!clientId) {
      return Promise.reject(
        new DriveAuthError(
          'Google Drive backup is not configured for this deployment.',
        ),
      );
    }

    const state = globalThis.crypto.randomUUID();
    try {
      window.sessionStorage.setItem(OAUTH_STATE_STORAGE_KEY, state);
    } catch {
      return Promise.reject(new DriveAuthError('Google sign-in failed.'));
    }

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: `${window.location.origin}${window.location.pathname}`,
      response_type: 'token',
      scope: DRIVE_APPDATA_SCOPE,
      state,
      include_granted_scopes: 'true',
    });

    window.location.assign(
      new URL(`${GOOGLE_AUTH_ENDPOINT}?${params.toString()}`).toString(),
    );
    return new Promise<string>(() => undefined);
  }

  private getClient(): Promise<GoogleTokenClient> {
    if (!this.clientPromise) {
      this.clientPromise = loadGoogleIdentityServices()
        .then((gis) => {
          const clientId = getGoogleClientId();
          if (!clientId) {
            throw new DriveAuthError(
              'Google Drive backup is not configured for this deployment.',
            );
          }
          return gis.accounts.oauth2.initTokenClient({
            client_id: clientId,
            scope: DRIVE_APPDATA_SCOPE,
            ux_mode: 'popup',
            callback: (response) => this.handleTokenResponse(response),
            error_callback: (error) => this.handleTokenError(error),
          });
        })
        .catch((error: unknown) => {
          this.clientPromise = null;
          throw error;
        });
    }
    return this.clientPromise;
  }

  private handleTokenResponse(response: GoogleTokenResponse): void {
    const pending = this.takePending();
    if (!pending) {
      return;
    }

    if (!response.access_token) {
      pending.reject(
        new DriveAuthError(
          response.error_description ??
            'Google did not return an access token.',
          { interactionRequired: !pending.interactive },
        ),
      );
      return;
    }

    const lifetime = Number(
      response.expires_in ?? DEFAULT_TOKEN_LIFETIME_SECONDS,
    );
    const expiresIn = Number.isFinite(lifetime)
      ? lifetime
      : DEFAULT_TOKEN_LIFETIME_SECONDS;

    const token: StoredToken = {
      value: response.access_token,
      expiresAt: Date.now() + Math.max(expiresIn, 60) * 1000,
    };
    this.token = token;
    this.hydrated = true;
    this.writeStoredToken(token);
    pending.resolve(response.access_token);
  }

  private handleTokenError(error: GoogleTokenError): void {
    const pending = this.takePending();
    if (!pending) {
      return;
    }

    pending.reject(
      new DriveAuthError(
        pending.interactive
          ? 'Google sign-in was cancelled.'
          : (error.message ?? 'Reconnect Google Drive to continue syncing.'),
        { interactionRequired: !pending.interactive },
      ),
    );
  }

  private writeStoredToken(token: StoredToken): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(token));
    } catch {
      return;
    }
  }

  private clearStoredToken(): void {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch {
      return;
    }
  }

  private takePending(): PendingTokenRequest | null {
    const pending = this.pending;
    this.pending = null;
    if (pending) {
      this.clearTimeout(pending);
    }
    return pending;
  }

  private clearTimeout(pending: PendingTokenRequest): void {
    if (pending.timeoutId !== null) {
      clearTimeout(pending.timeoutId);
      pending.timeoutId = null;
    }
  }
}
