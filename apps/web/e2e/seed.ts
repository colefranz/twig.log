import type { Page } from '@playwright/test';

export const TEST_USER = 'E2E User';

interface CatalogSeed {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
}

interface LogSeed extends CatalogSeed {
  status?: 'eaten' | 'planned';
}

interface SeedOptions {
  catalogItems?: CatalogSeed[];
  logEntries?: LogSeed[];
}

export async function seed(page: Page, options: SeedOptions = {}) {
  await page.goto('/sign-in');
  await page.getByLabel('Register new user').waitFor();

  await page.evaluate(
    async ({ user, options }) => {
      const database = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('branz-calories');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });

      const createId = () => {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join('');
        return [
          hex.slice(0, 8),
          hex.slice(8, 12),
          hex.slice(12, 16),
          hex.slice(16, 20),
          hex.slice(20),
        ].join('-');
      };

      const now = new Date().toISOString();
      const date = new Date().toLocaleDateString('en-CA');
      const personId = createId();

      const put = (storeName: string, value: unknown) =>
        new Promise<void>((resolve, reject) => {
          const transaction = database.transaction(storeName, 'readwrite');
          transaction.objectStore(storeName).put(value);
          transaction.oncomplete = () => resolve();
          transaction.onerror = () => reject(transaction.error);
        });

      await put('people', {
        id: personId,
        name: user,
        nameKey: user.toLowerCase(),
        targetCalories: 2200,
        targetProtein: 160,
        targetCarbs: 220,
        macroProfile: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      });

      for (const item of options.catalogItems ?? []) {
        await put('catalogItems', {
          id: createId(),
          personId,
          name: item.name,
          normalizedName: item.name.toLowerCase(),
          calories: item.calories,
          protein: item.protein,
          carbs: item.carbs,
          isFavorite: false,
          logCount: 0,
          lastLoggedAt: now,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      for (const entry of options.logEntries ?? []) {
        await put('logEntries', {
          id: createId(),
          personId,
          loggedDate: date,
          loggedAt: now,
          name: entry.name,
          calories: entry.calories,
          protein: entry.protein,
          carbs: entry.carbs,
          status: entry.status ?? 'eaten',
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      database.close();
    },
    { user: TEST_USER, options },
  );

  await page.evaluate((user) => {
    localStorage.setItem('calorie_tracker_user', user);
  }, TEST_USER);

  await page.goto('/');
  await page.getByText('Daily Targets').waitFor();
}
