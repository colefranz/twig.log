import type { StorageSnapshot } from '@branz/contracts';
import type { Page, Request, Route } from '@playwright/test';
import { withLogEntry } from './fixtures';

export const GIST_FILE_NAME = 'twig-log-snapshot.json';
export const GIST_ID = 'gist-e2e-1';
export const TOKEN = 'e2e-token';

function corsHeaders(request: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers':
      request.headers()['access-control-request-headers'] ??
      'Authorization, Content-Type, Accept, X-GitHub-Api-Version',
  };
}

function jsonHeaders(request: Request): Record<string, string> {
  return {
    ...corsHeaders(request),
    'Content-Type': 'application/json',
  };
}

export class FakeGistApi {
  reads = 0;
  creates = 0;
  patches = 0;
  content: StorageSnapshot | null = null;
  private exists = false;

  get writes(): number {
    return this.creates + this.patches;
  }

  async install(page: Page): Promise<void> {
    await page.route('https://api.github.com/**', (route) =>
      this.handle(route),
    );
  }

  setContent(snapshot: StorageSnapshot): void {
    this.content = snapshot;
    this.exists = true;
  }

  addRemoteEntry(name: string): void {
    if (!this.content) {
      throw new Error('Expected a Gist snapshot before adding a remote entry');
    }
    this.content = withLogEntry(this.content, name);
  }

  private responseBody(): Record<string, unknown> {
    return {
      id: GIST_ID,
      files: {
        [GIST_FILE_NAME]: {
          filename: GIST_FILE_NAME,
          content: JSON.stringify(this.content),
          truncated: false,
          raw_url: `https://raw.example/${GIST_ID}`,
        },
      },
    };
  }

  private saveContent(request: Request): void {
    const body = request.postDataJSON() as {
      files?: Record<string, { content?: string }>;
    };
    const serialized = body.files?.[GIST_FILE_NAME]?.content;
    if (typeof serialized !== 'string') {
      throw new Error('Expected Gist file content');
    }
    this.content = JSON.parse(serialized) as StorageSnapshot;
  }

  private async handle(route: Route): Promise<void> {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();

    if (method === 'OPTIONS') {
      await route.fulfill({ status: 204, headers: corsHeaders(request) });
      return;
    }
    if (method === 'GET' && url.pathname === '/user') {
      await route.fulfill({
        status: 200,
        headers: jsonHeaders(request),
        body: JSON.stringify({ login: 'tester' }),
      });
      return;
    }
    if (method === 'GET' && url.pathname === '/gists') {
      this.reads += 1;
      await route.fulfill({
        status: 200,
        headers: jsonHeaders(request),
        body: JSON.stringify(
          this.exists && this.content ? [this.responseBody()] : [],
        ),
      });
      return;
    }
    if (method === 'GET' && url.pathname === `/gists/${GIST_ID}`) {
      this.reads += 1;
      if (!this.exists || !this.content) {
        await route.fulfill({
          status: 404,
          headers: jsonHeaders(request),
          body: '{}',
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: jsonHeaders(request),
        body: JSON.stringify(this.responseBody()),
      });
      return;
    }
    if (method === 'POST' && url.pathname === '/gists') {
      this.creates += 1;
      this.saveContent(request);
      this.exists = true;
      await route.fulfill({
        status: 201,
        headers: jsonHeaders(request),
        body: JSON.stringify(this.responseBody()),
      });
      return;
    }
    if (method === 'PATCH' && url.pathname === `/gists/${GIST_ID}`) {
      this.patches += 1;
      if (!this.exists) {
        await route.fulfill({
          status: 404,
          headers: jsonHeaders(request),
          body: '{}',
        });
        return;
      }
      this.saveContent(request);
      await route.fulfill({
        status: 200,
        headers: jsonHeaders(request),
        body: JSON.stringify(this.responseBody()),
      });
      return;
    }
    await route.fulfill({
      status: 404,
      headers: jsonHeaders(request),
      body: '{}',
    });
  }
}
