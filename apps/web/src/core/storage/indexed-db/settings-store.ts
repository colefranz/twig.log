import { z } from 'zod';
import type { SettingsStore } from '../ports';
import {
  IndexedDbDatabase,
  SETTINGS_STORE,
  requestToPromise,
} from './database';

export const GEMINI_API_KEY_SETTING = 'geminiApiKey';

const settingRecordSchema = z.object({
  key: z.string(),
  value: z.string(),
});

type SettingRecord = z.infer<typeof settingRecordSchema>;

export function createSettingsStore(
  database: IndexedDbDatabase,
): SettingsStore {
  return {
    async readGeminiApiKey() {
      return database.read([SETTINGS_STORE], async (transaction) => {
        const record = await requestToPromise<unknown | undefined>(
          transaction.objectStore(SETTINGS_STORE).get(GEMINI_API_KEY_SETTING),
        );
        if (record === undefined) {
          return null;
        }
        return settingRecordSchema.parse(record).value;
      });
    },

    writeGeminiApiKey(apiKey) {
      const value = apiKey?.trim() || null;

      return database.write([SETTINGS_STORE], async (transaction) => {
        const store = transaction.objectStore(SETTINGS_STORE);

        if (value) {
          const record: SettingRecord = {
            key: GEMINI_API_KEY_SETTING,
            value,
          };
          await requestToPromise(store.put(record));
          return;
        }

        await requestToPromise(store.delete(GEMINI_API_KEY_SETTING));
      });
    },
  };
}
