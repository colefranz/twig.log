import type { SettingsStorage } from '../storage-adapter';
import {
  SETTINGS_STORE,
  requestToPromise,
  type IndexedDbDatabase,
} from './database';

export const GEMINI_API_KEY_SETTING = 'geminiApiKey';

export interface SettingRecord {
  readonly key: string;
  readonly value: string;
}

export function createSettingsStorage(
  database: IndexedDbDatabase,
): SettingsStorage {
  return {
    readGeminiApiKey() {
      return database.read([SETTINGS_STORE], async (transaction) => {
        const record = await requestToPromise<SettingRecord | undefined>(
          transaction.objectStore(SETTINGS_STORE).get(GEMINI_API_KEY_SETTING),
        );
        return record?.value ?? null;
      });
    },

    writeGeminiApiKey(apiKey) {
      const value = apiKey?.trim() || null;

      return database.write([SETTINGS_STORE], async (transaction) => {
        const store = transaction.objectStore(SETTINGS_STORE);

        if (value) {
          await requestToPromise(
            store.put({ key: GEMINI_API_KEY_SETTING, value }),
          );
          return;
        }

        await requestToPromise(store.delete(GEMINI_API_KEY_SETTING));
      });
    },
  };
}
