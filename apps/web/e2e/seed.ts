import type { Page } from '@playwright/test';
import { TEST_TARGETS, TEST_USER } from './support';

export { TEST_USER };

interface CatalogSeed {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  isFavorite?: boolean;
}

interface LogSeed extends CatalogSeed {
  status?: 'eaten' | 'planned';
  /** Whole days relative to today; -1 is yesterday. */
  dayOffset?: number;
}

interface SeedOptions {
  catalogItems?: CatalogSeed[];
  logEntries?: LogSeed[];
}

export async function seed(page: Page, options: SeedOptions = {}) {
  await page.goto('/sign-in');
  await page.getByLabel('Create a new profile').waitFor();

  await page.evaluate(
    async ({ user, targets, options }) => {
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

      const dayIso = (offset: number) => {
        const day = new Date();
        day.setDate(day.getDate() + offset);
        return day.toLocaleDateString('en-CA');
      };

      const now = new Date().toISOString();
      const personId = createId();

      localStorage.setItem(`branz_onboarding_done_${personId}`, now);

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
        targetCalories: targets.calories,
        targetProtein: targets.protein,
        targetCarbs: targets.carbs,
        targetFat: targets.fat,
        targetFibre: targets.fibre,
        targetSalt: 0,
        targetSugar: 0,
        nutrientStates: {
          calories: { targeted: true, hidden: false },
          protein: { targeted: true, hidden: false },
          carbs: { targeted: true, hidden: false },
          fat: { targeted: false, hidden: false },
          fibre: { targeted: false, hidden: false },
          salt: { targeted: false, hidden: true },
          sugar: { targeted: false, hidden: true },
        },
        tdeeProfile: null,
        targetMeta: { source: 'manual', planAppliedAt: null, calorieDelta: 0 },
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
          isFavorite: item.isFavorite ?? false,
          logCount: 0,
          lastLoggedAt: now,
          createdAt: now,
          updatedAt: now,
          deletedAt: null,
        });
      }

      for (const entry of options.logEntries ?? []) {
        const loggedDate = dayIso(entry.dayOffset ?? 0);
        await put('logEntries', {
          id: createId(),
          personId,
          loggedDate,
          loggedAt: new Date(`${loggedDate}T12:00:00`).toISOString(),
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
    { user: TEST_USER, targets: TEST_TARGETS, options },
  );

  await page.evaluate((user) => {
    localStorage.setItem('calorie_tracker_user', user);
  }, TEST_USER);

  await page.goto('/home');
  await page.getByText('Daily Nutrients').waitFor();
}
