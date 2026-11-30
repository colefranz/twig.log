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
  signOut(): Promise<void>;
}

export function getGoogleClientId(): string {
  return (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? '').trim();
}

interface PendingTokenRequest {
  interactive: boolean;
  resolve: (token: string) => void;
  reject: (error: Error) => void;
  timeoutId: ReturnType<typeof setTimeout> | null;
}

export class DriveAuth implements DriveTokenSource {
  private token: { value: string; expiresAt: number } | null = null;
  private clientPromise: Promise<GoogleTokenClient> | null = null;
  private pending: PendingTokenRequest | null = null;
  private requestQueue: Promise<unknown> = Promise.resolve();

  async ensureToken(options: { interactive?: boolean } = {}): Promise<string> {
    const cached = this.readValidToken();
    if (cached) {
      return cached;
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

  async signOut(): Promise<void> {
    const token = this.token;
    this.token = null;
    this.pending = null;
    if (!token) {
      return;
    }

    try {
      const gis = await loadGoogleIdentityServices();
      await new Promise<void>((resolve) => {
        gis.accounts.oauth2.revoke(token.value, () => resolve());
      });
    } catch {
      return;
    }
  }

  private readValidToken(): string | null {
    if (!this.token) {
      return null;
    }
    if (this.token.expiresAt - TOKEN_EXPIRY_MARGIN_MS <= Date.now()) {
      this.token = null;
      return null;
    }
    return this.token.value;
  }

  private performRequest(interactive: boolean): Promise<string> {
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

    this.token = {
      value: response.access_token,
      expiresAt: Date.now() + Math.max(expiresIn, 60) * 1000,
    };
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
